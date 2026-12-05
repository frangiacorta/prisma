"""Crea in TouchDesigner il controllo XYZ di una luce di Prisma."""

CALLBACKS = '''
def send_position():
    rig = parent()
    bridge = rig.par.Ponte.eval() or rig.parent().op('prisma_bridge')
    driver = bridge.op('bridge') if bridge else None
    if driver is None:
        rig.par.Stato = 'Scegli il componente Prisma'
        return
    link = driver.module
    if link.peer is None or link.context is None:
        rig.par.Stato = 'Collega Prisma al componente'
        return
    wanted = int(rig.par.Luceid)
    prefixes = [key[:-2] for key, bounds in link.ranges.items()
                if key.startswith('lights.') and key.endswith('.id') and bounds == (wanted, wanted)]
    if len(prefixes) != 1 or any(prefixes[0] + axis not in link.ranges for axis in 'xyz'):
        rig.par.Stato = 'ID luce assente nel progetto collegato'
        return
    xyz = rig.op('OUT_XYZ')
    xyz.cook(force=True)
    values = {prefixes[0] + axis: round(float(xyz[axis][0]), 5) for axis in 'xyz'}
    link.send_values(values)
    rig.par.Stato = 'Coordinate inviate alla luce ' + str(int(rig.par.Luceid))

def onPulse(par):
    if par.name == 'Invia':
        send_position()

def onValueChange(par, prev):
    if parent().par.Live.eval():
        send_position()
'''


def install(network):
    name = 'luce_radente'
    if network.op(name) is not None:
        raise ValueError('Esiste già luce_radente in questo network.')
    node = network.create(baseCOMP, name)
    try:
        controls = node.appendCustomPage('Luce')
        controls.appendOP('Ponte', label='Componente Prisma')
        lamp = controls.appendInt('Luceid', label='ID luce')[0]
        lamp.default = lamp.val = 1
        lamp.min, lamp.normMin, lamp.normMax = 1, 1, 8
        lamp.clampMin = True
        for key, label, default, low, high in [
                ('Azimut', 'Azimut (°)', -45, -180, 180),
                ('Raggio', 'Raggio orbita', 2.8, 0, 5),
                ('Altezza', 'Altezza', 1.15, -5, 5)]:
            p = controls.appendFloat(key, label=label)[0]
            p.default = p.val = default
            p.min, p.max, p.normMin, p.normMax = low, high, low, high
            p.clampMin = p.clampMax = key != 'Azimut'
        controls.appendPulse('Invia', label='Applica posizione')
        controls.appendToggle('Live', label='Invia variazioni')
        status = controls.appendStr('Stato', label='Esito')[0]
        status.val = 'Pronto'
        status.enable = False

        coordinates = node.create(constantCHOP, 'orbita')
        coordinates.seq.const.numBlocks = 3
        for i, (axis, expression) in enumerate([
                ('x', 'parent().par.Raggio * math.sin(math.radians(parent().par.Azimut))'),
                ('y', 'parent().par.Altezza'),
                ('z', 'parent().par.Raggio * math.cos(math.radians(parent().par.Azimut))')]):
            getattr(coordinates.par, 'const' + str(i) + 'name').val = axis
            getattr(coordinates.par, 'const' + str(i) + 'value').expr = expression

        output = node.create(outCHOP, 'OUT_XYZ')
        output.inputConnectors[0].connect(coordinates)
        coordinates.nodeX, coordinates.nodeY = 0, 0
        output.nodeX, output.nodeY = 180, 0
        watch = node.create(parameterexecuteDAT, 'controlli')
        watch.par.active = False
        watch.par.op = '..'
        watch.par.pars = 'Invia Live Azimut Raggio Altezza Luceid Ponte'
        watch.par.custom, watch.par.builtin = True, False
        watch.par.onpulse = watch.par.valuechange = True
        watch.par.language = 'python'
        watch.text = CALLBACKS
        watch.nodeX, watch.nodeY = 0, -180
        watch.par.active = True
        node.nodeX, node.nodeY = 600, -330
    except Exception:
        node.destroy()
        raise
    return node
