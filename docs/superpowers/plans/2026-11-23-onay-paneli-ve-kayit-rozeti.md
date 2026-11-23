# Onay Paneli ve Kayıt Rozeti Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/admin` kayıt rozetini başlığın yanına sabitlemek ve öğrencinin dağınık “Onaya Gönder” kısayollarını tek bir `/onay-paneli` sayfasında toplamak.

**Architecture:** Üç küçük, bağımsız değişiklik: mevcut admin sayfasında yalnızca başlık DOM düzeni; global menü + admin menüsünde bağlantı kaldırma; `/admin` alanının dışında, mevcut servisleri okuyan yeni bir sunucu bileşeni sayfa. Rota kapıları, action'lar ve `/requests` dokunulmaz.

**Tech Stack:** Next.js App Router (React 19), TypeScript, Tailwind CSS, Vitest, mevcut Prisma servisleri.

**Spec:** `docs/superpowers/specs/2026-11-23-onay-paneli-ve-kayit-rozeti-tasarimi.md`

## Global Constraints

- Her `.ts`/`.tsx` dosyasında kısa `// Sade:` + `// Teknik:` notu; `@ts-ignore`, `any`, gereksiz import yok.
- JSONC `//`, `.bat` `REM`, `.sh` `#`, SQL `--`, TOML `#`; `package-lock.json` not almaz.
- `.env` değerleri yazılmaz/ekrana basılmaz; gerçek `.env` git dışında kalır.
- Yeni paket kurulmaz; şema/migration değişmez; `NEXT_PUBLIC_BASE_PATH` boş kalır.
- Geliştirme betikleri `scripts/dev/`, portable betikler `scripts/portable/`; kök temiz kalır.
- `NeredeO_v1`, `LOGO/`, `.env`, `public/uploads`, kökteki `mangala-oyunu.jpg` dokunulmaz.
- `/requests` sayfası, `assertAdminAccess` ve tüm rota kapıları değişmez.
- Koda başlamadan önce ilgili Next.js rehberi `node_modules/next/dist/docs/` altından okunur (bu plan için `03-api-reference/04-functions/redirect.md`, `03-api-reference/03-file-conventions/page.md`, `01-getting-started/04-linking-and-navigating.md` yeterli).
- Her görev TDD ile kırmızı → yeşil ilerler ve kendi commit'iyle biter.

## Review Focus

- Filtrelenmiş kayıt sayısı yanlış konuma düşebilir veya filtre sonucunu yansıtmayabilir → Task 1, Step 1'de rozetin `Eşya Yönetimi` ile açıklama arasındaki konumu ve `1 kayıt` metni pinlenir.
- Öğrenci olmayan ya da giriş yapmamış biri `/onay-paneli` adresini doğrudan açabilir → Task 3, Step 1'de `REDIRECT:/login` ve `REDIRECT:/admin` testleri.
- Eski öneri kısayolları bir yerde kalabilir → Task 2, Step 1'de üst menüde `Onaya Gönder ·` / `/admin/items/new` ve admin menüsünde `Onaya Gönder` grubu yasaklanır; Task 5'te canlı HTML kontrolü.
- Filtre başlığında çift üçgen kalabilir → Task 4, Step 1'de dört sayfada da `<summary>` metninin tam olarak `Filtrele` olduğu ve `Filtrele ▾` bulunmadığı pinlenir; Task 5'te canlı HTML kontrolü.
- Talep özetinde iptal edilen talepler sayılabilir veya etiketler tutarsız olabilir → Task 3, Step 1'de dört durumlu örnek veriyle `CANCELLED`'ın görünmemesi ve üç etiketin varlığı pinlenir.
- Panel, mevcut öneri formlarına yanlış adres verebilir → Task 3, Step 1'de üç `href` tam olarak doğrulanır; Task 2'de form dosyalarının `isProposalActor` kullanımı korunur.

---

### Task 1: Kayıt rozetini başlığa taşı

**Files:**
- Modify: `src/app/admin/(protected)/page.tsx:41-51`
- Test: `src/app/admin/(protected)/page.test.ts:45-51`

