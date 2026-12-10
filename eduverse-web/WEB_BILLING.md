# Web: paket / ödeme / abonelik / admin paneli

Bu zip'i `eduverse-web` klasörünün İÇİNE aç (mevcut dosyaların üzerine yazar, node_modules'e dokunmaz):

    cd EduVerse
    unzip -o eduverse-web-billing.zip -d eduverse-web

Yeni dosya yok bağımlılık eklemez; `npm install` gerekmez. Sonra web'i yeniden derle (docker kullanıyorsan `sudo docker-compose up --build web`).
Backend'i de güncelle (eduverse-backend-billing.zip, `backend/` içine) ve `alembic upgrade head` çalıştır.

Akış
- /register: 1. adım bilgiler, 2. adım paket (Free/Premium/Pro/Edu, aylık/yıllık) + promokod. Free → doğrudan uygulama. Ücretli → hesap açılır, /pay/:id ödeme sayfasına yönlenir. %100 promokod → paket anında aktif.
- /pay/:id: özet, promokod, "Ödemeye geç" (ЮKassa bağlanana kadar "yakında" mesajı), PAYMENT_DEV_MODE açıksa test için "Ödemeyi simüle et".
- /subscription (menüde "Abonelik"): mevcut paket, bitiş tarihi, depolama kullanımı, paket yükseltme/yenileme.
- /admin: yalnızca role=admin. Admin giriş yapınca otomatik buraya yönlenir. Genel bakış, promokodlar (oluştur / aç-kapat), ödemeler.
  Admin olmak için: UPDATE users SET role='admin' WHERE username='...';
