# Eşya Detayı Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eşya detay sayfasını ana envanterle uyumlu hâle getirmek: üst yol, kırpılmayan görsel, rozetli/sol etiketli bilgiler ve kaydırmak yerine ortalanmış stok paneli.

**Architecture:** `src/app/items/[id]/page.tsx` sunucu bileşeni olarak kalır; veriyi aynı servislerden okur ve `adjustStockAction` action'ını bağlayıp `StockUpdatePanel` istemci bileşenine prop olarak geçer. Panel kendi aç/kapat ve adet farkı durumunu tutar; form submit yine sunucu action'ına gider. Başka ekran, servis veya şema değişmez.

**Tech Stack:** Next 16.4.6 App Router, React 19.3, TypeScript 5, Tailwind 4, Vitest 2 (node ortamı), Prisma 5.

**Spec:** `docs/superpowers/specs/2026-11-22-esya-detay-tasarimi-design.md`

## Global Constraints

- Yeni klasör `NeredeO`; eski `NeredeO_v1` ve `LOGO/` salt referans, dokunulmaz.
- Windows Node 22 LTS, `npm ci`, `NEXT_PUBLIC_BASE_PATH` boş, `next start`, Güvenlik Duvarı 3000.
- `NEREDEO_SECURE_COOKIES=0` düz HTTP LAN; HTTPS’e geçilince `1`. `.env` değerleri yazılmaz/ekrana basılmaz.
- Her `.ts/.tsx` dosyası üstünde kısa Sade + Teknik notu korur; `@ts-ignore`, `any` ve gereksiz import silme yok.
- Migration SQL elle yazılır, `prisma migrate dev` kullanılmaz; bu işte migration veya `dev.db` değişikliği yok.
- Next 16.4.6 kuralı gereği üretim kodu yazılmadan önce `node_modules/next/dist/docs/01-app/01-getting-started/07-mutating-data.md` (“Passing actions as props”) ve ilgili client components kılavuzu okunur.
- Doğrulama kapısı: `npm test`, `npx tsc --noEmit --incremental false`, `npm run lint`, `npm run build`.

## Review Focus

- **USER ve onay yetkisi ayrımı:** aynı panel USER için “Onaya Gönder”, onay yetkisi için “Güncelle” göstermeli → Task 2 page testi iki rolü de pinler.
- **Stok tükenmiş eşya:** `quantityAvailable <= 0` ise rozet “Stok yok” olmalı, eski “Kullanılabilir” görünmemeli → Task 2 page testi sıfır adetle doğrular.
- **İsteğe bağlı alanlar:** `category` veya `locationNote` boşsa ilgili satır hiç görünmemeli → Task 2 page testi null alanlarla doğrular.
- **Görsel kırpma ve alt yazı:** görsel `object-contain` ile tam görünmeli, alt yazı/figcaption eklenmemeli → Task 2 page testi `object-contain` ve `object-cover` yokluğunu pinler.
- **Action bağlaması:** panel hâlâ `ITEM` ve doğru `item.id` ile `adjustStockAction` kullanmalı → Task 2 `quickActions.test.ts` kaynak testi pinler.

---

### Task 1:StockUpdatePanel istemci bileşeni

**Files:**
- Create: `src/components/StockUpdatePanel.tsx`
- Create: `src/components/StockUpdatePanel.test.ts`

**Interfaces:**
- Consumes: yok; prop olarak hazır action ve görüntülenecek değerler gelir.
- Produces:
  - `export function nextStockDelta(current: number, step: number): number`
  - `export default function StockUpdatePanel(props: { action: (formData: FormData) => void | Promise<void>; quantityAvailable: number; quantityTotal: number; submitLabel: string }): ReactElement`
  - Task 2 bu varsayılan export'u `__default` adıyla değil `StockUpdatePanel` adıyla import eder.

- [x] **Step 1: Write the failing test**

`src/components/StockUpdatePanel.test.ts` dosyasını şu testlerle oluştur:

