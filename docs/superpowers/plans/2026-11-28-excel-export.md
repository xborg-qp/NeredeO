# Envanter Excel Dışa Aktarma Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Yalnızca süper adminin erişebildiği, tek butonla açılan bir seçim sayfasından envanteri alan bazlı sayfalarla ve gömülü görsellerle `.xlsx` olarak indirmek.

**Architecture:** `exceljs` sunucu tarafında workbook üretir; sayfalar DB'deki `Area.name` değerlerinden türetilir, her sayfa 5. satırdan itibaren kayıtları ve 48px gömülü görselleri içerir. `/admin` sayfasındaki tek buton `/admin/export` seçim sayfasına götürür; dört hazır bağlantı `GET /admin/export/download?kind=...` rotasına POST etmeden indirir. Yetki hem sayfada hem rotada kontrol edilir; indirme sonrası DB temiz bırakılır.

**Tech Stack:** Next.js 16.4.6 App Router, React 19, TypeScript, Prisma 5.22 + SQLite, ExcelJS 4.x, Vitest 2.1.9, Tailwind CSS 4.3.3.

**Spec:** `docs/superpowers/specs/2026-11-28-excel-export-design.md`

## Global Constraints

- Yalnızca `SUPER_ADMIN` (`can(actor, "super:manage")`); `ADMIN` ve `USER` butonu görmez, sayfaya/rotaya erişemez.
- Arayüzde metin kutusu/select **yok**; kapsam seçimi dört hazır bağlantıyla yapılır: `all`, `items`, `devices`, `consumables`.
- Her seçenekte sayfalar alan adlarına göre ayrılır; `all` her alan sayfasında üç türü, tür seçenekleri yalnızca o türü içerir.
- Alanı olmayan kayıt `Alan Belirtilmemiş` sayfasına gider; kaydı olmayan alan için boş sayfa açılmaz; hiç kayıt yoksa tek `Envanter` sayfası.
- Sayfa adı Excel'in 31 karakter sınırına kırpılır, yasaklı karakterler (`\ / ? * [ ] :`) temizlenir, çakışmalarda son ek eklenir.
- Sütunlar: `ID`, `Ad`, `Tür`, `Marka/Model`, `Alan`, `Durum`, `Stok`, `Ekleyen`, `Görsel`, `Oluşturulma`.
- Görsel yolu yalnızca `/uploads/...` ve `..`/`\\` içermeyen değerlerle çözümlenir (`resolveUploadFilePath`); dosya yoksa hücre boş kalır.
- Stil referansı: lacivert `#17324F`, teal `#087E8B`, açık mavi `#EAF3F6`, birleştirilmiş başlık bandı, alt başlık, 5. satırda kalın başlıklar, donmuş başlık satırı. Örnekteki "GENEL ÖZET + 10 atölye sayfası" yapısı kopyalanmaz.
- Dosya adı `neredeo-envanter-<tür>-<YYYY-MM-DD>.xlsx` (tür `all` ise `neredeo-envanter-<tarih>.xlsx`).
- Şema, migration, `.env`, mevcut sayfaların düzeni, filtreler, sayfalama ve RBAC kuralları değişmez.
- Kök dizindeki `PROGEB_Atolye_Envanter_Takip_2026_2027.xlsx` yalnızca stil referansıdır; commit edilmez, ürüne kopyalanmaz, `.gitignore`'a eklenmez. `git status --short` bu dosyayı untracked göstermeye devam eder; bu beklenen durumdır.
- Canlı smoke sonrası eklenen `Session` satırı silinir; DB `Session=0` kalır.

## Review Focus

- **Yetki sızıntısı:** `ADMIN`/`USER` butonu görmemeli ve indirme rotasından XLSX alamamalı → Task 2 Step 1, Task 3 Step 1.
- **Alan bazlı sayfa adı:** 31 karakter, yasak karakter, çakışma ve alanı olmayan kayıt doğru sayfaya gitmeli → Task 1 Step 1.
- **Güvenli görsel yolu:** `/uploads/../x.png` atlanmalı, eksik dosya istisna fırlatmamalı → Task 1 Step 1.
- **Boş envanter:** geçerli XLSX ve tek `Envanter` sayfası üretilmeli → Task 1 Step 1.
- **İndirme sözleşmesi:** `Content-Type`, `Content-Disposition: attachment` ve ZIP imzası (`PK`) doğru olmalı → Task 2 Step 1, Task 4 Step 3.
- **Paket bütünlüğü:** `exceljs` Turbopack tarafından sunucu chunk'ına gömülür; standalone sunucu çalışıp indirme 200 dönmeli, portatif pakette görsel yolu `NEREDEO_UPLOADS_DIR` ile çözülmeli → Task 4 Step 2.

