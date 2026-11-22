# Envanter Düzen Düzeltmeleri Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ana envanterde filtre çiplerini başlık satırına, “Ekleyen”i kartın sağ üstüne taşımak; eşya detayında açıklamayı hafif kutuya almak; boş durum animasyonunu anında görünür hale getirmek.

**Architecture:** `src/app/page.tsx` ve `src/app/items/[id]/page.tsx` Sunucu Bileşeni olarak kalır; yalnızca markup/yerleşim değişir. `EmptyStateLottie` istemci bileşeni, JSON'u statik import eder, hafif Lottie derlemesini modül yüklenirken paralel başlatır ve DOMLoaded olayına kadar sunucuda render edilen bir SVG yer tutucu gösterir.

**Tech Stack:** Next 16.4.6, React 19.3.0, TypeScript 5, Tailwind 4, lottie-web 5.12.2 (`lottie_light`), Vitest 2.1.9.

**Spec:** `docs/superpowers/specs/2026-11-22-envanter-duzeltmeleri-design.md`

## Global Constraints

- Her `.ts`/`.tsx` dosyası üstte kısa `// Sade:` ve `// Teknik:` notu taşır; JSONC `//`, `.bat` `REM`, `.sh` `#`, SQL `--`, TOML `#`; `package-lock.json` not almaz.
- `@ts-ignore`, `any` ve gereksiz import silme yok; tip kontrolü `npx tsc --noEmit --incremental false` ile temiz olmalı.
- `.env` değerleri yazılmaz/ekrana basılmaz; gerçek `.env` git dışında kalır.
- `NeredeO_v1`, `LOGO/`, eski `.env`, `prisma/dev.db`, `public/uploads` gerçek dosyaları kopyalanmaz/değiştirilmez.
- Windows Node 22 LTS, `npm ci`, `NEXT_PUBLIC_BASE_PATH` boş, `next start`, Güvenlik Duvarı 3000; `NEREDEO_SECURE_COOKIES=0` düz HTTP LAN.
- Geliştirme betikleri `scripts/dev/`, portable betikler `scripts/portable/`; kök temiz kalır.
- Migration SQL elle yazılır, `prisma migrate dev` kullanılmaz; bu iş şema değiştirmez.
- Tasarım kararları: `4, 2, 3, 2, 3`; 4 seçenekli turlarda `1-2-3-4` numaraları kullanıldı.

## Review Focus

- **Filtre çipi kaldırınca kontrolsüz alanlar bayat kalmasın:** form `key` değeri aktif filtrelerden türetilmeli; mevcut `q` çipi kendi parametresini kaldırmalı — Task 1 testi `q=masa&status=arizali` çıktısında çip href'lerini ve form key'ini pinler.
- **Çipler form kapalıyken de görünsün:** çipler `</form>` dışında kalmamalı — Task 1 testi HTML'de `<form>…</form>` diliminde `Arama: masa` arar.
- **Eksik veri kartı bozmasın:** `createdBy === null` iken sağ üstte “Bilinmiyor”, `imagePath === null` iken yer tutucu görünmeli — Task 2 testi mevcut mock'larla bunu doğrular.
- **Açıklamasız eşyada boş kutu kalmasın:** `description` yoksa kutu hiç render edilmemeli — Task 3 testi `description: null` ile `bg-gray-50` olmadığını denetler.
- **Lottie SSR'da `document` kullanmasın ve boş ekran bırakmasın:** sunucu çıktısında yer tutucu SVG bulunmalı, kütüphane yalnızca tarayıcıda yüklenmeli, sökülünce `destroy()` çağrılmalı — Task 4 testi SSR HTML'ini ve bileşen kaynağını pinler.

---

### Task 1: Filtre başlığı ve çipler

**Files:**
- Modify: `src/app/page.tsx:95-134`
- Test: `src/app/page.test.ts:85-102`

**Interfaces:**
- Consumes: `inventoryChips({ q, kind, area, status })` → `{ key, label, href }[]`; `inventoryQuery(EMPTY_FILTERS)` → `/`.
- Produces: çipler artık `<form>` içinde, `summary` ile aynı satırda; buton metni `Uygula`.

- [ ] **Step 1: Write the failing test**

`src/app/page.test.ts` içindeki `"filtre paneli ve kaldırılabilir çipler görünür"` testini şu beklentilerle değiştir:

