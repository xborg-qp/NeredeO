# Öğrenci Formu ve Kullanım Listesi Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Öğrenci bilgi formunu ve yönetim panelindeki "Öğrenci Kullanımı" bölümünü, onaylanan altı seçime göre projenin mevcut görsel diline uyarlamak.

**Architecture:** Üç küçük, bağımsız değişiklik: merkezi rol tonu eşlemesi (`domain.ts`), öğrenci formunun inline Tailwind düzeni, kullanıcılar sayfasında tablonun satır kartlarına çevrilmesi. Ortak bileşen çıkarılmaz; `globals.css` ve veri katmanına dokunulmaz. Her görev kendi testiyle biter ve ayrı commit edilir.

**Tech Stack:** Next.js 16.4.6 (App Router, async searchParams), React 19.3.0, Tailwind CSS 4.3.3, TypeScript 5, Vitest 2.1.9, Prisma 5.22.0, Node 22 LTS.

**Spec:** `docs/superpowers/specs/2026-11-22-ogrenci-formu-tasarimi-design.md`

## Global Constraints

- Eski `NeredeO_v1` salt referans; dokunulmaz. Yeni klasör: `NeredeO`.
- Kod yazmadan önce `node_modules/next/dist/docs/` içinden ilgili Next 16 rehberi okunur (`AGENTS.md` kuralı).
- Her `.ts/.tsx` dosyasının başındaki kısa Sade + Teknik notu korunur; yeni dosyalarda aynı biçim yazılır.
- `@ts-ignore`, `any` ve gereksiz import silme kullanılmaz; yeni import yalnızca kullanılan semboller için eklenir.
- `.env` değerleri yazılmaz, ekrana basılmaz; migration yazılmaz, `prisma migrate dev` çalıştırılmaz.
- Tailwind sınıfları mevcut kalıplardan gelir: `rounded-lg border bg-white`, `bg-gray-50`, `text-sm text-gray-600`, `StatusBadge` ton sınıfları, `bg-green-600` kaydet / `bg-blue-600` düzenle / `bg-red-600` sil.
- Doğrulama her görevde: `npx vitest run <ilgili test>`; tüm iş bitince `npm test`, `npx tsc --noEmit --incremental false`, `npm run lint`.

## Review Focus

- Yetki kapıları korunmalı: oturumsuz/ADMIN öğrenci formuna, USER/admin olmayan kullanıcı `/admin/users` sayfasına girememeli → Task 2 Step 1/4 ve Task 3 Step 1/4'te `REDIRECT:*` testleri.
- Öğrenci kullanımı boşken tablo değil tek kart görünmeli → Task 3 Step 1'de boş liste testi (`Son Kullanım` başlığı olmamalı).
- `lastUsedAt`, `okulNo`, `sinif` null olabilir; `Invalid Date` veya `null` yazılmamalı → Task 3 Step 1'de null satır testi.
- Bilinmeyen rol kodu rozette griye düşmeli; `getRoleLabel` "-" dönmeli → Task 1 Step 1/2 ve Step 4.
- Dolu profil değerleri ve SUPER_ADMIN'in ADMIN seçeneği kaybolmamalı → Task 2 Step 1 ve Task 3 Step 1.

---

### Task 1: Rol tonları merkezi eşleme

**Files:**
- Modify: `src/lib/domain.ts:138-147`
- Test: `src/lib/domain.test.ts:3-23`, `src/lib/domain.test.ts:97-113`

**Interfaces:**
- Consumes: `ROLE_LABELS`, `getRoleLabel` — ikisi de değişmeyecek.
- Produces: `export const ROLE_TONES: Record<string, "blue" | "green" | "gray">`; `USER → blue`, `ADMIN → green`, `SUPER_ADMIN → gray`, bilinmeyen anahtar → `gray`.

- [ ] **Step 1: Failing test yaz**

