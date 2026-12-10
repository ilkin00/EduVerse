# EduVerse Mobile (Android) — v2

Expo SDK 52 / React Native 0.76 ile yazılmış, yeni EduVerse backend'iyle (`/api/v1`) uyumlu Android uygulaması.

## Çalıştırma

```bash
npm install
npx expo start          # Expo Go ile test (telefon ve bilgisayar aynı Wi-Fi'de)
npx expo start --android
```

> Not: Bildirimler (push) Expo Go'da SDK 53+ ile kısıtlıdır; bu proje SDK 52 olduğundan Expo Go ile açılır.
> Gerçek APK için: `npx eas build -p android --profile preview` (push için Firebase/FCM anahtarı gerekir, aşağıya bakın).

## Sunucu adresi (en önemli adım)

Eski uygulama `localhost`'a bağlıydı; telefonda çalışmazdı. Artık adres uygulama içinden ayarlanır:

- Giriş ekranının altındaki **Sunucu** satırına dokun (veya Daha fazla → Sunucu ayarları).
- Emülatör: `http://10.0.2.2:8000`
- Gerçek telefon: `http://BILGISAYAR_IP:8000` (örn. `http://192.168.100.136:8000`)
- "Bağlantıyı dene" ile doğrula, kaydet.
- Expo ile açıldıysa varsayılan adres bilgisayarın IP'sinden otomatik tahmin edilir.
- Bilgisayarın güvenlik duvarında **8000** (API) ve **7880** (LiveKit) portlarına izin verin.
- HTTP (şifresiz) bağlantı `usesCleartextTraffic` ile açıktır; domain/HTTPS'e geçince adresi `https://...` yapmanız yeterli.

## Özellikler

- Giriş / kayıt, otomatik token yenileme, güvenli oturum saklama
- Ana sayfa (seviye/XP, son notlar, odalar, okunmamış sayacı)
- Notlar: **zengin metin**, **çizim** (parmakla, PNG), **ses kaydı** (m4a); arama, filtre, herkese açık işareti
- Yapay zekâ: sohbet + açıklama, matematik, özet, quiz, çeviri, flashcard; model seçimi, kopyala, nota kaydet
- Odalar: oluştur/ara/katıl, **görüntülü/sesli görüşme (LiveKit, WebView)**, oda sohbeti, **ortak çizim tahtası**, katılımcı yönetimi (rol, sustur, at, yasakla, sahipliği devret), davet, düzenle, ayrıl/sil
- Sosyal: sohbetler (canlı mesaj, yazıyor…, okundu, dosya/fotoğraf gönder), arkadaşlar, istekler, kullanıcı arama, engelle, profil
- Dosyalar: yükle (dosya/galeri/kamera), indir + paylaş, sil, depolama çubuğu
- Bildirimler (uygulama içi + push), başarılar & liderlik tablosu
- Ayarlar: profil + avatar (256×256 küçültülür), görünüm (dil tr/en/ru, tema, yazı boyutu), bildirim ayarları, gizlilik, güvenlik (şifre değiştir, oturumlar), veri (önbellek, dışa aktar, notları/hesabı sil)

## Görüntülü görüşme hakkında

Native WebRTC modülü gerektirmemesi için görüşme, uygulama içindeki bir WebView'de `livekit-client` ile çalışır.
`livekit-client` betiği ilk açılışta CDN'den (jsdelivr) indirilir → **telefonun internete çıkabilmesi gerekir**
(LiveKit sunucusuna LAN üzerinden bağlanılır). Backend LiveKit adresi olarak `localhost` döndürürse, uygulama otomatik olarak
sunucu IP'sini kullanır; gerekirse Sunucu ayarlarında "LiveKit adresi" alanına `ws://BILGISAYAR_IP:7880` yazın.

## Push bildirimleri

Expo push token'ı alınıp backend'e `/notifications/push-token` ile kaydedilir. Standalone APK'da FCM gerekir:
Firebase projesi oluşturup `google-services.json` dosyasını koyun ve `app.json` → `android.googleServicesFile` ekleyin
(<https://docs.expo.dev/push-notifications/fcm-credentials/>). Gerçek cihaz gerekir; emülatörde push devre dışıdır.

## Eski uygulamadaki sorunlar (ve çözümleri)

| Sorun | Çözüm |
|---|---|
| API/WS adresi `.env` + `localhost` | Çalışma anında ayarlanabilir sunucu adresi |
| `splash.png` eksik, eski/uyumsuz native bağımlılıklar | Temiz, uyumlu Expo SDK 52 bağımlılık seti |
| Görüntülü görüşme sadece yer tutucuydu | WebView + LiveKit ile gerçek görüşme |
| Backend'in yeni uçları (şifre değiştir, push token, davet, arkadaş silme…) yoktu | Tümü bağlandı |
| Token yenileme / WS yeniden bağlanma yoktu | Otomatik refresh + üstel geri çekilmeli WS |
| Avatar sunucuda 500 karakter sınırına takılıyordu | Resim küçültülür + `backend-patch/` ile sütun TEXT yapılır |

## Backend yaması (avatar)

`backend-patch/` klasöründeki iki dosyayı backend'e kopyalayın, sonra:

```bash
cd backend && alembic upgrade head
```

(`users.avatar` VARCHAR(500) → TEXT. Yama uygulanmazsa profil fotoğrafı yükleme hata verir; diğer her şey çalışır.)

## Proje yapısı

```
App.js                 sağlayıcılar + açılış kapısı
src/lib/               api (token yenileme), ws, config (sunucu), push, dosya, i18n, yardımcılar
src/context/           Prefs (tema/dil/yazı), Auth, Realtime (sohbet WS + sayaçlar)
src/components/        ui kit, RichEditor, DrawingCanvas, Audio (kayıt/oynatıcı), LiveKitView, Whiteboard
src/navigation/        kök stack + 6 sekme, bildirime dokununca yönlendirme
src/screens/           auth, home, notes, ai, rooms, social, files, more, settings
src/locales/           tr, en, ru
```

## Doğrulama durumu

Bu ortamda Android derlemesi/çalıştırması yapılamadı. Yapılan statik denetimler: tüm dosyalar sözdizimi (0 hata),
göreli import çözümleme (0 eksik), package.json'da olmayan import (0), tanımsız değişken taraması (0),
kullanılan tüm çeviri anahtarları 3 dilde mevcut (331/331). İlk çalıştırmada çıkan bir hata olursa mesajı iletin, hemen düzeltirim.
