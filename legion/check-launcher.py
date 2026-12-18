"""Run with Python on Windows. Test a copy using a private port, no actual GPU service."""
import concurrent.futures
import http.server
import json
import os
from pathlib import Path
import socketserver
import subprocess
import sys
import tempfile
import threading
import time
import venv

LAUNCHER = Path(__file__).with_name('Avvia-Prisma-RTX.cmd')
ENGINE = """import json, os, pathlib
p = pathlib.Path('runs.txt')
n = int(p.read_text()) if p.exists() else 0
p.write_text(str(n+1))
codes = json.loads(os.environ['TEST_CODES'])
os._exit(codes[min(n,len(codes)-1)])
"""


def check(root, name, codes, expected, reply='absent'):
    folder = root / name
    folder.mkdir()
    if (folder / '../../../local/bultra-env/Scripts/python.exe').resolve().is_file():
        raise RuntimeError('Test folder would select a non-test runtime')
    count = folder / 'runs.txt'
    log = folder / 'out.txt'
    calls = []

    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            calls.append((self.path, self.headers.get('Origin')))
            ready = reply == 'ready' or reply == 'takeover' and count.exists()
            self.send_response(200 if ready or reply == 'foreign' else 403)
            self.end_headers()
            self.wfile.write(b'{"gpu":"test","version":2}' if ready else b'{"ok":true}')

        def log_message(self, *args):
            pass

    with socketserver.TCPServer(('127.0.0.1', 0), Handler) as server:
        port = server.server_address[1]
        threading.Thread(target=server.serve_forever, daemon=True).start()
        src = LAUNCHER.read_text('ascii').replace('127.0.0.1:8247', '127.0.0.1:'+str(port))
        if reply == 'missing':
            src = src.replace('System32\\curl.exe', 'System32\\missing-prisma-curl.exe')
        # Feed the deliberate stop and last pause without touching the desktop.
        src = src.replace('\npause\n', '\npause <nul\n')
        (folder / 'start.cmd').write_text(src, encoding='ascii', newline='\n' if name == 'lf' else '\r\n')
        (folder / 'engine.py').write_text(ENGINE, encoding='ascii')
        startup = subprocess.STARTUPINFO()
        startup.dwFlags |= subprocess.STARTF_USESHOWWINDOW
        startup.wShowWindow = subprocess.SW_HIDE
        env = dict(os.environ, PRISMA_RUNTIME=str(folder), TEST_CODES=json.dumps(codes))
        for sub in ['fluoddity-src/.git', 'optix-dev/.git', 'bultra-env/Lib/site-packages/cupy']:
            (folder / sub).mkdir(parents=True)
        for file in ['fluoddity-src/sim.py', 'optix-dev/include/optix.h']:
            (folder / file).parent.mkdir(exist_ok=True)
            (folder / file).touch()
        venv.EnvBuilder(with_pip=False).create(folder / 'bultra-env')
        stop = name == 'ctrl-c'
        if stop:
            (folder/'answer.txt').write_text('N\n')
        started = time.monotonic()
        try:
            result = subprocess.run([os.environ['COMSPEC'], '/d', '/c', 'start.cmd >out.txt 2>&1'+(' <answer.txt' if stop else '')],
                cwd=folder, env=env, creationflags=subprocess.CREATE_NEW_CONSOLE,
                startupinfo=startup, timeout=40)
        finally:
            server.shutdown()
        seconds = time.monotonic()-started
    text = log.read_text('ascii', errors='replace')
    launches = int(count.read_text()) if count.exists() else 0
    assert launches == expected, (name, launches, text)
    assert result.returncode == int(expected == 6), (name, result.returncode, text)
    assert all(c == ('/health', 'https://frangiacorta.github.io') for c in calls)
    if reply != 'missing':
        assert len(calls) == expected + int(reply in ('ready','takeover')), (name, calls, text)
    failures = sum(codes[min(i,len(codes)-1)] not in (0,-1073741510) for i in range(expected))
    assert text.count('interrotto, codice') == failures, (name, text)
    for line in text.splitlines():
        if 'interrotto, codice' in line:
            time.strptime(line[1:9].strip(), '%H:%M:%S')
    for code in codes:
        if code not in (0,-1073741510) and expected:
            assert f'codice {code}.' in text, (name, text)
    assert text.count('Nuovo tentativo') == min(failures,5), (name, text)
    assert seconds >= min(failures,5)*2, (name, seconds, text)
    print(name, launches, round(seconds,1), 's', flush=True)


if __name__ == '__main__':
    if sys.platform != 'win32':
        raise SystemExit('Run on Windows 10/11 with curl.exe')
    cases = [('clean',[0],1), ('ctrl-c',[-1073741510],1), ('python',[1,1,0],3), ('abort',[3,0],2),
             ('native',[-1073741819,0],2), ('lf',[-1073740791,0],2),
             ('killed',[-1,0],2), ('limit',[-1073741819],6),
             ('duplicate',[0],0,'ready'), ('takeover',[1],1,'takeover'),
             ('other',[0],1,'foreign'), ('no-curl',[1,0],2,'missing')]
    with tempfile.TemporaryDirectory(prefix='Prisma RTX ') as tmp:
        with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
            jobs = [pool.submit(check,Path(tmp),*case) for case in cases]
            for job in jobs:
                job.result()
    print('OK', len(cases))