`src/lib/domain.test.ts` import listesine `ROLE_TONES` ekle ve `describe("rol etiketleri")` bloğuna şu testi ekle:

```ts
it("rol rozetleri üç rolü sabit tonlara bağlar", () => {
  expect(ROLE_TONES.USER).toBe("blue");
  expect(ROLE_TONES.ADMIN).toBe("green");
  expect(ROLE_TONES.SUPER_ADMIN).toBe("gray");
  expect(ROLE_TONES.BILINMEYEN).toBe("gray");
});
```

- [ ] **Step 2: Testin başarısız olduğunu doğrula**

Run: `npx vitest run src/lib/domain.test.ts`
Expected: FAIL — `ROLE_TONES` export edilmediği için import/derleme hatası.

- [ ] **Step 3: `ROLE_TONES` ekle**

`src/lib/domain.ts` içinde `ROLE_LABELS`'in hemen altına `ROLE_TONES` sabitini yaz. Üç anahtarın değerleri yukarıdaki gibi; bilinmeyenRol için `ROLE_TONES[rol] ?? "gray"` kullanımı çalışacağından ekstra fonksiyon yazma. Mevcut dosya üstü notunu koru.

- [ ] **Step 4: Testin geçtiğini ve mevcut rollerin bozulmadığını doğrula**

Run: `npx vitest run src/lib/domain.test.ts`
Expected: PASS — rol etiketi testleri dahil tüm dosya yeşil.

- [ ] **Step 5: Commit**

```bash
git add src/lib/domain.ts src/lib/domain.test.ts
git commit -m "feat: rol rozetleri için merkezi ton eşlemesi"
```

---

### Task 2: Öğrenci bilgi formunun görsel düzeni

**Files:**
- Modify: `src/app/student-profile/page.tsx:14-48`
- Test: `src/app/student-profile/page.test.ts:29-58`

**Interfaces:**
- Consumes: `getActor`, `canOpenStudentProfile`, `getStudentProfile`, `saveStudentProfileAction` — hiçbirinin imzası değişmiyor.
- Produces: aynı `StudentProfilePage()` async bileşeni; `okulNo` / `sinif` input isimleri ve `defaultValue` davranışı aynı.

- [ ] **Step 1: Yeni düzeni pinleyen testleri ekle**

`src/app/student-profile/page.test.ts` içindeki "USER dolu profille de formu açar..." testine, `JSON.stringify(element)` çıktısı üzerinde şu eşleşmeleri ekle:
- kısa açıklama: `Okul numaranızı ve sınıfınızı girin. İkisi de isteğe bağlı.`
- iki `(isteğe bağlı)` yazısı (regex ile sayımı 2 olmalı)
- kart sınıfı: `rounded-lg border bg-white p-6 shadow-sm`
- alan ızgarası: `grid gap-4 sm:grid-cols-2`
- yeşil buton: `bg-green-600`
- olmaması gerekenler: `Örn. 1234`, `Örn. 9-A`, `bg-blue-700`
- korunması gerekenler: `"defaultValue":"123"`, `"defaultValue":"9-A"`, `Kaydet ve Devam Et`

- [ ] **Step 2: Testlerin başarısız olduğunu doğrula**

Run: `npx vitest run src/app/student-profile/page.test.ts`
Expected: FAIL — yeni metin/sınıf iddiaları mevcut çıktıda yok.

- [ ] **Step 3: Formu düzenle**

`src/app/student-profile/page.tsx` içinde:
- dış sarmalayıcı `mx-auto max-w-lg space-y-4` korunur; başlık `text-2xl font-bold` kalır; açıklama metni yukarıdaki kısa cümleyle değişir.
- `<form>` sınıfı `space-y-4 rounded-lg border bg-white p-6 shadow-sm` olur.
- İki alanı tek bir `<div className="grid gap-4 sm:grid-cols-2">` içine al; her alanın `<label>` metni `Okul No` / `Sınıf` artı `<span className="font-normal text-gray-500"> (isteğe bağlı)</span>`; `placeholder` attribute'larını kaldır; input sınıfı `w-full rounded border px-3 py-2` kalır; `defaultValue` aynen kalır.
- Butonu `mt-5 flex border-t pt-4` sarmalayıcısına al; sınıfı `rounded bg-green-600 px-4 py-2 font-medium text-white hover:bg-green-700` olur; metni `Kaydet ve Devam Et` kalır.
- Dosya üstü Sade + Teknik notu koru; gerekirse Teknik satırına düzen değişikliğini bir cümle ekle.

