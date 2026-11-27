# Son Aşama Temizliği Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Test sırasında DB'ye ve `public/uploads` altına eklenen verileri kaldırıp sistemİ temiz kurulum verisiyle son aşamaya hazırlamak.

**Architecture:** Yedek alınır, sunucu durdurulur, korunacak kayıtlar dışındaki DB satırları tek transaction'da silinir, test görselleri ve kökteki ilgisiz görsel kaldırılır; ardından build/restart ile HTTP ve SQL doğrulaması yapılır. Şema, migration, yapılandırma ve kaynak koddaki testler değişmez.

**Tech Stack:** SQLite (`sqlite3` CLI), Next.js 16.4.6 (`npm run build` / `npm start`), Vitest 2.1.9, Tailwind CSS 4.3.3.

**Spec:** `docs/superpowers/specs/2026-11-28-son-temizlik-design.md`

**Durum:** Tamamlandı; tüm adımlar `[x]` işaretli. Yürütme kanıtı: commit `270021a` ve gitignored ledger `/.superpowers/sdd/2026-11-28-son-temizlik/progress.md`.

## Global Constraints

- Yedek konumu: `/tmp/opencode/cleanup-backup-2026-11-28/` — yedek doğrulanmadan silme başlamaz.
- Korunacak DB satırları: `Area=10`, `Status=4`, `User=3`, `Setting=1`, `Device` yalnızca id `1,2,3`, `Consumable` yalnızca id `1,2,3,4,5`, `DeviceSupportedMaterial=3`, `DeviceConsumable=1`.
- Silinecek DB satırları: tüm `Item`, `ChangeRequest`, `DeviceIssue`, `Session`; id `1,2,3` dışındaki tüm `Device`; id `1,2,3,4,5` dışındaki tüm `Consumable`.
- Dosya: `public/uploads` altında yalnızca `.gitkeep` kalır; kökteki `mangala-oyunu.jpg` kullanıcı onayıyla silinir.
- `prisma/schema.prisma`, migrations, `prisma/seed.js`, `.env`, kaynak koddaki testler, `docs/`, `.superpowers/` değişmez.
- Sunucu yeniden build/restart edilir; `next start` uyarısı (`output: standalone`) değiştirilmez, HTTP 200 doğrulaması yeterlidir.
- Bu bir çalışma-zamanı verisi temizliğidir; yeni ürün kodu veya davranış değişikliği yoktur. TDD yerine "önce kırmızı sayım → sil → yeşil sayım" doğrulaması kullanılır.

## Review Focus

- **Yedeksiz silme:** yedek dizininde `dev.db`, `uploads/` ve `mangala-oyunu.jpg` olup `PRAGMA integrity_check` temiz olmalı → Task 1 Step 2.
- **Yanlış korunacak ID'ler:** 3 kurulum cihazı ve 5 sarf dışında bir şey silinmemeli → Task 1 Step 4 sayım assertion'ları.
- **Join tabloların bozulması:** `DeviceSupportedMaterial=3`, `DeviceConsumable=1` korunmalı → Task 1 Step 4.
- **Artık dosya / ilgisiz görsel:** uploads'ta yalnızca `.gitkeep`, kökte `mangala-oyunu.jpg` olmamalı → Task 2 Step 4.
- **Eski build'in serve edilmesi:** sunucu restart edilip `/`, `/items`, `/devices` HTTP 200 dönmeli → Task 2 Step 5.

---

### Task 1: Yedekle, sunucuyu durdur, DB'yi temizle

**Files:**
- Modify (runtime data, gitignored): `prisma/dev.db`
- Backup: `/tmp/opencode/cleanup-backup-2026-11-28/` (yeni)

**Interfaces:**
- Consumes: Mevcut `prisma/dev.db` ve çalışan Next sunucusu (port 3000).
- Produces: Temizlenmiş DB; Task 2 bu DB üzerinde build/restart doğrulaması yapar.

- [x] **Step 1: Ön durumu kaydet (kırmızı sayım)**

Run:
```bash
sqlite3 prisma/dev.db "SELECT 'Item',count(*) FROM Item UNION ALL SELECT 'Device',count(*) FROM Device UNION ALL SELECT 'Consumable',count(*) FROM Consumable UNION ALL SELECT 'ChangeRequest',count(*) FROM ChangeRequest UNION ALL SELECT 'DeviceIssue',count(*) FROM DeviceIssue UNION ALL SELECT 'Session',count(*) FROM Session;"
```
Expected: `Item=252`, `Device=253`, `Consumable=255`, `ChangeRequest=250`, `DeviceIssue=1`, `Session=8` — hedef değerlerden farklı (kırmızı).

- [x] **Step 2: Sunucuyu durdur ve yedeği al**

Run:
```bash
PID=$(ss -ltnp 2>/dev/null | grep ':3000' | grep -o 'pid=[0-9]*' | head -1 | cut -d= -f2)
if [ -n "$PID" ]; then kill "$PID"; fi
for i in $(seq 1 20); do ss -ltn 2>/dev/null | grep -q ':3000' || break; sleep 0.5; done
mkdir -p /tmp/opencode/cleanup-backup-2026-11-28
cp prisma/dev.db /tmp/opencode/cleanup-backup-2026-11-28/dev.db
cp -a public/uploads /tmp/opencode/cleanup-backup-2026-11-28/uploads
cp mangala-oyunu.jpg /tmp/opencode/cleanup-backup-2026-11-28/mangala-oyunu.jpg
sqlite3 /tmp/opencode/cleanup-backup-2026-11-28/dev.db "PRAGMA integrity_check;"
ls -ld /tmp/opencode/cleanup-backup-2026-11-28/dev.db /tmp/opencode/cleanup-backup-2026-11-28/uploads /tmp/opencode/cleanup-backup-2026-11-28/mangala-oyunu.jpg
```
Expected: port 3000 boş; `integrity_check` çıktısı `ok`; üç yedek yolu listeleniyor.

