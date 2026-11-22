# Süper Admin Eşya Yönetimi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/admin` eşya yönetimini onaylanan kart diline taşımak, yönetim menüsünü sekmeli hâle getirmek ve global “Taleplerim” bağlantısını yalnızca `USER` rolüne göstermek.

**Architecture:** Üç bağımsız değişiklik: (1) `src/app/layout.tsx` içinde tek satırlık rol koşulu; (2) sunucu `admin/layout.tsx` rol bazlı `groups` verisini serializable prop olarak küçük bir istemci sekme bileşenine verir, sekme seçimi saf bir rota-çözüm yardımcısıyla belirlenir; (3) `/admin` sayfası mevcut servisleri kullanıp filtrelemeyi yeni saf bir yardımcıda yapar ve kart listesi render eder. Veri katmanı, şema ve yetki kuralları sabit kalır.

**Tech Stack:** Next.js (App Router), TypeScript, Tailwind, React 19, Vitest (node ortamı, `renderToStaticMarkup`), Prisma servisleri.

**Spec:** `docs/superpowers/specs/2026-11-23-super-admin-esya-yonetimi-tasarimi-design.md`

## Global Constraints

- `NeredeO_v1` ve `LOGO/` salt referans; dokunulmaz.
- Her `.ts`/`.tsx` dosyasında kısa `// Sade:` + `// Teknik:` notu; `@ts-ignore`, `any` ve gereksiz import yok.
- Yeni paket kurulmaz; şema/migration, `dev.db`, servis imzaları ve `src/lib/listFilters.ts` değişmez.
- `NEXT_PUBLIC_BASE_PATH` boş kalır; `.env` değerleri yazılmaz/ekrana basılmaz; gerçek `.env` git dışında.
- Geliştirme betikleri `scripts/dev/`, portable betikler `scripts/portable/`; kök temiz kalır.
- Kök `mangala-oyunu.jpg` kullanıcının dosyasıdır; eklenmez/silinmez.
- Tüm arayüzler aynı tasarım dilinde kalır; mevcut `rounded-lg border bg-white`, `StatusBadge`, `ContributorBadge`, `EmptyStateLottie` kalıpları kullanılır.
- Next.js 16 kuralı: layout'lar navigasyonda yeniden render olmaz; pathname yalnızca Client Component içinde `usePathname()` ile okunur (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/layout.md:240-242`). Client boundary prop'ları serializable olmalıdır (`.../01-directives/use-client.md`).
- Vitest `environment: "node"`; jsdom/Testing Library yok. Etkileşim testleri saf yardımcılar + `renderToStaticMarkup` + kaynak denetimiyle yazılır.
- Doğrulama komutları: `npm test`, `npx tsc --noEmit --incremental false`, `npm run lint`, `npm run build`.

## Review Focus

- **Yetki / giriş durumu:** `SUPER_ADMIN` ve `ADMIN` “Taleplerim” görmemeli, `USER` görmeli, giriş yoksa bağlantı olmamalı → Task 1 testi.
- **Sekme durumu:** USER'da tek grup, yöneticide üç grup; tıklama yönlendirmemeli, yol değişince seçim yola dönmeli, bağlantı vurgusu gerçek yolu izlemeli → Task 2 ve Task 3 testleri.
- **Türkçe arama ve filtre tipleri:** `İ/ı/I` case-fold, `area` değeri sayısal id string'i, `status` tone tabanlı, `createdBy` null olabilir → Task 3 ve Task 4 testleri.
- **Boş durum ayrımı:** ham liste boşsa “ilk kaydı ekle”, yalnızca filtre boşsa “filtreleri temizle”; pano toplamları filtreden etkilenmemeli → Task 4 testi.
- **React 19 / RSC sözleşmesi:** silme formunda yasak prop olmamalı, client bileşenine fonksiyon/actor prop geçilmemeli → Task 3 ve Task 5 testleri.

---

### Task 1: “Taleplerim” bağlantısını USER rolüyle sınırla

