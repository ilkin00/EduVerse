# EduVerse API – eklenen özellikler

Bu paket `backend/` klasörünün güncel halidir (`.env`, SSL anahtarları, `uploads/` bilerek dahil değil).
Mevcut dosyaların üzerine kopyalayın.

## Yeni / değişen endpoint'ler

| Endpoint | Açıklama |
|---|---|
| `POST /auth/change-password` | Mobil uygulama zaten çağırıyordu, backend'de yoktu. Body: `current_password`, `new_password`. Başarılı olunca tüm refresh oturumları kapanır. |
| `DELETE /auth/me` | Hesap silme. Body: `{"password": "..."}`. Not, dosya (diskten de), mesaj, arkadaşlık, oda, bildirim vb. tüm veriyi siler. |
| `POST /notifications/push-token` | Expo push token kaydı (`token`, `platform`, `device_name`). |
| `DELETE /notifications/push-token` | Token silme (çıkış yaparken çağırın). |
| `POST /rooms/{id}/invite/{user_id}` | Arkadaşı odaya davet eder. Bildirim + push gider. Davet eden odada olmalı; private odada yalnızca owner/admin/moderator davet edebilir; sadece arkadaşlar, engellenmişler ve banlılar davet edilemez. |
| `GET /rooms/?search=&active=` | Oda adı/açıklamasında arama; `active` parametresi artık dikkate alınıyor (mobil `?active=true` gönderiyordu, yok sayılıyordu). Varsayılan davranış (sadece aktif odalar) aynı. |
| `DELETE /friends/{friendship_id}` | Arkadaşlıktan çıkarma / gönderilmiş isteği geri çekme. |
| `GET /friends/profile/{user_id}` | Kullanıcı profili. Karşı tarafın `profile_visibility` (public/friends/private) ayarına saygılı. |
| `GET /friends/` | Artık `is_online` ve `last_seen` döner (karşı tarafın `show_online_status` / `show_last_seen` ayarına göre `null` olabilir). Var olan ama kullanılmayan `search` parametresi çalışıyor. |
| `POST /friends/request/{id}` | Hedef kullanıcının varlığı kontrol ediliyor; arkadaşlık isteği bildirimi (+push) artık gerçekten gönderiliyor; reddedilmiş istek yeniden açılabiliyor (duplicate satır yok). |
| `GET /health` | `{status, redis, database}`; sorun varsa 503. Nginx ve Docker healthcheck için. |

## Push bildirimleri
`NotificationService.create_notification` artık Expo Push API'ye gönderim yapıyor (ayrı thread, hata verirse istek bozulmaz).
Kullanıcı ayarlarına uyar: `notifications_enabled`, tip bazlı anahtarlar (`notify_new_message`, `notify_friend_request`, `notify_room_invite`, `notify_ai_complete`), `sound_enabled` ve rahatsız etme saatleri (`do_not_disturb_*`). `DeviceNotRegistered` dönen token'lar otomatik silinir.

## Online / son görülme
`/api/v1/ws/chat` bağlantısında `users.last_seen` güncellenir (bağlanınca ve kopunca). Online bilgisi Redis'teki `user:online:{id}` anahtarından okunur (mevcut `websocket_manager` zaten yazıyordu).

## Kurulum
1. Dosyaları kopyalayın, yeni bağımlılık **yok** (`httpx`, `redis` zaten requirements'ta).
2. Yeni tablo için migration: `alembic upgrade head` (`a1c4e7b9d210_add_push_tokens.py`).
3. Backend'i yeniden başlatın.

## Değişen / eklenen dosyalar
- Yeni: `app/models/push_token.py`, `app/services/presence.py`, `app/services/push_service.py`, `alembic/versions/a1c4e7b9d210_add_push_tokens.py`
- Değişen: `app/main.py`, `app/models/__init__.py`, `alembic/env.py`, `app/services/notification_service.py`, `app/schemas/{user,notification,friendship,room}.py`, `app/api/v1/endpoints/{auth,friends,rooms,notifications}.py`

## Mobil tarafta yapılması gerekenler
- `expo-notifications` `package.json`'da yok. Eklenip token alındıktan sonra `POST /notifications/push-token` çağrılmalı, çıkışta `DELETE` ile silinmeli.
- Ayarlar ekranına "Hesabı sil" (`DELETE /auth/me`), arkadaş listesine "arkadaşlıktan çıkar", oda ekranına "davet et" butonu eklenebilir.
- `ChangePassword` ekranı başarı sonrası kullanıcıyı login'e yönlendirmeli (refresh oturumları kapanıyor).

## Bu pakette OLMAYANLAR
- Önceki mesajdaki güvenlik/hata maddeleri (test-token, LiveKit rol, oda WS kontrolü, rate limit vb.) bu turda **uygulanmadı**.
- Roadmap'teki büyük özellikler: abonelik sistemi, oda içi grup sohbeti, takvim, analitik, offline sync.
- Tespit ettim, düzeltmedim: `User.avatar` kolonu `String(500)`, ama `/auth/upload-avatar` base64 data URI (≤1 MB) yazıyor. PostgreSQL'de `varchar(500)` ise hata verir. Kolonu `Text` yapmak (veya avatarı dosya olarak saklamak) gerekir.

## Doğrulama notu
Bu ortamda FastAPI/SQLAlchemy kurulu olmadığı için uygulama ayağa kaldırılıp test edilemedi. Tüm dosyalar derleme (py_compile) ve tanımsız-isim denetiminden geçti; yeni Pydantic şemaları gerçek pydantic ile denendi. Canlıya almadan önce staging'de uçtan uca deneyin.
