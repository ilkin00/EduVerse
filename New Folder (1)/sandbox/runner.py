#!/usr/bin/env python3
"""EduVerse kod çalıştırma sandbox'ı (yalnızca standart kütüphane).

Konteyner içinde root olarak çalışır; her çalıştırma için benzersiz, yetkisiz bir uid'e düşürür,
kaynak limitleri (CPU, bellek, süreç, dosya boyutu) uygular, çıktıyı dosyaya yönlendirip keser.
Ağ erişimi YOKTUR (docker 'internal' ağı) ve gizli bilgi yoktur. Dış dünyaya yalnızca backend ulaşır.

  GET  /health
  POST /run    {language, code, stdin?, timeout?}
  POST /batch  {language, code, tests:[{stdin}], timeout?}
"""
import hmac
import json
import os
import resource
import shutil
import signal
import subprocess
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

KEY = os.environ.get('SANDBOX_KEY', '')
PORT = int(os.environ.get('PORT', '8080'))
WORK = os.environ.get('WORK_DIR', '/work')
MAX_CONCURRENT = int(os.environ.get('MAX_CONCURRENT', '3'))
MAX_CODE = 40_000
MAX_STDIN = 64_000
MAX_OUT = 64_000                 # her akıştan en çok bu kadar bayt döner
MAX_TESTS = 30
TOTAL_BUDGET_S = 25.0            # /batch toplam süre sınırı
IS_ROOT = os.geteuid() == 0

LANGS = {
    'python': dict(file='main.py', cmd=['python3', '-I', '-B', 'main.py'], nproc=32, as_mb=256),
    'javascript': dict(file='main.js', cmd=['node', '--max-old-space-size=96', 'main.js'], nproc=64, as_mb=0),
}

_sem = threading.BoundedSemaphore(MAX_CONCURRENT)
_uid_lock = threading.Lock()
_uid_counter = 0


def _next_uid() -> int:
    global _uid_counter
    with _uid_lock:
        _uid_counter = (_uid_counter + 1) % 5000
        return 20000 + _uid_counter


def _limits(cpu_s: int, nproc: int, as_mb: int, uid: int, gid: int):
    def fn():
        os.setsid()
        resource.setrlimit(resource.RLIMIT_CPU, (cpu_s, cpu_s + 1))
        resource.setrlimit(resource.RLIMIT_FSIZE, (1 << 20, 1 << 20))
        resource.setrlimit(resource.RLIMIT_NOFILE, (64, 64))
        resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
        if as_mb:
            resource.setrlimit(resource.RLIMIT_AS, (as_mb << 20, as_mb << 20))
        if IS_ROOT:
            resource.setrlimit(resource.RLIMIT_NPROC, (nproc, nproc))
            os.setgroups([])
            os.setgid(gid)
            os.setuid(uid)             # bundan sonra root'a dönüş yok
    return fn


def _kill_group(proc: subprocess.Popen):
    try:
        os.killpg(proc.pid, signal.SIGKILL)
    except Exception:
        try:
            proc.kill()
        except Exception:
            pass


def _read_cut(path: str):
    try:
        size = os.path.getsize(path)
        with open(path, 'rb') as f:
            data = f.read(MAX_OUT)
        return data.decode('utf-8', 'replace'), size > MAX_OUT
    except Exception:
        return '', False


def _prepare(language: str, code: str):
    spec = LANGS[language]
    os.makedirs(WORK, exist_ok=True)
    os.chmod(WORK, 0o711)                      # çocuk uid'ler içinden geçebilsin ama listeleyemesin
    uid = _next_uid() if IS_ROOT else os.getuid()
    run_dir = os.path.join(WORK, 'r_%d_%d' % (uid, int(time.time() * 1000) % 10_000_000))
    os.makedirs(run_dir, mode=0o700)
    io_dir = run_dir + '_io'                   # çıktı/girdi dosyaları: yalnızca root
    os.makedirs(io_dir, mode=0o700)
    with open(os.path.join(run_dir, spec['file']), 'w', encoding='utf-8') as f:
        f.write(code)
    if IS_ROOT:
        for p in (run_dir, os.path.join(run_dir, spec['file'])):
            os.chown(p, uid, uid)
        os.chmod(run_dir, 0o700)
    return spec, uid, run_dir, io_dir


def _cleanup(*paths):
    for p in paths:
        shutil.rmtree(p, ignore_errors=True)


def _exec_one(spec, uid, run_dir, io_dir, stdin_text: str, timeout: float) -> dict:
    out_p, err_p, in_p = (os.path.join(io_dir, n) for n in ('out', 'err', 'in'))
    with open(in_p, 'w', encoding='utf-8') as f:
        f.write(stdin_text or '')
    fin, fout, ferr = open(in_p, 'rb'), open(out_p, 'wb'), open(err_p, 'wb')
    env = {'PATH': '/usr/local/bin:/usr/bin:/bin', 'HOME': run_dir, 'LANG': 'C.UTF-8', 'PYTHONIOENCODING': 'utf-8', 'PYTHONHASHSEED': '0'}
    cpu_s = max(1, int(timeout) + 1)
    t0 = time.monotonic()
    status = 'ok'
    try:
        proc = subprocess.Popen(spec['cmd'], cwd=run_dir, env=env, stdin=fin, stdout=fout, stderr=ferr, close_fds=True,
                                preexec_fn=_limits(cpu_s, spec['nproc'], spec['as_mb'], uid, uid))
    except Exception as e:
        fin.close(); fout.close(); ferr.close()
        return dict(status='internal_error', exit_code=None, stdout='', stderr=str(e)[:200], time_ms=0, truncated=False)
    try:
        proc.wait(timeout=timeout)
    except subprocess.TimeoutExpired:
        status = 'timeout'
        _kill_group(proc)
        proc.wait()
    finally:
        _kill_group(proc)                       # artakalan çocuk süreçleri de temizle
        fin.close(); fout.close(); ferr.close()
    ms = int((time.monotonic() - t0) * 1000)
    rc = proc.returncode
    out, cut1 = _read_cut(out_p)
    err, cut2 = _read_cut(err_p)
    if status == 'ok':
        if rc is not None and rc < 0:
            sig = -rc
            status = 'timeout' if sig == signal.SIGXCPU or (sig == signal.SIGKILL and ms >= timeout * 1000) else 'killed'
        elif rc != 0:
            status = 'runtime_error'
    if status in ('ok', 'runtime_error', 'killed') and (cut1 or cut2):
        status = 'output_limit'
    return dict(status=status, exit_code=rc, stdout=out, stderr=err[-4000:], time_ms=ms, truncated=bool(cut1 or cut2))


