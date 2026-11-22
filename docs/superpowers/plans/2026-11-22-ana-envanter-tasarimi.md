# Ana Envanter Ekranı Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ana envanter sayfasını onaylanan dört görsel karara göre düzenlemek: rozetli başlık, katlanır filtre + çipler, tek satırlık büyük kartlar ve Lottie'lı iki ayrı boş durum.

**Architecture:** Sayfa sunucu bileşeni olarak kalır; filtre paneli `<details>` ile, çipler `<Link>` ile yapılır. Çip/URL mantığı saf bir yardımcıdosyada (`inventoryFilters.ts`) test edilir. Lottie için tek küçük istemci bileşeni eklenir; veri katmanı, filtreleme mantığı ve diğer ekranlar değişmez. Her görev kendi testiyle biter ve ayrı commit edilir.

**Tech Stack:** Next.js 16.4.6 (App Router, async searchParams), React 19.3.0, Tailwind CSS 4.3.3, lottie-web 5.12.2, TypeScript 5, Vitest 2.1.9, Node 22 LTS.

**Spec:** `docs/superpowers/specs/2026-11-22-ana-envanter-tasarimi-design.md`

## Global Constraints

- Eski `NeredeO_v1` salt referans; dokunulmaz. Yeni klasör: `NeredeO`. Kök temiz kalır; geliştirme betikleri `scripts/dev/`, portable betikler `scripts/portable/`.
- Kod yazmadan önce `node_modules/next/dist/docs/` içinden ilgili Next 16 rehberi okunur (`AGENTS.md` kuralı); özellikle istemci bileşenleri ve statik dosyalar.
- Her `.ts/.tsx` dosyasının başındaki kısa Sade + Teknik notu korunur; yeni dosyalarda aynı biçim yazılır.
- `@ts-ignore`, `any` ve gereksiz import silme kullanılmaz; yeni import yalnızca kullanılan semboller için eklenir.
- `.env` değerleri yazılmaz/ekrana basılmaz; gerçek `.env` git dışında. `NEXT_PUBLIC_BASE_PATH` bu kurulumda boş; `npm ci` ve `next start` temel akıştır.
- Migration yazılmaz, `prisma migrate dev` çalıştırılmaz, `dev.db` taşınmaz.
- Lottie varlığı: `public/animations/bos-durum-animasyonu.json` (kullanıcının dosyası, kökten taşındı). Başka animasyon üretilmez.
- Doğrulama her görevde ilgili test dosyasıyla yapılır; tüm iş bitince `npm test`, `npx tsc --noEmit --incremental false`, `npm run lint`.

## Review Focus

- Filtre çipi kaldırılınca diğer parametreler korunmalı ve değerler URL için kodlanmalı → Task 2 Step 1 (`inventoryQuery` omit testi), Task 3 Step 1 (`href` iddiası).
- Filtre yokken boş liste “hiç kayıt yok”, filtre uygulanıp sonuç yoksa “filtre boş” mesajı görünmeli → Task 4 Step 1 (iki ayrı test).
- Lottie dosya yolu alt klasör deploy'da prefixlenmeli ve JSON geçerli olmalı → Task 1 Step 1 (varlık + `appPath` testi).
- `imagePath` boş kayıtta kart kırılmamalı, “Fotoğraf eklenmedi” görünmeli → Task 4 Step 1.
- `createdBy` boş kayıtta katkıda bulunan rozeti “Bilinmiyor” yazmalı → Task 4 Step 1.

---

### Task 1: Lottie bağımlılığı ve boş durum animasyonu

**Files:**
- Modify: `package.json`, `package-lock.json`
- Create: `src/components/EmptyStateLottie.tsx`
- Test: `src/components/EmptyStateLottie.test.ts`

**Interfaces:**
- Consumes: `appPath(path, basePath?)` — `src/lib/paths.ts`; imza değişmez.
- Produces: `export default function EmptyStateLottie({ className }: { className?: string })`; varsayılan `className` `h-[170px] w-[170px]`, kök eleman `aria-hidden="true"`. `fetch(appPath("/animations/bos-durum-animasyonu.json"))` ile JSON alınır, `lottie.loadAnimation({ renderer: "svg", loop: true, autoplay: true, animationData })` çağrılır, `setSpeed(1)` uygulanır, cleanup'da `destroy()` yapılır. Hata durumunda sessizce boş kalır.

