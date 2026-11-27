# Son aşama temizliği — kısa tasarım

**Tarih:** 28 Kasım 2026
**Durum:** Kullanıcı 28 Kasım 2026'da yaklaşım A'yı ve kökteki `mangala-oyunu.jpg` dosyasının silinmesini onayladı; uygulama tamamlandı (commit `270021a`).

## Niyet ve neden

Uygulama son aşamaya geçiyor. Yük/load testleri sırasında veritabanına eklenen kayıtlar ve `public/uploads` altına yüklenen görseller kaldırılacak; kurulum verisi ve gerçek dosyalar korunacak. Amaç, teslim edilen sistemde test artığı bırakmamak.

## Hedefler

- DB'de yalnızca kurulum/temel veri kalsın: `Area` 10, `Status` 4, `User` 3, `Setting` 1, `Device` 3 (id 1–3), `Consumable` 5 (id 1–5) ve bunlara bağlı 3+1 join satırı.
- `Item`, `ChangeRequest`, `DeviceIssue`, `Session`, test cihazları ve test sarfları silinsin.
- `public/uploads` altında yalnızca `.gitkeep` kalsın; 1001 test görseli (1000 numaralı dosya + `inceleme.jpg`) kaldırılsın.
- Kök `mangala-oyunu.jpg` kullanıcı onayıyla silinsin.
- Silmeden önce `prisma/dev.db` ve `public/uploads` yedeklensin.

## Kapsam dışı / korunacaklar

- `mangala-oyunu.jpg`: kullanıcı 28 Kasım 2026'da silinmesini açıkça onayladı; kökten kaldırılacak. Eski tasarım belgelerindeki "silinmez" notu artık geçerli değil (tarihsel kayıt olarak kalır).
- `.env`, `prisma/schema.prisma`, migrations, `prisma/seed.js`, kaynak koddaki testler (`src/test`, `*.test.ts`), `docs/`, `.superpowers/` (gitignored çalışma kayıtları) değişmeyecek. Testler ürün kodu değil, korunur; kaldırılan şey çalışma zamanı verisidir.
- `Area`, `Status`, `User`, `Setting`, `DeviceSupportedMaterial`, `DeviceConsumable` tablolarına dokunulmaz.
- Sunucu yeniden build/restart edilir; Next/Prisma sürümü, şema ve yapılandırma aynı kalır.

## Kısıtlar

- Silme işlemi geri alınamaz; yedek `/tmp/opencode/cleanup-backup-2026-11-28` altına alınmadan silme başlamaz.
- `sqlite3` foreign key kontrolü bu DB'de kapalı (`PRAGMA foreign_keys=0`); silme sırası elle yönetilir: önce `ChangeRequest`, `DeviceIssue`, `Session`, `Item`, sonra test `Device`/`Consumable`.
- Korunacak kayıtların `imagePath` alanı boş; silinecek görsellerin hiçbiri korunan kayıtlarca kullanılmıyor.
- Kullanıcılar temizlikten sonra tekrar giriş yapar (Session sıfırlanır).

## Yaklaşımlar

1. **A — Temiz kurulum (seçilen):** Kurulum verisi dışındaki her şey silinir. Teslim için temiz taban; yedek sayesinde geri dönülebilir.
2. **B — Örnek bırak:** `inceleme.jpg` + bağlı eşya ve arıza örneği demo için korunur. Daha az boş ekran, ama test artığı kalır.
3. **C — Sadece dosya temizliği:** DB dokunulmaz; kullanıcının "veri tabanındaki test kayıtları" isteğini karşılamaz.

## Uygulama ayrıntısı

1. Yedek: `cp prisma/dev.db` ve `cp -a public/uploads` → `/tmp/opencode/cleanup-backup-2026-11-28/`.
2. DB temizliği (tek transaction, `BEGIN` / `COMMIT`):
   - `DELETE FROM ChangeRequest;`
   - `DELETE FROM DeviceIssue;`
   - `DELETE FROM Session;`
   - `DELETE FROM Item;`
   - `DELETE FROM Device WHERE id NOT IN (1,2,3);`
   - `DELETE FROM Consumable WHERE id NOT IN (1,2,3,4,5);`
3. Dosya temizliği: `find public/uploads -maxdepth 1 -type f ! -name '.gitkeep' -delete`.
4. Kök dosya: `rm mangala-oyunu.jpg` (yedek: `/tmp/opencode/cleanup-backup-2026-11-28/mangala-oyunu.jpg`).
5. Sunucu: durdur → `npm run build` → `npm start` → HTTP doğrulama.

## Doğrulama

- SQL sayımları: `Item=0`, `Device=3`, `Consumable=5`, `ChangeRequest=0`, `DeviceIssue=0`, `Session=0`, `Area=10`, `Status=4`, `User=3`, `Setting=1`.
- `public/uploads` yalnızca `.gitkeep`; `mangala-oyunu.jpg` kökten ve git status'tan kayboldu, yedeği duruyor.
- `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` — hepsi exit 0 (lint 12 mevcut uyarı).
- `/`, `/items`, `/devices` HTTP 200 ve boş durum/az sayıda kurulum kartı görünür.
- `git status --short` temizdir (untracked dosya kalmaz); yeni tasarım/plan belgeleri commit edilir.

## Onay

Kullanıcı bu belgeyi 28 Kasım 2026'da onayladı; DB ve dosya silme işlemi onaylandıktan sonra yapıldı.