**Files:**
- Modify: `src/app/layout.tsx:36`
- Test: `src/test/roleNavigation.test.ts`
- Commit: onaylanan tasarım belgeleri de bu işle birlikte kaydedilir.

**Interfaces:**
- Consumes: `isProposalActor` → `boolean` (`src/lib/adminAccess.ts`); `proposing` değişkeni `src/app/layout.tsx:22`'de zaten mevcut.
- Produces: global nav'da `href="/requests"` yalnızca `proposing` doğruysa render edilir; `actor` diğer kullanımlarda kalır.

- [ ] **Step 1: Başarısız testi yaz**

`src/test/roleNavigation.test.ts` içindeki mevcut teste şu eşleşmeleri ekle:

```ts
expect(layout).toMatch(/\{\s*proposing\s*&&\s*<Link[^>]*href="\/requests"/);
expect(layout).not.toMatch(/\{\s*actor\s*&&\s*<Link[^>]*href="\/requests"/);
```

- [ ] **Step 2: Testin kırıldığını doğrula**

Run: `npx vitest run src/test/roleNavigation.test.ts`
Expected: FAIL — mevcut satır `actor && <Link href="/requests"...`.

- [ ] **Step 3: Tek satırlık düzeltmeyi yap**

`src/app/layout.tsx:36`: `actor &&` → `proposing &&`. Başka hiçbir satır değişmez.

- [ ] **Step 4: Testin geçtiğini doğrula**

Run: `npx vitest run src/test/roleNavigation.test.ts`
Expected: PASS (mevcut diğer iddialar dahil).

- [ ] **Step 5: Commit**

```bash
git add docs/superpowers/specs/2026-11-23-super-admin-esya-yonetimi-tasarimi-design.md docs/superpowers/plans/2026-11-23-super-admin-esya-yonetimi.md src/app/layout.tsx src/test/roleNavigation.test.ts
git commit -m "fix: show Taleplerim link only to USER in global nav"
```

---

### Task 2: Sekme seçimini çözen saf yardımcı

**Files:**
- Create: `src/lib/adminNav.ts`
- Test: `src/lib/adminNav.test.ts`

**Interfaces:**
- Consumes: yok.
- Produces: `export type AdminNavGroup = { title: string; links: Array<{ href: string; label: string }> }`; `export function resolveActiveKey(groups: AdminNavGroup[], pathname: string): string` — tam `href === pathname` eşleşmesini, yoksa en uzun `href` önekini, yoksa ilk grubun `title`'ını döner; boş listede `""`.

- [ ] **Step 1: Başarısız testi yaz**

```ts
// Sade: Yönetim sekmelerinin hangi grubun açılacağını belirler.
// Teknik: Tam eşleşme, en uzun önek ve boş liste durumları saf fonksiyon üzerinden doğrulanır.
import { describe, expect, it } from "vitest";
import { resolveActiveKey, type AdminNavGroup } from "./adminNav";

const groups: AdminNavGroup[] = [
  { title: "Ürün", links: [{ href: "/admin", label: "Eşyalar" }] },
  { title: "Onay", links: [{ href: "/admin/requests", label: "Kuyruk" }] },
  { title: "Öneri", links: [{ href: "/admin/items/new", label: "Yeni Eşya Önerisi" }] },
];

describe("resolveActiveKey", () => {
  it("tam eşleşmeyi önekten önce seçer", () => {
    expect(resolveActiveKey(groups, "/admin/items/new")).toBe("Öneri");
  });
  it("en uzun öneği seçer", () => {
    expect(resolveActiveKey(groups, "/admin/items/3/edit")).toBe("Ürün");
  });
  it("eşleşme yoksa ilk grubu açar", () => {
    expect(resolveActiveKey(groups, "/bilinmeyen")).toBe("Ürün");
  });
  it("grup yoksa boş döner", () => {
    expect(resolveActiveKey([], "/admin")).toBe("");
  });
});
```

- [ ] **Step 2: Testin kırıldığını doğrula**

Run: `npx vitest run src/lib/adminNav.test.ts`
Expected: FAIL — modül bulunamadı.