- [ ] **Step 4: Testleri ve kapıları doğrula**

Run: `npx vitest run src/app/student-profile/page.test.ts`
Expected: PASS — yeni düzen iddiaları ve mevcut `REDIRECT:/requests` testleri yeşil.

- [ ] **Step 5: Commit**

```bash
git add src/app/student-profile/page.tsx src/app/student-profile/page.test.ts
git commit -m "feat: öğrenci bilgi formunu proje temasına uyarla"
```

---

### Task 3: Kullanım listesi satır kartları ve rol rozeti

**Files:**
- Modify: `src/app/admin/(protected)/users/page.tsx:5-9`, `src/app/admin/(protected)/users/page.tsx:49-88`, `src/app/admin/(protected)/users/page.tsx:91-121`
- Create: `src/app/admin/(protected)/users/page.test.ts`
- Uses: Task 1'in `ROLE_TONES` export'u

**Interfaces:**
- Consumes: `listUsers(actor): Promise<User[]>`, `listStudentUsage(): Promise<StudentUsageRow[]>`, `can(actor, "user:manage")`, `getActor()`, `getRoleLabel()`, `ROLE_TONES`, `StatusBadge`.
- Produces: aynı `UsersPage({ searchParams })` async bileşeni; kullanıcı tablosu ve formları aynen kalır, yalnızca rol hücresi rozet olur ve alt bölüm kartlara geçer.

- [ ] **Step 1: Yeni test dosyasını failing hâlde yaz**

`src/app/admin/(protected)/users/page.test.ts` dosyasını oluştur. Başında Sade + Teknik notu olsun. Test altyapısı: `vi.hoisted` ile `getActor`, `can`, `listUsers`, `listStudentUsage` taklitleri; `vi.mock("next/navigation")` redirect'i `REDIRECT:<url>` hatası olarak fırlatır; `vi.mock("@/app/actions")` dört action için boş `vi.fn()` sağlar; `@/services/authorization`, `@/services/user.service`, `@/services/student-profile.service` taklit edilir; `UsersPage` doğrudan import edilir ve `await UsersPage({ searchParams: Promise.resolve({}) })` çıktısı `JSON.stringify` ile incelenir (yeni DOM bağımlılığı eklenmez, Vitest node ortamı korunur).

Taklit veri tipleri (hiçbiri `any` olmayacak):
```ts
type Actor = { id: number; role: string; displayName: string };
type UserRow = { id: number; role: string; displayName: string; accessCode: string | null; isActive: boolean };
type UsageRow = { id: number; displayName: string; okulNo: string | null; sinif: string | null; lastUsedAt: Date | null };
```
`beforeEach` içinde `can` true, `getActor` SUPER_ADMIN actor, `listUsers` üç satır (USER / ADMIN / SUPER_ADMIN), `listStudentUsage` iki satır (biri dolu, biri tüm alanları null) döndürür.

