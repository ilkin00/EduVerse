"""Sandbox servisine (docker 'internal' ağındaki eduverse-sandbox) HTTP istemcisi. Yalnızca standart kütüphane."""
import json
import os
import threading
import urllib.error
import urllib.request


class SandboxError(Exception):
    def __init__(self, msg: str, status: int = 503):
        super().__init__(msg)
        self.status = status


_GATE = threading.BoundedSemaphore(int(os.environ.get('SANDBOX_BACKEND_CONCURRENCY', '6')))


def _url() -> str:
    return os.environ.get('SANDBOX_URL', 'http://sandbox:8080').rstrip('/')


def _call(path: str, body=None, timeout: float = 40.0) -> dict:
    headers = {'Content-Type': 'application/json'}
    key = os.environ.get('SANDBOX_KEY', '')
    if key:
        headers['X-Sandbox-Key'] = key
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(_url() + path, data=data, headers=headers, method='POST' if body is not None else 'GET')
    if not _GATE.acquire(timeout=20):
        raise SandboxError('Kod çalıştırma servisi şu an meşgul, birazdan tekrar dene')
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        try:
            msg = json.loads(e.read()).get('error', '')
        except Exception:
            msg = ''
        if e.code == 503:
            raise SandboxError('Kod çalıştırma servisi şu an meşgul, birazdan tekrar dene')
        raise SandboxError(f'Sandbox hatası ({e.code}) {msg}', 502)
    except (urllib.error.URLError, OSError, ValueError):
        raise SandboxError('Kod çalıştırma servisi kullanılamıyor')
    finally:
        _GATE.release()


def run(language: str, code: str, stdin: str = '', timeout: float = 5.0) -> dict:
    return _call('/run', dict(language=language, code=code, stdin=stdin, timeout=timeout))


def batch(language: str, code: str, stdins, timeout: float = 3.0) -> list:
    return _call('/batch', dict(language=language, code=code, tests=[{'stdin': s} for s in stdins], timeout=timeout))['results']


def health() -> dict:
    try:
        return _call('/health', None, timeout=4.0)
    except SandboxError:
        return {'ok': False}
