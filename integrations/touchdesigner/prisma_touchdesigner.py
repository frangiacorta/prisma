"""Componente locale Prisma per TouchDesigner. Eseguire come Text DAT o dal Textport."""

# Questo sorgente crea soltanto operatori stock e callback scritte per Prisma.
CALLBACKS = r'''
import hmac
import json
import re
import secrets
import time

PROTOCOL = 'prisma-td/1'
MAX_PARAMETERS = 4096
parameter_name = re.compile(r'[A-Za-z][A-Za-z0-9_.:\[\]-]{0,159}')
token = ''
peer = None
context = None
ranges = {}
rows = {}
jpeg = None
last_frame = 0


def finite(value):
    return type(value) in (float, int) and -1e100 < value < 1e100


def send(server, client, message):
    server.webSocketSendText(client, json.dumps(message, allow_nan=False, separators=(',', ':')))


def state(text):
    parent().op('status')[1, 0] = text


def disconnect(server):
    global peer
    old, peer = peer, None
    if old is not None and old in server.webSocketConnections:
        server.webSocketClose(old)


def pair():
    global token
    server = parent().op('server')
    disconnect(server)
    clear_image()
    token = secrets.token_urlsafe(24)
    ui.clipboard = token
    state('Codice copiato. In attesa di Prisma.')


def onHTTPRequest(webServerDAT, request, response):
    response.update(statusCode=404, statusReason='Not Found', data='')
    return response


def onWebSocketOpen(webServerDAT, client, *args):
    # La connessione non riceve dati finché non presenta il codice locale.
    pass


def onWebSocketClose(webServerDAT, client, *args):
    global peer
    if peer == client:
        peer = None
        clear_image()
        state('Prisma scollegato')


def onServerStop(webServerDAT, *args):
    global peer, token
    peer, token = None, ''
    clear_image()
    state('Collegamento spento')


def onServerStart(webServerDAT, *args):
    state('In attesa di Prisma')


def accept_snapshot(message):
    global rows, ranges, context
    schema, values = message.get('schema'), message.get('values')
    scene = message.get('context')
    if not isinstance(scene, str) or not scene or len(scene) > 160:
        return
    if not isinstance(schema, dict) or not isinstance(values, dict) or len(schema) > MAX_PARAMETERS:
        return
    result = []
    bounds = {}
    labels = []
    for key, meta in schema.items():
        if not parameter_name.fullmatch(key) or not isinstance(meta, dict) or not finite(values.get(key)):
            continue
        low, high = meta.get('min'), meta.get('max')
        if not finite(low) or not finite(high) or low > high:
            continue
        bounds[key] = (low, high)
        label = meta.get('name') or meta.get('label')
        label = label[:120] if isinstance(label, str) and label else key
        labels.append(label + ' (' + key + ')')
        result.append([key, min(high, max(low, values[key])), low, high, label])
    table = parent().op('values')
    table.clear()
    table.appendRow(['key', 'value', 'min', 'max', 'label'])
    if result:
        table.appendRows(result)
    rows = {r[0]: i for i, r in enumerate(result, start=1)}
    ranges = bounds
    if context != scene:
        clear_image()
    context = scene
    target = parent().par.Target
    previous = target.eval()
    target.menuNames = list(bounds) or ['none']
    target.menuLabels = labels or ['Collegare Prisma']
    if previous in bounds:
        target.val = previous
    accept_transport(message)
    state('Prisma collegato · ' + str(len(rows)) + ' parametri')


def filter_values(values):
    if not isinstance(values, dict) or len(values) > MAX_PARAMETERS:
        return {}
    return {key: min(ranges[key][1], max(ranges[key][0], v))
            for key, v in values.items() if key in ranges and finite(v)}


def accept_transport(message):
    phase, playing = message.get('phase'), message.get('playing')
    if finite(phase) and 0 <= phase <= 1 and isinstance(playing, bool):
        parent().op('transport').replaceRow(1, [phase, int(playing)])


def onWebSocketReceiveText(webServerDAT, client, data, *args):
    global peer, context
    if not isinstance(data, str) or len(data) > (1048576 if client == peer else 1024):
        webServerDAT.webSocketClose(client)
        return
    try:
        message = json.loads(data)
    except (ValueError, RecursionError):
        webServerDAT.webSocketClose(client)
        return
    if not isinstance(message, dict):
        return
    kind = message.get('type')
    if client != peer:
        secret = message.get('token')
        if (kind != 'hello' or message.get('protocol') != PROTOCOL or not token
                or not isinstance(secret, str) or not secret.isascii() or not hmac.compare_digest(token, secret)):
            webServerDAT.webSocketClose(client)
            return
        disconnect(webServerDAT)
        peer = client
        context = None
        clear_image()
        ranges.clear()
        rows.clear()
        can_preview = hasattr(parent().op('frame'), 'loadByteArray')
        send(webServerDAT, client, {'type': 'ready', 'protocol': PROTOCOL, 'frames': can_preview})
        return
    if kind == 'snapshot':
        accept_snapshot(message)
    elif context is None or message.get('context') != context:
        return
    elif kind == 'set':
        table = parent().op('values')
        for key, value in filter_values(message.get('values')).items():
            table[rows[key], 1] = value
    elif kind == 'transport':
        accept_transport(message)


def clear_image():
    global jpeg, last_frame
    last_frame = 0
    if jpeg is not None:
        jpeg = None
        parent().op('frame').cook(force=True)


def preview_size(data):
    """Legge le dimensioni JPEG prima di allocare la texture."""
    if len(data) < 12 or data[:2] != b'\xff\xd8':
        return None
    pos = 2
    while pos + 4 < len(data) and data[pos] == 255:
        marker = data[pos + 1]
        if marker == 255:
            pos += 1
            continue
        length = int.from_bytes(data[pos + 2:pos + 4], 'big')
        if length < 2 or pos + length + 2 > len(data):
            return None
        if marker in (0xc0, 0xc1, 0xc2):
            if length < 8:
                return None
            h = int.from_bytes(data[pos + 5:pos + 7], 'big')
            w = int.from_bytes(data[pos + 7:pos + 9], 'big')
            return (w, h) if 0 < min(w, h) and max(w, h) <= 960 else None
        if marker in (0xda, 0xd9):
            return None
        pos += length + 2
    return None


def onWebSocketReceiveBinary(webServerDAT, client, data, *args):
    global jpeg, last_frame
    if peer is None or client != peer or context is None or len(data) > 512 * 1024:
        webServerDAT.webSocketClose(client)
        return
    now = time.monotonic()
    if now - last_frame < .1 or not preview_size(data):
        return
    jpeg, last_frame = bytes(data), now
    parent().op('frame').cook(force=True)


def send_values(values):
    """Invia uno o più parametri nominali dal progetto TouchDesigner."""
    filtered = filter_values(values)
    if peer is not None and context is not None and filtered:
        send(parent().op('server'), peer, {'type': 'set', 'context': context, 'values': filtered})


def send_inputs(channels, bpm=None, phase=None, beat=None, low=None, mid=None, high=None):
    if peer is None or context is None:
        return
    values = {'td' + str(i+1): float(v) for i, v in enumerate(list(channels)[:16]) if finite(v)}
    for key, value in [('tdBeat',beat),('tdLow',low),('tdMid',mid),('tdHigh',high)]:
        if finite(value):
            values[key] = value
    if finite(bpm):
        values['tdTempo'] = bpm
    if finite(phase):
        values['tdPhase'] = phase
    send(parent().op('server'), peer, {'type': 'inputs', 'context': context, 'values': values})


def send_transport(phase, playing):
    """Fase del loop 0–1, stato play/pausa."""
    if peer is not None and context is not None and finite(phase) and 0 <= phase <= 1 and isinstance(playing, bool):
        send(parent().op('server'), peer, {'type': 'transport', 'context': context, 'phase': phase, 'playing': playing})
'''