**Interfaces:**
- Consumes: `rows.length` (`filterAdminItems(items, filters, statusLabels)` çıktısı, bu sayfada zaten var).
- Produces: aynı `${rows.length} kayıt` metni; DOM sırası `h1` → rozet → açıklama → `+ Yeni Eşya`.

- [ ] **Step 1: Başlık konumunu zorunlu kılan testi yaz**

`src/app/admin/(protected)/page.test.ts` içindeki `it("pano korunur, rozet filtreli sayıyı gösterir", ...)` gövdesine, mevcut `expect` satırlarının altına ekle:

```ts
const heading = html.indexOf("Eşya Yönetimi");
const badge = html.indexOf("1 kayıt");
const description = html.indexOf("Eşyaları ekleyin, düzenleyin veya silin.");
const button = html.indexOf("+ Yeni Eşya");
expect(badge).toBeGreaterThan(heading);
expect(badge).toBeLessThan(description);
expect(badge).toBeLessThan(button);
```

- [ ] **Step 2: Testin kırmızı olduğunu doğrula**

Run: `npx vitest run 'src/app/admin/(protected)/page.test.ts'`
Expected: FAIL — `badge` şu an açıklamadan sonra geliyor.

- [ ] **Step 3: Rozeti `h1` ile aynı satıra al**

`src/app/admin/(protected)/page.tsx` başlık bloğunda `h1` ve rozet `<div className="flex items-center gap-3">` içine alınır; açıklama `<p>` bu kutunun dışında, `+ Yeni Eşya` `<Link>` kardeş olarak sağda kalır. Rozetin class'ları ve `${rows.length} kayıt` metni değiştirilmez.

- [ ] **Step 4: Testin yeşil olduğunu doğrula**

Run: `npx vitest run 'src/app/admin/(protected)/page.test.ts'`
Expected: PASS (5 test).

- [ ] **Step 5: Commit**

```bash
git add 'src/app/admin/(protected)/page.tsx' 'src/app/admin/(protected)/page.test.ts'
git commit -m "fix: place record count badge next to admin heading"
```

### Task 2: Dağınık öneri bağlantılarını kaldır

**Files:**
- Modify: `src/app/layout.tsx:2,38-44`
- Modify: `src/app/admin/layout.tsx:2,42-54,56-60`
- Test: `src/test/roleNavigation.test.ts:22-46`

**Interfaces:**
- Consumes: `proposing = isProposalActor(actor)` ve `admin = can(actor, "admin:access")` (her iki dosyada zaten var).
- Produces: üst menüde yalnızca `proposing` ise görünen `href="/onay-paneli"` bağlantısı; `admin/layout.tsx` içinde yönetici gruplarından oluşan `groups` ve `groups.length > 0` koşullu `<AdminNavTabs>`.

- [ ] **Step 1: Eski bağlantıların kalktığını zorunlu kılan testi yaz**

`src/test/roleNavigation.test.ts` içindeki ilk `it` gövdesine ekle:

```ts
expect(layout).toContain('href="/onay-paneli"');
expect(layout).toContain("Onay Paneli");
expect(layout).not.toContain("Onaya Gönder ·");
expect(layout).not.toContain('href="/admin/items/new"');
```

İkinci `it` gövdesine ekle:

```ts
expect(nav).not.toContain("Onaya Gönder");
expect(nav).toContain("groups.length > 0");
```

Mevcut `Taleplerim`, `listPendingRequests`, `admin:access` ve `PROPOSAL_FORMS` beklentilerini silme.

- [ ] **Step 2: Testin kırmızı olduğunu doğrula**

Run: `npx vitest run src/test/roleNavigation.test.ts`
Expected: FAIL — `/onay-paneli` yok, eski bağlantılar hâlâ var.

- [ ] **Step 3: Üst menüyü tek bağlantıya indir**

`src/app/layout.tsx` satır 38–44'teki `<> ... </>` bloğunu tek `{proposing && <Link href="/onay-paneli" className="hover:underline">Onay Paneli</Link>}` ile değiştir. `// Teknik:` notunu yeni duruma göre güncelle.

- [ ] **Step 4: Admin menüsünden öğrenci sekmesini kaldır**

`src/app/admin/layout.tsx` içinde `isProposalActor` importunu ve `groups` dizisindeki `Onaya Gönder` grubunu sil; `<AdminNavTabs groups={groups} />` çağrısını `{groups.length > 0 && <AdminNavTabs groups={groups} />}` yap; `// Teknik:` notunu güncelle. Diğer gruplar ve bağlantılar aynen kalır.