```ts
// Sade: Eşya stok panelinin açılır pencere ve artı/eksi davranışını doğrular.
// Teknik: Saf nextStockDelta ile adet farkı test edilir; bileşen kaynağı ve SSR çıktısı node ortamında incelenir.
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import StockUpdatePanel, { nextStockDelta } from "./StockUpdatePanel";

const source = readFileSync(new URL("./StockUpdatePanel.tsx", import.meta.url), "utf8");
const props = {
  action: (async () => {}) as (formData: FormData) => Promise<void>,
  quantityAvailable: 4,
  quantityTotal: 6,
  submitLabel: "Onaya Gönder",
};

describe("stok güncelleme paneli", () => {
  it("artı ve eksi adet farkını değiştirir", () => {
    expect(nextStockDelta(1, 1)).toBe(2);
    expect(nextStockDelta(1, -1)).toBe(0);
    expect(nextStockDelta(0, -2)).toBe(-2);
  });

  it("istemci bileşeni aç/kapat ve action bağlamasını içerir", () => {
    expect(source).toContain('"use client"');
    expect(source).toContain("useState");
    expect(source).toContain("setOpen(true)");
    expect(source).toContain("setOpen(false)");
    expect(source).toContain("nextStockDelta");
    expect(source).toContain('name="delta"');
    expect(source).toContain("action={action}");
    expect(source).toContain("bg-black/30");
    expect(source).toContain("Stok güncelle");
    expect(source).toContain("Kapat");
    expect(source).not.toContain("#stok-guncelle");
  });

  it("kapalı durumda sadece bağlantıyı prerender eder", () => {
    const html = renderToStaticMarkup(createElement(StockUpdatePanel, props));

    expect(html).toContain("Stok güncelle →");
    expect(html).toContain('type="button"');
    expect(html).not.toContain("Mevcut adet");
  });
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/StockUpdatePanel.test.ts`
Expected: FAIL — `StockUpdatePanel.tsx` bulunamadığı için import çöker.

- [x] **Step 3: Implement `StockUpdatePanel.tsx`**

`src/components/StockUpdatePanel.tsx` dosyasını oluştur. Üstte iki satırlık Sade + Teknik not yaz. `"use client"` yönergesini ekle. `useState` ile `open` (başlangıç `false`) ve `delta` (başlangıç `1`) durumlarını tut. `nextStockDelta` fonksiyonu `current + step` döndürür (sınır/clamp yok; negatif fark geçerli).

Render:
- Kapalıyken yalnızca `type="button"`, `className="text-sm text-blue-700 hover:underline"`, metni `Stok güncelle →` olan trigger; `onClick={() => setOpen(true)}`.
- Açıkken `fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4` overlay; içinde `role="dialog" aria-modal="true" aria-label="Stok güncelle"` ve `w-full max-w-xs rounded-lg border bg-white p-4 shadow-lg` kart.
- Kart içinde `Stok güncelle` başlığı, `Mevcut adet: {quantityAvailable} / {quantityTotal}` metni, `<form action={action}>`, `name="delta"` kontrollü number input (`value={delta}`, `onChange` sayıya çevirir, boşsa `0`), `−` ve `+` düğmeleri (`nextStockDelta` ile), `{submitLabel}` submit düğmesi ve `Kapat` bağlantısı (`setOpen(false)`).
- `href="#stok-guncelle"` veya kaydırma kodu ekleme.

- [x] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/StockUpdatePanel.test.ts`
Expected: PASS — 3 test yeşil.

- [x] **Step 5: Commit**

```bash
git add src/components/StockUpdatePanel.tsx src/components/StockUpdatePanel.test.ts
git commit -m "feat: add centered stock update panel"
```

---

### Task 2:Eşya detay sayfasını yeni düzene taşı

**Files:**
- Modify: `src/app/items/[id]/page.tsx`
- Create: `src/app/items/[id]/page.test.ts`
- Modify: `src/test/quickActions.test.ts`

**Interfaces:**
- Consumes: Task 1'den `StockUpdatePanel` varsayılan export'u ve `submitLabel(actor, true)` string'i.
- Produces: `/items/[id]` sayfasının yeni React çıktısı ve kaynak testi.

- [x] **Step 1: Write the failing tests**

`src/app/items/[id]/page.test.ts` dosyasını oluştur:

```ts
// Sade: Eşya detayının yeni yol, görsel, bilgi ve panel düzenini doğrular.
// Teknik: Servisler ve action vi.hoisted ile taklit edilir; next/link <a> üretir, panel prop'ları JSON çıktısından okunur; sayfa doğrudan çağrılıp JSON.stringify ile incelenir.
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Contributor = { displayName: string; avatarColor: string | null };
type ItemRow = {
  id: number;
  name: string;
  description: string | null;
  category: string | null;
  locationNote: string | null;
  quantityTotal: number;
  quantityAvailable: number;
  status: string;
  imagePath: string | null;
  area: { id: number; name: string };
  createdBy: Contributor | null;
  approvedBy: Contributor | null;
  updatedAt: Date;
};
type StatusRow = { key: string; label: string };
type Actor = { role: "USER" | "ADMIN" };