- [ ] **Step 3: Yardımcıyı uygula**

`src/lib/adminNav.ts` içinde tipi ve `resolveActiveKey` fonksiyonunu tanımla. Önek karşılaştırmasında `/admin` için `/adminX` yanlış eşleşmesini önlemek üzere `pathname === href || pathname.startsWith(href + "/")` kullan; eşit uzunlukta öneklerde ilk grubu koru.

- [ ] **Step 4: Testin geçtiğini doğrula**

Run: `npx vitest run src/lib/adminNav.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/adminNav.ts src/lib/adminNav.test.ts
git commit -m "feat: resolve active admin tab from pathname"
```

---

### Task 3: Sekmeli yönetim menüsü

**Files:**
- Create: `src/components/AdminNavTabs.tsx`
- Create: `src/components/AdminNavTabs.test.tsx`
- Modify: `src/app/admin/layout.tsx:56-70`

**Interfaces:**
- Consumes: `AdminNavGroup` ve `resolveActiveKey(groups, pathname)` (Task 2); mevcut `groups` dizisi `src/app/admin/layout.tsx:13-54`.
- Produces: `export default function AdminNavTabs({ groups }: { groups: AdminNavGroup[] })`; yalnızca seçili grubun link şeridini render eder.

- [ ] **Step 1: Başarısız testi yaz**

`src/components/AdminNavTabs.test.tsx` içinde `next/navigation`'ı taklit et ve statik HTML iddiaları yaz:

```ts
// Sade: Yönetim sekmelerinin görünümünü ve rota senkronunu korur.
// Teknik: usePathname taklit edilir; saf çözüm yardımcısı ve statik HTML birlikte doğrulanır.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { AdminNavGroup } from "@/lib/adminNav";

const usePathname = vi.hoisted(() => vi.fn(() => "/admin"));
vi.mock("next/navigation", () => ({ usePathname }));
vi.mock("next/link", async () => {
  const { createElement } = await import("react");
  return { default: (p: { href: string; children: unknown }) => createElement("a", { href: p.href }, p.children as never) };
});

import AdminNavTabs from "./AdminNavTabs";
import { readFileSync } from "node:fs";

const groups: AdminNavGroup[] = [
  { title: "Ürün Yönetimi", links: [{ href: "/admin", label: "Eşyalar" }] },
  { title: "Onay Akışı", links: [{ href: "/admin/requests", label: "Onay Kuyruğu" }] },
];

describe("AdminNavTabs", () => {
  it("yola göre açık sekmeyi ve bağlantı şeridini render eder", () => {
    usePathname.mockReturnValue("/admin");
    const html = renderToStaticMarkup(createElement(AdminNavTabs, { groups }));
    expect(html).toContain("Ürün Yönetimi");
    expect(html).toContain("Onay Akışı");
    expect(html).toContain('href="/admin"');
    expect(html).not.toContain('href="/admin/requests"');
    expect(html).toContain("bg-blue-50 text-blue-700");
  });

  it("pathname değişince seçimi sıfırlar ve yönlendirme kullanmaz", () => {
    const src = readFileSync(new URL("./AdminNavTabs.tsx", import.meta.url), "utf8");
    expect(src).toContain("'use client'");
    expect(src).toContain("usePathname");
    expect(src).toContain("useEffect");
    expect(src).toMatch(/setSelected\(activeKey\)/);
    expect(src).not.toContain("useRouter");
    expect(src).not.toContain("router.push");
  });
});
```

- [ ] **Step 2: Testin kırıldığını doğrula**

Run: `npx vitest run src/components/AdminNavTabs.test.tsx`
Expected: FAIL — modül bulunamadı.

- [ ] **Step 3: Bileşeni uygula**

