# Öğrenci Son Kullanım Kaydı + Rol Etiketleri Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Öğrenci hesaplarının son kullanım zamanını ve isteğe bağlı okul no/sınıf bilgisini tutup yalnızca öğretmen/yöneticiye göstermek; rol kodları aynı kalarak ekranda Türkçe karşılıklarını basmak.

**Architecture:** `User` kaydına üç nullable alan eklenir; giriş action'ı yalnızca `USER` için zamanı günceller. Tarayıcı anahtarı ile öğrenciye ilk girişte bir kez okul no/sınıf formu gösterilir. Veri erişimi küçük bir serviste toplanır; ekranlar mevcut sayfalara eklenir, yeni rota açılmaz.

**Tech Stack:** Next 16.4.6, React 19.3, TypeScript 5, Prisma 5.22 + SQLite, Vitest 2.1.

**Spec:** `docs/superpowers/specs/2026-11-22-ogrenci-son-kullanim-design.md`
**Ek spec (Task 7):** `docs/superpowers/specs/2026-11-22-gorsel-temizligi-design.md`

> İlerleme (2026-11-22): Task 1–7'nin 42 uygulama adımı tamamlandı. Git sonradan kuruldu; 7 ayrı Commit adımı yerine tek kök commit atıldı (`main`). Bağımsız kod incelemesinin iki Önemli bulgusu kullanıcı kararıyla düzeltildi: ilk USER girişinde form anahtar yoksa açılıyor, `/student-profile` her zaman düzenlemeye açık. Doğrulama: 31 test dosyası / 244 test geçti, `npx tsc --noEmit --incremental false` çıktısız. Ayrıntı: `docs/superpowers/sdd/2026-11-22-ogrenci-son-kullanim/progress.md`.

## Global Constraints

- Eski `NeredeO_v1` salt referans; dokunulmaz.
- Yeni klasörde dosya dosyaya ilerlenir; her `.ts/.tsx` ve prisma dosyasının üstünde kısa `//` notu olur.
- Windows hedef: Node 22 LTS, `npm ci`, `next start`, düz HTTP LAN, `NEREDEO_SECURE_COOKIES=0`.
- Rol kodları (`USER`/`ADMIN`/`SUPER_ADMIN`) yetki kontrollerinde aynen kalır; yalnızca görünen yazı değişir.
- Gerçek `.env`, `dev.db`, `public/uploads` ve eski kalıntı dosyalar **hiç kopyalanmaz**; veritabanı dosyasına dokunulmaz.
- Semptom gizleme yok: `@ts-ignore`, `any`, import silme kullanılmaz.
- `package-lock.json` üretilmiş dosyadır; içine elle not eklenmez.
- Yeni klasör henüz git reposu değil: "Commit" adımları `git init` sonrasına ertelenir, o zamana kadar çalışma ağacı temiz tutulur.
- `npm test` daha önce bloke edilen `esbuild` postinstall nedeniyle patlarsa, `allowScripts` listesine eklemek için kullanıcıdan izin istenir; kendiliğinden eklenmez.

## Ön Koşul

Bu plan, kalan 85 kaynak dosyanın dosya dosyaya taşınması bittikten sonra başlar. Kapı: `npx tsc --noEmit --incremental false` çıktısız. Taşıma sırasında haldeki dosyalara dokunulmaz; özellik fazında yalnızca `prisma/schema.prisma` ve `src/lib/domain.ts` değişir.

## Review Focus

1. ADMIN/SUPER_ADMIN girişinde `lastUsedAt` yazılmamalı — öğrenci listesi yalan söylemesin. Pini: Task 2, `touchStudentUsage` rollere göre testi.
2. Öğrenci formunu yalnızca `USER` açabilmeli, admin listesini yalnızca `ADMIN`/`SUPER_ADMIN` — yetki sızıntısı olmasın. Pini: Task 2 `canOpenStudentProfile` testi + Task 6 mevcut `authorization.test.ts` doğrulaması.
3. Aynı tarayıcıdan ikinci girişte form tekrar sorulmamalı; farklı tarayıcı yeni sayılmalı. Pini: Task 4 çerez anahtarı testi.
4. Rol etiketleri değişirken `<option value>` ve filtre `value` kodları korunmalı — form submit bozulmasın. Pini: Task 5, etiket yardımcısının kodları değiştirmediği testi.
5. Migration mevcut satırları korumalı; yeni alanlar `NULL` başlamalı. Pini: Task 1, mevcut kullanıcıyı NULL alanlarla okuma testi.
6. Eşya görseli değişince/kaldırılınca eski dosya silinmeli; aynı yol korununca silinmemeli. Pini: Task 7, `deleteUploadFile` çağrı testi.