- [ ] **Step 5: Testin yeşil olduğunu doğrula**

Run: `npx vitest run src/test/roleNavigation.test.ts`
Expected: PASS (11 test).

- [ ] **Step 6: Commit**

```bash
git add src/app/layout.tsx src/app/admin/layout.tsx src/test/roleNavigation.test.ts
git commit -m "refactor: consolidate proposal shortcuts into approval panel link"
```

### Task 3: Onay Paneli sayfası

**Files:**
- Create: `src/app/onay-paneli/page.tsx`
- Create: `src/app/onay-paneli/page.test.ts`

**Interfaces:**
- Consumes: `getActor(): Promise<Actor | null>` (`@/services/authorization`), `isProposalActor(actor: Actor | null): boolean` (`@/lib/adminAccess`), `listMyRequests(actorId: number): Promise<ChangeRequestWithUsers[]>` (`@/services/change-request.service`), `statusPresentation(status: string): { label: string; tone: RequestTone }` (`@/lib/requestSummary`), `StatusBadge` (`@/components/StatusBadge`), `redirect` (`next/navigation`), `Link` (`next/link`).
- Produces: varsayılan dışa aktarılan `async function OnayPaneliPage()`; başka export yok.

- [ ] **Step 1: Sayfa testini yaz (kırmızı)**

`src/app/onay-paneli/page.test.ts` dosyasını, `src/app/admin/(protected)/page.test.ts` ile aynı `renderToStaticMarkup` düzeninde oluştur:

```ts
const user = { id: 7, role: "USER", displayName: "Öğrenci" };
const admin = { id: 1, role: "ADMIN", displayName: "Öğretmen" };
const requests = [
  { id: 1, status: "PENDING" },
  { id: 2, status: "APPROVED" },
  { id: 3, status: "REJECTED" },
  { id: 4, status: "CANCELLED" },
];
const mocks = vi.hoisted(() => ({
  getActor: vi.fn(async () => user),
  listMyRequests: vi.fn(async () => requests),
}));
vi.mock("@/services/authorization", () => ({ getActor: mocks.getActor, can: vi.fn() }));
vi.mock("@/services/change-request.service", () => ({ listMyRequests: mocks.listMyRequests }));
vi.mock("next/navigation", () => ({ redirect: vi.fn((to: string) => { throw new Error(`REDIRECT:${to}`); }) }));
vi.mock("next/link", async () => {
  const { createElement } = await import("react");
  return { default: (p: { href: string; children: unknown }) => createElement("a", { href: p.href }, p.children as never) };
});
```

Dört test:

```ts
it("öğrenci üç öneri kartını ve talep özetini görür", async () => {
  const html = renderToStaticMarkup(await OnayPaneliPage());
  expect(html).toContain("Onay Paneli");
  for (const href of ["/admin/items/new", "/admin/devices/new", "/admin/consumables/new"]) {
    expect(html).toContain(`href="${href}"`);
  }
  expect(html).toContain("Bekliyor");
  expect(html).not.toContain("Bekleyen");
  expect(html).toContain("Onaylandı");
  expect(html).toContain("Reddedildi");
  expect(html).not.toContain("İptal");
  expect(html).toContain('href="/requests"');
});

it("giriş yoksa login'e yönlendirir", async () => {
  mocks.getActor.mockResolvedValueOnce(null as never);
  await expect(OnayPaneliPage()).rejects.toThrow("REDIRECT:/login");
});

it("öğrenci olmayan yönetim paneline yönlendirir", async () => {
  mocks.getActor.mockResolvedValueOnce(admin as never);
  await expect(OnayPaneliPage()).rejects.toThrow("REDIRECT:/admin");
});

it("talep yoksa bilgi metni gösterilir", async () => {
  mocks.listMyRequests.mockResolvedValueOnce([] as never);
  const html = renderToStaticMarkup(await OnayPaneliPage());
  expect(html).toContain("Henüz talebiniz yok.");
  expect(html).toContain('href="/requests"');
});
```