`'use client'` ile başlayan `src/components/AdminNavTabs.tsx`: `usePathname()` → `resolveActiveKey(groups, pathname)`; `useState(activeKey)` ile seçili sekme; `useEffect(() => setSelected(activeKey), [activeKey])`; sekme düğmelerinde `onClick={() => setSelected(group.title)}` (yönlendirme yok); alt şeritte `groups.find(g => g.title === selected)?.links` üzerinden `Link` + aktif bağlantıya `href === pathname` denk gelirse `bg-blue-50 text-blue-700`. Sınıflar: sekmeler `border-b` + aktif `border-blue-600 text-blue-700`, şerit `rounded-lg border bg-white`.

- [ ] **Step 4: Yönetim layout'unu bağla**

`src/app/admin/layout.tsx` içinde mevcut `groups.map(...)` blokunu (56-69) `<AdminNavTabs groups={groups} />` ile değiştir; `Link` import'unu yalnızca başka kullanım kalmadıysa kaldır. `getActor`, `can`, `redirect` ve `groups` tanımı aynen kalır; fonksiyon/actor prop geçirilmez.

- [ ] **Step 5: Testleri çalıştır**

Run: `npx vitest run src/components/AdminNavTabs.test.tsx src/lib/adminNav.test.ts src/test/roleNavigation.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/components/AdminNavTabs.tsx src/components/AdminNavTabs.test.tsx src/app/admin/layout.tsx
git commit -m "feat: tabbed admin navigation"
```

---

### Task 4: Admin eşya filtreleri için saf yardımcı

**Files:**
- Create: `src/lib/adminItemFilters.ts`
- Test: `src/lib/adminItemFilters.test.ts`

**Interfaces:**
- Consumes: `ItemWithArea` (`src/services/item.service.ts`), `getItemStatusPresentation` + `matchesItemStatusFilter` (`src/lib/itemStatus.ts`), `STATUS_FILTER_LABELS` + `getLabel` (`src/lib/inventoryFilters.ts`, `src/lib/domain.ts`).
- Produces: `AdminItemFilterValues = { q: string; area: string; status: string; createdBy: string; error: string }`; `readAdminItemFilters(params): AdminItemFilterValues`; `adminItemFormKey(filters): string` (yalnızca dört filtre anahtarı); `adminItemQuery(filters, omit?): string` (`/admin` tabanlı, `error` dahil tüm anahtarları korur); `adminItemChips(filters, areaName: (id: string) => string): Array<{ key: keyof AdminItemFilterValues; label: string; href: string }>` (error için çip üretmez); `filterAdminItems(items: ItemWithArea[], filters: AdminItemFilterValues, statusLabels: Record<string,string>): ItemWithArea[]`.

- [ ] **Step 1: Başarısız testi yaz**

```ts
// Sade: Admin eşya filtrelerinin URL, çip ve sonuç davranışını doğrular.
// Teknik: Saf yardımcılar doğrudan çağrılır; durum tone üzerinden, arama tr-TR case-fold ile süzülür.
import { describe, expect, it } from "vitest";
import { adminItemChips, adminItemQuery, filterAdminItems, readAdminItemFilters } from "./adminItemFilters";
import type { ItemWithArea } from "@/services/item.service";

function item(overrides: Partial<ItemWithArea> = {}): ItemWithArea {
  return {
    id: 1, name: "Dremel 3000", areaId: 1, area: { id: 1, name: "Atölye A" },
    quantityTotal: 5, quantityAvailable: 4, status: "calisiyor",
    createdBy: { displayName: "Ahmet", avatarColor: "#3B82F6" },
    approvedBy: null, imagePath: null, category: null, description: null,
    locationNote: null, createdById: 1, approvedById: null,
    createdAt: new Date(0), updatedAt: new Date(0), ...overrides,
  } as ItemWithArea;
}

const labels = { calisiyor: "Çalışıyor", arizali: "Arızalı" };

describe("adminItemFilters", () => {
  it("boş params varsayılan üretir", () => {
    expect(readAdminItemFilters({})).toEqual({ q: "", area: "", status: "", createdBy: "", error: "" });
  });
  it("çip bağlantıları diğer parametreleri ve hatayı korur", () => {
    const f = readAdminItemFilters({ q: "dremel", area: "1", status: "aktif", createdBy: "Ahmet", error: "notfound" });
    const chips = adminItemChips(f, (id) => (id === "1" ? "Atölye A" : id));
    expect(chips.map((c) => c.label)).toEqual(["Arama: dremel", "Alan: Atölye A", "Durum: Aktif / Stokta", "Ekleyen: Ahmet"]);
    expect(chips[0].href).toContain("area=1");
    expect(chips[0].href).toContain("error=notfound");
    expect(adminItemQuery(f, "q")).not.toContain("q=");
  });
  it("Türkçe büyük/küçük harfle arar ve alanı id ile süz er", () => {
    const f = readAdminItemFilters({ q: "İSTANBUL", area: "1" });
    const rows = [item({ name: "İstanbul Seti" }), item({ id: 2, name: "Ölçü" })];
    expect(filterAdminItems(rows, f, labels).map((r) => r.id)).toEqual([1]);
  });
  it("durumu tone üzerinden, ekleyeni null güvenli biçimde süz er", () => {
    const broken = item({ id: 3, status: "arizali" });
    const anonymous = item({ id: 4, createdBy: null, createdById: null });
    expect(filterAdminItems([item(), broken], readAdminItemFilters({ status: "arizali" }), labels).map((r) => r.id)).toEqual([3]);
    expect(filterAdminItems([anonymous], readAdminItemFilters({ createdBy: "Ahmet" }), labels)).toEqual([]);
  });
});
```