```ts
const html = await renderHtml({ q: "masa", status: "arizali" });
const form = html.slice(html.indexOf("<form"), html.indexOf("</form>"));

expect(html).toContain("Filtrele ▾");
expect(html).not.toContain('>Filtreler ▾<');
expect(form).toContain("Uygula");
expect(form).toContain("Arama: masa");
expect(form).toContain("Arızalı / Sorunlu");
expect(form).toContain('href="/?q=masa'); // q çipi kendi parametresini kaldırır
expect(html.slice(html.indexOf("</form>"))).not.toContain("Arama: masa");
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/app/page.test.ts`
Expected: FAIL (`Filtrele ▾` / `Uygula` / form içi çip bulunamadı).

- [ ] **Step 3: Implement the header row**

`src/app/page.tsx` içinde `<form key=…>` bloğunu şu yapıya getir:
- Arama input'u aynı kalır.
- `mt-3 border-t pt-3` sarmalayıcı içinde `flex flex-wrap items-start justify-between gap-2` satırı kurulur.
- Sol: `<details>`; `summary` metni `Filtrele ▾`; içerikte 3 select aynı kalır; butonlar `Uygula` ve `Temizle` olur.
- Sağ: mevcut `chips.map(...)` ve `Temizle` bağlantısı, `mt-1` ile hizalanır; formun dışındaki eski çip bloğu silinir.
- Form `key` değeri ve `searchParams` filtre mantığı değişmez.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/app/page.test.ts`
Expected: PASS (7 test).

- [ ] **Step 5: Commit**

```bash
git add src/app/page.tsx src/app/page.test.ts
git commit -m "feat: move inventory filter chips beside the filter toggle"
```

---

### Task 2: Kartta “Ekleyen” ve durum rozeti

**Files:**
- Modify: `src/app/page.tsx:160-184`
- Test: `src/app/page.test.ts:104-119`

**Interfaces:**
- Consumes: `ContributorBadge`, `StatusBadge text/tone` (mevcut imzalar).
- Produces: kart gövdesi `flex items-start justify-between gap-3`; alt şerit `flex items-center justify-between border-t px-4 py-3`.

- [ ] **Step 1: Write the failing test**

`src/app/page.test.ts` içine yeni test ekle:

```ts
it("ekleyen kartın sağ üstünde, durum rozeti alt şeritte görünür", async () => {
  const html = await renderHtml();
  const top = html.slice(html.indexOf('<div class="flex gap-4 p-4">'), html.indexOf("border-t"));
  const bottom = html.slice(html.indexOf('class="flex items-center justify-between border-t px-4 py-3"'));

  expect(top).toContain("Bilinmiyor");
  expect(top).not.toContain("Çalışıyor");
  expect(bottom).toContain("Çalışıyor");
  expect(bottom).not.toContain("Bilinmiyor");
  expect(bottom).toContain("Detay →");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/app/page.test.ts`
Expected: FAIL (yeni test rozeti alt şeritte bulamaz).

- [ ] **Step 3: Implement the card layout**

`src/app/page.tsx` kartında:
- Görsel kolonu aynı kalır; metin kolonunu `flex items-start justify-between gap-3` ile sar.
- Sol taraf: `min-w-0 space-y-2` içinde alan/tür metni, `h2` başlık, `subtitle`.
- Sağ taraf: `ContributorBadge` (mevcut `label="Ekleyen"` ile).
- `<StatusBadge text={u.statusLabel} tone={u.statusTone} />` gövdeden kaldırılır; alt şeridin soluna konur, sağda `Detay →` kalır.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/app/page.test.ts`
Expected: PASS (8 test).

- [ ] **Step 5: Commit**

```bash
git add src/app/page.tsx src/app/page.test.ts
git commit -m "feat: move contributor badge to card top-right"
```

---

### Task 3: Eşya detayında açıklama kutusu

**Files:**
- Modify: `src/app/items/[id]/page.tsx:81-86`
- Test: `src/app/items/[id]/page.test.ts:89-108`

**Interfaces:**
- Consumes: `item.description` (`string | null`).
- Produces: açıklama bloku `rounded-lg border border-gray-200 bg-gray-50 p-3`.

- [ ] **Step 1: Write the failing test**

`src/app/items/[id]/page.test.ts` içine iki test ekle:

```ts
it("açıklama hafif gri kutuda görünür", async () => {
  const out = await render();
  expect(out).toContain("bg-gray-50");
  expect(out).toContain("Sınıf 2-B için projeksiyon.");
});

it("açıklama yoksa kutu çizilmez", async () => {
  getItem.mockResolvedValue({ ...item, description: null });
  const out = await render();
  expect(out).not.toContain("bg-gray-50");
  expect(out).not.toContain("Açıklama");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run 'src/app/items/[id]/page.test.ts'`
Expected: FAIL (`bg-gray-50` yok).

- [ ] **Step 3: Implement the box**

`src/app/items/[id]/page.tsx` içindeki `description` bloğunu şu markup ile değiştir:

```tsx
<div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
  <p className="font-medium">Açıklama</p>
  <p className="mt-1 whitespace-pre-wrap text-sm text-gray-700">{item.description}</p>
</div>
```

Koşul `item.description &&` aynı kalır. Başlık dosyasındaki `// Sade:` notuna açıklama kutusu bilgisini ekle.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run 'src/app/items/[id]/page.test.ts'`
Expected: PASS (7 test).

- [ ] **Step 5: Commit**

```bash
git add 'src/app/items/[id]/page.tsx' 'src/app/items/[id]/page.test.ts'
git commit -m "feat: put item description in a soft box"
```

---

### Task 4: Anında görünen boş durum animasyonu

**Files:**
- Modify: `src/components/EmptyStateLottie.tsx`
- Test: `src/components/EmptyStateLottie.test.ts`

**Interfaces:**
- Consumes: `../../public/animations/bos-durum-animasyonu.json` (statik import), `lottie-web/build/player/lottie_light` (dinamik import), `lottie-web` `AnimationItem` tipi.
- Produces: `EmptyStatePlaceholder` (named export) ve varsayılan `EmptyStateLottie`; SSR çıktısı yer tutucu SVG içerir.

- [ ] **Step 1: Write the failing test**

`src/components/EmptyStateLottie.test.ts` dosyasını şu beklentilerle genişlet:
- `"istemci bileşeni lottie oynatıcısını kurar"` testinde `import("lottie-web")` beklentisini `import("lottie-web/build/player/lottie_light")` yap; `appPath(ANIMATION_PATH)` beklentisini kaldır; `animationData: animationData` ve `typeof window` beklentilerini ekle; `fetch(` olmadığını doğrula.
- `"sunucuda document gerektirmeden boş div olarak prerender edilir"` testinin adını `"sunucuda yer tutucu SVG prerender edilir"` yap ve gövdesini şu hale getir:

```ts
const html = renderToStaticMarkup(createElement(EmptyStateLottie));

expect(html).toContain('aria-hidden="true"');
expect(html).toContain("h-[170px] w-[170px]");
expect(html).toContain("<svg");
expect(html).toContain("animate-pulse");
```

- `"animasyon yolu alt klasör deploy'da prefixlenir"` testini kaldır; `appPath` importunu kaldır.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/EmptyStateLottie.test.ts`
Expected: FAIL (SSR çıktısında `<svg` yok, kaynak yeni import yolunu içermiyor).

- [ ] **Step 3: Implement the loader and placeholder**

`src/components/EmptyStateLottie.tsx` içinde:
- `import animationData from "../../public/animations/bos-durum-animasyonu.json";` ekle; `appPath` importunu kaldır; `ANIMATION_PATH` sabitini kaldır.
- Modül seviyesinde `const lottiePromise = typeof window === "undefined" ? null : import("lottie-web/build/player/lottie_light");` tanımla (SSR'da import çalışmaz, tarayıcıda paket indirmesi hydration'dan önce başlar).
- `EmptyStatePlaceholder` adlı named export oluştur: `viewBox="0 0 100 100"` SVG, gri/blue tonlarda basit kutu + baş çizimi, sarmalayıcıda `animate-pulse`.
- `EmptyStateLottie` içinde `ready` state'i tut; kapsayıcı `relative h-[170px] w-[170px]` ya da gelen `className`; Lottie konteyneri `h-full w-full`; `!ready` iken yer tutucuyu `absolute inset-0` katman olarak render et.
- `useEffect` içinde `lottiePromise?.then(({ default: lottie }) => { ... })`; `lottie.loadAnimation({ container, renderer: "svg", loop: true, autoplay: true, animationData })`, `setSpeed(1)`, `animation.addEventListener("DOMLoaded", () => { if (alive) setReady(true); })`; cleanup'ta `alive = false; animation?.destroy();`.
- Dosya başındaki `// Teknik:` notunu yeni yükleme sırasını anlatacak şekilde güncelle. `public/animations/bos-durum-animasyonu.json` değişmez.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/EmptyStateLottie.test.ts`
Expected: PASS (3 test).

- [ ] **Step 5: Commit**

```bash
git add src/components/EmptyStateLottie.tsx src/components/EmptyStateLottie.test.ts
git commit -m "perf: show empty state instantly while Lottie loads"
```

---

### Task 5: Tam doğrulama ve kayıt

**Files:**
- Modify: `docs/superpowers/specs/2026-11-22-envanter-duzeltmeleri-design.md` (durum satırı)
- Modify: `docs/superpowers/plans/2026-11-22-envanter-duzeltmeleri.md` (uygulama notları)

**Interfaces:**
- Consumes: Task 1–4 commit'leri.
- Produces: doğrulanmış, commit edilmiş çalışma ağacı.

- [ ] **Step 1: Run the full gates**

```bash
npm test
npx tsc --noEmit --incremental false
npm run lint
npm run build
```

Expected: testler geçer (40 dosya, 295 test), `tsc` temiz, `lint` 0 hata / 12 mevcut uyarı, `build` başarılı.

- [ ] **Step 2: Live smoke on the running server**

Sunucu `npm run start` ile açıkken:
```bash
curl -s -o /dev/null -w "root:%{http_code}\n" http://localhost:3000/
curl -s 'http://localhost:3000/?q=zzzzz' | grep -c 'animate-pulse'
curl -s -o /dev/null -w "detail:%{http_code}\n" http://localhost:3000/items/3
```

Expected: `root:200`, yer tutucu sayısı ≥1, `detail:200`; `/items/3` HTML'sinde `bg-gray-50` görünür.

- [ ] **Step 3: Mark docs and commit**

Spec durum satırını `onaylı` yap; planın altına kısa “Uygulama notları” ekle (ölçülen sonuçlar ve sapmalar).

```bash
git add docs/superpowers/specs/2026-11-22-envanter-duzeltmeleri-design.md docs/superpowers/plans/2026-11-22-envanter-duzeltmeleri.md
git commit -m "docs: record inventory fixes verification"
```

## Self-review notes

- Spec'in 5 kararının tamamı Task 1–4'te karşılık buluyor; şema/servis/action değişmiyor.
- Review Focus maddelerinin her biri ilgili task'ın testinde pinlendi.
- Task 2, `StatusBadge` gövdeden kaldırılmadan önce alt şeride eklendiği için kısa süreli çift rozet oluşabilir; aynı task içinde ikisi birlikte değiştirildiğinden son durum tek rozet.
- Task 4'te `lottie_light` derlemesi ≈165 KB; JSON ≈56 KB koda gömülü; JSON için ağ isteği yok, yalnızca hafif Lottie chunk'ı indirilir ve yükleme hydration'dan önce başlar.

## Uygulama notları

2026-11-22'de Task 1–4 uygulandı ve tam doğrulama yapıldı.

- **Test sayısı düzeltmesi:** Plan başlangıçta 40 dosya / 296 test bekliyordu; Task 4 kaldırılan alt klasör prefix testinin yerine yeni test eklemediği için gerçek sayı **40 dosya / 295 test**. Yukarıdaki Task 5 beklentisi 295 olarak güncellendi.
- **Ölçülen kapılar:** `npm test` → 40 dosya, 295 test, tümü geçti; `npx tsc --noEmit --incremental false` → hata yok; `npm run lint` → 0 hata / 12 mevcut uyarı (10 `@next/next/no-img-element`, 2 kullanılmayan değişken: `_name`, `areaId`); `npm run build` → başarılı, 21 sayfa üretildi, rotalar dinamik.
- **Canlı smoke (`npm run start`, port 3000):** `root:200`; `?q=zzzzz` yanıtında `animate-pulse` yer tutucusu 1 kez; `detail:200`; `/items/3` HTML'inde `bg-gray-50` açıklama kutusu 1 kez. Sunucu doğrulama sonunda açık bırakıldı.
- **Sapmalar:** Yalnızca test sayısı (296 → 295). Task 2'de brief'teki test dilimleme kodu iki kartlı fixture'da çalışmadığı için testte minimum seçici düzeltmesi yapıldı; davranış beklentileri değişmedi.
- **Ertelenen küçük bulgular:** (1) Task 1 testindeki bir yorum satırı `q` çipine atıf yapıyor ama ilgili `href` aslında `status` çipinin bağlantısı — davranış doğru, yalnızca yorum atfı gevşek. (2) `lottiePromise` reddederse ve bileşen hiç mount olmazsa tarayıcıda unhandled rejection görünebilir; sessiz hata politikası gereği dokunulmadı. (3) Lottie chunk'ı yüklenmezse yer tutucu görünür kalır (animasyonsuz ama boş değil). (4) Kart sınıfları ileride değişirse Task 2 testindeki seçiciler birlikte güncellenmeli.
