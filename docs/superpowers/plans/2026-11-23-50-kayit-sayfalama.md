# 50 Kayıtlı Sayfalama Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 6 envanter listesi sayfasında tek seferde en fazla 50 kayıt gösteren, filtreleri koruyan `?page=` sayfalaması eklemek ve ardından yük testi verisini ~1000 kayda indirmek.

**Architecture:** Saf `src/lib/pagination.ts` yardımcısı sayfa aralığını ve URL’leri üretir; tek bir `PaginationControls` bileşeni 6 sayfada aynı arayüzü çizer. Sayfalar mevcut filtre fonksiyonlarını değiştirmeden, filtre sonucu dizisini dilimler; formlar zaten `action`/`method` olmadığı için gönderimde `page` parametresi doğal olarak düşer ve sayfa 1’e dönülür. Veri indirgemesi ayrı, manifest dışı bir geçici betikle yapılır.

**Tech Stack:** Next.js 16.4.6 (App Router, `searchParams` Promise), React 19.3.0, TypeScript, Tailwind, Vitest 2, Prisma 5 / SQLite.

**Spec:** `docs/superpowers/specs/2026-11-23-50-kayit-sayfalama-design.md`

## Global Constraints

- Sayfa boyutu **50**; `PAGE_SIZE` sabiti dışında hiçbir yerde sayı yazılmaz.
- Kapsam yalnızca `/`, `/items`, `/devices`, `/admin`, `/admin/devices`, `/admin/consumables`.
- `?page=` URL’de tutulur; `q`, `type`, `area`, `status`, `createdBy`, `error` filtreleri korunur.
- Geçersiz `page` (0, negatif, sayı değil, dizide birden fazla değer, son sayfadan büyük) güvenli aralığa çekilir.
- Filtre formlarında gizli `page` alanı **olmaz**; çip/Temizle bağlantıları `page` taşımaz; sayfalama bağlantıları filtreleri taşır.
- Sonuç boşsa sayfalama kontrolleri gösterilmez; "Sayfa 1 / 1" sahtesi çizilmez.
- Mevcut sıralama, rozetler, görsel yolları (`uploadUrl`), filtre etiketleri ve React 19 form sözleşmesi (`action`/`method`/`target` yok) değişmez.
- Yeni paket yok; Prisma şeması/migration, `.env`, `NEXT_PUBLIC_BASE_PATH` (boş), `/requests`, `assertAdminAccess`, rota kapıları, öneri form/action’ları dokunulmaz.
- Kök `mangala-oyunu.jpg`, `NeredeO_v1/`, `LOGO/` silinmez/değiştirilmez; `public/uploads/inceleme.jpg` korunur.
- Geçici betikler/raporlar `/tmp/opencode/load-test/` altında; depoya yalnızca spec, plan ve 6 sayfa + 2 `src/lib` + 1 `src/components` dosyası gider.
- Test komutu `npx vitest run <dosya>`; tam doğrulama `npm test`, `npx tsc --noEmit --incremental false`, `npm run lint`.

## Review Focus

- `?page=2&page=3` → Next.js `page` değerini dizi verir; `readPage` sayıya çevirip clamp etmeli, NaN/Infinity üretmemeli. Test: Task 1 `readPage(["2","3"], 10) === 3` ve `readPage("abc", 10) === 1`.
- `?page=999` veya `?page=-4` → son sayfaya/ilk sayfaya çekilmeli, boş liste görünmemeli. Test: Task 1 `readPage("999", 10) === 10`, `readPage("-4", 10) === 1`.
- Filtre + sayfa birlikte → çip kaldırma ve "Temizle" `page`’i düşürmeli, Önceki/Sonraki filtreleri korumalı. Test: Task 1 `pageHref("/items?q=matkap&area=Robotik", 2)` ve Task 3 kaynak testleri.
- Boş filtre sonucu → pager çizilmemeli, `items === []`, `pageCount === 1`. Test: Task 1 `paginate([], 4)`.
- Admin sayfalarında `error` parametresi varken sayfalama → `error` kaybolabilir ama rota/erişim kapısı bozulmaz; sayfa 2 yine 50 kayıt gösterir. Test: Task 4 kaynak testleri + Task 6 curl smoke.

---

### Task 1: Saf sayfalama yardımcısı

**Files:**
- Create: `src/lib/pagination.ts`
- Test: `src/lib/pagination.test.ts`