---

### Task 1: ExcelJS bağımlılığı ve alan bazlı workbook servisi

**Files:**
- Modify: `package.json`, `package-lock.json` (`npm install exceljs`)
- Create: `src/services/export.service.ts`
- Test: `src/services/export.service.test.ts`
- Modify (docs): `docs/superpowers/specs/2026-11-28-excel-export-design.md`, `docs/superpowers/plans/2026-11-28-excel-export.md` (commit)

**Interfaces:**
- Consumes: `PrismaClient` (varsayılan `@/lib/prisma`), `resolveUploadFilePath`, `listAreas` benzeri alan verisi.
- Produces: `export type ExportKind = "all" | "items" | "devices" | "consumables"`; `export function isExportKind(value: string | null | undefined): value is ExportKind`; `export async function buildInventoryXlsx(kind: ExportKind, client: PrismaClient = prisma): Promise<Buffer>`.

- [ ] **Step 1: Kırmızı testleri yaz**

`src/services/export.service.test.ts` içinde `createTestDb()` (`src/test/testDb.ts`) ile gerçek SQLite, geçici `NEREDEO_UPLOADS_DIR` ve 1×1 PNG buffer kullan. Test adları ve assertion'lar:
  - `isExportKind` dört geçerli değeri kabul eder, `"bad"`/`null` reddeder.
  - `buildInventoryXlsx("all", db.client)`: iki alan, her alanda bir eşya; ayrıca cihaz ve sarf; alan adlarına göre iki sayfa; 5. satır başlıkları; `Tür` sütunu; görsel olan kaydın workbook'unda 1 gömülü görsel.
  - `unsafe imagePath` (`/uploads/../secret.png`) ve var olmayan dosya istisna fırlatmaz, hücre boş kalır.
  - sarf malzemesi için alan, ilişkili ilk cihazın alanından gelir; ilişki yoksa `Alan Belirtilmemiş`.
  - boş DB → tek `Envanter` sayfası ve geçerli XLSX (`PK` imzası).
  - `kind="devices"` → yalnızca cihaz satırları, yine alan sayfalarında.

- [ ] **Step 2: Kırmızıyı doğrula**

Run: `npx vitest run src/services/export.service.test.ts`
Expected: FAIL — `exceljs` çözümlenemiyor / `export.service` bulunamıyor.

- [ ] **Step 3: Bağımlılığı ekle**

Run: `npm install exceljs`
Expected: exit 0; `package.json` ve `package-lock.json` güncellenir.

- [ ] **Step 4: Servisi uygula**

`src/services/export.service.ts`:
  - `buildInventoryXlsx(kind, client)`: eşya/cihaz/sarfı `client` üzerinden `include: { area: true, createdBy: true }` (sarf için `devices: { include: { device: { include: { area: true } } } }`) ile oku; kayıtları alan adına göre grupla; sarf alanı ilişkili ilk cihazın `area.name` değeri, yoksa `Alan Belirtilmemiş`.
  - Her alan için bir worksheet: 1–2. satır birleştirilmiş başlık, 3. satır alt başlık, 5. satırda sütun başlıkları, `views` donmuş başlık; renkler `#17324F`, `#087E8B`, `#EAF3F6`; sütun genişlikleri `[10, 28, 14, 22, 24, 18, 10, 20, 14, 20]`.
  - Görsel: `resolveUploadFilePath(row.imagePath)` ile yol çözülür; dosya okunabiliyorsa `workbook.addImage({ buffer, extension })` ve hücreye `addImage(image, { editAs: "oneCell", width: 48, height: 48 })`; satır yüksekliği ~40.
  - `workbook.xlsx.writeBuffer()` → `Buffer.from(buffer)` döndür; dosya adı üretimi route'a ait olsun.

- [ ] **Step 5: Yeşili doğrula**

