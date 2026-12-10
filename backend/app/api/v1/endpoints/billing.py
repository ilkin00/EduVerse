import html
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import HTMLResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.plan_deps import storage_used
from app.api.v1.endpoints.auth import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.core.plans import CURRENCY, DEFAULT_PLAN, PERIOD_DAYS, PLANS
from app.models.billing import Payment
from app.models.user import User
from app.schemas.billing import CheckoutRequest, PromoValidateRequest
from app.services import billing as bs
from app.services.payment_providers import get_provider

router = APIRouter()


def _money(minor: int) -> float:
    return round(minor / 100, 2)


def _plan_public(key: str) -> dict:
    p = PLANS[key]
    return {
        "id": key,
        "name": p["name"],
        "price_monthly": _money(p["price"]["monthly"]),
        "price_yearly": _money(p["price"]["yearly"]),
        "currency": CURRENCY,
        "limits": p["limits"],
    }


@router.get("/plans")
def list_plans():
    """Herkese açık paket listesi (kayıt ekranı için)."""
    return {"currency": CURRENCY, "plans": [_plan_public(k) for k in PLANS]}


@router.get("/billing/me")
def my_billing(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    tier = bs.effective_tier(current_user)
    lim = PLANS[tier]["limits"]
    return {
        "plan": tier,
        "plan_name": PLANS[tier]["name"],
        "subscription_tier": current_user.subscription_tier,
        "expires_at": current_user.subscription_expires_at,
        "limits": lim,
        "usage": {"storage_bytes": storage_used(db, current_user.id)},
    }


def _payment_out(p: Payment) -> dict:
    return {
        "payment_id": p.id,
        "status": p.status,
        "plan": p.plan,
        "period": p.period,
        "currency": p.currency,
        "original_amount": _money(p.original_minor),
        "amount": _money(p.amount_minor),
        "discount_percent": p.discount_percent,
        "payment_required": p.status == "pending" and p.amount_minor > 0,
        "provider": p.provider,
        "dev_mode": bool(settings.PAYMENT_DEV_MODE),
        "payment_url": bs.payment_url(p) if p.status == "pending" else None,
    }


@router.post("/billing/promo/validate")
def validate_promo(body: PromoValidateRequest, db: Session = Depends(get_db)):
    """Kayıt ekranında kodu önizle (hesap gerekmez)."""
    base, percent, final, promo = bs.quote(db, body.plan, body.period, body.code)
    return {
        "valid": True,
        "code": promo.code,
        "discount_percent": percent,
        "original_amount": _money(base),
        "amount": _money(final),
        "currency": CURRENCY,
        "free": final == 0,
    }


@router.post("/billing/checkout")
def checkout(body: CheckoutRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Giriş yapmış kullanıcı için paket satın alma / yenileme / yükseltme."""
    payment = bs.create_payment(db, current_user, body.plan, body.period, body.promo_code)
    return _payment_out(payment)


# ------------------------------------------------------------------ ödeme (id = gizli bağlantı)
def _get_payment(db: Session, payment_id: str) -> Payment:
    p = db.query(Payment).filter(Payment.id == payment_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Ödeme bulunamadı")
    return p


@router.get("/payments/{payment_id}")
def payment_status(payment_id: str, db: Session = Depends(get_db)):
    return _payment_out(_get_payment(db, payment_id))


class PromoBody(BaseModel):
    code: str


@router.post("/payments/{payment_id}/promo")
def payment_apply_promo(payment_id: str, body: PromoBody, db: Session = Depends(get_db)):
    p = _get_payment(db, payment_id)
    p = bs.apply_promo_to_payment(db, p, body.code)
    return _payment_out(p)


@router.post("/payments/{payment_id}/pay")
def payment_pay(payment_id: str, db: Session = Depends(get_db)):
    """Sağlayıcı ödeme adresini döndürür (ЮKassa eklenince burası çalışacak)."""
    p = _get_payment(db, payment_id)
    if p.status != "pending":
        raise HTTPException(status_code=400, detail="Bu ödeme artık beklemede değil")
    return {"redirect_url": get_provider().create_checkout(p)}


@router.post("/payments/{payment_id}/dev-confirm")
def payment_dev_confirm(payment_id: str, db: Session = Depends(get_db)):
    """Yalnızca PAYMENT_DEV_MODE=true iken: ödemeyi test için onayla."""
    if not settings.PAYMENT_DEV_MODE:
        raise HTTPException(status_code=404, detail="Bulunamadı")
    p = bs.activate_payment(db, _get_payment(db, payment_id), provider="dev")
    return _payment_out(p)


@router.post("/payments/webhook/yookassa")
def yookassa_webhook():
    """ЮKassa bildirimi için ayrılmış uç nokta (entegrasyon eklenince doldurulacak)."""
    raise HTTPException(status_code=501, detail="ЮKassa webhook henüz etkin değil")


_T = {
    "tr": {"title": "Ödeme", "plan": "Paket", "period": {"monthly": "Aylık", "yearly": "Yıllık"}, "price": "Tutar",
           "promo": "Promokod", "apply": "Uygula", "total": "Ödenecek", "pay": "Ödemeye geç",
           "soon": "Ödeme sistemi (ЮKassa) yakında eklenecek.", "dev": "Ödemeyi simüle et (geliştirme)",
           "paid": "Ödeme tamamlandı. Aboneliğin aktif; uygulamaya dönebilirsin.",
           "free": "Promokod uygulandı, paketin ücretsiz aktif edildi. Uygulamaya dönebilirsin.", "err": "Hata"},
    "en": {"title": "Payment", "plan": "Plan", "period": {"monthly": "Monthly", "yearly": "Yearly"}, "price": "Price",
           "promo": "Promo code", "apply": "Apply", "total": "To pay", "pay": "Continue to payment",
           "soon": "Online payment (YooKassa) is coming soon.", "dev": "Simulate payment (dev)",
           "paid": "Payment complete. Your subscription is active; you can return to the app.",
           "free": "Promo applied, your plan is active for free. You can return to the app.", "err": "Error"},
    "ru": {"title": "Оплата", "plan": "Тариф", "period": {"monthly": "Месяц", "yearly": "Год"}, "price": "Цена",
           "promo": "Промокод", "apply": "Применить", "total": "К оплате", "pay": "Перейти к оплате",
           "soon": "Онлайн-оплата (ЮKassa) скоро появится.", "dev": "Имитировать оплату (dev)",
           "paid": "Оплата прошла. Подписка активна, можно вернуться в приложение.",
           "free": "Промокод применён, тариф активирован бесплатно. Можно вернуться в приложение.", "err": "Ошибка"},
}


@router.get("/payments/{payment_id}/page", response_class=HTMLResponse)
def payment_page(payment_id: str, lang: Optional[str] = "tr", db: Session = Depends(get_db)):
    """Kullanıcının yönlendirildiği ödeme sayfası. Şimdilik özet + promokod; ЮKassa bağlanınca "Ödemeye geç" çalışır."""
    p = _get_payment(db, payment_id)
    t = _T.get(lang or "tr", _T["tr"])
    api = f"{settings.API_V1_STR}/payments/{p.id}"
    plan_name = html.escape(PLANS.get(p.plan, {}).get("name", p.plan))
    dev = settings.PAYMENT_DEV_MODE
    done = p.status == "paid"
    msg = t["free"] if (done and p.provider == "promo") else t["paid"]
    js_t = {k: t[k] for k in ("soon", "err", "free", "paid")}
    import json as _json
    page = f"""<!doctype html><html lang="{html.escape(lang or 'tr')}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>EduVerse · {t['title']}</title>
<style>
:root{{--bg:#f8fafc;--card:#fff;--fg:#0f172a;--mut:#64748b;--bd:#e2e8f0;--brand:#4f46e5}}
@media(prefers-color-scheme:dark){{:root{{--bg:#020617;--card:#0f172a;--fg:#f1f5f9;--mut:#94a3b8;--bd:#1e293b}}}}
body{{margin:0;background:var(--bg);color:var(--fg);font:15px system-ui,sans-serif;display:flex;justify-content:center;padding:24px 16px}}
.c{{width:100%;max-width:420px;background:var(--card);border:1px solid var(--bd);border-radius:14px;padding:20px}}
h1{{font-size:20px;margin:0 0 14px}}.r{{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--bd)}}
.r span:first-child{{color:var(--mut)}}.t{{font-weight:700;font-size:18px}}
input{{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid var(--bd);border-radius:8px;background:var(--bg);color:var(--fg);margin:8px 0}}
button{{width:100%;padding:11px;border:0;border-radius:8px;background:var(--brand);color:#fff;font-weight:600;font-size:15px;margin-top:8px;cursor:pointer}}
button.s{{background:var(--bd);color:var(--fg)}}.m{{margin-top:12px;color:var(--mut);font-size:13px}}.ok{{color:#059669;font-weight:600}}
</style></head><body><div class="c"><h1>🎓 EduVerse · {t['title']}</h1>
<div class="r"><span>{t['plan']}</span><span>{plan_name} · {t['period'][p.period]}</span></div>
<div class="r"><span>{t['price']}</span><span id="orig">{_money(p.original_minor):.2f} {p.currency}</span></div>
<div class="r"><span>%</span><span id="disc">{p.discount_percent}</span></div>
<div class="r"><span>{t['total']}</span><span class="t" id="total">{_money(p.amount_minor):.2f} {p.currency}</span></div>
<div id="done" class="m ok" {'' if done else 'hidden'}>{msg}</div>
<div id="form" {'hidden' if done else ''}>
<input id="code" placeholder="{t['promo']}" autocomplete="off"><button class="s" id="apply">{t['apply']}</button>
<button id="pay">{t['pay']}</button>{f'<button class="s" id="dev">{t["dev"]}</button>' if dev else ''}
<div class="m" id="note"></div></div></div>
<script>
const T={_json.dumps(js_t)};const A={_json.dumps(api)};
const $=id=>document.getElementById(id);
function show(d){{$('orig').textContent=d.original_amount.toFixed(2)+' '+d.currency;$('disc').textContent=d.discount_percent;
$('total').textContent=d.amount.toFixed(2)+' '+d.currency;
if(d.status==='paid'){{$('form').hidden=true;$('done').hidden=false;$('done').textContent=d.amount===0?T.free:T.paid;}}}}
async function call(path,body){{const r=await fetch(A+path,{{method:'POST',headers:{{'Content-Type':'application/json'}},body:body?JSON.stringify(body):undefined}});
const j=await r.json().catch(()=>({{}}));if(!r.ok)throw new Error(typeof j.detail==='string'?j.detail:T.err);return j;}}
$('apply').onclick=async()=>{{$('note').textContent='';try{{show(await call('/promo',{{code:$('code').value}}));}}catch(e){{$('note').textContent=e.message;}}}};
$('pay').onclick=async()=>{{$('note').textContent='';try{{const j=await call('/pay');location.href=j.redirect_url;}}catch(e){{$('note').textContent=e.message||T.soon;}}}};
{"$('dev').onclick=async()=>{try{show(await call('/dev-confirm'));}catch(e){$('note').textContent=e.message;}};" if dev else ""}
</script></body></html>"""
    return HTMLResponse(page)