**Interfaces:**
- Consumes: yok.
- Produces:
  - `export const PAGE_SIZE = 50`
  - `export type PageResult<T> = { items: T[]; page: number; pageCount: number; total: number; start: number; end: number; hasPrev: boolean; hasNext: boolean }`
  - `export function readPage(value: string | string[] | undefined, pageCount: number): number`
  - `export function paginate<T>(rows: readonly T[], page: number): PageResult<T>`
  - `export function pageHref(base: string, page: number): string`

- [ ] **Step 1: `src/lib/pagination.test.ts` dosyasını yaz**

Testler (vitest, `describe`/`it`/`expect`):

```ts
import { PAGE_SIZE, paginate, pageHref, readPage } from "./pagination";

expect(PAGE_SIZE).toBe(50);
expect(readPage(undefined, 7)).toBe(1);
expect(readPage("3", 7)).toBe(3);
expect(readPage("0", 7)).toBe(1);
expect(readPage("-4", 7)).toBe(1);
expect(readPage("abc", 7)).toBe(1);
expect(readPage("999", 7)).toBe(7);
expect(readPage(["2", "3"], 7)).toBe(3);
expect(readPage([], 7)).toBe(1);
expect(readPage("3", 0)).toBe(1);

const rows = Array.from({ length: 120 }, (_, i) => i);
expect(paginate(rows, 1)).toEqual({
  items: rows.slice(0, 50), page: 1, pageCount: 3, total: 120,
  start: 1, end: 50, hasPrev: false, hasNext: true,
});
expect(paginate(rows, 3).items).toEqual(rows.slice(100, 120));
expect(paginate(rows, 3).hasNext).toBe(false);
expect(paginate([], 4)).toEqual({
  items: [], page: 1, pageCount: 1, total: 0,
  start: 0, end: 0, hasPrev: false, hasNext: false,
});

expect(pageHref("/items?q=matkap&area=Robotik", 2)).toBe("/items?q=matkap&area=Robotik&page=2");
expect(pageHref("/devices?page=9", 3)).toBe("/devices?page=3");
expect(pageHref("/admin", 2)).toBe("/admin?page=2");
```

- [ ] **Step 2: testin kırmızı olduğunu doğrula**

Run: `npx vitest run src/lib/pagination.test.ts`
Expected: FAIL — `Cannot find module './pagination'`.

- [ ] **Step 3: `src/lib/pagination.ts` dosyasını yaz**

`readPage`: dizi gelirse **son** geçerli değeri kullan; `Number(value)` ile sayıya çevir, `Number.isInteger` ve `>= 1` kontrolü yap, üst sınır `Math.max(1, pageCount)`. `paginate`: `rows.slice((page-1)*PAGE_SIZE, page*PAGE_SIZE)`, `pageCount = Math.max(1, Math.ceil(rows.length/PAGE_SIZE))`, boş listede `start/end = 0`, dolu listede `start = (page-1)*PAGE_SIZE+1`, `end = Math.min(rows.length, page*PAGE_SIZE)`. `pageHref`: `?` varsa ilk `?` dan böl, `URLSearchParams` ile `page` sil + yeni değeri ekle, boşsa `?page=N`, yoksa `path?page=N`. Dosya başına projedeki iki satırlık `// Sade:` / `// Teknik:` yorum kuralını uygula.

- [ ] **Step 4: testin yeşil olduğunu doğrula**

Run: `npx vitest run src/lib/pagination.test.ts`
Expected: PASS (10 test).

- [ ] **Step 5: commit**

```bash
git add src/lib/pagination.ts src/lib/pagination.test.ts
git commit -m "feat: add pure 50-row pagination helpers"
```

---

### Task 2: Ortak sayfalama kontrolleri

**Files:**
- Create: `src/components/PaginationControls.tsx`
- Test: `src/test/paginationControls.test.tsx`

**Interfaces:**
- Consumes: Task 1 `PageResult<T>` tipinin alan adları ve `pageHref`.
- Produces: `export default function PaginationControls(props: { base: string; result: { page: number; pageCount: number; total: number; start: number; end: number; hasPrev: boolean; hasNext: boolean } }): React.ReactElement | null`

- [ ] **Step 1: bileşen testini yaz**

`src/test/paginationControls.test.tsx` — vitest + `react-dom/server` `renderToStaticMarkup` ile:

