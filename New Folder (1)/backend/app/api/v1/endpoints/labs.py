"""Lab Mağazası + Kimya Laboratuvarı API'si.

  /labs                           mağaza kataloğu          /labs/chemistry/...   kimya lab uçları (kurulum gerekir)
  /labs/{slug}/install            kur / kaldır             /labs/{slug}/experiments   kayıtlı deneyler
"""
import json
import logging
import threading
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.v1.endpoints.auth import get_current_user
from app.api.v1.endpoints.lab_code import build_router
from app.core.database import get_db
from app.core.plans import PLANS
from app.labs import registry
from app.labs.chem import data as chem_data
from app.labs.chem import substances as chem_sub
from app.labs.chem import experiments as chem_exp
from app.labs.chem import indicators as chem_ind
from app.labs.chem.calc import CalcError, dilution, mass_info, prepare_solution, stoichiometry
from app.labs.chem.elements import BY_SYMBOL, ELEMENTS
from app.labs.chem.engine import MixError, mix as chem_mix
from app.labs.chem.formula import FormulaError, balance, equation_text
from app.labs.chem.solver import SolverError
from app.labs.chem.titration import TitrationError, titrate
from app.models.lab import LabExperiment, UserLab
from app.models.user import User
from app.schemas.lab import (BalanceRequest, DilutionRequest, ExperimentSave, ExperimentUpdate, FormulaRequest, MixRequest,
                             SolutionPrepRequest, StoichRequest, TitrationRequest)
from app.services.billing import effective_tier

log = logging.getLogger(__name__)
router = APIRouter()
chem = APIRouter(prefix="/chemistry")

MAX_SAVED_EXPERIMENTS = 100
MAX_PAYLOAD_BYTES = 100_000
_CPU = threading.BoundedSemaphore(4)       # aynı anda en fazla 4 ağır hesap


def _lang(lang: str) -> str:
    return lang if lang in ("tr", "en", "ru") else "en"


def _plan_ok(user: User, lab: dict) -> bool:
    return PLANS[effective_tier(user)]["rank"] >= PLANS[lab["min_plan"]]["rank"]


def _installed(db: Session, user: User, slug: str) -> Optional[UserLab]:
    return db.query(UserLab).filter(UserLab.user_id == user.id, UserLab.lab_slug == slug).first()