- [ ] **Step 1: Failing test yaz**

`src/components/EmptyStateLottie.test.ts` dosyasını Sade + Teknik notuyla oluştur. `node:fs` kullan: `const componentPath = new URL("./EmptyStateLottie.tsx", import.meta.url)` ve `const assetPath = new URL("../../public/animations/bos-durum-animasyonu.json", import.meta.url)`. JSON dosyasını oku, `JSON.parse` sonucunu `type LottieData = { nm: string; fr: number; op: number; layers: unknown[] }` olarak tipiple. Testler:

```ts
it("istemci bileşeni lottie oynatıcısını kurar", () => {
  expect(existsSync(componentPath)).toBe(true);
  const source = readFileSync(componentPath, "utf8");
  expect(source).toContain('"use client"');
  expect(source).toContain("loadAnimation");
});

it("boş durum animasyon dosyası geçerli bir Lottie", () => {
  expect(data.fr).toBeGreaterThan(0);
  expect(data.op).toBeGreaterThan(data.fr);
  expect(data.layers.length).toBeGreaterThan(0);
});

it("animasyon yolu alt klasör deploy'da prefixlenir", () => {
  expect(appPath("/animations/bos-durum-animasyonu.json", "/neredeo"))
    .toBe("/neredeo/animations/bos-durum-animasyonu.json");
  expect(appPath("/animations/bos-durum-animasyonu.json", ""))
    .toBe("/animations/bos-durum-animasyonu.json");
});
```

- [ ] **Step 2: Testin başarısız olduğunu doğrula**

Run: `npx vitest run src/components/EmptyStateLottie.test.ts`
Expected: FAIL — `EmptyStateLottie.tsx` henüz yok, ilk test `existsSync` iddiasında kırılır.

- [ ] **Step 3: Bağımlılığı ekle ve bileşeni yaz**

`npm install lottie-web@5.12.2` çalıştır; `package.json` + `package-lock.json` güncellenir. `lottie-web` paketinin kendi `index.d.ts` tip tanımını kullan; ayrı `@types` paketi ekleme.

`src/components/EmptyStateLottie.tsx` dosyasında `"use client"` ile başla; `useEffect` içinde `fetch` + `loadAnimation` + cleanup yaz. `AnimationItem` tipini `lottie-web` içinden import et. `useState` kullanma; bileşen sunucu tarafında boş bir `div` olarak prerender edilir, animasyon yalnızca tarayıcıda başlar.

- [ ] **Step 4: Testin geçtiğini doğrula**

Run: `npx vitest run src/components/EmptyStateLottie.test.ts`
Expected: PASS — üç test yeşil.

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json public/animations/bos-durum-animasyonu.json src/components/EmptyStateLottie.tsx src/components/EmptyStateLottie.test.ts
git commit -m "feat: boş durum için Lottie animasyon bileşeni"
```

---

### Task 2: Filtre çipleri ve URL yardımcısı

**Files:**
- Create: `src/lib/inventoryFilters.ts`
- Test: `src/lib/inventoryFilters.test.ts`

**Interfaces:**
- Consumes: `getLabel`, `INVENTORY_KIND_LABELS` — `src/lib/domain.ts`; değişmez.
- Produces:
  - `export type InventoryFilterValues = { q: string; area: string; kind: string; status: string }`
  - `export const STATUS_FILTER_LABELS: Record<string, string>` — `arizali → "Arızalı / Sorunlu"`, `stok_yok → "Stok yok"`, `uyari → "Kayıp / Bakımda"`, `aktif → "Aktif / Stokta"`.
  - `export function inventoryQuery(filters: InventoryFilterValues, omit?: keyof InventoryFilterValues): string` — boşsa `"/"`, doluysa `"/?" + URLSearchParams`; parametre sırası `q`, `kind`, `area`, `status`; boş değerler ve `omit` atlanır.
  - `export function inventoryChips(filters: InventoryFilterValues): { key: keyof InventoryFilterValues; label: string; href: string }[]` — yalnızca dolu filtreler için; etiketler `Arama: <q>`, `INVENTORY_KIND_LABELS[kind]`, alan adı, `STATUS_FILTER_LABELS[status]`.

- [ ] **Step 1: Failing test yaz**

`src/lib/inventoryFilters.test.ts` dosyasını Sade + Teknik notuyla oluştur:

```ts
it("dolu filtrelerden çipler üretir", () => {
  expect(inventoryChips({ q: "masa", kind: "device", area: "", status: "arizali" }))
    .toEqual([
      { key: "q", label: "Arama: masa", href: "/?kind=device&status=arizali" },
      { key: "kind", label: "Cihaz", href: "/?q=masa&status=arizali" },
      { key: "status", label: "Arızalı / Sorunlu", href: "/?q=masa&kind=device" },
    ]);
});

