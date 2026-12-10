"""Admin: promokod oluştur / listele / güncelle.

Admin olmak için kullanıcının rolünü bir kez elle ayarla:
    UPDATE users SET role = 'admin' WHERE username = 'seninkullaniciadin';
"""
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.v1.endpoints.auth import get_current_user
from app.core.database import get_db
from app.core.plans import PLANS, is_paid
from app.models.billing import PromoCode
from app.models.user import User
from app.schemas.billing import PromoCreate, PromoResponse, PromoUpdate
from app.services.billing import generate_code, normalize_code

router = APIRouter()


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Yönetici yetkisi gerekli")
    return current_user


def _plans_to_str(plans):
    if not plans:
        return None
    bad = [p for p in plans if not is_paid(p)]
    if bad:
        raise HTTPException(status_code=400, detail=f"Geçersiz paket: {', '.join(bad)}")
    return ",".join(plans)


def _out(p: PromoCode) -> PromoResponse:
    return PromoResponse(
        id=p.id, code=p.code, percent=p.percent, max_uses=p.max_uses, used_count=p.used_count,
        expires_at=p.expires_at, plans=[x for x in (p.plans or "").split(",") if x] or None,
        active=p.active, note=p.note, created_at=p.created_at,
    )


@router.post("/promo-codes", response_model=PromoResponse, status_code=201)
def create_promo(body: PromoCreate, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    """percent=100 → kodu kullanan paketi bedava alır (ödeme sayfası atlanır)."""
    code = normalize_code(body.code) if body.code else generate_code(db)
    if db.query(PromoCode).filter(PromoCode.code == code).first():
        raise HTTPException(status_code=400, detail="Bu kod zaten var")
    promo = PromoCode(
        code=code, percent=body.percent, max_uses=body.max_uses, expires_at=body.expires_at,
        plans=_plans_to_str(body.plans), note=body.note, created_by=admin.id,
    )
    db.add(promo)
    db.commit()
    db.refresh(promo)
    return _out(promo)


@router.get("/promo-codes", response_model=List[PromoResponse])
def list_promos(db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    return [_out(p) for p in db.query(PromoCode).order_by(PromoCode.id.desc()).all()]


@router.put("/promo-codes/{promo_id}", response_model=PromoResponse)
def update_promo(promo_id: int, body: PromoUpdate, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    promo = db.query(PromoCode).filter(PromoCode.id == promo_id).first()
    if not promo:
        raise HTTPException(status_code=404, detail="Promokod bulunamadı")
    data = body.model_dump(exclude_unset=True)
    if "plans" in data:
        promo.plans = _plans_to_str(data.pop("plans"))
    for k, v in data.items():
        setattr(promo, k, v)
    db.commit()
    db.refresh(promo)
    return _out(promo)


@router.delete("/promo-codes/{promo_id}")
def deactivate_promo(promo_id: int, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    """Kodu siler değil, devre dışı bırakır (kullanım geçmişi korunur)."""
    promo = db.query(PromoCode).filter(PromoCode.id == promo_id).first()
    if not promo:
        raise HTTPException(status_code=404, detail="Promokod bulunamadı")
    promo.active = False
    db.commit()
    return {"message": "Promokod devre dışı bırakıldı"}


# ------------------------------------------------------------------ istatistik / ödemeler
@router.get("/stats")
def admin_stats(db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    from sqlalchemy import func
    from app.models.billing import Payment
    total_users = db.query(func.count(User.id)).scalar() or 0
    by_tier = dict(db.query(User.subscription_tier, func.count(User.id)).group_by(User.subscription_tier).all())
    paid = db.query(Payment).filter(Payment.status == "paid")
    revenue = db.query(func.coalesce(func.sum(Payment.amount_minor), 0)).filter(Payment.status == "paid").scalar() or 0
    return {
        "total_users": total_users,
        "users_by_plan": {k or "free": v for k, v in by_tier.items()},
        "paid_payments": paid.count(),
        "pending_payments": db.query(func.count(Payment.id)).filter(Payment.status == "pending").scalar() or 0,
        "revenue": round(revenue / 100, 2),
        "currency": "RUB",
        "promo_total": db.query(func.count(PromoCode.id)).scalar() or 0,
        "promo_redemptions": db.query(func.coalesce(func.sum(PromoCode.used_count), 0)).scalar() or 0,
    }


@router.get("/payments")
def admin_payments(limit: int = 100, status: str = "", db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    from app.models.billing import Payment
    q = db.query(Payment, User.username).join(User, User.id == Payment.user_id)
    if status:
        q = q.filter(Payment.status == status)
    rows = q.order_by(Payment.created_at.desc()).limit(min(max(limit, 1), 500)).all()
    return [{
        "id": p.id, "username": uname, "plan": p.plan, "period": p.period, "status": p.status,
        "amount": round(p.amount_minor / 100, 2), "original_amount": round(p.original_minor / 100, 2),
        "discount_percent": p.discount_percent, "currency": p.currency, "provider": p.provider,
        "created_at": p.created_at, "paid_at": p.paid_at,
    } for p, uname in rows]
