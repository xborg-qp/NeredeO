# Eşyalar ve Cihazlar Listeleri Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/items` ve `/devices` listelerini ana envanterle aynı görsel dile kavuşturmak: rozetli başlık, katlanır filtre + çipler, tek satır büyük kartlar, iki ayrı boş durum.

**Architecture:** İki sunucu bileşeniInline Tailwind ile düzenlenir; mevcut `StatusBadge`, `ContributorBadge`, `EmptyStateLottie` yeniden kullanılır. Çip/URL/form-key mantığı iki sayfa arasında küçük bir saf yardımcı dosyada toplanır; servis imzaları ve şema değişmez.

**Tech Stack:** Next.js 16.4.6 (App Router, sunucu bileşenleri), React 19, TypeScript, Tailwind CSS, Vitest, Prisma

**Spec:** `docs/superpowers/specs/2026-11-23-liste-sayfalari-tasarimi-design.md`

## Global Constraints

- Kararlar: başlık **3**, filtreler **2**, kartlar **2**, boş durum **2**; cihazlarda üst tür sekmeleri kaldırılır, arıza rozeti kalır.
- Her `.ts`/`.tsx` dosyası üstte kısa `// Sade:` ve `// Teknik:` notu taşır; `@ts-ignore`, `any` ve gereksiz import silme yok.
- `.env` değerleri yazılmaz/ekrana basılmaz; `NeredeO_v1`, `LOGO/`, eski `.env`, `prisma/dev.db`, `public/uploads` gerçek dosyalarına dokunulmaz.
- Windows Node 22 LTS, `npm ci`, `NEXT_PUBLIC_BASE_PATH` boş; `NEREDEO_SECURE_COOKIES=0` düz HTTP LAN.
- Yeni paket, şema, migration, servis veya yetki değişikliği yok; `globals.css` ve `src/app/layout.tsx` değişmez.
- Detay sayfaları (`/items/[id]`, `/devices/[id]`), `/requests`, `/admin/*`, `/student-profile`, `/` bu turda düzenlenmez.
- Test sayısı mevcut 295'ten artar; beklenen: 43 dosya / **310 test** (Task 1 +3, Task 2 +6, Task 3 +6 — kesin sayı Task 4 doğrulamasında kaydedilir).
- Sunucu 3000'de açık; build öncesi durdurulur, sonrasında yeniden başlatılır.

## Review Focus

- **Türkçe karakterli arama çipi** (`q=matkap%20%26%20havya`) kendi parametresini kaldırırken diğerlerini korur → Task 1 `listChips` testi + Task 2/3 sayfa testlerinde çip `href` assertion'ları.
- **Form `key` sorguya bağlı değilse** çip tıklamasından sonra kontrolsüz arama kutusu eski değeri gösterir → Task 2 ve Task 3'te `key="q=…&…"` assertion'ı.
- **Ham veri boş ile filtre sonucu boş ayrımı** yapılmazsa “İlk kaydı ekle” ile “Filtreleri temizle” yanlış görünür → Task 2 ve Task 3'te iki ayrı boş durum testi.
- **Cihazlarda tür filtresi** sekmeler kaldırılınca kaybolabilir veya geçersiz `type` değeri servise gidip boş liste üretebilir → Task 3'te panel içi `type` select'i, `ALL` fallback'i ve üst sekme satırının yokluğu testi.
- **Eksik veri** (fotoğraf, createdBy, arıza sayısı 0) kartı bozabilir → Task 2/3'te “Fotoğraf eklenmedi”, “Bilinmiyor” ve arıza rozetinin yalnızca `_count.issues > 0` olduğunda çıktığı testi.

---

### Task 1: Liste filtresi yardımcısı

**Files:**
- Create: `src/lib/listFilters.ts`
- Test: `src/lib/listFilters.test.ts`