- [ ] **Step 2: Testin kırıldığını doğrula**

Run: `npx vitest run src/lib/adminItemFilters.test.ts`
Expected: FAIL — modül bulunamadı.

- [ ] **Step 3: Yardımcıyı uygula**

`readAdminItemFilters` tüm anahtarları `?? ""` ile okur. `adminItemQuery` `URLSearchParams` kullanır, sıra `q, area, status, createdBy, error`, boş değerleri atlar. `adminItemChips` `q` → `Arama: …`, `area` → `Alan: ${areaName(id)}`, `status` → `Durum: ${getLabel(STATUS_FILTER_LABELS, value, value)}`, `createdBy` → `Ekleyen: …`; href'ler `adminItemQuery(f, key)` ile üretilir. `filterAdminItems` önce `q` için `toLocaleLowerCase("tr-TR")` ile `name` eşleşmesi, sonra `area.id === Number(area)`, `createdBy?.displayName === createdBy`, ardından `matchesItemStatusFilter(filters.status, presentation, presentation.tone)` uygular; `presentation` `getItemStatusPresentation(item.status, item.quantityAvailable, item.quantityTotal, statusLabels)` çağrısından gelir. Geçersiz `area` sayı değilse hiçbir kayıt eşleşmez.

- [ ] **Step 4: Testin geçtiğini doğrula**

Run: `npx vitest run src/lib/adminItemFilters.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/adminItemFilters.ts src/lib/adminItemFilters.test.ts
git commit -m "feat: add admin item filter helpers"
```

---

### Task 5: `/admin` eşya yönetimini kart listesine taşı

**Files:**
- Modify: `src/app/admin/(protected)/page.tsx`
- Test: `src/app/admin/(protected)/page.test.ts`

**Interfaces:**
- Consumes: `listItems`, `listStatuses`, `listAreas`, `getAdminDashboard` (mevcut servisler); Task 4'ten `readAdminItemFilters`, `filterAdminItems`, `adminItemFormKey`, `adminItemChips`; `getItemStatusPresentation`, `uploadUrl`, `ContributorBadge`, `EmptyStateLottie`, `deleteItemAction`.
- Produces: `searchParams` tipi `{ error?: string; q?: string; area?: string; status?: string; createdBy?: string }`; ekranda filtreli kayıt sayısı rozeti ve iki boş durum.

- [ ] **Step 1: Başarısız testi yaz**

