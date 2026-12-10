# EduVerse – Paket / Ödeme / Promokod sistemi

## Kurulum
1. Dosyaları backend'inin üzerine kopyala (yeni + değişen dosyalar).
2. `alembic upgrade head`  (revizyon `c8e2f4a6b1d3`: users.subscription_expires_at, promo_codes, promo_redemptions, payments)
3. Kendini admin yap (bir kez): `UPDATE users SET role='admin' WHERE username='kullaniciadin';`
4. `.env`:
   - `PUBLIC_BASE_URL=https://api.senin-domainin.com`  (ödeme sayfası linki buradan üretilir)
   - `PAYMENT_PROVIDER=none` (ЮKassa eklenene kadar)
   - `PAYMENT_DEV_MODE=true` yalnızca test için (ödemeyi simüle eden buton açılır). Canlıda KAPALI olmalı!
   - `PLAN_PRICES_JSON={"premium":{"monthly":19900,"yearly":199000},"pro":{...},"edu":{...}}`  (kuruş cinsinden, RUB)
   FİYATLAR YER TUTUCUDUR (premium 199₽, pro 499₽, edu 299₽ / ay) – kendi fiyatlarını gir.

## Paketler (app/core/plans.py)
| | Free | Premium | Pro | Edu |
|---|---|---|---|---|
| Yapay zekâ | ✗ (403) | ✗ (403) | ✓ | ✓ |
| Depolama | 25 MB | 2 GB | 10 GB | 5 GB |
| Oda katılımcısı | 3 | 10 | 50 | 100 |
| Eşzamanlı oda | 1 | 5 | 20 | 10 |
| Çizim dışa aktarma | düşük | tam | tam | tam |
| API istek/dk | 30 | 300 | 300 | 300 |
Dosya boyutu (50 MB), not sayısı, görüşme/sesli not süresi: sınırsız/aynı.

## Akış
- `GET /api/v1/plans` → paketler + fiyatlar + limitler (kayıt ekranı için, herkese açık)
- `POST /api/v1/billing/promo/validate {plan, period, code}` → indirimli fiyat önizleme
- `POST /api/v1/auth/register` → `{..., plan, period: monthly|yearly, promo_code}`
  - free → `payment_required:false`
  - ücretli → hesap free açılır, yanıtta `payment_required:true`, `payment_url` (istemci bu adresi tarayıcıda açar)
  - %100 promokod → paket hemen aktif, `payment_required:false`
- `GET /api/v1/payments/{id}/page` → ödeme sayfası (tr/en/ru, `?lang=`); promokod girilebilir
- `POST /api/v1/billing/checkout` (giriş gerekli) → mevcut kullanıcı yükseltme/yenileme
- `GET /api/v1/billing/me` → aktif plan, bitiş tarihi, limitler, kullanım
- Aynı planı yenileme bitiş tarihini uzatır; süresi dolan abonelik otomatik free sayılır. Admin hesabı Pro seviyesinde çalışır.

## Admin promokod (role=admin, JWT ile)
- `POST /api/v1/admin/promo-codes` `{"percent":100,"max_uses":1,"plans":["pro"],"expires_at":null,"note":"..."}`  (`code` boşsa otomatik üretilir)
- `GET /api/v1/admin/promo-codes`, `PUT /api/v1/admin/promo-codes/{id}` (percent, max_uses, expires_at, active, plans, note), `DELETE` (devre dışı bırakır)
- percent 1–100; 100 = bedava. Her kullanıcı bir kodu yalnızca bir kez kullanır.

## ЮKassa'yı eklemek
`app/services/payment_providers.py` içindeki `YooKassaProvider.create_checkout(payment)`:
ЮKassa'ya `POST /v3/payments` (amount, confirmation.redirect, metadata.payment_id) at, dönen `confirmation_url`'i döndür, `provider_payment_id`'yi kaydet.
`POST /payments/webhook/yookassa` içinde `payment.succeeded` olayını doğrulayıp `billing.activate_payment(db, payment, "yookassa")` çağır.
`.env`: `PAYMENT_PROVIDER=yookassa`, `YOOKASSA_SHOP_ID`, `YOOKASSA_SECRET_KEY`.
`get_provider()` içine `yookassa` dalı bağlanmalıdır.

## Dürüst not
Bu sistemde Python ortamı/DB olmadığı için kod yalnızca sözdizimi (py_compile) ile denendi; canlı veritabanında çalıştırılmadı. İlk iş: migration + dev-mode ile kayıt → ödeme sayfası → simüle onay → /billing/me akışını bir kez dene.