**Interfaces:**
- Consumes: `DEVICE_TYPE_FILTER_LABELS`, `getLabel` (`src/lib/domain.ts`) — mevcut import.
- Produces:
  - `export type ListFilterValues = { q: string; type: string; area: string };`
  - `export type ListFilterKey = keyof ListFilterValues;`
  - `export function readListFilters(params: { q?: string; type?: string; area?: string }): ListFilterValues`
  - `export function listFormKey(filters: ListFilterValues): string` — sabit sıra `q,type,area`, ör. `q=masa&type=&area=Robotik`
  - `export function listQuery(path: string, filters: ListFilterValues, omit?: ListFilterKey): string` — boş değerler atlanır, boşsa `path` döner
  - `export function listChips(path: string, filters: ListFilterValues): Array<{ key: ListFilterKey; label: string; href: string }>` — etiketler `Arama: …`, `Tür: …`, `Alan: …`; `tür` etiketi `DEVICE_TYPE_FILTER_LABELS`'ten, bilinmeyen değer ham kalır.

- [ ] **Step 1: Write failing tests in `src/lib/listFilters.test.ts`**

```ts
import { describe, expect, it } from "vitest";
import { listChips, listFormKey, listQuery, readListFilters } from "./listFilters";

const values = { q: "matkap & havya", type: "COMPUTER", area: "Robotik Atölyesi" };

describe("liste filtresi yardımcısı", () => {
  it("okunabilir çipler ve kendi parametresini kaldıran bağlantılar üretir", () => {
    const chips = listChips("/devices", values);
    expect(chips.map((c) => c.label)).toEqual([
      "Arama: matkap & havya", "Tür: Bilgisayar", "Alan: Robotik Atölyesi",
    ]);
    expect(chips[0].href).toBe("/devices?type=COMPUTER&area=Robotik+At%C3%B6lyesi");
    expect(chips[1].href).toBe("/devices?q=matkap+%26+havya&area=Robotik+At%C3%B6lyesi");
    expect(chips[2].href).toBe("/devices?q=matkap+%26+havya&type=COMPUTER");
  });

  it("boş filtrelerde yol ve key üretir", () => {
    expect(listQuery("/items", { q: "", type: "", area: "" })).toBe("/items");
    expect(listFormKey({ q: "", type: "", area: "Robotik Atölyesi" })).toBe("q=&type=&area=Robotik Atölyesi");
  });

  it("params yoksa boş değerler okur", () => {
    expect(readListFilters({})).toEqual({ q: "", type: "", area: "" });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/listFilters.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `src/lib/listFilters.ts`**

`ORDER: ListFilterKey[] = ["q", "type", "area"]`. `readListFilters` boş stringleri `?? ""` ile doldurur. `listQuery` `URLSearchParams` kullanır, `omit` anahtarını atlar, boş değerleri yazmaz. `listFormKey` `ORDER.map(key => \`${key}=${filters[key]}\`).join("&")` ile üretir (URL kodlaması yok — React `key` içindir). `listChips` dolu değerler için sırayla çip üretir; `q` → `Arama: ${value}`, `type` → `Tür: ${getLabel(DEVICE_TYPE_FILTER_LABELS, value, value)}`, `area` → `Alan: ${value}`; `href` `listQuery(path, filters, key)` ile gelir.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/listFilters.test.ts`
Expected: PASS — 3 tests.

- [ ] **Step 5: Commit**

```bash
git add src/lib/listFilters.ts src/lib/listFilters.test.ts
git commit -m "feat: add shared list filter URL helper"
```

---

### Task 2: Eşyalar listesi tasarımı

**Files:**
- Modify: `src/app/items/page.tsx`
- Test: `src/app/items/page.test.ts` (yeni)

**Interfaces:**
- Consumes: Task 1'den `readListFilters`, `listFormKey`, `listChips`; `listItems`, `listAreas`, `listStatuses`; `getItemStatusPresentation`; `EmptyStateLottie`, `ContributorBadge`, `StatusBadge`; `uploadUrl`.
- Produces: `/items` sayfasının yeni HTML düzeni; testlerde `renderHtml()` ile incelenir.

- [ ] **Step 1: Write failing tests in `src/app/items/page.test.ts`**

`vi.hoisted` ile `listItems`, `listAreas`, `listStatuses` taklit edilir; `next/link` → `<a>`, `EmptyStateLottie` → `"LOTTIE"`. `render(params)` React çıktısını `JSON.stringify`, `renderHtml(params)` `renderToStaticMarkup` ile döndürür. Örnek kayıt: ad `Darbeli Matkap`, alan adı `Robotik Atölyesi`, `status: "calisiyor"`, `quantityAvailable: 3`, `quantityTotal: 4`, `createdBy: null`, `imagePath: null`.

```ts
it("geri bağlantı, başlık ve kayıt rozeti görünür", async () => {
  const out = await render();
  expect(out).toContain("← Envanter");
  expect(out).toContain("2 kayıt");
  expect(out).toContain("rounded-full border border-blue-200 bg-blue-50");
  expect(out).not.toContain("eşya bulundu.");
});

it("arama açık, alan panelde, çipler kaldırılabilir", async () => {
  const html = await renderHtml({ q: "matkap", area: "Robotik Atölyesi" });
  expect(html).toContain("Filtrele ▾");
  expect(html).toContain("Uygula");
  expect(html).toContain("Arama: matkap");
  expect(html).toContain("Alan: Robotik Atölyesi");
  expect(html).toContain('href="/items?area=Robotik+At%C3%B6lyesi"');
  expect(html).toContain('href="/items?q=matkap"');
});

it("filtre değişince form yeniden mount olur", async () => {
  const out = await render({ q: "matkap" });
  expect(out).toContain('"key":"q=matkap&type=&area="');
});

it("tek satır kart, ekleyen ve alt şerit görünür", async () => {
  const html = await renderHtml();
  expect(html).toContain("w-[170px]");
  expect(html).toContain("text-xl font-bold");
  expect(html).toContain("Fotoğraf eklenmedi");
  expect(html).toContain("Bilinmiyor");
  expect(html).toContain("3 / 4");
  const top = html.slice(html.indexOf('class="flex gap-4 p-4"'), html.indexOf('class="flex items-center justify-between border-t'));
  const bottom = html.slice(html.indexOf('class="flex items-center justify-between border-t'));
  expect(top).toContain("Bilinmiyor");
  expect(top).not.toContain("Çalışıyor");
  expect(bottom).toContain("Çalışıyor");
  expect(bottom).toContain("Detay →");
  expect(html).not.toContain("sm:grid-cols-2");
});

it("ham liste boşsa ilk kayıt bağlantısı görünür", async () => {
  listItems.mockResolvedValue([]);
  const html = await renderHtml();
  expect(html).toContain("Henüz eşya yok.");
  expect(html).toContain('href="/admin/items/new"');
  expect(html).toContain("LOTTIE");
});

it("filtre sonucu boşsa temizleme bağlantısı görünür", async () => {
  const html = await renderHtml({ q: "zzzz" });
  expect(html).toContain("Filtrelerle eşleşen eşya yok.");
  expect(html).toContain("Filtreleri temizle");
  expect(html).toContain("LOTTIE");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/app/items/page.test.ts`
Expected: FAIL — `← Envanter` / `2 kayıt` / `Filtrele ▾` bulunamadı.

- [ ] **Step 3: Implement `src/app/items/page.tsx`**

- `const filters = readListFilters(await searchParams);`
- `Promise.all([listItems(), listAreas(), listStatuses()])` korunur; `rows` filtresi (`area` adı, Türkçe küçük harfli `q` araması name/category/area) korunur.
- Başlık: `← Envanter` bağlantısı, `<h1>Eşyalar</h1>`, açıklama, sağda `{rows.length} kayıt` rozeti; `{rows.length} eşya bulundu.` satırı kaldırılır.
- Form: `key={listFormKey(filters)}`, `className="rounded-lg border bg-white p-4"`; arama input'u `placeholder="Ara (ad, kategori, alan...)"`; `mt-3 border-t pt-3` içinde `flex flex-wrap items-start justify-between gap-2` satırı; solda `<details><summary>Filtrele ▾</summary>` içinde `area` select + `Uygula` + `Temizle`; sağda `listChips("/items", filters)` çipleri + `Temizle` (`listQuery("/items", EMPTY)`).
- Sonuçlar: `space-y-3`; kart `overflow-hidden rounded-lg border bg-white shadow-sm`; üst `flex gap-4 p-4`, sol `w-[170px] shrink-0` görsel/`Fotoğraf eklenmedi`, sağ `flex min-w-0 flex-1 items-start justify-between gap-3`; metin `min-w-0 space-y-2` içinde `text-xs uppercase tracking-wide text-gray-500` alan, `text-xl font-bold` ad, `text-sm text-gray-700` `presentation.label · ${available} / ${total}`; sağda `<ContributorBadge ... label="Ekleyen" />`; alt `flex items-center justify-between border-t px-4 py-3`, solda `StatusBadge`, sağda `Detay →`. Görsel, ad ve Detay aynı `/items/{id}` href'ini kullanır.
- Boş durum: `items.length === 0` ise “Henüz eşya yok.” + `/admin/items/new` yeşil düğme; değilse “Filtrelerle eşleşen eşya yok.” + mavi `Filtreleri temizle`. İkisi de `EmptyStateLottie` içerir.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/app/items/page.test.ts`
Expected: PASS — 6 tests.

- [ ] **Step 5: Commit**

```bash
git add src/app/items/page.tsx src/app/items/page.test.ts
git commit -m "feat: restyle items list like main inventory"
```

---

### Task 3: Cihazlar listesi tasarımı

**Files:**
- Modify: `src/app/devices/page.tsx`
- Test: `src/app/devices/page.test.ts` (yeni)

**Interfaces:**
- Consumes: Task 1'den `readListFilters`, `listFormKey`, `listChips`; `listDevices`; Task 2'nin kart/boş-durum kalıbı (koddan kopyalanmaz, aynı sınıflar kullanılır); `DEVICE_TYPE_FILTERS`, `DEVICE_TYPE_FILTER_LABELS`, `DEVICE_TYPE_LABELS_FULL`, `DEVICE_TYPE_LABELS_SHORT`, `PRINTER_OPERATIONAL_LABELS`, `getLabel`; `ContributorBadge`, `StatusBadge`, `EmptyStateLottie`, `uploadUrl`.
- Produces: `/devices` sayfasının yeni HTML düzeni; üstte tür sekmesi satırı kalmaz.

- [ ] **Step 1: Write failing tests in `src/app/devices/page.test.ts`**

`vi.hoisted` ile `listDevices` taklit edilir; `next/link` → `<a>`, `EmptyStateLottie` → `"LOTTIE"`. Örnek kayıt: `deviceType: "COMPUTER"`, ad `Dell OptiPlex 7010`, `brand: "Dell"`, `model: "OptiPlex 7010"`, `area: { name: "Robotik Atölyesi" }`, `operationalStatus: "ACTIVE"`, `_count: { issues: 2 }`, `createdBy: null`, `imagePath: null`. İkinci kayıtta `_count.issues: 0`, `operationalStatus: "PASSIVE"`.

```ts
it("üstte tür sekmeleri yok, geri bağlantı ve rozet var", async () => {
  const html = await renderHtml();
  expect(html).toContain("← Envanter");
  expect(html).toContain("2 kayıt");
  expect(html).not.toContain('aria-label="Cihaz türü filtresi"');
  expect(html).not.toContain("Tümü</a>");
});

it("tür seçimi panelde, çipler kaldırılabilir", async () => {
  const html = await renderHtml({ q: "dell", type: "COMPUTER", area: "Robotik Atölyesi" });
  const form = html.slice(html.indexOf("<form"), html.indexOf("</form>"));
  expect(form).toContain("Filtrele ▾");
  expect(form).toContain('name="type"');
  expect(form).toContain("Tür: Bilgisayar");
  expect(form).toContain("Arama: dell");
  expect(form).toContain('href="/devices?q=dell&area=Robotik+At%C3%B6lyesi"');
  expect(form).toContain('href="/devices?q=dell&type=COMPUTER"');
});

it("filtre değişince form yeniden mount olur", async () => {
  const out = await render({ type: "COMPUTER" });
  expect(out).toContain('"key":"q=&type=COMPUTER&area="');
});

it("geçersiz tür ALL'e düşer", async () => {
  await render({ type: "BOGUS" });
  expect(listDevices).toHaveBeenCalledWith({ type: "ALL", search: "" });
});

it("tek satır kart, alan filtresi ve iki rozet görünür", async () => {
  const html = await renderHtml({ area: "Robotik Atölyesi" });
  expect(listDevices).toHaveBeenCalledWith({ type: "ALL", search: "" });
  expect(html).toContain("Bilgisayar · Robotik Atölyesi");
  expect(html).toContain("Dell OptiPlex 7010");
  expect(html).toContain("Aktif / Kullanımda");
  expect(html).toContain("Açık arıza: 2");
  expect(html).not.toContain("Açık arıza: 0");
  expect(html).toContain("Detay →");
  expect(html).toContain("w-[170px]");
  expect(html).not.toContain("sm:grid-cols-2");
});

it("ham liste boşsa ilk cihaz bağlantısı, filtre boşsa temizleme görünür", async () => {
  listDevices.mockResolvedValueOnce([]);
  const empty = await renderHtml();
  expect(empty).toContain("Henüz cihaz yok.");
  expect(empty).toContain('href="/admin/devices/new"');
  expect(empty).toContain("LOTTIE");

  const filtered = await renderHtml({ q: "zzzz" });
  expect(filtered).toContain("Filtrelerle eşleşen cihaz yok.");
  expect(filtered).toContain("Filtreleri temizle");
  expect(filtered).toContain("LOTTIE");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/app/devices/page.test.ts`
Expected: FAIL — `← Envanter` bulunamadı veya `aria-label="Cihaz türü filtresi"` hâlâ mevcut.

- [ ] **Step 3: Implement `src/app/devices/page.tsx`**

- `const filters = readListFilters(await searchParams);` `activeFilter` doğrulaması korunur (`FILTERS.includes(filters.type as FilterKey) ? … : "ALL"`).
- `const devices = await listDevices({ type: activeFilter, search: filters.q });` çağrısı korunur; `area` filtresi sayfa içinde `devices.filter(d => !filters.area || d.area?.name === filters.area)` ile uygulanır. Servis imzası değişmez.
- Başlık ve filtre kartı Task 2 ile aynı sınıflar/metinler; filtre panelinde sırayla `type` select (`DEVICE_TYPE_FILTER_LABELS`) ve `area` select (`listAreas()` sonucu, `Promise.all` ile eklenir), `Uygula` + `Temizle`. `listAreas` importu `@/services/admin.service`'den gelir. Eski gizli `type` input'u ve sekme `<nav>` bloğu kaldırılır; `PRINTER_3D` açıklama satırı kaldırılır.
- Çipler `listChips("/devices", filters)` ile üretilir; form `key={listFormKey(filters)}`.
- Kartlar Task 2 ile aynı iskelet; üst etiket `getLabel(DEVICE_TYPE_LABELS_SHORT, device.deviceType, getLabel(DEVICE_TYPE_LABELS_FULL, device.deviceType))` + alan varsa ` · ${device.area.name}`; alt satır `[brand, model].filter(Boolean).join(" ") || tam tür etiketi`; alt şeritte `StatusBadge` (`PRINTER_OPERATIONAL_LABELS`, `ACTIVE` → green, diğer gray) ve `device._count.issues > 0` ise kırmızı `Açık arıza: n` rozeti; sağda `Detay →`. `ContributorBadge label="Ekleyen"`.
- Boş durum Task 2 ile aynı; metinler “cihaz”, bağlantı `/admin/devices/new`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/app/devices/page.test.ts`
Expected: PASS — 6 tests.

- [ ] **Step 5: Commit**

```bash
git add src/app/devices/page.tsx src/app/devices/page.test.ts
git commit -m "feat: restyle devices list like items list"
```

---

### Task 4: Tam doğrulama ve kayıt

**Files:**
- Modify: `docs/superpowers/plans/2026-11-23-liste-sayfalari.md` (sonuç notu)
- Test: tüm proje

**Interfaces:**
- Consumes: Task 1-3 commit'leri.

- [ ] **Step 1: Run full gates**

```bash
npm test
npx tsc --noEmit --incremental false
npm run lint
npm run build
```

Expected: test dosyaları 43, test sayısı kaydedilir (Task 1-3 eklemeleriyle 295'ten fazla); `tsc` çıktısız; `lint` 0 hata / 12 mevcut uyarı; `build` başarılı.

- [ ] **Step 2: Restart server and smoke test**

Build öncesi 3000 portundaki sunucuyu durdur; build sonrası `setsid npm run start` ile arka planda aç (timeout 3600000 ms). Ardından:

```bash
curl -s -o /dev/null -w "items:%{http_code}\n" http://localhost:3000/items
curl -s -o /dev/null -w "devices:%{http_code}\n" http://localhost:3000/devices
curl -s 'http://localhost:3000/items?q=zzzz' | grep -c 'animate-pulse'
curl -s 'http://localhost:3000/devices?q=zzzz' | grep -c 'animate-pulse'
```

Expected: `items:200`, `devices:200`, her `grep -c` ≥ 1 (Lottie yer tutucusu).

- [ ] **Step 3: Record results and commit**

Plan dosyasının sonuna “Uygulama notları” ekle: ölçülen test sayısı, kapı sonuçları, smoke sonuçları, sapmalar.

```bash
git add docs/superpowers/plans/2026-11-23-liste-sayfalari.md
git commit -m "docs: record list pages verification"
```

## Self-review

- Spec'in dört hedefi Task 2 ve 3'te birebir karşılandı; cihaz sekmelerinin kaldırılması ve arıza rozetinin korunması Task 3'te pinli.
- Review Focus'un beş satırının tamamı Task 1-3 testlerinde assertion buldu.
- Task 1'in `ListFilterValues` / `listQuery` / `listChips` imzaları Task 2 ve 3'te aynı isimlerle kullanıldı.
- Plan, spec'ten uzun ama çoğu test assertion'ı ve sınıf adı; uygulama gövdesi çoğunlukla imza + değerlerle sınırlı.

---

## Uygulama notları

- Tarih: 2026-11-23 · Doğrulama, Task 1-3 commit'leri (`16f680a`, `9c5d477`, `7ca1825`, `ba49569`) üzerinde yapıldı.
- `npm test` → **43 test dosyası / 313 test geçti** (295 taban; Task 1 +3, Task 2 +6, Task 3 +6 + düzeltme; ölçülen sonuç 313).
- `npx tsc --noEmit --incremental false` → çıktısız, çıkış kodu 0.
- `npm run lint` → **0 hata / 12 mevcut uyarı** (10 `@next/next/no-img-element`, 2 `no-unused-vars`); hiçbiri bu turdan kaynaklı değil.
- `npm run build` → başarılı (Next.js 16.4.6, Turbopack; 21 statik sayfa üretildi, çıkış kodu 0). Build öncesi 3000 portundaki eski sunucu durduruldu; sonrasında `setsid npm run start` ile yeniden açıldı ve port 3000 dinler durumda. `next start` + `output: standalone` uyarısı mevcut; smoke servisin çalıştığını gösteriyor.
- Smoke: `items:200`, `devices:200`; `/items?q=zzzz` ve `/devices?q=zzzz` için `grep -c 'animate-pulse'` → **1'er** (Lottie yer tutucusu).
- Sapmalar:
  1. `/items` kart özet satırı `presentation.label.toLocaleLowerCase("tr-TR")` ile küçük harf (örn. `çalışıyor · 3 / 4`); spec harf durumunu sabitlemiyor, pinli test büyük harf `Çalışıyor` görünümünü yalnızca alt şeritteki `StatusBadge` için zorunlu kılıyor.
  2. Plan pseudocode'undaki `EMPTY` sabiti yerine her iki sayfada `listQuery("/…", { q: "", type: "", area: "" })` satır içi literal'i kullanıldı; `listQuery` boş değerleri attığı için davranış aynı.
- Bu turda yalnızca bu plan dosyası değiştirildi; production kodu, testler, yapılandırma, şema, migration ve ilgisiz `mangala-oyunu.jpg` dosyasına dokunulmadı.