const { getItem, listStatuses, getActor, adjustStockAction } = vi.hoisted(() => ({
  getItem: vi.fn(async (_id: number): Promise<ItemRow | null> => null),
  listStatuses: vi.fn(async (): Promise<StatusRow[]> => []),
  getActor: vi.fn(async (): Promise<Actor | null> => null),
  adjustStockAction: vi.fn(async () => {}),
}));

vi.mock("next/link", async () => {
  const { createElement } = await import("react");
  return {
    default: (props: { href: string; children: ReactNode }) =>
      createElement("a", { href: props.href }, props.children),
  };
});
vi.mock("@/components/StockUpdatePanel", async () => {
  const { createElement } = await import("react");
  return {
    default: (props: { submitLabel: string; quantityAvailable: number; quantityTotal: number }) =>
      createElement("div", null, `PANEL:${props.submitLabel}:${props.quantityAvailable}/${props.quantityTotal}`),
  };
});
vi.mock("@/services/item.service", () => ({ getItem }));
vi.mock("@/services/admin.service", () => ({ listStatuses }));
vi.mock("@/services/authorization", () => ({ getActor }));
vi.mock("@/app/actions", () => ({ adjustStockAction }));

import ItemDetailPage from "./page";

const item: ItemRow = {
  id: 7,
  name: "Projeksiyon Cihazı",
  description: "Sınıf 2-B için projeksiyon.",
  category: "Sınıf donanımı",
  locationNote: "Dolap 3, üst raf",
  quantityTotal: 6,
  quantityAvailable: 4,
  status: "calisiyor",
  imagePath: "/uploads/mangala.jpg",
  area: { id: 1, name: "Sınıf 2-B" },
  createdBy: { displayName: "Ayşe Yılmaz", avatarColor: "#2563eb" },
  approvedBy: { displayName: "Mehmet Demir", avatarColor: "#16a34a" },
  updatedAt: new Date("2026-11-22T12:00:00Z"),
};

async function render() {
  const element = await ItemDetailPage({
    params: Promise.resolve({ id: "7" }),
    searchParams: Promise.resolve({}),
  });
  return JSON.stringify(element);
}

