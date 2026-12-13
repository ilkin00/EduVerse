"""Programlama lab testleri (FastAPI/DB gerekmez). Sandbox runner'ı yerelde doğrudan çağırır.
Çalıştır:  python tests/test_code_lab.py   (repo kökünden: sandbox/ klasörü gerekir)"""
import os
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..'))
for cand in (os.path.join(HERE, '..', '..', 'sandbox'), os.path.join(HERE, '..', 'sandbox')):
    if os.path.exists(os.path.join(cand, 'runner.py')):
        sys.path.insert(0, cand)
os.environ.setdefault('WORK_DIR', tempfile.mkdtemp(prefix='sbx_'))
os.environ.setdefault('SANDBOX_KEY', '')

import runner                                      # noqa: E402
from app.labs.code import grader, sandbox          # noqa: E402
from app.labs.code.exercises import EXERCISES      # noqa: E402
from tests.code_refs import JS, PY                 # noqa: E402


class _Local:                                      # sandbox istemcisini yerel runner'a yönlendir
    @staticmethod
    def batch(language, code, stdins, timeout=3.0):
        code_, obj = runner.handle_batch(dict(language=language, code=code, tests=[{'stdin': s} for s in stdins], timeout=timeout))
        assert code_ == 200, obj
        return obj['results']


grader.sandbox = _Local


def test_exercise_data_shape():
    ids = [e['id'] for e in EXERCISES]
    assert len(ids) == len(set(ids)) >= 20
    for e in EXERCISES:
        assert set(e['title']) == set(e['statement']) == set(e['hint']) == {'tr', 'en', 'ru'}
        assert len(e['tests']) > e['visible'] >= 1 or len(e['tests']) == 1
        for a, b in e['tests']:
            assert b.endswith('\n')


def test_reference_solutions_pass_both_languages():
    for e in EXERCISES:
        for lang, table in (('python', PY), ('javascript', JS)):
            r = grader.grade(e['id'], lang, table[e['id']])
            assert r['verdict'] == 'accepted', (e['id'], lang, r)


def test_wrong_and_failing_verdicts():
    r = grader.grade('sum_two', 'python', 'print(0)')
    assert r['verdict'] == 'wrong_answer' and r['passed'] < r['total']
    assert all('actual' in x for x in r['results'] if x['visible']) and all('expected' not in x for x in r['results'] if not x['visible'])
    r = grader.grade('sum_two', 'python', 'raise SystemExit(2)')
    assert r['verdict'] == 'runtime_error'
    r = grader.grade('sum_two', 'python', 'while True: pass')
    assert r['verdict'] == 'time_limit'
    r = grader.grade('sum_two', 'python', 'while True: print("x"*500)')
    assert r['verdict'] in ('output_limit', 'time_limit')
    assert grader.norm('a  \n b\n\n\n') == 'a\n b'


def test_sandbox_isolation():
    code = 'import os,sys\nprint(os.getuid())\ntry:\n    print(os.listdir("/work"))\nexcept Exception as e: print("noaccess")\ntry:\n    open("/proc/1/environ").read(); print("LEAK")\nexcept Exception: print("blocked")'
    c, r = runner.handle_run(dict(language='python', code=code))
    assert c == 200 and r['status'] == 'ok'
    if runner.IS_ROOT:
        assert int(r['stdout'].split()[0]) >= 20000 and 'LEAK' not in r['stdout']
    c, r = runner.handle_run(dict(language='python', code='x=[0]*10**9'))
    assert r['status'] != 'ok'
    c, r = runner.handle_run(dict(language='javascript', code='while(true){}', timeout=1))
    assert r['status'] == 'timeout'
    c, r = runner.handle_run(dict(language='ruby', code='puts 1'))
    assert c == 400
    c, r = runner.handle_run(dict(language='python', code='print(1)', stdin='x' * 70000))
    assert c == 400


def test_workdir_cleaned():
    runner.handle_run(dict(language='python', code='open("junk.txt","w").write("x")'))
    assert os.listdir(runner.WORK) == []


if __name__ == '__main__':
    fails = 0
    for name, fn in sorted(globals().items()):
        if name.startswith('test_') and callable(fn):
            try:
                fn(); print('ok  ', name)
            except Exception as ex:
                fails += 1; print('FAIL', name, '->', repr(ex)[:600])
    sys.exit(1 if fails else 0)