it("bir filtreyi kaldırınca diğerleri korunur", () => {
  expect(inventoryQuery({ q: "masa", kind: "device", area: "", status: "arizali" }, "kind"))
    .toBe("/?q=masa&status=arizali");
});

it("filtre yoksa kök adres ve boş çip listesi döner", () => {
  const empty: InventoryFilterValues = { q: "", kind: "", area: "", status: "" };
  expect(inventoryQuery(empty)).toBe("/");
  expect(inventoryChips(empty)).toEqual([]);
});
```

- [ ] **Step 2: Testin başarısız olduğunu doğrula**

Run: `npx vitest run src/lib/inventoryFilters.test.ts`
Expected: FAIL — modül henüz yok.

- [ ] **Step 3: Yardımcıyı yaz**

`src/lib/inventoryFilters.ts` içinde tipleri, `STATUS_FILTER_LABELS` sabitini ve iki fonksiyonu yukarıdaki imzalarla yaz. `URLSearchParams` kullan; sıralamayı sabit tut. `getLabel` ile bilinmeyen anahtarlarda ham değerin düşmesini sağla.

- [ ] **Step 4: Testin geçtiğini doğrula**

Run: `npx vitest run src/lib/inventoryFilters.test.ts`
Expected: PASS — üç test yeşil.

- [ ] **Step 5: Commit**

```bash
git add src/lib/inventoryFilters.ts src/lib/inventoryFilters.test.ts
git commit -m "feat: envanter filtre çipleri için URL yardımcısı"
```

---

### Task 3: Başlık, filtre paneli ve çipler

**Files:**
- Modify: `src/app/page.tsx:77-109`
- Test: `src/app/page.test.ts` (yeni)

**Interfaces:**
- Consumes: `inventoryChips`, `inventoryQuery` (Task 2); `listInventory`, `listAreas`, `listStatuses` imzaları değişmez.
- Produces: aynı `HomePage({ searchParams })` async bileşeni; filtreleme ve sıralama mantığı aynen kalır, yalnızca üst bölümün işaretlemesi değişir.

- [ ] **Step 1: Failing test yaz**

`src/app/page.test.ts` dosyasını Sade + Teknik notuyla oluştur. `vi.hoisted` ile `listInventory`, `listAreas`, `listStatuses` taklitleri; `vi.mock("next/link", () => ({ default: (props: { href: string; children: unknown }) => props }))`; servis modülleri taklit edilir. `type InventoryRow` alanları `InventoryEntry` ile aynı (createdBy/approvedBy `{ displayName: string; avatarColor: string | null } | null`). `render(params)` → `JSON.stringify(await HomePage({ searchParams: Promise.resolve(params) }))`. İki örnek satır döndür: biri `kind: "item"`, biri `kind: "device"` (status `"ACTIVE"`); ikisinin de `imagePath` ve `createdBy` değeri `null` olsun.

```ts
it("başlıkta kısa açıklama ve kayıt sayısı rozeti görünür", async () => {
  const out = await render();
  expect(out).toContain("Eşyalar, cihazlar ve sarf malzemeleri.");
  expect(out).toContain("2 kayıt");
  expect(out).toContain("rounded-full border border-blue-200 bg-blue-50");
  expect(out).not.toContain("kayıt bulundu.");
});