describe("eşya detayı görsel düzeni", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getItem.mockResolvedValue(item);
    listStatuses.mockResolvedValue([{ key: "calisiyor", label: "Çalışıyor" }]);
    getActor.mockResolvedValue({ role: "USER" });
    adjustStockAction.mockResolvedValue(undefined);
  });

  it("üst yol, kırpılmayan görsel, rozet, sol etiketli satırlar ve paneli gösterir", async () => {
    const out = await render();

    expect(out).toContain("← Envanter");
    expect(out).toContain('"href":"/"');
    expect(out).toContain('"href":"/items"');
    expect(out).not.toContain("Eşyalara dön");
    expect(out).toContain("object-contain");
    expect(out).not.toContain("object-cover");
    expect(out).toContain("Çalışıyor");
    expect(out).not.toContain("Durum:");
    expect(out).toContain("Sınıf 2-B");
    expect(out).toContain("4 / 6");
    expect(out).toContain('"submitLabel":"Onaya Gönder"');
    expect(out).toContain('"quantityAvailable":4');
    expect(out).toContain('"quantityTotal":6');
    expect(out).toContain("Açıklama");
    expect(out).toContain("Son güncelleme");
    expect(out).not.toContain("Hızlı Stok Güncelleme");
  });

  it("stock sorgu anahtarı mesajı yolun altında gösterilir", async () => {
    const element = await ItemDetailPage({
      params: Promise.resolve({ id: "7" }),
      searchParams: Promise.resolve({ stock: "1" }),
    });

    expect(JSON.stringify(element)).toContain("Stok güncellendi.");
  });

  it("onay yetkisinde panel düğmesi Güncelle olur", async () => {
    getActor.mockResolvedValue({ role: "ADMIN" });

    expect(await render()).toContain('"submitLabel":"Güncelle"');
  });

  it("adet sıfırsa durum rozeti Stok yok yazar", async () => {
    getItem.mockResolvedValue({ ...item, quantityAvailable: 0 });

    expect(await render()).toContain("Stok yok");
  });

  it("kategori ve konum boşsa satırlar görünmez", async () => {
    getItem.mockResolvedValue({ ...item, category: null, locationNote: null });

    const out = await render();
    expect(out).not.toContain("Kategori");
    expect(out).not.toContain("Konum detayı");
  });
});
```

`src/test/quickActions.test.ts` dosyasındaki `it.each([...])` bloğunu (satırlar 10–23) iki ayrı testle değiştir: eşya testi `StockUpdatePanel`, `adjustStockAction.bind(null, "ITEM", item.id)`, `submitLabel`, `decisionMessage`, `searchParams: Promise<` arar ve `Hızlı Stok Güncelleme` / `<form action=` içermediğini doğrular; sarf testi mevcut `"CONSUMABLE"` beklentilerini korur.

- [x] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/app/items/[id]/page.test.ts src/test/quickActions.test.ts`
Expected: FAIL — yeni davranış henüz yok; eşya sayfası hâlâ üstte form ve `/items` bağlantısı kullanıyor.

- [x] **Step 3: Modify `src/app/items/[id]/page.tsx`**

Üstteki Sade + Teknik notu yeni düzene göre güncelle. `Link` importunu koru; `StatusBadge` ve `StockUpdatePanel` importlarını ekle; `adjustStockAction`, `submitLabel`, `getItemStatusPresentation`, `uploadUrl`, `decisionMessage`, `listStatuses`, `getActor`, `getItem` importlarını koru.

Gövde değişiklikleri:
- `Link href="/items"` satırını `Link href="/"` + `← Envanter` yap; hemen altına `Envanter / Eşyalar / {item.name}` yolunu koy (ilk ikisi `<Link>`, sonu düz metin).
- `message` bloğu yolun altında kalsın.
- Eski `Hızlı Stok Güncelleme` `<section>` bloğunu tamamen sil.
- Görsel `className` değerinde `object-cover` → `object-contain`; alt metin ve `uploadUrl` kullanımı aynı kalsın.
- `<h1>` ile aynı satırda `<StatusBadge text={presentation.label} tone={presentation.tone} />` göster; eski `Durum:` paragrafını sil.
- `Alan`, `Adet`, `Kategori`, `Konum detayı` paragraflarını sol etiketli iki kolonlu satırlara çevir; `Kategori` yalnızca `item.category`, `Konum detayı` yalnızca `item.locationNote` varsa görünsün. `Açıklama` ve `Son güncelleme` blokları aynı kalsın.
- Bilgi kolonunun sonuna `<StockUpdatePanel action={adjustStockAction.bind(null, "ITEM", item.id)} quantityAvailable={item.quantityAvailable} quantityTotal={item.quantityTotal} submitLabel={submitLabel(actor, true)} />` ekle.
- Sayfa `async` sunucu bileşeni olarak kalsın; `"use client"` ekleme.

