# Cihaz Detayı Sayfası Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/devices/[id]` sayfasını onaylanan cihaz detayı tasarımına taşımak: eşya detayı yol ve durum rozeti, kompakt bilgi ızgarası, ortalanmış arıza paneli, yumuşak sarf kutuları ve ortak boş durum dili.

**Architecture:** Mevcut sunucu bileşeni ve veri katmanı korunur; yalnızca panel aç/kapat etkileşimi için küçük bir istemci bileşeni eklenir (`StockUpdatePanel` deseni). Ton seçimi sayfa içindeki saf yerel yardımcılarla yapılır; servis, action, şema ve yetki katmanına dokunulmaz.

**Tech Stack:** Next.js 16.4.6 (App Router, React Server Components + `"use client"`), TypeScript, Tailwind CSS, Vitest + `react-dom/server`.

**Spec:** `docs/superpowers/specs/2026-11-23-cihaz-detay-tasarimi-design.md`

## Global Constraints

- Her `.ts`/`.tsx` dosyası üstte kısa `// Sade:` ve `// Teknik:` notu taşır; `@ts-ignore`, `any` ve gereksiz import silme yok.
- Yeni paket, şema, migration, servis, action imzası veya yetki değişikliği yok; `NEXT_PUBLIC_BASE_PATH` boş kalır.
- `globals.css`, `src/app/layout.tsx`, `StatusBadge`, `/items/[id]`, liste sayfaları ve diğer sayfalar değişmez.
- `.env` değerleri yazılmaz/ekrana basılmaz; `NeredeO_v1`, `LOGO/`, `prisma/dev.db` ve gerçek `public/uploads` dosyalarına dokunulmaz.
- Kök `mangala-oyunu.jpg` kullanıcının ilgisiz dosyasıdır; eklenmez, silinmez.
- Görsel yolu `uploadUrl()` ile basePath'e uyarlanır; `<Link>` zaten basePath'i uygular.
- `getDevice` + `getActor` paralel çağrısı, `params`/`searchParams` Promise okuması, `decisionMessage` mesaj bloğu ve geçersiz id için `notFound()` korunur.
- Doğrulama kapıları: `npm test`, `npx tsc --noEmit --incremental false`, `npm run lint`, `npm run build`.

## Review Focus

- Geçersiz id (`/devices/abc`, `/devices/0`) → `notFound()` çağrılır; Task 2 testi bunu pinler.
- Bilinmeyen `operationalStatus` → çökme yerine `gray` ton ve ham değer etiketi; Task 2 testi.
- `createdBy`/`approvedBy` null → yalnızca mevcut rozetler görünür, hata yok; Task 2 testi.
- `issues[].status` bilinmeyen değeri → `gray` ton ve ham değer etiketi; Task 3 testi.
- `stockQty <= 0` → yeşil yerine kırmızı `Stok yok` rozeti; Task 3 testi.

---

## File Structure

| Dosya | Sorumluluk |
|---|---|
| `src/components/DeviceIssuePanel.tsx` (yeni) | `Arıza ekle →` tetikleyicisi, ortalanmış dialog, başlık/açıklama/durum alanları, odak tuzağı. |
| `src/components/DeviceIssuePanel.test.ts` (yeni) | Saf klavye/metin yardımcıları + kapalı/açık markup. |
| `src/app/devices/[id]/page.tsx` (değişiklik) | Yol, başlık, bilgi ızgarası, arıza listesi, sarf kartı, boş durumlar, ton yardımcıları. |
| `src/app/devices/[id]/page.test.ts` (yeni) | Sunucu bileşeninin prerender çıktısını `JSON.stringify` ile doğrular. |
| `docs/superpowers/plans/2026-11-23-cihaz-detayi.md` (değişiklik) | Uygulama notları (Task 4). |

---

### Task 1: Arıza ekleme paneli