it("filtre paneli ve kaldırılabilir çipler görünür", async () => {
  const out = await render({ q: "masa", kind: "device", status: "arizali" });
  expect(out).toContain('"type":"details"');
  expect(out).toContain("Filtreler");
  expect(out).toContain("Arama: masa");
  expect(out).toContain("Arızalı / Sorunlu");
  expect(out).toContain('"href":"/?q=masa&status=arizali"');
  expect(out).toContain('"href":"/"');
});
```

- [ ] **Step 2: Testin başarısız olduğunu doğrula**

Run: `npx vitest run src/app/page.test.ts`
Expected: FAIL — yeni metin/sınıf/`details` iddiaları mevcut çıktıda yok.

- [ ] **Step 3: Üst bölümü düzenle**

`src/app/page.tsx` içinde:
- Başlık bloğunu `flex items-start justify-between gap-3` yap; `h1` ve kısa açıklama kalır; sağa `2 kayıt` üreten rozet `<span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-700">` koy. Ayrı `{n} kayıt bulundu.` satırını sil.
- Form kartında arama input'u yerinde kalır; `kind`/`area`/`status` select'lerini ve “Filtrele” düğmesini `<details className="mt-3 ...">` / `<summary>Filtreler ▾</summary>` içine al; “Temizle” `<Link href="/">` korunur. Select `name` ve `defaultValue` değerleri aynen kalır. Forma ``key={`q=${q}&kind=${kind}&area=${area}&status=${status}`}`` eklenir: çip/Temizle bağlantılarıyla aynı rota içinde gezilince kontrolsüz alanların canlı değeri bayat kalmasın. React 19 `defaultValue` güncellese bile kullanıcının yazdığı `input.value` ve `select` seçimini sıfırlamaz.
- Sayfada `const EMPTY_FILTERS: InventoryFilterValues = { q: "", kind: "", area: "", status: "" };` tanımla. Formun altında `inventoryChips({ q, kind, area, status }).map(...)` ile çipleri çiz; her çip `<Link href={chip.href}>` olup metni `chip.label`, sınıfı `rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs text-blue-700` olsun; ayrıca “Temizle” bağlantısı `inventoryQuery(EMPTY_FILTERS)` sonucunu kullanır.
- Dosya üstü Sade + Teknik notunu yeni görünümü anlatacak şekilde güncelle; veri okuma/filtreleme koduna dokunma.

- [ ] **Step 4: Testin geçtiğini doğrula**

Run: `npx vitest run src/app/page.test.ts`
Expected: PASS — iki test yeşil.

- [ ] **Step 5: Commit**

```bash
git add src/app/page.tsx src/app/page.test.ts
git commit -m "feat: envanter başlığı ve katlanır filtre çipleri"
```

---

### Task 4: Tek satırlık kartlar ve iki boş durum

**Files:**
- Modify: `src/app/page.tsx:110-141`
- Test: `src/app/page.test.ts` (genişletilir)

**Interfaces:**
- Consumes: `EmptyStateLottie` (Task 1), `inventoryQuery` (Task 2), `ContributorBadge`, `StatusBadge`, `uploadUrl`.
- Produces: aynı `HomePage`; `entries` ham listesi boş mu, yoksa filtre sonucu mu boş ayrımı `entries.length === 0` ile yapılır.

- [ ] **Step 1: Failing test yaz**

`src/app/page.test.ts` dosyasına `vi.mock("@/components/EmptyStateLottie", () => ({ default: () => "LOTTIE" }))` ekle ve şu testleri yaz:

```ts
it("kayıtlar tek satırlık büyük kartlarla çizilir", async () => {
  const out = await render();
  expect(out).toContain("w-[170px]");
  expect(out).toContain("text-xl font-bold");
  expect(out).toContain("border-t");
  expect(out).toContain("Detay →");
  expect(out).not.toContain("sm:grid-cols-2");
});

it("görseli olmayan kayıtta yer tutucu, katkı sahibi yoksa Bilinmiyor görünür", async () => {
  const out = await render();
  expect(out).toContain("Fotoğraf eklenmedi");
  expect(out).toContain("Bilinmiyor");
});

it("hiç kayıt yoksa ayrı boş durum ve ilk kayıt bağlantısı görünür", async () => {
  listInventory.mockResolvedValueOnce([]);
  const out = await render();
  expect(out).toContain("Henüz envanter kaydı yok.");
  expect(out).toContain("İlk kaydı ekle");
  expect(out).toContain('"href":"/admin/items/new"');
  expect(out).toContain("LOTTIE");
});

it("filtre sonucu boşsa filtre boş mesajı görünür", async () => {
  const out = await render({ kind: "consumable" });
  expect(out).toContain("Filtrelerle eşleşen kayıt yok.");
  expect(out).toContain("Filtreleri temizle");
  expect(out).not.toContain("Henüz envanter kaydı yok.");
  expect(out).toContain("LOTTIE");
});
```

- [ ] **Step 2: Testin başarısız olduğunu doğrula**

Run: `npx vitest run src/app/page.test.ts`
Expected: FAIL — yeni kart sınıfları ve boş durum metinleri henüz yok.

- [ ] **Step 3: Kartları ve boş durumları düzenle**

`src/app/page.tsx` içinde:
- `grid gap-4 sm:grid-cols-2 lg:grid-cols-3` sarmalayıcısını `space-y-3` yap.
- Her kartı `<Link href={u.href} className="block">` içinde `rounded-lg border bg-white shadow-sm` kart olarak çiz: üst satır `flex gap-4 p-4`, solda `w-[170px] min-h-[150px]` görsel (`u.imagePath` varsa `uploadUrl(u.imagePath)` ile `<img>`, yoksa `Fotoğraf eklenmedi` alanı); sağda `text-xs uppercase ... text-gray-500` tür (varsa ` · alan`), `text-xl font-bold` ad, `text-sm text-gray-700` subtitle ve `StatusBadge`.
- Kart altına `border-t px-4 py-3 flex items-center justify-between` şerit koy: solda `ContributorBadge`, sağda `Detay →` yazan `<Link href={u.href}>`; iç içe `<Link>` olmaması için kart sarmalayıcısını `<div>` yap, görsel ve “Detay” bağlantılarını ayrı `<Link>` bırak.
- Boş durum koşulu: `entries.length === 0` ise “Henüz envanter kaydı yok.” + “İlk kaydı ekleyerek başlayın.” + yeşil `<Link href="/admin/items/new">İlk kaydı ekle</Link>`; değilse “Filtrelerle eşleşen kayıt yok.” + “Arama kelimesini veya seçimleri değiştirin.” + mavi `<Link href={inventoryQuery(EMPTY_FILTERS)}>Filtreleri temizle</Link>`. İki durumda da `<EmptyStateLottie />` 170 px boyutunda render edilir.
- Dosya üstü Sade + Teknik notunu son görünüme göre güncelle.

- [ ] **Step 4: Testin geçtiğini doğrula**

Run: `npx vitest run src/app/page.test.ts`
Expected: PASS — dört test yeşil.

- [ ] **Step 5: Commit**

```bash
git add src/app/page.tsx src/app/page.test.ts
git commit -m "feat: envanter kartlarını ve boş durumları yeniden düzenle"
```

---

## Son doğrulama

- `npm test` — tüm test dosyaları yeşil (mevcut 35 dosya / 267 test + yeni testler).
- `npx tsc --noEmit --incremental false` — çıktısız.
- `npm run lint` — 0 hata; mevcut 12 uyarı dışında yeni uyarı yok.
- `npm ci` sonrası `npm run build` başarılı; `npm run start` ile `/` açılır.
- Tarayıcıda `/` sayfasında üç görünüm gözle kontrol edilir: kayıt listesi (tek satır kart), arama+kısa filtre sonucu boş (Lottie + filtre mesajı), ve veri yokken (Lottie + ilk kayıt mesajı). Çipler tek tıkla kalkar, “Filtreleri temizle” tümünü sıfırlar. `.env` değerleri ekrana basılmaz; kontrol sonrası sunucu `scripts/dev/stop-linux.sh` ile durdurulur.
