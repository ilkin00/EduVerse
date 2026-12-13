"""Programlama Laboratuvarı API'si (/labs/programming/...). Kod, ayrı 'sandbox' konteynerinde çalışır."""
import threading
import time
from collections import defaultdict, deque
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import case, func
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.labs.code import grader, sandbox
from app.labs.code.exercises import BY_ID, EXERCISES
from app.labs.code.languages import LANGUAGES
from app.models.lab import LabSubmission
from app.models.user import User
from app.schemas.lab import CodeRunRequest, CodeSubmitRequest

KEEP_PER_EXERCISE = 20          # kullanıcı başına egzersiz başına saklanan son gönderim sayısı
_RATE = {'run': (20, 60.0), 'submit': (10, 60.0)}        # (istek, saniye) — worker başına
_hits = defaultdict(lambda: defaultdict(deque))
_hits_lock = threading.Lock()


def _throttle(kind: str, user_id: int):
    limit, window = _RATE[kind]
    now = time.monotonic()
    with _hits_lock:
        q = _hits[kind][user_id]
        while q and now - q[0] > window:
            q.popleft()
        if len(q) >= limit:
            raise HTTPException(429, f"Çok hızlı istek: dakikada en fazla {limit} {'çalıştırma' if kind == 'run' else 'gönderim'}")
        q.append(now)


def _lang(lang: str) -> str:
    return lang if lang in ("tr", "en", "ru") else "en"


def _sandbox(fn, *a, **kw):
    try:
        return fn(*a, **kw)
    except sandbox.SandboxError as e:
        raise HTTPException(e.status, str(e))


def _pick(d: dict, lang: str):
    return d.get(lang) or d.get('en')


def _summary(e: dict, lang: str, stat: Optional[dict] = None) -> dict:
    d = dict(id=e['id'], level=e['level'], topic=e['topic'], title=_pick(e['title'], lang), tests=len(e['tests']))
    if stat is not None:
        d.update(solved=stat['solved'], attempts=stat['attempts'], best=stat['best'])
    return d


def _stats(db: Session, user: User) -> dict:
    rows = db.query(LabSubmission.exercise_id, func.count(LabSubmission.id), func.max(LabSubmission.passed),
                    func.max(case((LabSubmission.verdict == 'accepted', 1), else_=0))) \
        .filter(LabSubmission.user_id == user.id).group_by(LabSubmission.exercise_id).all()
    return {ex: dict(attempts=int(n), best=int(best or 0), solved=bool(acc)) for ex, n, best, acc in rows}