Run: `npx vitest run src/services/export.service.test.ts`
Expected: PASS, tüm testler yeşil.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json src/services/export.service.ts src/services/export.service.test.ts docs/superpowers/specs/2026-11-28-excel-export-design.md docs/superpowers/plans/2026-11-28-excel-export.md
git commit -m "feat: add area-based inventory xlsx export service"
```

---

### Task 2: İndirme route handler'ı ve yetki kapısı

**Files:**
- Create: `src/app/admin/export/download/route.ts`
- Test: `src/app/admin/export/download/route.test.ts`

**Interfaces:**
- Consumes: `isExportKind`, `buildInventoryXlsx` (Task 1); `getActor`, `can` (`@/services/authorization`).
- Produces: `export async function GET(request: Request): Promise<Response>` — geçersiz `kind` → 400; yetkisiz → 307 (`/login` veya `/admin`); başarılı → 200 XLSX.

- [ ] **Step 1: Kırmızı testleri yaz**

`route.test.ts` içinde `vi.mock("@/services/authorization")` ve `vi.mock("@/services/export.service")`. Assertion'lar:
  - `getActor` → `{ role: "ADMIN" }` ise `GET` 307 döner, `buildInventoryXlsx` çağrılmaz.
  - `kind=bad` → 400.
  - `getActor` → `{ role: "SUPER_ADMIN" }` ve `kind=items` → 200; `Content-Type` XLSX MIME; `Content-Disposition` `attachment; filename*=UTF-8''...` veya ASCII güvenli dosya adı; gövde `PK` ile başlar; `buildInventoryXlsx("items")` bir kez çağrılır.

- [ ] **Step 2: Kırmızıyı doğrula**

Run: `npx vitest run src/app/admin/export/download/route.test.ts`
Expected: FAIL — route modülü yok.

- [ ] **Step 3: Route'u uygula**

`route.ts`: `new URL(request.url).searchParams.get("kind")`; `isExportKind` doğrulaması; `getActor()` + `can(actor, "super:manage")`; dosya adını Task 1 kuralıyla üret; `new Response(buffer, { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${asciiName}"` } })`. Next rotası `export const dynamic = "force-dynamic";`.

- [ ] **Step 4: Yeşili doğrula**

Run: `npx vitest run src/app/admin/export/download/route.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/admin/export/download/route.ts src/app/admin/export/download/route.test.ts
git commit -m "feat: add super-admin xlsx download route"
```

---

### Task 3: Tek buton ve seçim sayfası

**Files:**
- Modify: `src/app/admin/(protected)/page.tsx` (Tek buton ekle)
- Create: `src/app/admin/export/page.tsx`
- Test: `src/app/admin/export/page.test.ts`; Modify: `src/app/admin/(protected)/page.test.ts`

**Interfaces:**
- Consumes: `getActor`, `can` (Task 2'de kullanılan aynı API); `renderToStaticMarkup` test deseni.
- Produces: `/admin/export` sayfası ve `/admin` üzerinde `Excel'e Aktar` bağlantısı; seçim bağlantıları `?kind=all|items|devices|consumables`.

- [ ] **Step 1: Kırmızı testleri yaz**

  - `page.test.ts` (yeni): `SUPER_ADMIN` actor için HTML'de dört bağlantı ve açıklama metni (`Görseller dosyanın içine gömülür`) var; `ADMIN`/`USER` için `redirect("/admin")` çağrılır, seçim bağlantıları yok.
  - `src/app/admin/(protected)/page.test.ts`: mevcut `vi.hoisted` mock'larına `getActor` ve `can` ekle (`can` varsayılan `false`, testte `true` yapılır); `SUPER_ADMIN` için HTML'de `Excel'e Aktar` ve `href="/admin/export"` var; `ADMIN` için bu metin yok.

- [ ] **Step 2: Kırmızıyı doğrula**

Run: `npx vitest run src/app/admin/export/page.test.ts src/app/admin/(protected)/page.test.ts`
Expected: FAIL — yeni sayfa yok / buton yok.

- [ ] **Step 3: Sayfayı ve butonu uygula**

  - `src/app/admin/export/page.tsx`: `getActor()` + `can(actor, "super:manage")` değilse `redirect("/admin")`; dört kart bağlantısı (`/admin/export/download?kind=...`) ve kısa açıklama; mevcut Tailwind sınıfı alışkanlığı (`rounded-lg border bg-white p-5`).
  - `src/app/admin/(protected)/page.tsx`: başlıktaki buton grubuna `can(actor, "super:manage")` koşullu `<Link href="/admin/export">Excel'e Aktar</Link>` ekle; aktörü `getActor()` ile al (sayfa zaten admin layout arkasında); mevcut filtre/sıralama koduna dokunma.

- [ ] **Step 4: Yeşili doğrula**

Run: `npx vitest run src/app/admin/export/page.test.ts src/app/admin/(protected)/page.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/admin/export/page.tsx src/app/admin/export/page.test.ts "src/app/admin/(protected)/page.tsx" "src/app/admin/(protected)/page.test.ts"
git commit -m "feat: add single export button and selection page"
```

---

### Task 4: Tam doğrulama, canlı smoke ve temiz durum

**Files:**
- Modify (runtime only): `prisma/dev.db` (smoke oturumu eklenip silinir)
- No source changes expected.

**Interfaces:**
- Consumes: Task 1–3'ün commit'leri.
- Produces: doğrulanmış uygulama; `Session=0`; temiz çalışma ağacı.

- [ ] **Step 1: Statik doğrulama**

Run: `npm test && npm run typecheck && npm run lint && npm run build`
Expected: test 58 dosya / 403+ test geçti; typecheck 0; lint 0 error (12 mevcut uyarı); build exit 0. Turbopack `exceljs`'i sunucu chunk'ına gömer; standalone'da ayrı klasör aranmaz. Doğrulama: `grep -c exceljs '.next/server/chunks/'*.js` > 0 ve `.next/standalone/server.js` ile port 3100'da `?kind=all` indirmesi 200 + geçerli XLSX.

- [ ] **Step 2: Sunucuyu yeniden başlat**

Run:
```bash
PID=$(ss -ltnp 2>/dev/null | grep ':3000' | grep -o 'pid=[0-9]*' | head -1 | cut -d= -f2)
if [ -n "$PID" ]; then kill "$PID"; fi
for i in $(seq 1 20); do ss -ltn 2>/dev/null | grep -q ':3000' || break; sleep 0.5; done
nohup npm start > /tmp/opencode/excel-export-server.log 2>&1 < /dev/null &
for i in $(seq 1 30); do code=$(curl -sS -m 2 -o /dev/null -w '%{http_code}' http://127.0.0.1:3000/ 2>/dev/null || true); [ "$code" = "200" ] && break; sleep 1; done
echo "home=$code"
```
Expected: `home=200`.

- [ ] **Step 3: Süper admin ile canlı smoke ve temizlik**

Run:
```bash
TOKEN=$(node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))")
HASH=$(node -e "console.log(require('crypto').createHash('sha256').update(process.argv[1]).digest('hex'))" "$TOKEN")
EXP=$(( $(date +%s%3N) + 3600000 ))
sqlite3 prisma/dev.db "INSERT INTO Session (userId, tokenHash, expiresAt) VALUES (4, '$HASH', $EXP);"
curl -sS -m 10 -H "Cookie: neredeo_admin=$TOKEN" http://127.0.0.1:3000/admin -o /tmp/opencode/export-admin.html
curl -sS -m 10 -H "Cookie: neredeo_admin=$TOKEN" http://127.0.0.1:3000/admin/export -o /tmp/opencode/export-page.html
for k in all items devices consumables; do
  curl -sS -m 30 -H "Cookie: neredeo_admin=$TOKEN" "http://127.0.0.1:3000/admin/export/download?kind=$k" -o "/tmp/opencode/export-$k.xlsx" -w "$k %{http_code}\n"
done
sqlite3 prisma/dev.db "DELETE FROM Session;"
```
Expected: `/admin` HTML `Excel'e Aktar`; `/admin/export` dört `?kind=` bağlantısı; dört indirme `200`; her dosya `file /tmp/opencode/export-*.xlsx` → Microsoft Excel 2007+; `python3 -c "import zipfile;print(len(zipfile.ZipFile('/tmp/opencode/export-all.xlsx').namelist()))"` > 0; `sqlite3 prisma/dev.db "SELECT count(*) FROM Session;"` → `0`.

- [ ] **Step 4: Yetki red smokesı ve son durum**

Run:
```bash
curl -sS -m 10 -o /dev/null -w "no_cookie %{http_code}\n" http://127.0.0.1:3000/admin/export
curl -sS -m 10 -o /dev/null -w "no_cookie_download %{http_code}\n" "http://127.0.0.1:3000/admin/export/download?kind=all"
git status --short
git log --oneline -5
```
Expected: iki istek de oturumsuz yönlendirme (307) döner; `git status --short` yalnızca `?? PROGEB_Atolye_Envanter_Takip_2026_2027.xlsx` gösterir (kullanıcı dosyasına dokunulmadı); son dört commit görünür.

- [ ] **Step 5: Rapor**

Run: `sqlite3 prisma/dev.db "SELECT 'Session',count(*) FROM Session UNION ALL SELECT 'Item',count(*) FROM Item;"`
Expected: `Session|0`, `Item|0` — temizlik değişmedi.