def lab_access(slug: str):
    def dep(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> User:
        lab = registry.get(slug)
        if not lab:
            raise HTTPException(404, "Lab bulunamadı")
        if lab["status"] != "available":
            raise HTTPException(409, "Bu lab henüz yayında değil (yakında)")
        if not _plan_ok(user, lab):
            raise HTTPException(403, f"Bu lab için {PLANS[lab['min_plan']]['name']} ve üzeri plan gerekir")
        if user.role != "admin" and not _installed(db, user, slug):
            raise HTTPException(403, "Lab kurulu değil: önce Lab Mağazası'ndan kur (POST /labs/%s/install)" % slug)
        return user
    return dep


chem_access = lab_access("chemistry")


def _run(fn, *a, **kw):
    """Ağır simülasyonu sınırlı eşzamanlılıkla çalıştırır; bilinen hataları 400'e çevirir."""
    if not _CPU.acquire(timeout=8):
        raise HTTPException(503, "Sunucu yoğun, birazdan tekrar dene")
    try:
        return fn(*a, **kw)
    except (MixError, TitrationError, CalcError, FormulaError, SolverError) as e:
        raise HTTPException(400, str(e))
    except HTTPException:
        raise
    except Exception:
        log.exception("chemistry lab hesabı başarısız")
        raise HTTPException(500, "Simülasyon sırasında beklenmeyen hata")
    finally:
        _CPU.release()


# ================================================================= KİMYA LAB
@chem.get("/meta")
def chem_meta(lang: str = "tr", user: User = Depends(get_current_user)):
    lab = registry.get("chemistry")
    return {
        "lab": registry.localize(lab, _lang(lang)),
        "units": {"concentration": "mol/L", "volume": "mL", "mass": "g", "temperature": "°C", "pressure": "kPa", "enthalpy": "kJ"},
        "model": {
            "engine": "aqueous speciation (mass-action, charge & mass balance, Newton) + solid phases (Ksp) + redox rules",
            "activity": "Davies (I ≤ 0.7 M)", "reference_temperature_c": 25,
            "limits": {"reagents": 12, "volume_ml": 5000, "acid_base_max_molarity": 6.0},
            "not_modelled": ["organic chemistry", "kinetics (except selected rules)", "zehirli gaz üreten karışımlar (Cl₂, NOx, H₂S, SO₂)", "yüksek derişimli/ısıtılmış sistemler"],
        },
        "hazard_labels": {
            "GHS01": "Explosive", "GHS02": "Flammable", "GHS03": "Oxidising", "GHS05": "Corrosive", "GHS06": "Toxic",
            "GHS07": "Harmful / irritant", "GHS08": "Health hazard", "GHS09": "Environmental hazard"},
        "forms": {"solution": "volume_ml + concentration_m", "solid": "mass_g or moles", "liquid": "volume_ml (water)", "gas": "moles (CO2)"},
    }


@chem.get("/elements")
def chem_elements(category: Optional[str] = None, group: Optional[int] = None, period: Optional[int] = None, q: Optional[str] = None,
                  user: User = Depends(chem_access)):
    items = ELEMENTS
    if category: items = [e for e in items if e["category"] == category]
    if group is not None: items = [e for e in items if e["group"] == group]
    if period is not None: items = [e for e in items if e["period"] == period]
    if q:
        ql = q.lower()
        items = [e for e in items if ql in e["symbol"].lower() or ql in e["name_en"].lower() or ql in e["name_tr"].lower()]
    return {"count": len(items), "elements": items}


@chem.get("/elements/{symbol}")
def chem_element(symbol: str, user: User = Depends(chem_access)):
    e = BY_SYMBOL.get(symbol.capitalize())
    if not e:
        raise HTTPException(404, "Element bulunamadı")
    return e


@chem.get("/substances")
def chem_substances(kind: Optional[str] = None, form: Optional[str] = None, q: Optional[str] = None, lang: str = "tr",
                    user: User = Depends(chem_access)):
    lang = _lang(lang)
    items = chem_sub.all_substances()
    if kind: items = [s for s in items if s.kind == kind]
    if form: items = [s for s in items if form in s.forms]
    if q:
        ql = q.lower()
        items = [s for s in items if ql in s.id.lower() or any(ql in n.lower() for n in s.names.values())]
    return {"count": len(items), "substances": [s.public(lang) for s in items]}


@chem.get("/substances/{sid}")
def chem_substance(sid: str, lang: str = "tr", user: User = Depends(chem_access)):
    s = chem_sub.CATALOG.get(sid)
    if not s:
        raise HTTPException(404, "Madde bulunamadı")
    d = s.public(_lang(lang))
    d["components"] = s.comps
    return d


@chem.get("/indicators")
def chem_indicators(user: User = Depends(chem_access)):
    return {"indicators": chem_ind.list_indicators()}


@chem.get("/indicators/{ind}/color")
def chem_indicator_color(ind: str, ph: float = Query(..., ge=0, le=14), user: User = Depends(chem_access)):
    if ind != "universal" and ind not in chem_ind.INDICATORS:
        raise HTTPException(404, "İndikatör bulunamadı")
    return chem_ind.indicator_color(ind, ph)


@chem.get("/flame-tests")
def chem_flame(user: User = Depends(chem_access)):
    return {"flame_tests": chem_ind.flame_tests()}


@chem.get("/constants")
def chem_constants(user: User = Depends(chem_access)):
    """Eğitim amaçlı sabit tabloları: Ksp, asit sabitleri, kompleks sabitleri, elektrot potansiyelleri."""
    ksp = []
    for name, d in chem_data.SOLIDS.items():
        h = d["comps"].get("H^+", 0)
        logk = d["logk"] - 14.0 * (-h) if h < 0 else d["logk"]          # hidroksitlerde [M][OH]^n cinsinden
        ksp.append({"solid": name, "log_ksp": round(logk, 3), "ksp": float(f"{10 ** logk:.3e}"), "basis": "[M][OH]^n" if h < 0 else "ion product",
                    "color": d["color"], "hex": d["hex"]})
    acids = []
    for k in ("HSO4^-", "H3PO4", "H2PO4^-", "HPO4^2-", "HF", "CH3COOH", "H2CO3", "HCO3^-", "H2C2O4", "HC2O4^-", "NH4^+", "HCrO4^-"):
        pass
    acid_defs = [("H3PO4", 2.15), ("H2PO4^-", 7.21), ("HPO4^2-", 12.32), ("HF", 3.17), ("CH3COOH", 4.76), ("H2CO3", 6.35), ("HCO3^-", 10.33),
                 ("H2C2O4", 1.25), ("HC2O4^-", 4.27), ("NH4^+", 9.25), ("HSO4^-", 1.99), ("HCrO4^-", 6.49)]
    acids = [{"acid": a, "pKa": p} for a, p in acid_defs]
    cplx = [{"species": k, "log_beta": round(lk, 2)} for k, (cf, lk) in chem_data.SPECIES.items()
            if any(c in cf for c in ("NH3", "SCN^-", "Cl^-")) or (cf.get("H^+", 0) <= -2)]
    pot = [{"couple": f"{m}{'+' if v['n'] == 1 else str(v['n']) + '+'}/{m}", "E0_V": v["E"]} for m, v in sorted(chem_data.METALS.items(), key=lambda x: x[1]["E"])]
    return {"ksp": ksp, "acid_pKa": acids, "complex_formation": cplx, "standard_potentials": pot,
            "note": "25 °C, I→0; ders kitabı/CRC düzeyinde yaklaşık değerler"}


@chem.get("/curriculum")
def chem_curriculum(lang: str = "tr", user: User = Depends(chem_access)):
    return {"experiments": chem_exp.list_experiments(_lang(lang))}


@chem.get("/curriculum/{eid}")
def chem_curriculum_one(eid: str, lang: str = "tr", user: User = Depends(chem_access)):
    e = chem_exp.EXPERIMENT_BY_ID.get(eid)
    if not e:
        raise HTTPException(404, "Deney bulunamadı")
    return next(x for x in chem_exp.list_experiments(_lang(lang)) if x["id"] == eid)


@chem.post("/mix")
def chem_mix_ep(body: MixRequest, lang: str = "tr", user: User = Depends(chem_access)):
    return _run(chem_mix, [r.model_dump(exclude_none=True) for r in body.reagents], body.temperature_c, body.pressure_kpa, _lang(lang), body.indicator)


@chem.post("/ph")
def chem_ph(body: MixRequest, lang: str = "tr", user: User = Depends(chem_access)):
    r = _run(chem_mix, [x.model_dump(exclude_none=True) for x in body.reagents], body.temperature_c, body.pressure_kpa, _lang(lang), body.indicator or "universal")
    return {"ph": r["ph"], "ionic_strength": r["ionic_strength"], "indicator": r.get("indicator"), "solution": r["solution"], "warnings": r["warnings"]}


@chem.post("/titration")
def chem_titration(body: TitrationRequest, user: User = Depends(chem_access)):
    return _run(titrate, body.analyte.model_dump(), body.titrant.model_dump(), body.indicator, body.points, body.observed_endpoint_ml)


@chem.post("/balance")
def chem_balance(body: BalanceRequest, user: User = Depends(chem_access)):
    bal = _run(balance, body.reactants, body.products)
    return {**bal, "equation": equation_text(list(zip(bal["reactants"], body.reactants)), list(zip(bal["products"], body.products)))}


@chem.post("/molar-mass")
def chem_molar_mass(body: FormulaRequest, user: User = Depends(chem_access)):
    return _run(mass_info, body.formula)


@chem.post("/stoichiometry")
def chem_stoich(body: StoichRequest, user: User = Depends(chem_access)):
    return _run(stoichiometry, body.reactants, body.products, {k: v.model_dump(exclude_none=True) for k, v in body.amounts.items()}, body.actual_yield_g)


@chem.post("/dilution")
def chem_dilution(body: DilutionRequest, user: User = Depends(chem_access)):
    return _run(dilution, body.c1, body.v1, body.c2, body.v2)


@chem.post("/solution-prep")
def chem_prep(body: SolutionPrepRequest, user: User = Depends(chem_access)):
    return _run(prepare_solution, body.formula, body.molarity, body.volume_ml)


router.include_router(chem)
router.include_router(build_router(lab_access("programming")))      # /labs/programming/...


# ================================================================= MAĞAZA
def _store_item(lab: dict, lang: str, user: User, installed: Optional[UserLab], count: int) -> dict:
    d = registry.localize(lab, lang)
    ok = _plan_ok(user, lab)
    d.update(installed=installed is not None, installed_at=installed.installed_at if installed else None,
             can_install=(lab["status"] == "available" and ok), locked_by_plan=not ok, required_plan=PLANS[lab["min_plan"]]["name"],
             installs=count)
    return d


@router.get("")
def store(lang: str = "tr", category: Optional[str] = None, q: Optional[str] = None, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    lang = _lang(lang)
    mine = {u.lab_slug: u for u in db.query(UserLab).filter(UserLab.user_id == user.id).all()}
    counts = dict(db.query(UserLab.lab_slug, func.count(UserLab.id)).group_by(UserLab.lab_slug).all())
    items = registry.LABS
    if category: items = [l for l in items if l["category"] == category]
    if q:
        ql = q.lower()
        items = [l for l in items if ql in l["slug"] or any(ql in v.lower() for v in l["name"].values()) or any(ql in t.lower() for t in l["tags"])]
    return {"labs": [_store_item(l, lang, user, mine.get(l["slug"]), counts.get(l["slug"], 0)) for l in items],
            "categories": sorted({l["category"] for l in registry.LABS})}


@router.get("/installed")
def installed(lang: str = "tr", db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    lang = _lang(lang)
    rows = db.query(UserLab).filter(UserLab.user_id == user.id).order_by(UserLab.installed_at.desc()).all()
    out = []
    for r in rows:
        lab = registry.get(r.lab_slug)
        if lab:
            d = registry.localize(lab, lang)
            d.update(installed_at=r.installed_at, last_opened_at=r.last_opened_at)
            out.append(d)
    return {"labs": out}


@router.get("/admin/stats")
def admin_stats(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if user.role != "admin":
        raise HTTPException(403, "Yalnızca admin")
    counts = dict(db.query(UserLab.lab_slug, func.count(UserLab.id)).group_by(UserLab.lab_slug).all())
    exps = dict(db.query(LabExperiment.lab_slug, func.count(LabExperiment.id)).group_by(LabExperiment.lab_slug).all())
    return {"labs": [{"slug": l["slug"], "status": l["status"], "installs": counts.get(l["slug"], 0), "saved_experiments": exps.get(l["slug"], 0)} for l in registry.LABS]}


@router.get("/{slug}")
def lab_detail(slug: str, lang: str = "tr", db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    lab = registry.get(slug)
    if not lab:
        raise HTTPException(404, "Lab bulunamadı")
    n = db.query(func.count(UserLab.id)).filter(UserLab.lab_slug == slug).scalar() or 0
    return _store_item(lab, _lang(lang), user, _installed(db, user, slug), n)


@router.post("/{slug}/install")
def install(slug: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    lab = registry.get(slug)
    if not lab:
        raise HTTPException(404, "Lab bulunamadı")
    if lab["status"] != "available":
        raise HTTPException(409, "Bu lab henüz yayında değil (yakında)")
    if not _plan_ok(user, lab):
        raise HTTPException(403, f"Bu lab için {PLANS[lab['min_plan']]['name']} ve üzeri plan gerekir")
    row = _installed(db, user, slug)
    if row:
        return {"installed": True, "already": True, "slug": slug}
    db.add(UserLab(user_id=user.id, lab_slug=slug))
    try:
        db.commit()
    except Exception:
        db.rollback()          # yarış durumunda tekrarlı kayıt: zaten kurulu say
    return {"installed": True, "already": False, "slug": slug}


@router.delete("/{slug}/install")
def uninstall(slug: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    row = _installed(db, user, slug)
    if not row:
        raise HTTPException(404, "Lab kurulu değil")
    db.delete(row)
    db.commit()
    return {"installed": False, "slug": slug, "note": "Kayıtlı deneylerin silinmedi; yeniden kurunca erişebilirsin."}


@router.post("/{slug}/open")
def mark_opened(slug: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    row = _installed(db, user, slug)
    if not row:
        raise HTTPException(404, "Lab kurulu değil")
    row.last_opened_at = datetime.now(timezone.utc)
    db.commit()
    return {"ok": True}


# ----------------------------------------------------------------- kayıtlı deneyler
def _exp_out(e: LabExperiment, full: bool = False) -> dict:
    d = {"id": e.id, "lab": e.lab_slug, "kind": e.kind, "title": e.title, "notes": e.notes, "created_at": e.created_at, "updated_at": e.updated_at}
    if full:
        d.update(payload=e.payload, result=e.result)
    return d


@router.get("/{slug}/experiments")
def list_experiments(slug: str, kind: Optional[str] = None, limit: int = Query(50, ge=1, le=100), offset: int = Query(0, ge=0),
                     db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    qy = db.query(LabExperiment).filter(LabExperiment.user_id == user.id, LabExperiment.lab_slug == slug)
    if kind: qy = qy.filter(LabExperiment.kind == kind)
    total = qy.count()
    rows = qy.order_by(LabExperiment.created_at.desc(), LabExperiment.id.desc()).offset(offset).limit(limit).all()
    return {"total": total, "experiments": [_exp_out(r) for r in rows]}


@router.post("/{slug}/experiments", status_code=201)
def save_experiment(slug: str, body: ExperimentSave, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    lab = registry.get(slug)
    if not lab or lab["status"] != "available":
        raise HTTPException(404, "Lab bulunamadı ya da yayında değil")
    if user.role != "admin" and not _installed(db, user, slug):
        raise HTTPException(403, "Lab kurulu değil")
    size = len(json.dumps(body.payload, default=str)) + len(json.dumps(body.result or {}, default=str))
    if size > MAX_PAYLOAD_BYTES:
        raise HTTPException(413, "Deney verisi çok büyük")
    n = db.query(func.count(LabExperiment.id)).filter(LabExperiment.user_id == user.id, LabExperiment.lab_slug == slug).scalar() or 0
    if n >= MAX_SAVED_EXPERIMENTS:
        raise HTTPException(403, f"En fazla {MAX_SAVED_EXPERIMENTS} deney kaydedebilirsin; eskileri sil")
    e = LabExperiment(user_id=user.id, lab_slug=slug, kind=body.kind, title=body.title, payload=body.payload, result=body.result, notes=body.notes)
    db.add(e); db.commit(); db.refresh(e)
    return _exp_out(e, full=True)


def _own(db: Session, user: User, slug: str, eid: int) -> LabExperiment:
    e = db.query(LabExperiment).filter(LabExperiment.id == eid, LabExperiment.user_id == user.id, LabExperiment.lab_slug == slug).first()
    if not e:
        raise HTTPException(404, "Deney bulunamadı")
    return e


@router.get("/{slug}/experiments/{eid}")
def get_experiment(slug: str, eid: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return _exp_out(_own(db, user, slug, eid), full=True)


@router.put("/{slug}/experiments/{eid}")
def update_experiment(slug: str, eid: int, body: ExperimentUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    e = _own(db, user, slug, eid)
    if body.title is not None: e.title = body.title
    if body.notes is not None: e.notes = body.notes
    e.updated_at = datetime.now(timezone.utc)
    db.commit(); db.refresh(e)
    return _exp_out(e, full=True)


@router.delete("/{slug}/experiments/{eid}")
def delete_experiment(slug: str, eid: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    e = _own(db, user, slug, eid)
    db.delete(e); db.commit()
    return {"ok": True}
