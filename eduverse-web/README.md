# EduVerse Web (React)

EduVerse mobil uygulamasının web karşılığı. **Vite + React 18 + TypeScript + Tailwind**.
Mobil uygulamadaki tüm bölümler var: giriş/kayıt, notlar (metin / çizim / ses), yapay zekâ araçları,
odalar (LiveKit görüntülü görüşme, oda sohbeti, ortak çizim tahtası, moderasyon), arkadaşlar,
özel mesajlaşma (WebSocket), dosyalar, bildirimler, başarımlar ve ayarlar. Arayüz Türkçe / English / Русский,
koyu ve açık tema destekler.

## Çalıştırma (yerel)

Gerekenler: Node 18+ ve `localhost:8000`'de çalışan EduVerse backend'i.

```bash
npm install
npm run dev
```

Tarayıcıda **http://localhost:3000** açılır.

Domain veya CORS ayarı gerekmez: dev sunucusu `/api` (WebSocket dahil) ve `/uploads` isteklerini
`http://localhost:8000`'e proxy'ler (`vite.config.ts`). Backend başka bir adreste çalışıyorsa
`.env.example` dosyasını `.env` olarak kopyalayıp `VITE_API_TARGET`'ı değiştirin.

### Görüntülü görüşme (LiveKit)
Backend, oda token'ı ile birlikte `LIVEKIT_WS_URL` değerini döndürür. Yerelde bu adres tarayıcıdan
erişilemiyorsa (örn. domain içeriyorsa) `.env` içine şunu ekleyin:

```
VITE_LIVEKIT_URL=ws://localhost:7880
```

Kamera/mikrofon için tarayıcı izni gerekir; `localhost` güvenli bağlam sayıldığı için http üzerinde çalışır.

### Üretim derlemesi
`npm run build` → `dist/`. (Canlıya alırken `app.eduvers.site` için nginx'te `/api`, `/uploads` ve WebSocket
yönlendirmesi gerekir; bu pakette domain ayarı bilerek yok.)

## Backend gereksinimi

Şu özellikler, daha önce hazırladığım **güncellenmiş backend** (`eduverse-backend-updated.zip`) ile çalışır;
eski backend'de ilgili butonlar 404 hatası verir:

| Web özelliği | Endpoint |
|---|---|
| Şifre değiştirme | `POST /auth/change-password` |
| Hesap silme | `DELETE /auth/me` |
| Profil görüntüleme, online / son görülme | `GET /friends/profile/{id}`, `GET /friends/` |
| Arkadaş silme / gönderilen isteği geri çekme | `DELETE /friends/{id}` |
| Odaya davet, oda arama | `POST /rooms/{id}/invite/{uid}`, `GET /rooms/?search=` |

## Yapı

```
src/
  lib/        api.ts (fetch + otomatik token yenileme), ws.ts (yeniden bağlanan WebSocket), i18n.ts, types.ts
  context/    Auth, Prefs (dil/tema/yazı boyutu), Realtime (sohbet WS + sayaçlar), Toast
  components/ Layout, ui kit, DrawingCanvas, AudioRecorder, Whiteboard
  pages/      Login, Register, Home, Notes, NoteEditor, AI, Rooms, RoomDetail, Friends, Profile,
              Chats, Files, Notifications, Achievements, Settings
  locales/    tr.ts, en.ts, ru.ts
```

## Bilinmesi gerekenler

- **Mesaj gönderimi REST ile** (`POST /chats/{id}`): backend mesajı hem kaydeder hem alıcıya WS ile iletir.
  WS üzerinden doğrudan gönderilen mesajlar kaydedilmediği için kullanılmıyor. WS yalnızca anlık alım ve "yazıyor…" için.
- **Sohbet geçmişi** backend'de en eskiden yeniye sıralı ve 100'lük sayfalı geliyor; web hepsini sırayla çeker.
  Çok uzun sohbetlerde backend'e `before_id` benzeri bir parametre eklemek iyi olur.
- **Ortak tahta** çizim geçmişini saklamaz (sunucu sadece iletir); odaya sonradan girenler önceki çizimi görmez.
- **Sohbette dosya paylaşımı**, alıcı `/files/download`'a erişemeyeceği için statik `/uploads/...` yolunu kullanır.
  Bu yol backend'de kimlik doğrulamasız; hassas dosyalar için backend'de imzalı/yetkili indirme eklenmeli.
- **AI sohbeti**: backend tek mesaj aldığı için son birkaç tur mesaja eklenerek bağlam korunur.
- **Avatar** yüklenirken 256×256 JPEG'e küçültülür (backend base64 saklıyor).
- Access token 30 dk geçerli; süresi dolunca refresh token ile sessizce yenilenir. WebSocket'ler her yeniden
  bağlanışta taze token kullanır.
- Tarayıcı bildirimleri: Ayarlar → Bildirimler'den izin verilirse, sekme arka plandayken yeni mesajda gösterilir.

## Doğrulama durumu
Bu paket, npm erişimi olmayan bir ortamda yazıldı; **derlenip tarayıcıda denenemedi**. Yapılan kontroller:
tüm `.ts/.tsx` dosyalarının sözdizimi (TypeScript derleyicisi ile), göreli import'ların çözümlenmesi, kullanılan
paketlerin `package.json`'da olması ve tüm çeviri anahtarlarının tr/en/ru'da bulunması. İlk `npm run dev`'de küçük bir
hata çıkarsa (özellikle paket sürümü kaynaklı) hata mesajını paylaşın, düzelteyim. Tip denetimi için `npm run typecheck`.