def build_router(access) -> APIRouter:
    r = APIRouter(prefix="/programming")

    @r.get("/meta")
    def meta(user: User = Depends(access)):
        h = sandbox.health()
        return dict(
            languages=list(LANGUAGES.values()),
            sandbox=dict(available=bool(h.get('ok')), languages=h.get('languages', []), max_concurrent=h.get('max_concurrent')),
            limits=dict(code_chars=20000, stdin_chars=8000, run_timeout_s=5, test_timeout_s=3, output_chars=64000,
                        runs_per_minute=_RATE['run'][0], submits_per_minute=_RATE['submit'][0], memory_mb_python=256, network=False),
            exercises=len(EXERCISES),
        )

    @r.get("/exercises")
    def exercises(lang: str = "tr", topic: Optional[str] = None, level: Optional[int] = Query(None, ge=1, le=5),
                  db: Session = Depends(get_db), user: User = Depends(access)):
        lang = _lang(lang)
        st = _stats(db, user)
        items = [e for e in EXERCISES if (not topic or e['topic'] == topic) and (not level or e['level'] == level)]
        blank = dict(solved=False, attempts=0, best=0)
        return dict(exercises=[_summary(e, lang, st.get(e['id'], blank)) for e in items],
                    topics=sorted({e['topic'] for e in EXERCISES}), solved=sum(1 for e in EXERCISES if st.get(e['id'], blank)['solved']), total=len(EXERCISES))

    @r.get("/exercises/{eid}")
    def exercise(eid: str, lang: str = "tr", db: Session = Depends(get_db), user: User = Depends(access)):
        e = BY_ID.get(eid)
        if not e:
            raise HTTPException(404, "Egzersiz bulunamadı")
        lang = _lang(lang)
        st = _stats(db, user).get(eid, dict(solved=False, attempts=0, best=0))
        d = _summary(e, lang, st)
        d.update(statement=_pick(e['statement'], lang), hint=_pick(e['hint'], lang),
                 examples=[dict(input=a, output=b) for a, b in e['tests'][:e['visible']]],
                 starters={k: v['template'] for k, v in LANGUAGES.items()})
        last = db.query(LabSubmission).filter(LabSubmission.user_id == user.id, LabSubmission.exercise_id == eid) \
            .order_by(LabSubmission.id.desc()).first()
        d['last_submission'] = dict(id=last.id, language=last.language, code=last.code, verdict=last.verdict) if last else None
        return d

    @r.post("/run")
    def run(body: CodeRunRequest, user: User = Depends(access)):
        _throttle('run', user.id)
        res = _sandbox(sandbox.run, body.language, body.code, body.stdin, body.timeout)
        return {k: res.get(k) for k in ('status', 'exit_code', 'stdout', 'stderr', 'time_ms', 'truncated')}

    @r.post("/exercises/{eid}/submit")
    def submit(eid: str, body: CodeSubmitRequest, db: Session = Depends(get_db), user: User = Depends(access)):
        if eid not in BY_ID:
            raise HTTPException(404, "Egzersiz bulunamadı")
        _throttle('submit', user.id)
        res = _sandbox(grader.grade, eid, body.language, body.code)
        sub = LabSubmission(user_id=user.id, exercise_id=eid, language=body.language, code=body.code,
                            verdict=res['verdict'], passed=res['passed'], total=res['total'], time_ms=res['time_ms'])
        db.add(sub)
        db.commit()
        # eski gönderimleri buda
        old = db.query(LabSubmission.id).filter(LabSubmission.user_id == user.id, LabSubmission.exercise_id == eid) \
            .order_by(LabSubmission.id.desc()).offset(KEEP_PER_EXERCISE).all()
        if old:
            db.query(LabSubmission).filter(LabSubmission.id.in_([o[0] for o in old])).delete(synchronize_session=False)
            db.commit()
        res['submission_id'] = sub.id
        return res

    @r.get("/submissions")
    def submissions(exercise_id: Optional[str] = None, limit: int = Query(30, ge=1, le=100), offset: int = Query(0, ge=0),
                    db: Session = Depends(get_db), user: User = Depends(access)):
        q = db.query(LabSubmission).filter(LabSubmission.user_id == user.id)
        if exercise_id:
            q = q.filter(LabSubmission.exercise_id == exercise_id)
        total = q.count()
        rows = q.order_by(LabSubmission.id.desc()).offset(offset).limit(limit).all()
        return dict(total=total, submissions=[dict(id=s.id, exercise_id=s.exercise_id, language=s.language, verdict=s.verdict, passed=s.passed,
                                                   total=s.total, time_ms=s.time_ms, created_at=s.created_at) for s in rows])

    @r.get("/submissions/{sid}")
    def submission(sid: int, db: Session = Depends(get_db), user: User = Depends(access)):
        s = db.query(LabSubmission).filter(LabSubmission.id == sid, LabSubmission.user_id == user.id).first()
        if not s:
            raise HTTPException(404, "Gönderim bulunamadı")
        return dict(id=s.id, exercise_id=s.exercise_id, language=s.language, code=s.code, verdict=s.verdict, passed=s.passed,
                    total=s.total, time_ms=s.time_ms, created_at=s.created_at)

    @r.get("/progress")
    def progress(db: Session = Depends(get_db), user: User = Depends(access)):
        st = _stats(db, user)
        by_level = {}
        for e in EXERCISES:
            b = by_level.setdefault(e['level'], dict(level=e['level'], total=0, solved=0))
            b['total'] += 1
            b['solved'] += 1 if st.get(e['id'], {}).get('solved') else 0
        solved = sum(1 for v in st.values() if v['solved'])
        langs = dict(db.query(LabSubmission.language, func.count(LabSubmission.id)).filter(LabSubmission.user_id == user.id,
                     LabSubmission.verdict == 'accepted').group_by(LabSubmission.language).all())
        return dict(solved=solved, total=len(EXERCISES), attempted=len(st), by_level=sorted(by_level.values(), key=lambda x: x['level']),
                    accepted_by_language=langs, solved_ids=[k for k, v in st.items() if v['solved']])

    return r