```ts
// Sade: Admin eşya yönetiminin kart düzenini, filtrelerini ve boş durumlarını doğrular.
// Teknik: Servisler vi.hoisted ile taklit edilir; sayfa doğrudan çağrılıp statik HTML incelenir.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ItemWithArea } from "@/services/item.service";

const mocks = vi.hoisted(() => ({
  listItems: vi.fn(async (): Promise<ItemWithArea[]> => []),
  listAreas: vi.fn(async () => [{ id: 1, name: "Atölye A" }]),
  listStatuses: vi.fn(async () => [{ key: "calisiyor", label: "Çalışıyor" }]),
  getAdminDashboard: vi.fn(async () => ({ items: 24, devices: 12, consumables: 18, areas: 5, statuses: 4, openIssues: 3 })),
  deleteItemAction: vi.fn(async () => {}),
}));
vi.mock("@/services/item.service", () => ({ listItems: mocks.listItems }));
vi.mock("@/services/admin.service", () => ({ listAreas: mocks.listAreas, listStatuses: mocks.listStatuses, getAdminDashboard: mocks.getAdminDashboard }));
vi.mock("@/app/actions", () => ({ deleteItemAction: mocks.deleteItemAction }));
vi.mock("next/link", async () => {
  const { createElement } = await import("react");
  return { default: (p: { href: string; children: unknown }) => createElement("a", { href: p.href }, p.children as never) };
});
vi.mock("@/components/EmptyStateLottie", () => ({ default: () => "LOTTIE" }));

import AdminPage from "./page";

const item = {
  id: 1, name: "Dremel 3000", areaId: 1, area: { id: 1, name: "Atölye A" },
  quantityTotal: 5, quantityAvailable: 4, status: "calisiyor",
  createdBy: { displayName: "Ahmet", avatarColor: "#3B82F6" },
  approvedBy: null, imagePath: null, category: null, description: null,
  locationNote: null, createdById: 1, approvedById: null,
  createdAt: new Date(0), updatedAt: new Date(0),
} as ItemWithArea;

async function render(params: Record<string, string> = {}) {
  const element = await AdminPage({ searchParams: Promise.resolve(params) });
  return renderToStaticMarkup(element);
}

describe("admin eşya yönetimi", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listItems.mockResolvedValue([item]);
  });

  it("pano korunur, rozet filtreli sayıyı gösterir", async () => {
    const html = await render({ q: "dremel" });
    expect(html).toContain("24");
    expect(html).toContain("1 kayıt");
    expect(html).toContain("bg-green-600");
    expect(html).not.toContain("<table");
  });

  it("arama açık, diğer alanlar panelde, çipler kaldırılabilir", async () => {
    const html = await render({ q: "dremel", area: "1", status: "aktif", createdBy: "Ahmet", error: "notfound" });
    expect(html).toContain("Filtrele ▾");
    expect(html).toContain("Durum: Aktif / Stokta");
    expect(html).toContain("Alan: Atölye A");
    expect(html).toContain("Ekleyen: Ahmet");
    expect(html).toContain("Kayıt bulunamadı.");
    expect(html).toContain("Temizle");
  });

  it("kartta görsel, ekleyen ve alt işlem şeridi bulunur", async () => {
    const html = await render();
    expect(html).toContain("w-[170px]");
    expect(html).toContain("ATÖLYE A");
    expect(html).toContain("Düzenle");
    expect(html).toContain("Görüntüle");
    expect(html).toContain("Sil");
    expect(html).toContain("Detay →");
    expect(html.match(/href="\/items\/1"/g)?.length).toBe(2);
    expect(html).toContain("<form");
  });

  it("ham liste ve filtre sonucu ayrı boş durum gösterir", async () => {
    mocks.listItems.mockResolvedValueOnce([]);
    const empty = await render();
    expect(empty).toContain("LOTTIE");
    expect(empty).toContain("Henüz eşya yok.");
    expect(empty).toContain("İlk kaydı ekle");

    const filtered = await render({ q: "olmayan" });
    expect(filtered).toContain("Filtrelerle eşleşen eşya yok.");
    expect(filtered).toContain("Filtreleri temizle");
  });
});
```