PARAMETER_CALLBACKS = r'''
def onPulse(par):
    bridge = parent().op('bridge').module
    if par.name == 'Pair':
        bridge.pair()
    elif par.name == 'Send':
        bridge.send_values({parent().par.Target.eval(): parent().par.Value.eval()})
    elif par.name == 'Transport':
        bridge.send_transport(parent().par.Phase.eval(), bool(parent().par.Playing.eval()))


def onValueChange(par, prev):
    if par.name == 'Value' and parent().par.Live.eval():
        parent().op('bridge').module.send_values({parent().par.Target.eval(): par.eval()})
'''

FRAME_CALLBACKS = r'''
import numpy

def onCook(scriptOp):
    jpeg = parent().op('bridge').module.jpeg
    if jpeg is None or not scriptOp.loadByteArray('.jpg', jpeg):
        scriptOp.copyNumpyArray(numpy.zeros((2, 2, 4), dtype=numpy.uint8))
'''


def install(network):
    """Crea un componente autonomo nel network scelto; conserva i nodi esistenti."""
    name = 'prisma_bridge'
    if network.op(name) is not None:
        raise ValueError('Esiste già prisma_bridge in questo network. Apri quel componente.')
    node = network.create(baseCOMP, name)
    try:
        controls = node.appendCustomPage('Prisma')
        controls.appendToggle('Active', label='Attivo')[0].val = True
        controls.appendPulse('Pair', label='Copia codice')
        target = controls.appendMenu('Target', label='Parametro')[0]
        target.menuNames = ['none']
        target.menuLabels = ['Collegare Prisma']
        controls.appendFloat('Value', label='Valore')
        controls.appendPulse('Send', label='Invia valore')
        controls.appendToggle('Live', label='Invia variazioni')
        phase = controls.appendFloat('Phase', label='Posizione loop')[0]
        phase.min, phase.max = 0, 1
        phase.clampMin, phase.clampMax = True, True
        controls.appendToggle('Playing', label='In riproduzione')
        controls.appendPulse('Transport', label='Invia trasporto')
        for index, (table_name, table_rows) in enumerate((
                ('values', [['key', 'value', 'min', 'max', 'label']]),
                ('transport', [['phase', 'playing'], [0, 0]]),
                ('status', [['stato'], ['In attesa di Prisma']]))):
            table = node.create(tableDAT, table_name)
            table.clear()
            table.appendRows(table_rows)
            table.nodeX, table.nodeY = 360, -150 * index
        server = node.create(webserverDAT, 'server')
        server.par.active = False
        server.par.localaddress = '127.0.0.1'
        server.par.port = 9988
        bridge = server.par.callbacks.eval()
        if bridge is None:
            bridge = node.create(textDAT, 'bridge')
        else:
            bridge.name = 'bridge'
        bridge.par.language = 'python'
        bridge.text = CALLBACKS
        server.par.callbacks = bridge
        server.nodeX, server.nodeY = 150, 0
        callbacks = node.create(parameterexecuteDAT, 'controls')
        callbacks.par.op = '..'
        callbacks.par.pars = 'Pair Send Value Transport'
        callbacks.par.custom = True
        callbacks.par.builtin = False
        callbacks.par.onpulse = True
        callbacks.par.valuechange = True
        callbacks.text = PARAMETER_CALLBACKS
        callbacks.nodeX, callbacks.nodeY = 150, -150
        bridge.nodeX, bridge.nodeY = -30, -150
        frame = node.create(scriptTOP, 'frame')
        frame_callbacks = frame.par.callbacks.eval()
        if frame_callbacks is None:
            frame_callbacks = node.create(textDAT, 'frame_callbacks')
            frame.par.callbacks = frame_callbacks
        frame_callbacks.par.language = 'python'
        frame_callbacks.text = FRAME_CALLBACKS
        frame.nodeX, frame.nodeY = 150, -450
        output = node.create(outTOP, 'OUT_PRISMA')
        output.inputConnectors[0].connect(frame)
        output.nodeX, output.nodeY = 360, -450
        server.par.active.expr = 'parent().par.Active'
    except Exception:
        node.destroy()
        raise
    return node


if __name__ == '__main__' or 'me' in globals():
    # Il Textport può trovarsi nella radice di sistema. Usare il network del progetto.
    component = install(op('/project1'))
    print(component.path + ' · pagina Prisma → Copia codice')