def _clamp_timeout(v) -> float:
    try:
        v = float(v)
    except (TypeError, ValueError):
        v = 5.0
    return max(0.5, min(v, 10.0))


def _validate(body: dict):
    lang = body.get('language')
    code = body.get('code')
    if lang not in LANGS:
        return 'unsupported language'
    if not isinstance(code, str) or not code.strip():
        return 'code is empty'
    if len(code) > MAX_CODE:
        return 'code too large'
    return None


def handle_run(body: dict):
    err = _validate(body)
    if err:
        return 400, {'error': err}
    stdin = body.get('stdin') or ''
    if not isinstance(stdin, str) or len(stdin) > MAX_STDIN:
        return 400, {'error': 'stdin too large'}
    if not _sem.acquire(timeout=15):
        return 503, {'error': 'sandbox busy'}
    spec = uid = run_dir = io_dir = None
    try:
        spec, uid, run_dir, io_dir = _prepare(body['language'], body['code'])
        return 200, _exec_one(spec, uid, run_dir, io_dir, stdin, _clamp_timeout(body.get('timeout')))
    finally:
        _sem.release()
        if run_dir:
            _cleanup(run_dir, io_dir)


def handle_batch(body: dict):
    err = _validate(body)
    if err:
        return 400, {'error': err}
    tests = body.get('tests')
    if not isinstance(tests, list) or not tests or len(tests) > MAX_TESTS:
        return 400, {'error': 'tests must be a list of 1..%d items' % MAX_TESTS}
    for t in tests:
        if not isinstance(t, dict) or not isinstance(t.get('stdin', ''), str) or len(t.get('stdin', '')) > MAX_STDIN:
            return 400, {'error': 'bad test'}
    timeout = _clamp_timeout(body.get('timeout'))
    if not _sem.acquire(timeout=15):
        return 503, {'error': 'sandbox busy'}
    run_dir = io_dir = None
    try:
        spec, uid, run_dir, io_dir = _prepare(body['language'], body['code'])
        started = time.monotonic()
        results = []
        for t in tests:
            if time.monotonic() - started > TOTAL_BUDGET_S:
                results.append(dict(status='skipped', exit_code=None, stdout='', stderr='', time_ms=0, truncated=False))
                continue
            results.append(_exec_one(spec, uid, run_dir, io_dir, t.get('stdin', ''), timeout))
        return 200, {'results': results}
    finally:
        _sem.release()
        if run_dir:
            _cleanup(run_dir, io_dir)


class H(BaseHTTPRequestHandler):
    server_version = 'sandbox'
    protocol_version = 'HTTP/1.1'

    def log_message(self, *a):
        pass

    def _send(self, code: int, obj: dict):
        data = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _authed(self) -> bool:
        if not KEY:
            return True
        return hmac.compare_digest(self.headers.get('X-Sandbox-Key', ''), KEY)

    def do_GET(self):
        if self.path == '/health':
            return self._send(200, {'ok': True, 'languages': sorted(LANGS), 'root': IS_ROOT, 'max_concurrent': MAX_CONCURRENT})
        self._send(404, {'error': 'not found'})

    def do_POST(self):
        if not self._authed():
            return self._send(401, {'error': 'unauthorized'})
        try:
            n = int(self.headers.get('Content-Length', '0'))
        except ValueError:
            n = 0
        if n <= 0 or n > 400_000:
            return self._send(413, {'error': 'bad size'})
        try:
            body = json.loads(self.rfile.read(n))
            if not isinstance(body, dict):
                raise ValueError
        except Exception:
            return self._send(400, {'error': 'bad json'})
        fn = {'/run': handle_run, '/batch': handle_batch}.get(self.path)
        if not fn:
            return self._send(404, {'error': 'not found'})
        try:
            code, obj = fn(body)
        except Exception as e:           # sunucu asla düşmesin
            code, obj = 500, {'error': 'internal: %s' % type(e).__name__}
        self._send(code, obj)


def main():
    os.makedirs(WORK, exist_ok=True)
    os.chmod(WORK, 0o711)                # başkalarının dizinlerini listeleyemesinler
    if not KEY:
        print('WARNING: SANDBOX_KEY is empty; relying on network isolation only', flush=True)
    srv = ThreadingHTTPServer(('0.0.0.0', PORT), H)
    srv.daemon_threads = True
    print('sandbox listening on :%d (root=%s)' % (PORT, IS_ROOT), flush=True)
    srv.serve_forever()


if __name__ == '__main__':
    main()
