# Programlama Laboratuvarı (backend + sandbox)

Python ve JavaScript kodunu **ayrı, ağsız bir konteynerde** çalıştırır; 20 kademeli egzersizi gizli testlerle otomatik değerlendirir.

## Kurulum (yerel ve sunucuda aynı)
1. Zip'i repo köküne aç: `unzip -o eduverse-programming-lab.zip` (backend/, sandbox/, docker-compose.override.yml oluşur/güncellenir)
2. `.env` dosyasına rastgele bir anahtar ekle (backend ile sandbox arasındaki ek kimlik doğrulama):
   `echo "SANDBOX_KEY=$(openssl rand -hex 24)" >> .env`
3. `docker-compose up -d --build sandbox backend`
4. Migration (yeni tablo `lab_submissions`): `docker-compose exec backend alembic upgrade head`
5. Kontrol: `docker-compose exec backend python -c "import urllib.request;print(urllib.request.urlopen('http://sandbox:8080/health').read())"`
   (zaten `docker-compose.override.yml` yoksa/varsa: dosyadaki `sandbox` servisini ve `sandbox-net` ağını kendi compose dosyana elle ekle.)

> Projenin kendi `docker-compose.override.yml` dosyası zaten varsa üstüne yazma, içeriği birleştir.

## API (`/api/v1/labs/programming`, plan: Premium+, Lab Mağazası'ndan kurulum gerekir; admin atlar)
- `GET /meta` diller, limitler, sandbox durumu · `GET /exercises?lang&topic&level` · `GET /exercises/{id}` (açıklama, görünür örnekler, başlangıç şablonları, son gönderim)
- `POST /run` {language, code, stdin, timeout} serbest çalıştırma
- `POST /exercises/{id}/submit` {language, code} → hüküm (`accepted|wrong_answer|runtime_error|time_limit|output_limit`), test sonuçları (ilk 2 test görünür, gerisi gizli)
- `GET /submissions`, `GET /submissions/{id}` (kod dahil), `GET /progress`
- Hız sınırı: dakikada 20 çalıştırma / 10 gönderim (worker başına). Egzersiz başına son 20 gönderim saklanır.

## Güvenlik modeli
- Sandbox yalnızca docker `internal` ağında: internet yok; postgres/redis/backend gizli bilgilerine erişim yok.
- Her çalıştırma benzersiz yetkisiz uid (20000+), `setsid`, CPU/bellek/süreç/dosya boyutu limiti, 64 KB çıktı sınırı, süre aşımında süreç grubu öldürülür.
- Kök dosya sistemi salt-okunur, `/work` ve `/tmp` boyut sınırlı tmpfs, `cap_drop: ALL`, `no-new-privileges`, konteyner bellek/CPU/pid sınırlı.
- Bu, kayıtlı kullanıcılara yönelik eğitim amaçlı bir izolasyondur; docker çekirdeği paylaşır. Herkese açık, anonim kod çalıştırma sunacaksan gVisor/Firecracker gibi ek katman düşün.

## Yeni egzersiz / dil ekleme
- Egzersiz: `backend/app/labs/code/exercises.py` (id, seviye, tr/en/ru metin, `tests=[(stdin, stdout)]`) + `tests/code_refs.py` içine Python ve JS referans çözüm → `python tests/test_code_lab.py` ikisini de doğrular.
- Dil: `sandbox/runner.py` `LANGS` + `app/labs/code/languages.py` + şemadaki `pattern`.

## Testler
`python backend/tests/test_code_lab.py` (repo kökünden; root olarak çalışırsa uid izolasyonunu da sınar).