`beforeEach(() => vi.clearAllMocks())` ekle (varsayılan uygulamaları korur); ardından `mocks.getActor.mockResolvedValue(user as never)` ve `mocks.listMyRequests.mockResolvedValue(requests as never)` çağrılarıyla her testi başlat. Üç özel test yukarıdaki `mockResolvedValueOnce` çağrılarıyla varsayılanı geçersiz kılar.

- [ ] **Step 2: Testin kırmızı olduğunu doğrula**

Run: `npx vitest run src/app/onay-paneli/page.test.ts`
Expected: FAIL — modül bulunamadı.

- [ ] **Step 3: Sayfayı uygula**

`src/app/onay-paneli/page.tsx` sunucu bileşeni:
- `const actor = await getActor();`Sonrası `if (!actor) redirect("/login");` ve `if (!isProposalActor(actor)) redirect("/admin");` (try/catch içinde değil).
- `const requests = await listMyRequests(actor.id);`
- Başlık `Onay Paneli`, açıklama `Yeni öneri gönderin, taleplerinizi takip edin.`
- Üç kart, tam başlıkları ve adresleriyle: `Yeni Eşya Önerisi` → `/admin/items/new`, `Yeni Cihaz Önerisi` → `/admin/devices/new`, `Yeni Sarf Önerisi` → `/admin/consumables/new`; her kartta `Onaya Gönder →` bağlantısı. Kartlar `rounded-lg border bg-white` ortak görünümünde, küçük üst etiket `EŞYA` / `CİHAZ` / `SARF`.
- Özet: `PENDING`, `APPROVED`, `REJECTED` için `requests.filter(...)` sayıları; etiket ve ton `statusPresentation(status)` çağrısından `StatusBadge` ile gösterilir. `CANCELLED` hiçbir yere yazılmaz.
- Talep yoksa `Henüz talebiniz yok.` metni; en altta her durumda `Taleplerim →` bağlantısı (`/requests`).
- Dosyanın ilk iki satırı `// Sade:` ve `// Teknik:` notlarıdır.

- [ ] **Step 4: Testin yeşil olduğunu doğrula**

Run: `npx vitest run src/app/onay-paneli/page.test.ts`
Expected: PASS (4 test).

- [ ] **Step 5: Commit**

```bash
git add src/app/onay-paneli/page.tsx src/app/onay-paneli/page.test.ts
git commit -m "feat: add student approval panel page"
```

### Task 4: Filtrele yazısındaki son ▾ işaretini kaldır

**Files:**
- Modify: `src/app/page.tsx:100`
- Modify: `src/app/devices/page.tsx:58`
- Modify: `src/app/items/page.tsx:49`
- Modify: `src/app/admin/(protected)/page.tsx:78`
- Test: `src/app/page.test.ts:97-98`, `src/app/devices/page.test.ts:106`, `src/app/items/page.test.ts:102`, `src/app/admin/(protected)/page.test.ts:67`

**Interfaces:** Mevcut `<details>/<summary>` yapısı korunur; yalnızca `<summary>` metni değişir. Yeni export/servis yok.

- [ ] **Step 1: Dört sayfanın testini yaz (kırmızı)**

Her test dosyasında `Filtrele ▾` bekleyen satırı üç satıra çevrilir (ilgili HTML değişkeni `html` / `form` / `filtered` olabilir):

```ts
expect(x).toContain("Filtrele");
expect(x).not.toContain("Filtrele ▾");
expect(x).toMatch(/<summary[^>]*>Filtrele<\/summary>/);
```

`src/app/page.test.ts` içindeki `expect(html).not.toContain('>Filtreler ▾<')` satırı korunur.

- [ ] **Step 2: Testlerin kırmızı olduğunu doğrula**

Run: `npx vitest run src/app/page.test.ts src/app/devices/page.test.ts src/app/items/page.test.ts 'src/app/admin/(protected)/page.test.ts'`
Expected: FAIL — dört dosyada da `Filtrele ▾` hâlâ mevcut.

- [ ] **Step 3: Özet metnini düzelt**