- [ ] **Step 2: Testin kırıldığını doğrula**

Run: `npx vitest run 'src/app/admin/(protected)/page.test.ts'`
Expected: FAIL — mevcut sayfa tablo render ediyor, rozet/çip/Lottie yok.

- [ ] **Step 3: Sayfayı yeniden yaz**

`src/app/admin/(protected)/page.tsx`: `Promise.all([listItems(), listAreas(), listStatuses(), getAdminDashboard()])`; `filters = readAdminItemFilters(await searchParams)`; `rows = filterAdminItems(items, filters, statusLabels)`; `error` mesajları mevcut `errors` sözlüğünden kalır. Başlıkta `rows.length` rozeti, pano şeridi `dashboard.*` değerleriyle aynen kalır. Form `key={adminItemFormKey(filters)}` ve **action/method özniteliği yoktur** (mevcut liste sayfaları gibi tarayıcı öntanımlı GET kullanır; `react19FormProps.test.ts` yasak prop'u yakalar); arama `name="q"` her zaman görünür, `Filtrele ▾` `<details>` içinde `area` (option value `area.id`), `status` (`STATUS_FILTER_LABELS` girişleri), `createdBy` (benzersiz displayName) select'leri ve `Uygula` düğmesi; çipler `adminItemChips(filters, id => areas.find(... )?.name ?? id)` ile, `Temizle` `href="/admin"`. Kartlar `space-y-3`, `w-[170px]` görsel (`uploadUrl`), `text-xl font-bold` ad, üstte alan adı, `ContributorBadge`, alt `border-t` şeridinde `StatusBadge` + `Düzenle` / `Görüntüle` / `Sil` formu + `Detay →`; `Görüntüle` ve `Detay →` ikisi de `/items/{id}`. `items.length === 0` → `EmptyStateLottie` + “Henüz eşya yok.” + `/admin/items/new`; `rows.length === 0` → aynı Lottie + “Filtrelerle eşleşen eşya yok.” + `Temizle`.

- [ ] **Step 4: Testin geçtiğini doğrula**

Run: `npx vitest run 'src/app/admin/(protected)/page.test.ts'`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add 'src/app/admin/(protected)/page.tsx' 'src/app/admin/(protected)/page.test.ts'
git commit -m "feat: redesign admin item management as card list"
```

---

### Task 6: Tam doğrulama ve canlı smoke

**Files:** değişiklik yok (doğrulama ve belge güncellemesi).

**Interfaces:**
- Consumes: Task 1-5'in tamamı.
- Produces: temiz test/tsc/lint/build ve smoke sonuçları; belge onay durumu güncellenir.

- [ ] **Step 1: Tüm testleri çalıştır**

Run: `npm test`
Expected: tüm dosyalar geçer (mevcut 45 dosya + yeni 3 test dosyası).

- [ ] **Step 2: Tip ve lint kontrolü**

Run: `npx tsc --noEmit --incremental false && npm run lint`
Expected: hata yok.

- [ ] **Step 3: 3000 sunucusunu durdur, build al, yeniden başlat**

Run: `scripts/dev/stop-linux.sh` (veya `scripts/portable/stop.sh`), `npm run build`, ardından `scripts/dev/start-linux.sh`.
Expected: build başarılı; sunucu 3000'de yeniden açılır.

- [ ] **Step 4: Canlı smoke**

Run: `for p in /admin /admin/devices /admin/users; do printf '%s ' "$p"; curl -s -o /dev/null -w '%{http_code}\n' "http://localhost:3000$p"; done`
Expected: her satır `200`.

- [ ] **Step 5: Belgeyi kapat ve commit**

`docs/superpowers/specs/2026-11-23-super-admin-esya-yonetimi-tasarimi-design.md` durum satırını `**onaylandı ve uygulandı**` yap; Onay bölümüne doğrulama tarihini ekle.

```bash
git add docs/superpowers/specs/2026-11-23-super-admin-esya-yonetimi-tasarimi-design.md
git commit -m "docs: record admin redesign verification"
```
