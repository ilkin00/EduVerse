"""Gönderimleri sandbox'ta çalıştırıp beklenen çıktıyla karşılaştırır."""
from typing import Dict, List

from app.labs.code import sandbox
from app.labs.code.exercises import BY_ID

MAX_SHOW = 400


def norm(s: str) -> str:
    """Satır sonu boşluklarını ve sondaki boş satırları yok say; geri kalan birebir karşılaştırılır."""
    lines = [ln.rstrip() for ln in (s or '').replace('\r\n', '\n').split('\n')]
    while lines and lines[-1] == '':
        lines.pop()
    return '\n'.join(lines)


def _cut(s: str) -> str:
    return s if len(s) <= MAX_SHOW else s[:MAX_SHOW] + '…'


def grade(exercise_id: str, language: str, code: str) -> Dict:
    ex = BY_ID[exercise_id]
    tests = ex['tests']
    runs = sandbox.batch(language, code, [t[0] for t in tests], timeout=3.0)
    results: List[dict] = []
    passed = 0
    total_ms = 0
    verdict = 'accepted'
    first_fail = None
    for i, ((stdin, expected), r) in enumerate(zip(tests, runs)):
        visible = i < ex['visible']
        total_ms += r.get('time_ms') or 0
        st = r['status']
        if st == 'ok':
            ok = norm(r['stdout']) == norm(expected)
            status = 'pass' if ok else 'fail'
        elif st == 'timeout':
            status, ok = 'timeout', False
        elif st == 'skipped':
            status, ok = 'timeout', False
        elif st == 'output_limit':
            status, ok = 'output_limit', False
        else:
            status, ok = 'error', False
        if ok:
            passed += 1
        elif first_fail is None:
            first_fail = status
        item = dict(index=i + 1, visible=visible, status=status, time_ms=r.get('time_ms'))
        if visible:
            item.update(input=_cut(stdin), expected=_cut(expected), actual=_cut(r.get('stdout', '')))
        if status == 'error' and (visible or i == 0 or first_fail == 'error'):
            item['stderr'] = _cut(r.get('stderr', ''))[-MAX_SHOW:]
        results.append(item)
    if passed != len(tests):
        verdict = {'fail': 'wrong_answer', 'timeout': 'time_limit', 'error': 'runtime_error', 'output_limit': 'output_limit'}.get(first_fail, 'wrong_answer')
    return dict(verdict=verdict, passed=passed, total=len(tests), time_ms=total_ms, results=results)
