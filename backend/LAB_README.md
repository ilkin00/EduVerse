# EduVerse Lab modülü (backend)

Uygulama içi **Lab Mağazası** + ilk lab: **Kimya Lab'ı**. Yeni lab eklemek = `app/labs/registry.py` içine manifest eklemek (+ `/labs/<slug>` altında router).

## Kurulum
1. `unzip -o ... -d backend`
2. Alembic dosyaları imajın içinde ise: `docker cp backend/alembic/. eduverse-backend:/app/alembic/` (ya da imajı yeniden build et). `app/` bind-mount ise sadece `docker-compose restart backend`.
3. `docker-compose exec backend alembic upgrade head` (migration `d4f1a8b2c7e5`, idempotent). DuplicateTable hatası çıkarsa önce `alembic stamp 873d00de896c`.
4. Test (DB/FastAPI gerekmez): `python tests/test_chemistry_lab.py`

## Mağaza API (`/api/v1/labs`)
- `GET /` mağaza listesi (kurulu mu, plan yeterli mi) · `GET /installed` · `GET /{slug}`
- `POST /{slug}/install` · `DELETE /{slug}/install` · `POST /{slug}/open`
- `GET/POST /{slug}/experiments`, `GET/PUT/DELETE /{slug}/experiments/{id}` (kayıtlı deneyler; kullanıcı başı 100, 100 KB)
- `GET /admin/stats` (admin)
- Erişim: lab yayında + plan rank yeterli + kurulu (admin atlar).

## Kimya API (`/api/v1/labs/chemistry`)
GET: `meta`, `elements`, `elements/{sembol}`, `substances`, `substances/{id}`, `indicators`, `indicators/{id}/color?ph=`, `flame-tests`, `constants`, `curriculum`, `curriculum/{id}`
POST: `mix`, `ph`, `titration`, `balance`, `molar-mass`, `stoichiometry`, `dilution`, `solution-prep`

`mix` gövdesi: `{reagents:[{substance, form: solution|solid|liquid|gas, volume_ml, concentration_m, mass_g, moles}], temperature_c, pressure_kpa, lang: tr|en|ru, indicator}`.
Dönüş: pH, iyonik şiddet, ΔT, ΔH, çözelti rengi/bulanıklığı, çökelekler (kütle, renk), gazlar (hacim + tanıma testi), birikenler, reaksiyonlar (net iyonik + moleküler), gözlemler, GHS uyarıları.

## Model
- Denge çözücüsü (mini-PHREEQC): kütle/yük dengesi, Newton + hat araması, katı faz aktif küme, Davies aktivite (I ≤ 0.7 M), açık sistem CO₂.
- 60 Ksp katısı, doygunluk-sınırlı tuzlar (g/100 mL), hidroksokompleksler, amin kompleksleri, FeSCN²⁺, AgCl₂⁻, I₃⁻ vb.
- Geri dönüşsüz aşama: redoks kuralları (MnO₄⁻/Fe²⁺, H₂O₂, I⁻/S₂O₃²⁻ …) ve metal yer değiştirme/asit tepkimesi (standart elektrot potansiyeli).
- Isı: ΔHf tablosundan (eksikler tahmin + `heat_estimated`). ΔT: 1 g/mL, 4.18 J/g·K.
- Doğrulama: HAc pH 2.88, NH₃ 11.12, tampon 4.65, Mg(OH)₂ 10.37, HCl+NaOH ΔT ≈ 6.7 °C vb. (testlerde).

## Sınırlar (dürüst not)
25 °C ders kitabı sabitleri; yüksek iyonik şiddet, sıcaklık bağımlı Ksp, kinetik ve karmaşık organik reaksiyonlar modellenmez.

## Güvenlik (kasıtlı allow-list)
Patlayıcı, toksik gaz (Cl₂, NOx …), uyuşturucu öncülleri yok. KMnO₄+HCl ve Cu/Ag/Pb+HNO₃ `MixError` ile reddedilir. Alkali metal kütlesi sınırlı (Li/Na ≤ 1 g, K ≤ 0.5 g, Ca ≤ 5 g). Konsantrasyon üst sınırı 6 M (varsayılan).

## Yeni lab ekleme
`registry.LABS` içine `{slug, status: available|coming_soon, min_plan, version, names/descriptions(tr,en,ru)}` ekle; `coming_soon` olanlar mağazada görünür ama kurulamaz.