- [x] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/app/items/[id]/page.test.ts src/test/quickActions.test.ts src/test/contributorUi.test.ts`
Expected: PASS — yeni page testi 5 test, güncellenmiş quickActions ve contributorUi testleri yeşil.

- [x] **Step 5: Commit**

```bash
git add src/app/items/[id]/page.tsx src/app/items/[id]/page.test.ts src/test/quickActions.test.ts
git commit -m "feat: restyle item detail page with centered stock panel"
```

---

### Task 3:Tam doğrulama ve spec durumu

**Files:**
- Modify: `docs/superpowers/specs/2026-11-22-esya-detay-tasarimi-design.md` (durum satırını `onaylandı` yap)

**Interfaces:**
- Consumes: Task 1 ve Task 2 çıktıları.
- Produces: temiz doğrulama çıktısı ve onaylanmış spec.

- [x] **Step 1: Spec durumunu güncelle**

`Tarih: 2026-11-22 · Durum: **onay bekliyor**` satırını `Tarih: 2026-11-22 · Durum: **onaylandı**` yap.

- [x] **Step 2: Run full checks**

```bash
npm test
npx tsc --noEmit --incremental false
npm run lint
npm run build
```

Expected: `npm test` tüm dosyalar yeşil; `tsc` çıktısız; `lint` 0 hata (mevcut 12 uyarı dışında yeni uyarı yok); `build` başarılı.

- [x] **Step 3: Manual smoke**

`npm run dev` veya `npm run start` ile giriş yapılmış ortamda `/items/<id>` açılır. Kontroller: üstte `← Envanter` ve yol; görsel kırpılmıyor; başlıkta durum rozeti; sol etiketli satırlar; `Stok güncelle →` tıklanınca ortalanmış panel açılıyor, `− / +` çalışıyor, USER düğmesi “Onaya Gönder”, Kapat kapatıyor; sayfa aşağı kaymıyor.

- [x] **Step 4: Commit**

```bash
git add docs/superpowers/specs/2026-11-22-esya-detay-tasarimi-design.md docs/superpowers/plans/2026-11-22-esya-detayi.md 'src/app/items/[id]/page.tsx' 'src/app/items/[id]/page.test.ts'
git commit -m "docs: mark item detail design as approved"
```

## Uygulama notları

- Panel mock'u `JSON.stringify` çıktısında render edilmediği için `PANEL:...` metin beklentisi, panel prop'ları (`submitLabel`, `quantityAvailable`, `quantityTotal`) üzerinden doğrulandı.
- Tip kontrolü `StatusBadge` için named import gerektirdi; yeni lint uyarısı gelmemesi için mock parametresi `void id;` ile kullanıldı.
- Doğrulama: `npm test` 40 dosya / 290 test, `tsc` temiz, `lint` 0 hata / 12 mevcut uyarı, `build` başarılı.
- Canlı smoke: `/` 200, `/items` 200, `/login` 200, `/items/1` 404 (boş DB). Geçici kayıtla `/items/1` 200; `← Envanter`, `Envanter › Eşyalar`, `Stok güncelle →`, `object-contain`, kategori/konum/açıklama ve `4 / 6` görüldü; `Hızlı Stok Güncelleme` ve `object-cover` yoktu. Geçici kayıt silindi, `Item` sayısı 0. Panel açılış etkileşimi tarayıcıda değil bileşen testiyle doğrulandı.

## Kod incelemesi sonrası düzeltmeler

Taze inceleyici kritik bulgu vermedi; üç önemli bulgu giderildi:

1. **Klavye erişimi:** panel açılınca odak artık dialog'a taşınıyor; Escape kapatıyor, Tab/Shift+Tab dialog içinde döngü yapıyor, `Kapat` odak tetikleyiciye döndürüyor. Kararlar saf `dialogKeyAction` ile test ediliyor.
2. **Test gerçek davranışa bağlandı:** kaynak metin kontrolleri yerine açık/kapalı durumun gerçek HTML çıktısı, saf adet/Escape hesaplayıcıları ve `item.id` ile bağlanan action denetleniyor. Ayrıca sıfır farkta gönderim düğmesi devre dışı.
3. **Mesaj anahtarı:** action admin'i `?stock=1` adresine yönlendiriyordu; sayfa artık bu anahtarı okuyup “Stok güncellendi.” mesajını gösteriyor. Test artık action'ın gerçek anahtarını kullanıyor.

Yeniden doğrulama: `npm test` 40 dosya / 293 test, `tsc` temiz, `lint` 0 hata / 12 mevcut uyarı, `build` başarılı.