```tsx
const base = { page: 2, pageCount: 5, total: 220, start: 51, end: 100, hasPrev: true, hasNext: true };
const html = renderToStaticMarkup(<PaginationControls base="/items?q=matkap" result={base} />);
expect(html).toContain("Sayfa 2 / 5");
expect(html).toContain("220 kayıttan 51-100 arası gösteriliyor");
expect(html).toContain('href="/items?q=matkap&page=1"');
expect(html).toContain('href="/items?q=matkap&page=3"');
expect(html).toContain("Önceki");
expect(html).toContain("Sonraki");

const only = renderToStaticMarkup(<PaginationControls base="/admin" result={{ page: 1, pageCount: 1, total: 3, start: 1, end: 3, hasPrev: false, hasNext: false }} />);
expect(only).toBe("");
```

Not: `&` işareti markup’ta `&amp;` olarak çıkabilir; testte `q=matkap&amp;page=1` alternatifini de kabul et. Boş sonuçta `pageCount = 1` ve `total = 0` ise bileşen `null` döner (ikinci test `total: 3` ile tek sayfa kontrolüdür; ayrıca `total: 0` için de `null` beklentisi ekle).

- [ ] **Step 2: testin kırmızı olduğunu doğrula**

Run: `npx vitest run src/test/paginationControls.test.tsx`
Expected: FAIL — modül yok.

- [ ] **Step 3: bileşeni yaz**

`total === 0 || pageCount <= 1` ise `null`. Aksi halde `<nav>` içinde sırayla: `Önceki` (`hasPrev` ise `pageHref(base, page-1)` Link, değilse `<span aria-disabled>`), `Sayfa {page} / {pageCount}`, `Sonraki` (`hasNext` ise Link, değilse disabled span), ve ayrı bir `<p>`/`span` içinde `{total} kayıttan {start}-{end} arası gösteriliyor`. Tailwind sınıfları mevcut filtre çipleriyle uyumlu olsun; `aria-label="Sayfalama"` ekle. Sunucu bileşeni ('use client' yok).

- [ ] **Step 4: testin yeşil olduğunu doğrula**

Run: `npx vitest run src/test/paginationControls.test.tsx`
Expected: PASS.

- [ ] **Step 5: commit**

```bash
git add src/components/PaginationControls.tsx src/test/paginationControls.test.tsx
git commit -m "feat: add shared pagination controls"
```

---

### Task 3: Herkese açık listeleri sayfala (`/`, `/items`, `/devices`)

**Files:**
- Modify: `src/app/page.tsx`
- Modify: `src/app/items/page.tsx`
- Modify: `src/app/devices/page.tsx`
- Test: `src/test/publicPagination.test.ts`

**Interfaces:**
- Consumes: Task 1 `readPage`, `paginate`, `pageHref`; Task 2 `PaginationControls`.
- Produces: 3 rota `?page=` destekler; filtre bağlantıları (`inventoryQuery`, `listQuery`, `listChips`) değişmez.

- [ ] **Step 1: kaynak testini yaz**

`src/test/publicPagination.test.ts` — `readFileSync` + `expect(...).toContain(...)`:

- `/` için: `readPage`, `paginate`, `PaginationControls`, `inventoryQuery(EMPTY_FILTERS)` ifadeleri dosyada geçer; `<form key={`q=${q}&kind=${kind}&area=${area}&status=${status}`}` satırı **değişmemiş** olsun; `unified.map` doğrudan değil `pageRows.items.map` kullanılsın.
- `/items` için: `readPage`, `paginate`, `PaginationControls`, `listFormKey(filters)` ifadeleri geçer; `rows.map` yerine `pageRows.items.map`.
- `/devices` için: aynı şekilde `readPage`, `paginate`, `PaginationControls`, `listFormKey(filters)`; `devices.map` yerine `pageRows.items.map`.
- 3 dosyada da `name="page"` veya `type="hidden"` **bulunmasın**, `<form` satırında `action=`/`method=`/`target=` **bulunmasın**.

- [ ] **Step 2: testin kırmızı olduğunu doğrula**

Run: `npx vitest run src/test/publicPagination.test.ts`
Expected: FAIL (henüz `readPage` kullanılmıyor).

- [ ] **Step 3: 3 sayfayı değiştir**

Her sayfada:
1. `searchParams` tipine `page?: string | string[]` ekle (mevcut filtre alanları korunur).
2. Filtrelenmiş `rows` dizisi oluşturulduktan sonra iki aşamalı çağrı yap: önce `const probe = paginate(rows, 1)`, sonra `const paged = paginate(rows, readPage(rawPage, probe.pageCount))`. `rawPage`, `await searchParams` sonucundaki `page` alanıdır.
3. Kart listesini `paged.items.map` ile değiştir; boş durum kontrolü `rows.length === 0` / `paged.total === 0` olarak kalsın.
4. Liste bittikten sonra `<PaginationControls base={ilgiliQuery} result={paged} />` ekle:
   - `/` → `base={inventoryQuery({ q, kind, area, status })}`
   - `/items` → `base={listQuery("/items", filters)}`
   - `/devices` → `base={listQuery("/devices", filters)}`