Testler:
1. dolu çıktıda `Zeynep Kaya`, `Okul No: 1234`, `Sınıf: 9-A`, `Son:` ve `rounded-lg border bg-white p-3` kart sınıfı ile `font-semibold` olduğunu; kullanım tablosunun başlığı olan `Son Kullanım` yazısının olmadığını doğrula (kullanıcı tablosu korunduğu için `"type":"table"` genel çıktıda bulunur, o kullanılamaz).
2. null satırda `Okul No: —`, `Sınıf: —`, `Son: —` olduğunu; `Invalid Date` olmadığını doğrula.
3. `listStudentUsage` boş döndüğünde `Henüz öğrenci kullanımı yok.` yazısını ve `Son Kullanım` başlığının olmamasını doğrula.
4. rol rozetlerinde `bg-blue-100 text-blue-700 border-blue-200`, `bg-green-100 text-green-700 border-green-200`, `bg-gray-100 text-gray-600 border-gray-200` sınıflarını ve `Görevli Öğrenci` / `Görevli Öğretmen` / `Admin` yazılarını doğrula.
5. SUPER_ADMIN için `"value":"ADMIN"`, ADMIN actor için bu seçeneğin olmamasını doğrula; `searchParams` içinde `code` gelince `Erişim kodu:` yazısını doğrula.
6. `getActor` null döndüğünde `UsersPage()` çağrısının `REDIRECT:/admin` fırlattığını ve servislerin çağrılmadığını doğrula.

- [ ] **Step 2: Testin başarısız olduğunu doğrula**

Run: `npx vitest run "src/app/admin/(protected)/users/page.test.ts"`
Expected: FAIL — kart/metod sınıfları ve yeni test dosyası henüz yok.

- [ ] **Step 3: Sayfayı düzenle**

`src/app/admin/(protected)/users/page.tsx` içinde:
- import'lara `StatusBadge` (`@/components/StatusBadge`) ve `ROLE_TONES` (`@/lib/domain`) ekle; mevcut importları silme.
- kullanıcı tablosundaki rol hücresini `<td className="p-3"><StatusBadge text={getRoleLabel(user.role)} tone={ROLE_TONES[user.role] ?? "gray"} /></td>` yap; tablonun diğer hücreleri ve 5 işlem formu aynen kalır.
- 91–121 satırlarındaki alt bölümde başlık ve açıklama aynen kalır; `<table>` bloğunu kaldır; yerine `studentUsage.map((row) => ...)` ile `<div className="rounded-lg border bg-white p-3">` kartları koy: ad `font-semibold`; bilgi satırı `text-sm text-gray-600` içinde `Okul No: {row.okulNo ?? "—"} · Sınıf: {row.sinif ?? "—"} · Son: {row.lastUsedAt ? row.lastUsedAt.toLocaleString("tr-TR") : "—"}`.
- boş liste için `studentUsage.length === 0` koşuluyla tek `rounded-lg border bg-white p-4 text-sm text-gray-600` kart ve `Henüz öğrenci kullanımı yok.` yazısı.
- dosya üstü Sade + Teknik notunu yeni görünümü anlatacak şekilde güncelle; yetki kapısı, `searchParams` ve action'lar değişmesin.

- [ ] **Step 4: Testleri doğrula**

Run: `npx vitest run "src/app/admin/(protected)/users/page.test.ts"`
Expected: PASS — altı test yeşil.

- [ ] **Step 5: Commit**

```bash
git add "src/app/admin/(protected)/users/page.tsx" "src/app/admin/(protected)/users/page.test.ts"
git commit -m "feat: öğrenci kullanımını kartlara ve rolleri rozetlere çevir"
```

---

## Son doğrulama

- `npm test` — tüm test dosyaları yeşil (34 dosya / mevcut 258 test + yeni testler).
- `npx tsc --noEmit --incremental false` — çıktısız.
- `npm run lint` — 0 hata; mevcut 12 uyarı dışında yeni uyarı yok.
- `bash scripts/dev/start-dev-linux.sh` → `/student-profile` ve `/admin/users` ekranlarında kart düzeni, boş durum ve rozetler gözle kontrol edilir; ardından `bash scripts/dev/stop-linux.sh` ile sunucu durdurulur. Oturum gerektiren sayfalar için mevcut geliştirme oturumu/erişim kodu kullanılır; `.env` değerleri ekrana basılmaz.
