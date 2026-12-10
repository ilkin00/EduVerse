# eduvers.site domain kurulumu

| Alan adı | Ne sunar |
|---|---|
| `eduvers.site` | tanıtım / indirme / admin sitesi (`web-build`) |
| `app.eduvers.site` | React web uygulaması (+ `/api` aynı alan adından backend'e) |
| `api.eduvers.site` | backend API (mobil uygulamalar, `/docs`, ödeme sayfası) |
| `livekit.eduvers.site`, `webrtc.eduvers.site` | LiveKit (wss) — ikisi de aynı sunucu |

DNS kayıtların zaten doğru (hepsi `82.146.63.30`, "DNS only"). Cloudflare'de turuncu bulutu AÇMA: WebRTC (UDP) proxy'den geçmez.

## Kurulum (proje klasöründe)
```bash
unzip -o eduverse-domain-patch.zip          # domain-patch/ klasörü açılır
sudo bash domain-patch/apply.sh             # yedek alır, dosyaları yerleştirir, .env ve livekit.yaml'ı günceller, web'i derler
sudo bash domain-patch/init-ssl.sh sen@mail.com --staging    # önce DENEME sertifikası (limit yemez)
sudo rm -rf nginx/certbot/conf/*
sudo bash domain-patch/init-ssl.sh sen@mail.com              # gerçek sertifika
sudo docker-compose up -d --build
```
Sertifika yenileme otomatik (certbot konteyneri 12 saatte bir kontrol eder, nginx 6 saatte bir yeniden yüklenir).

## Önce kontrol et
- Sunucu gerçekten `82.146.63.30` mu? Evdeki bilgisayarsa router'dan şu portları bu makineye yönlendir:
  `80/tcp`, `443/tcp`, `7881/tcp`, `7881/udp`, `50000-50100/udp`. VPS ise güvenlik duvarında aynılarını aç.
- IP farklıysa: `PUBLIC_IP=1.2.3.4 sudo -E bash domain-patch/apply.sh`
- Let's Encrypt doğrulaması için 80 numaralı port internetten erişilebilir olmalı.

## Apply betiği ne yapar
- `docker-compose.yml`, `nginx/conf.d/eduverse.conf`, `.env`, `livekit/config/livekit.yaml` yedeklenir (`backup-domain-…/`).
- `.env`: `PUBLIC_BASE_URL=https://api.eduvers.site`, `LIVEKIT_URL=http://eduverse-livekit:7880`, `LIVEKIT_WS_URL=wss://livekit.eduvers.site`
- `livekit.yaml`: `node_ip` = genel IP (medya bağlantıları için şart). Şifrelerine dokunulmaz.
- Backend 8000 ve LiveKit 7880 artık sadece bu makineden erişilir; dışarıya yalnızca nginx (80/443) ve LiveKit medya portları açık.
- `eduverse-web` klasöründe `npx vite build` çalıştırılır → `eduverse-web/dist` nginx'ten servis edilir. Web'i her güncellediğinde:
  `cd eduverse-web && npx vite build` (nginx yeniden başlatmaya gerek yok).

## Doğrulama
```bash
curl -I https://api.eduvers.site/health
curl -I https://app.eduvers.site
curl -I https://eduvers.site
curl -I https://livekit.eduvers.site        # 200/404 fark etmez, TLS kurulmuş olmalı
```

## Uygulamalar
- Web: `https://app.eduvers.site` (API aynı alan adından, ek ayar yok).
- Android/Expo: sunucu adresi `https://api.eduvers.site/api/v1`.
- Ödeme sayfası linkleri `https://api.eduvers.site/api/v1/payments/<id>/page` olur.

## Sorun giderme
- `nginx: host not found in upstream` → `sudo docker-compose up -d` ile bağımlı servisleri başlat.
- Sertifika alınamadı → `nginx/certbot/conf` içini temizle (`sudo rm -rf nginx/certbot/conf/*`), 80 portunun dışarıdan açık olduğunu ve DNS'in doğru olduğunu kontrol edip `init-ssl.sh`'i tekrar çalıştır.
- Görüntülü görüşme bağlanıyor ama görüntü yok → `7881` ve `50000-50100/udp` portları ile `livekit.yaml` içindeki `node_ip`'i kontrol et.
- Geri almak için: `backup-domain-…/` içindeki dosyaları yerine kopyala.