**Files:**
- Create: `src/components/DeviceIssuePanel.tsx`
- Create: `src/components/DeviceIssuePanel.test.ts`

**Interfaces:**
- Consumes: yok (bağımsız).
- Produces:
  - `export function issueTriggerLabel(submitLabel: string): string` → `` `${submitLabel} →` ``.
  - `export function issueDialogKeyAction(key: string, shiftKey: boolean, active: unknown, first: unknown, last: unknown): "close" | "first" | "last" | null` — `Escape` → `close`; `Tab` + shift + ilk → `last`; `Tab` + ilk olmayan + son → `first`; diğerleri `null`.
  - `type IssueStatusOption = { value: string; label: string }`.
  - `export function DeviceIssuePanelDialog({ action, submitLabel, statusOptions, onClose, dialogRef }: PanelProps & { onClose: () => void; dialogRef?: RefObject<HTMLDivElement | null> })`.
  - `export default function DeviceIssuePanel({ action, submitLabel, statusOptions }: PanelProps)`; `PanelProps = { action: (formData: FormData) => void | Promise<void>; submitLabel: string; statusOptions: readonly IssueStatusOption[] }`.
  - Kapalı hâlde yalnızca `issueTriggerLabel(submitLabel)` metnini taşıyan `type="button"` tetikleyici render edilir; açık hâlde `role="dialog"`, `aria-modal="true"`, `aria-label={submitLabel}`, `bg-black/30`, `name="title"`, `name="description"`, `name="status"`, `Kapat` ve `submitLabel` düğmesi olur. Sayfa içi anchor kullanılmaz.

- [ ] **Step 1: Write the failing test**

`src/components/DeviceIssuePanel.test.ts` içinde, `renderToStaticMarkup(createElement(...))` ile:
- `issueTriggerLabel("Arıza Ekle") === "Arıza Ekle →"` ve `issueTriggerLabel("Arıza Bildir") === "Arıza Bildir →"`;
- `issueDialogKeyAction` için Escape, ilk/son Tab ve alakasız tuş doğrulamaları (`StockUpdatePanel.test.ts:33-42` deseni);
- kapalı panel HTML'inde tetikleyici metni ve `type="button"` var, `role="dialog"` yok;
- `DeviceIssuePanelDialog` HTML'inde `role="dialog"`, `aria-modal="true"`, `aria-label="Arıza Ekle"`, `bg-black/30`, `name="title"`, `name="description"`, `name="status"`, `<option value="OPEN">Açık</option>`, `Arıza Ekle`, `Kapat` var, `#` anchor'ı yok.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/DeviceIssuePanel.test.ts`
Expected: FAIL — modül bulunamadı.

- [ ] **Step 3: Implement the panel**

`StockUpdatePanel.tsx` yapısını izle: `"use client"`, `useState` aç/kapat, `useRef` tetikleyici/dialog, `useEffect` ile Escape + Tab tuzağı, `close()` tetikleyiciye odak döndürür. Form `action={action}` ve durum seçeneği `statusOptions` üzerinden üretilir. Yeni pure yardımcılar dosyanın üstünde durur.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/DeviceIssuePanel.test.ts`
Expected: PASS (5 test).

- [ ] **Step 5: Commit**

```bash
git add src/components/DeviceIssuePanel.tsx src/components/DeviceIssuePanel.test.ts
git commit -m "feat: add centered device issue panel"
```

---

### Task 2: Yol, başlık ve bilgi ızgarası

**Files:**
- Modify: `src/app/devices/[id]/page.tsx`
- Create: `src/app/devices/[id]/page.test.ts`