5. Dosya üst yorumundaki `// Teknik:` satırına sayfalama notunu ekle.

- [ ] **Step 4: testin yeşil olduğunu doğrula**

Run: `npx vitest run src/test/publicPagination.test.ts`
Expected: PASS.

- [ ] **Step 5: commit**

```bash
git add src/app/page.tsx src/app/items/page.tsx src/app/devices/page.tsx src/test/publicPagination.test.ts
git commit -m "feat: paginate public inventory lists"
```

---

### Task 4: Admin listeleri sayfala (`/admin`, `/admin/devices`, `/admin/consumables`)

**Files:**
- Modify: `src/app/admin/(protected)/page.tsx`
- Modify: `src/app/admin/(protected)/devices/page.tsx`
- Modify: `src/app/admin/(protected)/consumables/page.tsx`
- Test: `src/test/adminPagination.test.ts`

**Interfaces:**
- Consumes: Task 1 + Task 2; `adminItemQuery(filters)` mevcut filtre URL’sini üretir.
- Produces: 3 admin rotası `?page=` destekler; `assertAdminAccess` ve rota kapıları değişmez.

- [ ] **Step 1: kaynak testini yaz**

`src/test/adminPagination.test.ts`:

- 3 dosyada `readPage`, `paginate`, `PaginationControls` geçer.
- `/admin` için `adminItemFormKey(filters)` korunur, `rows.map` → `paged.items.map`, pager `base={adminItemQuery(filters)}`.
- `/admin/devices` ve `/admin/consumables` için `searchParams` tipinde `page?: string | string[]` ve pager `base="/admin/devices"` / `base="/admin/consumables"`.
- 3 dosyada da `name="page"`, `<form ... action=|method=|target=` yok; `/admin` layout/layout.tsx’teki `admin:access` ve `redirect("/login")` ifadeleri bozulmamış (kaynak testi).

- [ ] **Step 2: testin kırmızı olduğunu doğrula**

Run: `npx vitest run src/test/adminPagination.test.ts`
Expected: FAIL.

- [ ] **Step 3: 3 admin sayfasını değiştir**

Task 3’teki aynı iki aşamalı `paginate` deseni; `/admin` zaten `rows` dizisine sahip (filtre sonucu), boş durumlar `items.length === 0` ve `rows.length === 0` korunur. `readPage` çağrısında `probe.pageCount` kullanılır; `rawPage` adı Task 3 ile aynıdır. Admin devices/consumables `searchParams` tipini `{ error?: string; page?: string | string[] }` yapar, `const { error, page: rawPage } = await searchParams;` kullanır; tablo satırlarını `paged.items.map` ile çizer, "Henüz cihaz yok." / "Henüz kayıt yok." satırlarını `paged.total === 0` koşuluna bağlar.

- [ ] **Step 4: testin yeşil olduğunu doğrula**

Run: `npx vitest run src/test/adminPagination.test.ts`
Expected: PASS.

- [ ] **Step 5: commit**

```bash
git add "src/app/admin/(protected)/page.tsx" "src/app/admin/(protected)/devices/page.tsx" "src/app/admin/(protected)/consumables/page.tsx" src/test/adminPagination.test.ts
git commit -m "feat: paginate admin inventory lists"
```

---

### Task 5: Yük testi verisini ~1000 kayda indir

**Files:**
- Create: `/tmp/opencode/load-test/reduce-to-1000.mjs`
- Produces: `/tmp/opencode/load-test/state/reduce-report.json`; DB’de 4 tabloda toplam ~1009 kayıt; `public/uploads` altında yalnızca korunan kayıtların görselleri + `inceleme.jpg` + `mangala-oyunu.jpg`.

- [ ] **Step 1: betiğin kuru çalışma testini yaz**

`/tmp/opencode/load-test/verify-reduce.mjs` — `--dry-run` çıktısını `execFileSync` ile alıp `reduce-report.json` içinde `wouldDeleteRows > 0`, `wouldDeleteFiles > 0`, `keptPerKind` değerlerinin her biri `>= 250` olduğunu doğrular; gerçek silme yapmaz. Ayrıca `inceleme.jpg` ve `mangala-oyunu.jpg` raporda `protectedFiles` listesinde geçer.

