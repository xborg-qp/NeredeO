# Mobil Kart Düzeni Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Üç herkese açık envanter listesindeki kartları 640px altında okunabilir dikey düzene geçirirken masaüstü görünümünü birebir korumak.

**Architecture:** Mevcut kart işaretlemesinde yalnızca Tailwind responsive sınıfları değiştirilir; mobilde `flex-col` + tam genişlik görsel + kendi satırında katkı rozeti, `sm:` üstünde eski `flex-row` + 170px sabit görsel. Yeni bileşen, paket, rota veya veri katmanı değişikliği yok.

**Tech Stack:** Next.js 16.4.6 App Router, React 19, Tailwind CSS 4.3.3, Vitest 2.1.9.

**Spec:** `docs/superpowers/specs/2026-11-27-mobil-kart-duzeni-design.md`

## Global Constraints

- Kırılma noktası Tailwind `sm` = 640px; 640px ve üstü mevcut görünümü görür.
- Sunucu tarafında cihaz algılama veya user-agent kontrolü yok; yalnızca CSS sınıfları.
- Yeni paket yok; Prisma şeması/migration, `.env`, `next.config.ts`, `NEXT_PUBLIC_BASE_PATH`, `/requests`, rota kapıları değişmez.
- `ContributorBadge` ve `StatusBadge` bileşenleri değişmez; yalnızca kart içindeki konumları/dış boşlukları değişir.
- Üst menü, admin tabloları, detay sayfaları ve `PaginationControls` bu planda değişmez.
- Testler mevcut kaynak-metin doğrulama alışkanlığına uygun yazılır.

## Review Focus

- **320px genişlik + tek parça uzun ürün adı:** kelime kartı taşırmamalı → `break-words` assertion'ı Task 1 testinde.
- **Görsel olmayan kayıt:** "Fotoğraf eklenmedi" kutusu mobilde de tam genişlik olmalı → placeholder sınıf assertion'ı Task 1 testinde.
- **640px ve üstü masaüstü:** 170px sabit görsel ve yatay düzen korunmalı → `sm:` sınıfları ve eski ham sınıfların yokluğu assertion'ları Task 1 testinde.
- **Cihaz kartının alt satırı:** iki durum rozeti + "Detay →" dar ekranda çakışmamalı → footer `gap-2` assertion'ı Task 1 testinde.
- **Katkı rozeti:** mobilde metnin altına inmeli, masaüstünde sağda kalmalı → metin kabı `flex-col ... sm:flex-row` assertion'ı Task 1 testinde.

---

### Task 1: Üç liste kartını mobil uyumlu hale getir

**Files:**
- Modify: `src/app/page.tsx:169` (kart gövdesi), `:170` (görsel bağlantısı), `:172` (img), `:174` (placeholder), `:177` (metin+rozet kabı), `:178` (metin), `:190` (alt satır)
- Modify: `src/app/items/page.tsx:107`, `:108`, `:110`, `:112`, `:115`, `:116`, `:126`
- Modify: `src/app/devices/page.tsx:125`, `:126`, `:128`, `:130`, `:133`, `:134`, `:146`
- Test: `src/test/mobileCardLayout.test.ts` (yeni)

**Interfaces:**
- Consumes: Üç sayfanın mevcut kart JSX'i; `ContributorBadge`, `StatusBadge`, `uploadUrl`, `paged.items` değişmez.
- Produces: `src/test/mobileCardLayout.test.ts` — üç sayfada responsive kart sınıflarını korur; başka task buna bağlı değil.

- [ ] **Step 1: Yeni test dosyasını yaz**

`src/test/mobileCardLayout.test.ts` içeriği:

```ts
// Sade: Üç herkese açık liste kartının dar ekranda dikey, geniş ekranda yatay kaldığını korur.
// Teknik: Kaynak dosyalar okunur; görsel doğrulama kullanıcı tarafından telefonda yapılır.
import { readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const PAGES = [
  "src/app/page.tsx",
  "src/app/items/page.tsx",
  "src/app/devices/page.tsx",
];

function source(relative: string): string {
  return readFileSync(path.join(process.cwd(), relative), "utf8");
}

describe("liste kartları mobil düzen", () => {
  it.each(PAGES)("%s kartı dar ekranda dikey, geniş ekranda yatay", (file) => {
    const text = source(file);
    expect(text).toContain('flex flex-col gap-3 p-4 sm:flex-row sm:gap-4');
    expect(text).toContain('w-full sm:w-[170px] sm:shrink-0');
    expect(text).toContain('h-40 w-full rounded object-cover sm:h-[170px] sm:w-[170px]');
    expect(text).toContain('h-40 w-full items-center justify-center rounded bg-gray-100');
    expect(text).toContain('sm:h-[170px] sm:w-[170px]');
    expect(text).toContain('flex min-w-0 flex-1 flex-col gap-2 sm:flex-row');
    expect(text).toContain('min-w-0 space-y-2 break-words');
    expect(text).toContain('justify-between gap-2 border-t px-4 py-3');
  });

  it.each(PAGES)("%s masaüstü sabit 170px görsel sınıflarını koruyor", (file) => {
    const text = source(file);
    expect(text).not.toContain('className="w-[170px] shrink-0"');
    expect(text).not.toContain('className="h-[170px] w-[170px] rounded object-cover"');
    expect(text).toContain('sm:w-[170px]');
    expect(text).toContain('sm:h-[170px]');
  });
});
```

- [ ] **Step 2: Testin kırmızı olduğunu doğrula**

Run: `npx vitest run src/test/mobileCardLayout.test.ts`
Expected: FAIL — yeni sınıflar kaynakta yok.

- [ ] **Step 3: Üç dosyadaki kart sınıflarını değiştir**

Her üç dosyada aşağıdaki birebir değişimleri uygula (satır numaraları mevcut dosyalar içindir):

| Dosya | Eski | Yeni |
|---|---|---|
| üçü | `className="flex gap-4 p-4"` | `className="flex flex-col gap-3 p-4 sm:flex-row sm:gap-4"` |
| üçü | `className="w-[170px] shrink-0"` | `className="w-full sm:w-[170px] sm:shrink-0"` |
| üçü (`img`) | `className="h-[170px] w-[170px] rounded object-cover"` | `className="h-40 w-full rounded object-cover sm:h-[170px] sm:w-[170px]"` |
| üçü (placeholder) | `flex h-[170px] min-h-[150px] w-[170px] items-center justify-center` | `flex h-40 w-full items-center justify-center` + sonuna `sm:h-[170px] sm:w-[170px]` |
| üçü | `className="flex min-w-0 flex-1 items-start justify-between gap-3"` | `className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3"` |
| üçü (metin div) | `className="min-w-0 space-y-2"` | `className="min-w-0 space-y-2 break-words"` |
| üçü (alt satır) | `className="flex items-center justify-between border-t px-4 py-3"` | `className="flex items-center justify-between gap-2 border-t px-4 py-3"` |

Kaynak metin, filtreler, bağlantılar, rozet prop'ları ve sayfalama aynı kalır. `min-h-[150px]` masaüstünde `h-[170px]` ile zaten gereksiz olduğu için kaldırılır.

- [ ] **Step 4: Testin yeşil olduğunu doğrula**

Run: `npx vitest run src/test/mobileCardLayout.test.ts`
Expected: PASS — 6 test (üç sayfa × iki blok).

- [ ] **Step 5: Tüm doğrulamayı çalıştır**

Run: `npm test && npm run typecheck && npm run lint`
Expected: 55 dosya / 389 test geçti (mevcut 383 + 6 yeni); typecheck exit 0; lint 0 error / 12 mevcut uyarı.

- [ ] **Step 6: Commit**

```bash
git add src/test/mobileCardLayout.test.ts src/app/page.tsx src/app/items/page.tsx src/app/devices/page.tsx
git commit -m "fix: make inventory cards responsive on narrow screens"
```