---

### Task 1: Şema ve migration (mevcut veri korunur)

**Files:**
- Modify: `prisma/schema.prisma` (`model User`, satır 35-57)
- Create: `prisma/migrations/20261122120000_student_last_used/migration.sql`
- Test: `src/services/student-profile.service.test.ts`

**Interfaces:**
- Produces: `User` üzerinde `lastUsedAt DateTime?`, `okulNo String?`, `sinif String?`.

- [x] **Step 1: Failing test yaz**

`src/services/student-profile.service.test.ts` içinde `createTestDb()` ile izole SQLite aç; `role: "USER"` kullanıcı oluştur; `expect(user.lastUsedAt).toBeNull()`, `expect(user.okulNo).toBeNull()`, `expect(user.sinif).toBeNull()` assertions'larını koy.

- [x] **Step 2: Testin düştüğünü gör**

Run: `npm test -- src/services/student-profile.service.test.ts`
Expected: FAIL — alanlar henüz şemada yok.

- [x] **Step 3: Şemaya alanları ekle**

`prisma/schema.prisma` → `model User` içine `lastUsedAt DateTime?`, `okulNo String?`, `sinif String?`.

- [x] **Step 4: Migration SQL'ini elle yaz**

`prisma/migrations/20261122120000_student_last_used/migration.sql` → üç adet `ALTER TABLE "User" ADD COLUMN ...` (SQLite sözdizimi; `DATETIME` ve `TEXT`, hepsi nullable). `dev.db`'ye dokunma, `prisma migrate dev` çalıştırma.

- [x] **Step 5: Prisma Client'ı yenile ve testi geçir**