- [ ] **Step 2: testin kırmızı olduğunu doğrula**

Run: `cd /tmp/opencode/load-test && node verify-reduce.mjs`
Expected: FAIL — betik yok.

- [ ] **Step 3: betiği yaz**

`loadEnv()` + `createRequire` ile Prisma. Kurallar:
- Test satırı: `item/device/consumable` için `name` `Yük Testi ` ile başlayan; `changeRequest` için `payload` içinde `"sourceName":"inceleme-` geçen.
- Her model için test satırlarını `id asc` ile sırala, **ilk 250**'sini koru, gerisini `deleteMany({ id: { in: ids } })` ile 100’erli parçalarda sil.
- Test olmayan satırlara (baseline: item 1, device 3, consumable 5) dokunma.
- Korunan satırların `imagePath` değerlerinden bir `Set` oluştur; `public/uploads` dizgisini gez, sette olmayan ve `inceleme.jpg`/`mangala-oyunu.jpg` olmayan dosyaları sil (bootstrap dosyaları ve selftest kalıntıları dahil).
- `--dry-run` yalnızca sayar, yazmaz; varsayılan `--apply` siler. Raporu `state/reduce-report.json` yazar. Token/.env değeri yazdırmaz.

- [ ] **Step 4: kuru testi yeşilleştir ve uygula**

Run: `cd /tmp/opencode/load-test && node verify-reduce.mjs && node reduce-to-1000.mjs --apply`
Expected: raporda silinen satır sayısı ~67.000, silinen dosya ~68.000; son DB sayıları `item ≈ 251`, `device ≈ 253`, `consumable ≈ 255`, `changeRequest = 250`; uploads boyutu birkaç MB’a düşer.

- [ ] **Step 5: commit yok**

```bash
# /tmp altındaki betik ve raporlar depoya eklenmez.
```

---

### Task 6: Tam doğrulama ve teslim

**Files:**
- Modify: `docs/superpowers/specs/2026-11-23-50-kayit-sayfalama-design.md`
- Modify: `.superpowers/sdd/.../progress.md` (yük testi defteri: iptal edilen koşu ve veri indirgeme notu)

**Interfaces:**
- Consumes: Task 1–5 çıktıları.

- [ ] **Step 1: statik doğrulama**

Run: `npx tsc --noEmit --incremental false && npm run lint && npm test`
Expected: hepsi PASS; test sayısı önceki 360 + yeni testler.

- [ ] **Step 2: canlı HTTP smoke (3000 portu açık)**

Run:

```bash
for u in '/' '/items' '/devices' '/admin' '/admin/devices' '/admin/consumables' \
  '/?page=2' '/items?page=999' '/devices?page=abc' \
  '/admin?page=2' '/admin/devices?page=2' '/admin/consumables?page=2'; do
  printf '%s -> ' "$u"
  curl -s -o /tmp/opencode/load-test/state/smoke.html -w '%{http_code}\n' \
    -H "Cookie: $(cat /tmp/opencode/load-test/state/cookie.header)" "http://localhost:3000$u"
done
```

Expected: anon rotalar 200; admin rotalar çerezle 200; sayfa HTML’inde en fazla 50 kart ve `Sayfa N / M` metni görünür; `?page=999` son sayfaya, `?page=abc` 1. sayfaya düşer.

- [ ] **Step 3: DB ve dosya doğrulama**

Run: `/tmp/opencode/load-test/verify-reduce.mjs --check-applied` veya doğrudan Prisma count + `ls public/uploads | wc -l`.
Expected: 4 tablo toplam ~1009; `inceleme.jpg` ve `mangala-oyunu.jpg` mevcut; `npx prisma migrate status` temiz.

- [ ] **Step 4: spec durumunu güncelle ve commit**

Spec dosyasındaki `**Durum: onaylandı ve uygulanacak**` satırını `**Durum: onaylandı ve uygulandı**` yap; ölçüm/sonuç kısa özetini (sayfa boyutu, kapsam, DB son sayıları) ekle.

```bash
git add docs/superpowers/specs/2026-11-23-50-kayit-sayfalama-design.md
git commit -m "docs: pagination design applied and verified"
```

- [ ] **Step 5: çalışma ağacı kontrolü**

Run: `git status -sb`
Expected: `## main`, beklenmeyen değişiklik yok (`mangala-oyunu.jpg` kullanıcı dosyası dokunulmadan duruyor).