Dört kaynak dosyada `<summary className="cursor-pointer text-sm font-medium text-gray-700">Filtrele ▾</summary>` değerini `<summary className="cursor-pointer text-sm font-medium text-gray-700">Filtrele</summary>` yap. `<details>` öğesi, sınıflar ve panel içeriği aynen kalır; tarayıcının baştaki yerel üçgeni korunur. `// Sade:` / `// Teknik:` notlarını yalnızca metin değişimini yansıtacak şekilde güncelle (gerekirse).

- [ ] **Step 4: Testlerin yeşil olduğunu doğrula**

Run: önce Step 2'deki odaklı komut, sonra bir kez `npm test`.
Expected: dört dosya geçer; toplam 50 dosya / 360 test geçer.

- [ ] **Step 5: Commit**

```bash
git add src/app/page.tsx src/app/devices/page.tsx src/app/items/page.tsx 'src/app/admin/(protected)/page.tsx' src/app/page.test.ts src/app/devices/page.test.ts src/app/items/page.test.ts 'src/app/admin/(protected)/page.test.ts'
git commit -m "fix: drop redundant trailing chevron from filter summaries"
```

### Task 5: Tam doğrulama, smoke ve kayıt

**Files:**
- Modify: `docs/superpowers/specs/2026-11-23-onay-paneli-ve-kayit-rozeti-tasarimi.md` (durum satırı + doğrulama sonuçları)

**Interfaces:** Önceki dört görevin çıktıları.

- [ ] **Step 1: Sunucuyu durdur ve statik kontrolleri çalıştır**

Run: `bash scripts/dev/stop-linux.sh` ardından sırayla `npm test`, `npx tsc --noEmit --incremental false`, `npm run lint`, `npm run build`.
Expected: testler geçer (50 dosya / 360 test: mevcut 49 dosya / 356 test + 4 yeni test), TypeScript temiz, lint 0 hata (12 mevcut uyarı kalabilir), build başarılı.

- [ ] **Step 2: Sunucuyu geri aç ve canlı kontrol et**

Run: `bash scripts/dev/start-dev-linux.sh`, ardından:
- Kimliksiz: `curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' http://localhost:3000/onay-paneli` → `307` ve `/login`.
- Rol bazlı oturum: `/tmp/opencode/` altında geçici bir CommonJS Node betiği yaz. Betik `.env` satırlarını `fs.readFileSync` ile okuyup `process.env`'e atar (değerleri yazmaz/basmaz), `PrismaClient`'ı `require("@prisma/client")` ile alır, `user.findFirst({ where: { role } })` ile USER ve SUPER_ADMIN kayıtlarını bulur, `randomBytes(32).toString("base64url")` token üretir, `createHash("sha256").update(token).digest("hex")` özetini `session.create({ data: { userId, tokenHash, expiresAt: Date.now()+12*60*60*1000 } })` ile yazar ve ham token'ı `/tmp/opencode/user.cookie` / `/tmp/opencode/admin.cookie` dosyalarına `neredeo_admin=<token>` biçiminde kaydeder. Token'ı stdout'a basma; betik ve cookie dosyaları depoya girmez. `curl -b /tmp/opencode/user.cookie ...` ve `curl -b /tmp/opencode/admin.cookie ...` ile istek at.
- `USER`: `/onay-paneli` → 200, HTML'de `Onay Paneli`, üç öneri `href`'i, `statusPresentation()` etiketleri `Bekliyor`/`Onaylandı`/`Reddedildi` ve tek `Onay Paneli` menü bağlantısı; `Bekleyen` görünmez; `/admin` → 307 `/requests`.
- `SUPER_ADMIN`: `/admin` → 200, HTML'de `Eşya Yönetimi` başlığından hemen sonra `n kayıt` rozeti ve `Filtrele` var; `Filtrele ▾` yok. Aynı kontrol `/`, `/items` ve `/devices` sayfalarında da yapılır.
- Geçici cookie dosyalarını ve betiği `/tmp/opencode/` içinde bırak veya sil; depoya ekleme.

- [ ] **Step 3: Tasarım notunu güncelle ve commit**

Spec dosyasındaki durum satırını `**onaylandı ve uygulandı**` yap; doğrulama sonuçlarını ve smoke gözlemlerini kısaça ekle.

```bash
git add docs/superpowers/specs/2026-11-23-onay-paneli-ve-kayit-rozeti-tasarimi.md
git commit -m "docs: record approval panel verification"
```