- [x] **Step 3: DB temizliğini tek transaction'da uygula**

Run:
```bash
sqlite3 prisma/dev.db <<'SQL'
BEGIN;
DELETE FROM ChangeRequest;
DELETE FROM DeviceIssue;
DELETE FROM Session;
DELETE FROM Item;
DELETE FROM Device WHERE id NOT IN (1,2,3);
DELETE FROM Consumable WHERE id NOT IN (1,2,3,4,5);
COMMIT;
SQL
```
Expected: komut exit 0, hata yok. Silme sırası `ChangeRequest` → `DeviceIssue` → `Session` → `Item` → `Device`/`Consumable` şeklinde; `createdById` alanları `Restrict` olduğu için `User` tablosuna dokunulmaz.

- [x] **Step 4: Sayımları doğrula (yeşil)**

Run:
```bash
sqlite3 prisma/dev.db "SELECT 'Item',count(*) FROM Item UNION ALL SELECT 'Status',count(*) FROM Status UNION ALL SELECT 'Area',count(*) FROM Area UNION ALL SELECT 'User',count(*) FROM User UNION ALL SELECT 'Setting',count(*) FROM Setting UNION ALL SELECT 'Device',count(*) FROM Device UNION ALL SELECT 'Consumable',count(*) FROM Consumable UNION ALL SELECT 'ChangeRequest',count(*) FROM ChangeRequest UNION ALL SELECT 'DeviceIssue',count(*) FROM DeviceIssue UNION ALL SELECT 'Session',count(*) FROM Session UNION ALL SELECT 'DeviceSupportedMaterial',count(*) FROM DeviceSupportedMaterial UNION ALL SELECT 'DeviceConsumable',count(*) FROM DeviceConsumable;"
```
Expected: sırasıyla `0,4,10,3,1,3,5,0,0,0,3,1`.

---

### Task 2: Dosyaları temizle, sunucuyu yeniden başlat, doğrula

**Files:**
- Delete (runtime data, gitignored): `public/uploads/*` dışında `.gitkeep`; `mangala-oyunu.jpg`
- Create: `docs/superpowers/plans/2026-11-28-son-temizlik.md` ve `docs/superpowers/specs/2026-11-28-son-temizlik-design.md` commit edilecek

**Interfaces:**
- Consumes: Task 1'in temizlenmiş DB'si ve doğrulanmış yedeği.
- Produces: Temiz dosya ağacı, çalışan sunucu, commit edilmiş tasarım/plan belgeleri.

- [x] **Step 1: Dosya ön durumunu kaydet (kırmızı)**

Run:
```bash
find public/uploads -maxdepth 1 -type f | wc -l
du -sh public/uploads
ls mangala-oyunu.jpg
```
Expected: 1002 dosya, ~67M, dosya mevcut — hedef durumdan farklı (kırmızı).

- [x] **Step 2: Test görsellerini ve ilgisiz görseli sil**

Run:
```bash
find public/uploads -maxdepth 1 -type f ! -name '.gitkeep' -delete
rm mangala-oyunu.jpg
```
Expected: komutlar exit 0; yedek Task 1 Step 2'de doğrulandı.

- [x] **Step 3: Dosya durumunu doğrula (yeşil)**

Run:
```bash
find public/uploads -maxdepth 1 -type f -printf '%f\n'
[ ! -e mangala-oyunu.jpg ] && echo 'mangala_silindi'
git status --short
```
Expected: yalnızca `.gitkeep` listelenir; `mangala_silindi` yazılır; `git status --short` yalnızca iki yeni belgeyi (tasarım ve plan) untracked gösterir, `mangala-oyunu.jpg` görünmez — Step 6'da commit edilir.

- [x] **Step 4: Yeniden build al ve sunucuyu başlat**

Run:
```bash
npm run build > /tmp/opencode/final-cleanup-build.log 2>&1
echo "build_exit=$?"
nohup npm start > /tmp/opencode/final-cleanup-server.log 2>&1 < /dev/null &
for i in $(seq 1 30); do
  code=$(curl -sS -m 2 -o /dev/null -w '%{http_code}' http://127.0.0.1:3000/ 2>/dev/null || true)
  [ "$code" = "200" ] && break
  sleep 1
done
echo "home_http=$code"
```
Expected: `build_exit=0`, `home_http=200`.

- [x] **Step 5: Sayfa ve test doğrulaması**

Run:
```bash
for p in / /items /devices; do
  curl -sS -m 8 -o /dev/null -w "$p %{http_code}\n" "http://127.0.0.1:3000$p"
done
npm test
npm run typecheck
npm run lint
```
Expected: üç sayfa `200`; test 55 dosya / 389 test geçti; typecheck exit 0; lint 0 error / 12 mevcut uyarı. Canlı durum: `/` 8 kayıt (3 korunmuş cihaz + 5 korunmuş sarf), `/items` 0 kayıt, `/devices` 3 kayıt. Bu, spec'in "boş durum/az sayıda kurulum kartı görünür" beklentisiyle uyumludur; kurulum verisi herkese açık listelerde de görünür, yönetim tarafında da durur.

- [x] **Step 6: Belgeleri commit et ve son durumu göster**

Run:
```bash
git add docs/superpowers/specs/2026-11-28-son-temizlik-design.md docs/superpowers/plans/2026-11-28-son-temizlik.md
git commit -m "docs: final cleanup design and plan"
git status --short
git log --oneline -3
```
Expected: yeni commit oluşur; `git status --short` çıktısı boş; son üç commit görünür.