**Interfaces:**
- Consumes: Task 1'in varsayılan `DeviceIssuePanel` bileşeni (bu task testte `PANEL:${submitLabel}:${statusOptions.map(o => o.value + "=" + o.label).join(",")}` metnini yazan basit bir div'e indirgenir; henüz sayfada kullanılmaz).
- Produces (sayfa içi, `page.tsx` içinde tanımlı):
  - `function operationalTone(status: string): "green" | "gray"` — `"ACTIVE"` → `green`, diğerleri `gray`.
  - `function issueTone(status: string): "red" | "yellow" | "gray"` — sırasıyla `OPEN`, `IN_PROGRESS`, bilinmeyen.
  - `function stockTone(quantity: number): "green" | "red"` — `quantity >= 5` → `green`, diğerleri `red`.
  - `function stockLabel(quantity: number): string` — `quantity <= 0` → `"Stok yok"`, `1–4` → `` `Stok ${quantity} · az` ``, `>= 5` → `` `Stok ${quantity}` ``.
  - Sayfa default export imzası değişmez: `({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Search> })`; `type Search = { success?: string; error?: string }`.

- [ ] **Step 1: Write the failing test**

`src/app/devices/[id]/page.test.ts` — `vi.hoisted()` ile `getDevice`, `getActor`, `can`, `isProposalActor`, dört action ve `DeviceIssuePanel` taklidi; `next/link` → `<a>`; sayfayı doğrudan çağırıp `JSON.stringify` al. Fixture: ad `Ender 3 Pro`, `deviceType: "PRINTER_3D_FDM"`, `operationalStatus: "ACTIVE"`, `area.name: "Atölye"`, iki `supportedMaterials`, `imagePath: null`, `createdBy` dolu, `approvedBy` dolu.
- `← Envanter` bağlantısı `href="/"`, breadcrumb'de `/devices` bağlantısı ve düz son parça; `← Cihazlara dön` yok.
- Başlıkta `Aktif / Kullanımda` metni ve `bg-green-100` ton sınıfı; `3D FDM Yazıcı` altyazısı yok.
- `operationalStatus: "PASSIVE"` fixture'ında `bg-gray-100`; bilinmeyen değerde yine `bg-gray-100` ve ham değer etiketi.
- `"Durum"` etiketli bilgi satırı yok; `grid-cols-2` ızgarası ve `Tür` satırı var.
- `imagePath: null` → `border-dashed` ve `Görsel eklenmemiş`.
- `approvedBy: null` → yalnızca `Ekleyen` rozeti, hata yok.
- `params` id `"abc"` ve `"0"` → `notFound` taklidi çağrılır.
- `success: "pending"` → mesaj bloğunda `Talebiniz onaya gönderildi.` görünür (`DECISION_MESSAGES.pending`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/app/devices/[id]/page.test.ts`
Expected: FAIL — yeni assertion'lar mevcut markup'ta yok.

- [ ] **Step 3: Implement header, info grid and helpers**

`src/app/devices/[id]/page.tsx`:
- Üstte `← Envanter` + `Envanter › Cihazlar › {device.name}`; başlık + `StatusBadge text={operationalLabel} tone={operationalTone(device.operationalStatus)}`; tür altyazısı kaldırılır; katkı rozetleri kalır.
- `<dl>` bloğunu `grid grid-cols-2 gap-x-4 gap-y-2 text-sm` ızgarasına çevir; satırlar: `Tür`, `Marka / Model`, `Alan`, `Konum Notu`, `Özellikler`, `Yetenekler` (yalnızca değer varsa); `Ad` ve `Durum` satırı olmaz. Desteklenen malzeme çipleri aynı kartın altında kalır.
- Boş görsel dalını `border border-dashed border-gray-300 bg-gray-50 p-4 text-sm text-gray-500` kutusuna çevir, metin `Görsel eklenmemiş`.
- Dört ton/label yardımcısını dosya üstüne ekle (Task 3 bunları kullanacak). `<StatusBadge>` importunu ekle; kullanılmayan import bırakma.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/app/devices/[id]/page.test.ts`
Expected: PASS (8 test).

- [ ] **Step 5: Commit**

```bash
git add src/app/devices/[id]/page.tsx src/app/devices/[id]/page.test.ts
git commit -m "feat: restyle device detail header and info grid"
```

---

### Task 3: Arıza listesi, sarf kartı ve boş durumlar

**Files:**
- Modify: `src/app/devices/[id]/page.tsx`
- Modify: `src/app/devices/[id]/page.test.ts`

**Interfaces:**
- Consumes: Task 1 `DeviceIssuePanel` — prop'lar `action`, `submitLabel`, `statusOptions`; Task 2 `issueTone`, `stockTone`, `stockLabel`.
- Produces: `statusOptions` dizisi sayfada `[...DEVICE_ISSUE_STATUSES].map(key => ({ value: key, label: getLabel(ISSUE_STATUS_LABELS, key, key) }))` ile üretilir. `submitLabel` = `isProposalActor(actor) ? "Arıza Bildir" : "Arıza Ekle"`. Değişiklik yoksa `Açık arıza: n` rozeti render edilmez.

- [ ] **Step 1: Write the failing test**

`src/app/devices/[id]/page.test.ts` içine ekle:
- bir `OPEN` + bir `IN_PROGRESS` arıza ile `Açık arıza: 1`, `bg-red-100` (açık) ve `bg-yellow-100` (işlemde) tonları; `statusOptions` içinde `OPEN → Açık`, `IN_PROGRESS → İşlemde`, `RESOLVED → Çözüldü`;
- bilinmeyen issue status → `bg-gray-100` ve ham değer;
- `issues: []` → `Açık arıza:` yok, `Kayıtlı arıza yok.` + `border-dashed` var;
- admin actor → panel taklidinde `submitLabel: "Arıza Ekle"`; `isProposalActor` true → `"Arıza Bildir"`;
- admin için `Güncelle` ve `Sil` formları korunur; actor `null` ise görünmez;
- sarf `stockQty: 12` → `Stok 12` + `bg-green-100`, `4` → `Stok 4 · az` + `bg-red-100`, `0` → `Stok yok` + `bg-red-100`;
- `compatibleConsumables: []` → `Uyumlu sarf yok.` + `border-dashed`;
- arıza satırlarında `bg-gray-50` yumuşak kutu sınıfı.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/app/devices/[id]/page.test.ts`
Expected: FAIL — yeni assertion'lar henüz karşılanmıyor.

- [ ] **Step 3: Implement issue and consumable sections**

`src/app/devices/[id]/page.tsx`:
- Arıza kartı başlığına `Açık arıza: n` kırmızı rozeti (yalnızca `n > 0`) ve `<DeviceIssuePanel action={addIssue} submitLabel={submitLabel} statusOptions={statusOptions} />` ekle.
- Her arıza `rounded-lg border border-gray-200 bg-gray-50 p-3` kutu; `StatusBadge text={getLabel(ISSUE_STATUS_LABELS, issue.status, issue.status)} tone={issueTone(issue.status)}`; tarih, açıklama ve admin formları korunur. Eski satır içi ekleme formunu kaldır.
- Arıza yoksa ve sarf yoksa kesikli boş kutuları kullan; sarf satırlarını `rounded-lg border border-gray-200 bg-gray-50 p-3` yap, `Stok: n` yerine `StatusBadge text={stockLabel(qty)} tone={stockTone(qty)}`, renk kutusu ve bağlantı korunur.

- [ ] **Step 4: Run focused and full tests**

Run: `npx vitest run src/app/devices/[id]/page.test.ts`
Expected: PASS.
Run: `npm test`
Expected: PASS (45 dosya, mevcut test sayısı + yeni testler).

- [ ] **Step 5: Commit**

```bash
git add src/app/devices/[id]/page.tsx src/app/devices/[id]/page.test.ts
git commit -m "feat: restyle device issue and consumable sections"
```

---

### Task 4: Tam doğrulama ve kayıt

**Files:**
- Modify: `docs/superpowers/plans/2026-11-23-cihaz-detayi.md`
- Report: `.superpowers/sdd/2026-11-23-cihaz-detayi/task-4-report.md`

- [ ] **Step 1: Run the four gates**

`:3000` sunucusunu build öncesi durdur. Sırayla çalıştır ve ham çıktıyı rapora yaz:
`npm test`, `npx tsc --noEmit --incremental false`, `npm run lint`, `npm run build`.
Her kapı temiz olmalı; lint 0 hata, mevcut 12 uyarı dışında yeni uyarı yok.

- [ ] **Step 2: Restart and smoke test**

`setsid npm run start` ile sunucuyu yeniden aç. `curl -s -o /dev/null -w 'detail:%{http_code}\n' http://localhost:3000/devices/1` → 200; sayfada `Envanter › Cihazlar`, `Arıza ekle`, `Uyumlu Sarf Malzemeleri` dizilerini `grep -c` ile doğrula (her biri ≥ 1). Sunucuyu açık bırak.

- [ ] **Step 3: Append implementation notes**

Plan dosyasının sonuna `## Uygulama notları` ekle: ölçülen test dosyası/test sayısı, dört kapının sonucu, smoke sonuçları, bilinmeyen durum/stok eşikleri için alınan yerel kararlar ve sapmalar.

- [ ] **Step 4: Commit**

```bash
git add docs/superpowers/plans/2026-11-23-cihaz-detayi.md
git commit -m "docs: record device detail verification"
```

## Self-review

- Spec'in beş hedefi Task 1-3'e dağıldı; hepsinin test assertion'ı var.
- Review Focus'un beş satırı Task 2 ve 3 testlerinde pinli.
- Task 1'in `DeviceIssuePanel` prop'ları Task 3'te aynı isimlerle kullanılıyor; ton/label yardımcıları Task 2'de tanımlanıp Task 3'te tüketiliyor.
- Plan, spec'ten uzun ama çoğu test assertion'ı ve sınıf adı; uygulama gövdesi çoğunlukla imza + değerlerle sınırlı.

---

## Uygulama notları

Task 4 (2026-11-23) — tam doğrulama ve kayıt. Task 1–3 kapsamı tamamlandı; bu bölüm ölçümleri, dört kapının sonucunu, canlı kontrolü ve alınan kararları kaydeder.

### Ölçülen test kapsamı

- `npm test`: **45 test dosyası, 340 test** — tümü geçti (`Test Files 45 passed (45)`, `Tests 340 passed (340)`, 0 başarısız).
- Bu değişikliğe ait dosyalar: `src/components/DeviceIssuePanel.test.ts` (5 test), `src/app/devices/[id]/page.test.ts` (22 test).
- Vitest `v2.1.9`; ortam `node` (jsdom yok), sunucu bileşen çıktısı `react-dom/server` ile alındı.

### Dört doğrulama kapısı

| Kapı | Komut | Sonuç |
|---|---|---|
| 1 | `npm test` | PASS — 45 dosya / 340 test, 0 başarısız |
| 2 | `npx tsc --noEmit --incremental false` | PASS — tsc tanılama çıktısı yok (npm notice satırları var), exit 0 |
| 3 | `npm run lint` | PASS — 0 hata, 12 uyarı (mevcut taban); yeni uyarı yok |
| 4 | `npm run build` | PASS — Next.js 16.4.6 (Turbopack), 21 statik sayfa, exit 0 |

- Build öncesi `:3000` sunucusu durduruldu (`SERVER_STOPPED`, curl `000` / `NO_LISTENER`); build sonrası `setsid npm run start` ile yeniden açılıp açık bırakıldı (PID 468977, `✓ Ready in 114ms`).

### Canlı kontrol (smoke)

- `curl -s -o /dev/null -w 'detail:%{http_code}\n' http://localhost:3000/devices/1` → `detail:200`.
- Ham HTML üzerinde birebir `grep -c`:
  - `Envanter › Cihazlar` → **0**
  - `Arıza ekle` → **0**
  - `Uyumlu Sarf Malzemeleri` → **1**
- Sıfır sonuçları kaynak hatası değil, smoke varsayımı kaynaklıdır:
  - Breadcrumb SSR'da etiketlerle bölünür (`<a>Envanter</a><span>›</span><a>Cihazlar</a>`); etiketler boşluğa normalize edildiğinde `grep -c 'Envanter › Cihazlar'` → **1** (`… Envanter › Cihazlar › 3D Yazıcı - FDM …`).
  - Panel tetikleyicisi `Arıza Ekle →` (büyük E) metnini taşır ve `page.tsx:162`'de `actor &&` ile korunur; kimliksiz `curl` isteğinde oturum/actor olmadığı için düğme render edilmez. `Arıza Takibi` kartı (ham `grep -c` = 1) ve `Açık arıza: 1` rozeti mevcuttur; tetikleyici metin/davranış `DeviceIssuePanel.test.ts` (5 test) ve `page.test.ts` (22 test) ile pinlidir.
  - Kimliksiz istekte paneli görmek için oturum oluşturmak `prisma/dev.db`'ye yazma gerektirir; global kısıt gereği yapılmadı.
- `next start` çıkışında `output: standalone` uyarısı görüldü; sunucu yine `200` servis ediyor (önceden var olan yapılandırma davranışı, bu task kapsamı dışı).

### Yerel kararlar ve sapmalar

- **Kontrol kararı:** `RESOLVED` issue rozeti, onaylı tasarım notundaki (`docs/superpowers/specs/2026-11-23-cihaz-detay-tasarimi-design.md:14`) `green` tonunu kullanır; plandaki eksik `issueTone` imzası (`green` içermeyen) bağlayıcı değildir. Spec bağlayıcıdır; uygulama `OPEN→red`, `IN_PROGRESS→yellow`, `RESOLVED→green`, bilinmeyen→`gray` şeklindedir.
- **Ön kontrol kararları:**
  1. Task 2 yalnızca `operationalTone` tanımlar; `issueTone`/`stockTone`/`stockLabel`, ölü kod olmaması için Task 3'e ertelendi.
  2. `DeviceIssuePanel` taklidi Task 2'de eklenmedi; sayfa paneli kullanmaya başlayınca Task 3'te eklendi.
  3. Task 3, Task 2 testlerini yeniden yazmak yerine `page.test.ts`'e ekleme yaptı; bir bayat eski arıza/sarf assertion'ı daraltıldı.
- **Bilinmeyen durum / stok eşikleri:** `operationalStatus` için `ACTIVE→green`, diğer her değer (`PASSIVE` dahil) `gray` + ham değer etiketi; `issues[].status` için `OPEN→red`, `IN_PROGRESS→yellow`, `RESOLVED→green`, bilinmeyen→`gray` + ham değer; `stockQty` için `<=0 → "Stok yok"` kırmızı, `1–4 → "Stok n · az"` kırmızı, `>=5 → "Stok n"` yeşil. Eşikler spec §5 ile aynıdır; sapma yok.
- **Task review'larından ertelenen minörler:**
  - Task 1: submit-label assertion'ı metin içerme (zayıf); vitest ortamı `node` olduğu ve yeni paket eklenmediği için jsdom etkileşim testi yapılamadı; 12 mevcut lint uyarısı + Vite CJS deprecation gürültüsü.
  - Task 2: "tür altyazısı yok" assertion'ı sınıf proxy'si üzerinden kırılgan; koşullu `Yetenekler` satırı test edilmedi; bilinmeyen durum testi simetrik negatif assertion'dan yoksun.
  - Task 3: `page.test.ts:169`'daki ACTIVE `bg-green-100` assertion'ı kapsam dışı (unscoped); `page.test.ts:267`'de `sayac` test-adı yazım hatası.