Run: `npx prisma generate && npm test -- src/services/student-profile.service.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit** (git reposu varsa)

```bash
git add prisma/schema.prisma prisma/migrations/20261122120000_student_last_used/migration.sql src/services/student-profile.service.test.ts
git commit -m "feat: add student usage fields to User"
```

### Task 2: Öğrenci kullanım servisi

**Files:**
- Create: `src/services/student-profile.service.ts`
- Test: `src/services/student-profile.service.test.ts`

**Interfaces:**
- Consumes: Task 1'in üç nullable alanı.
- Produces:

```ts
export type StudentUsageRow = { id: number; displayName: string; okulNo: string | null; sinif: string | null; lastUsedAt: Date | null };
export function canOpenStudentProfile(actor: { role: string } | null): boolean;
export async function touchStudentUsage(userId: number, client?: PrismaClient): Promise<void>;
export async function getStudentProfile(userId: number, client?: PrismaClient): Promise<{ okulNo: string | null; sinif: string | null } | null>;
export async function saveStudentProfile(userId: number, input: { okulNo?: string | null; sinif?: string | null }, client?: PrismaClient): Promise<void>;
export async function listStudentUsage(client?: PrismaClient): Promise<StudentUsageRow[]>;
```

- [x] **Step 1: Failing testları yaz**

Aynı test dosyasına ekle: (a) `touchStudentUsage` USER için `lastUsedAt` dolu, ADMIN ve SUPER_ADMIN için `null` kalır; (b) `canOpenStudentProfile` yalnızca USER için `true`; (c) `listStudentUsage` yalnızca USER satırlarını döner ve `lastUsedAt` azalan sıralıdır; (d) `saveStudentProfile` boşlukları kırpar, boş string'i `null` yazar.

- [x] **Step 2: Testin düştüğünü gör**

Run: `npm test -- src/services/student-profile.service.test.ts`
Expected: FAIL — modül yok.

- [x] **Step 3: Servisi yaz**

`src/services/student-profile.service.ts` → yukarıdaki imzalar; `touchStudentUsage` önce kullanıcıyı okuyup rol USER değilse yazmaz; `listStudentUsage` `where: { role: "USER" }` kullanır.

- [x] **Step 4: Testleri geçir**

Run: `npm test -- src/services/student-profile.service.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/services/student-profile.service.ts src/services/student-profile.service.test.ts
git commit -m "feat: add student usage service"
```

### Task 3: Girişte son kullanımı işaretle

**Files:**
- Modify: `src/app/actions/auth.actions.ts` (`accessCodeLoginAction`, satır 28-36)
- Test: `src/app/actions/auth.actions.test.ts` (yeni)

**Interfaces:**
- Consumes: Task 2'den `touchStudentUsage(userId, client?)`.
- Produces: `accessCodeLoginAction` artık USER girişinde zamanı günceller; yönlendirme aynı.

- [x] **Step 1: Failing test yaz**

Yeni test dosyasında `vi.mock` ile `next/navigation`, `@/lib/auth`, `@/services/authorization`, `@/services/user.service`, `@/services/student-profile.service`, `./_shared` taklit edilir. İki test: giriş yapan USER ise `touchStudentUsage` çağrılır; ADMIN ise çağrılmaz. `redirect` throw ile taklit edilir, `REDIRECT:` yakalanır.

- [x] **Step 2: Testin düştüğünü gör**

Run: `npm test -- src/app/actions/auth.actions.test.ts`
Expected: FAIL — çağrı yok.

- [x] **Step 3: Action'ı güncelle**

`accessCodeLoginAction` içinde, `authenticateAccessCode` başarılı ve `user.role === "USER"` ise `createSessionCookie` öncesinde `await touchStudentUsage(user.id)` ekle. Diğer satırlara dokunma.

- [x] **Step 4: Testi geçir**

Run: `npm test -- src/app/actions/auth.actions.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/actions/auth.actions.ts src/app/actions/auth.actions.test.ts
git commit -m "feat: stamp last used on student login"
```

### Task 4: Öğrenci bilgi formu ve tarayıcı anahtarı

**Files:**
- Create: `src/lib/student-profile-cookie.ts`
- Create: `src/app/student-profile/page.tsx`
- Create: `src/app/actions/student-profile.actions.ts`
- Test: `src/lib/student-profile-cookie.test.ts`

**Interfaces:**
- Consumes: Task 2'den `canOpenStudentProfile`, `getStudentProfile`, `saveStudentProfile`.
- Produces:

```ts
export const STUDENT_PROFILE_COOKIE = "neredeo_student_profile";
export function studentProfileCookieOptions(): { httpOnly: true; sameSite: "lax"; secure: boolean; path: "/"; maxAge: number };
```

- [x] **Step 1: Failing test yaz**

`NEREDEO_SECURE_COOKIES` unset/`"0"` iken `secure === false`, `"1"` iken `true`; `httpOnly`, `sameSite: "lax"`, `path: "/"` sabit; `maxAge` 30 gün (2592000).

- [x] **Step 2: Testin düştüğünü gör**

Run: `npm test -- src/lib/student-profile-cookie.test.ts`
Expected: FAIL — modül yok.

- [x] **Step 3: Çerez yardımcısını yaz**

`src/lib/student-profile-cookie.ts` → yukarıdaki imzalar; `secure` yalnızca `process.env.NEREDEO_SECURE_COOKIES === "1"`.

- [x] **Step 4: Testi geçir**

Run: `npm test -- src/lib/student-profile-cookie.test.ts`
Expected: PASS.

- [x] **Step 5: Sayfayı ve action'ı yaz**

`src/app/student-profile/page.tsx` → `getActor`, `canOpenStudentProfile` false ise `/requests`'e yönlendir; anahtar yoksa veya `getStudentProfile` boşsa formu göster ( alanlar: `okulNo`, `sinif`; ikisi de isteğe bağlı). `src/app/actions/student-profile.actions.ts` → `saveStudentProfileAction(formData)` kaydedip çerezi `studentProfileCookieOptions()` ile yazar, `/requests`'e yönlendirir.

- [x] **Step 6: Yazım kontrolü**

Run: `npx tsc --noEmit --incremental false`
Expected: çıktı yok.

- [ ] **Step 7: Commit**

```bash
git add src/lib/student-profile-cookie.ts src/lib/student-profile-cookie.test.ts src/app/student-profile/page.tsx src/app/actions/student-profile.actions.ts
git commit -m "feat: add student profile prompt page"
```

### Task 5: Rol etiketleri (kodlar aynı)

**Files:**
- Modify: `src/lib/domain.ts` (sonuna)
- Modify: `src/lib/domain.test.ts`
- Modify: `src/app/admin/(protected)/users/page.tsx` (satır 38-40, 60)
- Modify: `src/app/admin/(protected)/audit/page.tsx` (satır 73, 80)

**Interfaces:**
- Produces:

```ts
export const ROLE_LABELS: Record<string, string>; // USER/ADMIN/SUPER_ADMIN
export function getRoleLabel(role: string | null | undefined): string;
```

- [x] **Step 1: Failing test yaz**

`domain.test.ts` içine: `getRoleLabel("USER") === "Görevli Öğrenci"`, `"ADMIN" → "Görevli Öğretmen"`, `"SUPER_ADMIN" → "Admin"`, bilinmeyen/null → `"-"`. Ayrıca `ROLE_LABELS` anahtarlarının `["USER","ADMIN","SUPER_ADMIN"]` olduğunu doğrula (kodların korunduğu pini).

- [x] **Step 2: Testin düştüğünü gör**

Run: `npm test -- src/lib/domain.test.ts`
Expected: FAIL — export yok.

- [x] **Step 3: Etiketleri ekle**

`src/lib/domain.ts` sonuna `ROLE_LABELS` ve `getRoleLabel` (mevcut `getLabel` yardımcısını kullan).

- [x] **Step 4: Testi geçir**

Run: `npm test -- src/lib/domain.test.ts`
Expected: PASS.

- [x] **Step 5: Kullanıcılar sayfasındaki gösterimleri değiştir**

`users/page.tsx` → rol hücresi ve iki `<option>` etiketi `getRoleLabel(...)`/`ROLE_LABELS` ile gösterilir; `value="USER"` / `value="ADMIN"` aynen kalır.

- [x] **Step 6: Denetim filtrelerini değiştir**

`audit/page.tsx` → iki `<option>` içindeki `{user.role}` yazısı `getRoleLabel(user.role)` olur; `value={user.id}` aynen kalır.

- [x] **Step 7: Yazım kontrolü**

Run: `npx tsc --noEmit --incremental false`
Expected: çıktı yok.

- [ ] **Step 8: Commit**

```bash
git add src/lib/domain.ts src/lib/domain.test.ts "src/app/admin/(protected)/users/page.tsx" "src/app/admin/(protected)/audit/page.tsx"
git commit -m "feat: show Turkish role labels"
```

### Task 6: Admin'de öğrenci kullanım listesi

**Files:**
- Modify: `src/app/admin/(protected)/users/page.tsx`
- Test: `src/services/authorization.test.ts` (mevcut, doğrulama için)

**Interfaces:**
- Consumes: Task 2'den `listStudentUsage()`; Task 5'ten `getRoleLabel()`.

- [x] **Step 1: Liste bölümünü ekle**

`users/page.tsx` → mevcut sayfa guard'ı (`can(actor, "user:manage")`) altında, tablodan sonra "Öğrenci Kullanımı" başlıklı bölüm: sütunlar `Ad`, `Okul No`, `Sınıf`, `Son Kullanım`. `listStudentUsage()` çağrılır; boşsa "Henüz öğrenci kullanımı yok." Satırlarda rol yazılmaz, `getRoleLabel` kullanılmaz.

- [x] **Step 2: Yazım kontrolü**

Run: `npx tsc --noEmit --incremental false`
Expected: çıktı yok.

- [x] **Step 3: Yetki testlerini doğrula**

Run: `npm test -- src/services/authorization.test.ts`
Expected: PASS — USER'ın `user:manage` izni olmadığı kanıtlanır.

- [x] **Step 4: Tüm testleri çalıştır**

Run: `npm test`
Expected: PASS. `esbuild` hatası çıkarsa Global Constraints'e göre izin iste.

- [ ] **Step 5: Commit**

```bash
git add "src/app/admin/(protected)/users/page.tsx"
git commit -m "feat: show student usage list to admins"
```

### Task 7: Eşya görseli temizliği

**Files:**
- Modify: `src/services/item.service.ts` (`updateItem`, satır 106-141)
- Test: `src/services/item.service.test.ts` (yeni)

**Interfaces:**
- Consumes: `deleteUploadFile(imagePath)` — `src/lib/upload.ts` içinde, `item.service.ts` zaten import ediyor.
- Produces: `updateItem()` artık eski görsel yolunu değiştiğinde/kaldırıldığında siler; imzası aynı.

- [x] **Step 1: Failing test yaz**

`createTestDb()` + `seed()` ile gerçek SQLite aç; `vi.mock("@/lib/upload", ...)` ile `deleteUploadFile` spy'sı kur (diğer export'lar gerçek kalsın). Üç test: (a) `imagePath: "/uploads/yeni.png"` ile güncelleyince spy eski yol ile çağrılır; (b) aynı yol korununca çağrılmaz; (c) `removeImage: true` ile eski yol ile çağrılır.

- [x] **Step 2: Testin düştüğünü gör**

Run: `npm test -- src/services/item.service.test.ts`
Expected: FAIL — spy hiç çağrılmıyor.

- [x] **Step 3: Kontrolü ekle**

`updateItem()` içinde `client.item.update` başarılı olduktan sonra, cihaz/sarf servisleriyle aynı kuralı uygula: eski yol varsa ve yeni yoldan farklıysa `await deleteUploadFile(existing.imagePath)`.

- [x] **Step 4: Testleri geçir**

Run: `npm test -- src/services/item.service.test.ts`
Expected: PASS.

- [x] **Step 5: Yazım kontrolü**

Run: `npx tsc --noEmit --incremental false`
Expected: çıktı yok.

- [ ] **Step 6: Commit**

```bash
git add src/services/item.service.ts src/services/item.service.test.ts
git commit -m "fix: delete replaced item images"
```
