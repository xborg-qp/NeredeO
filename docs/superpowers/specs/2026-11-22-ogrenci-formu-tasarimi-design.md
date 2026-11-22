# Öğrenci Formu ve Kullanım Listesi — Görsel Düzen — Kısa Tasarım

Tarih: 2026-11-22 · Durum: **onay bekliyor** · Yeni klasör: `NeredeO`

## Niyet / neden

Öğrenci bilgi formu ve yönetim panelindeki "Öğrenci Kullanımı" bölümü, projenin geri kalanıyla aynı görsel dilde değildi. Kullanıcı altı ayrı parçayı, her biri için dört numaralı seçenekle tarayıcıda inceleyip seçti. Bu not o altı kararı kalıcı hâle getirir.

## Hedefler

1. Form kartı: iki sütunlu alan düzeni, hafif gölge, butondan önce ince ayırıcı.
2. Başlık/açıklama: "Öğrenci Bilgileri" + "Okul numaranızı ve sınıfınızı girin. İkisi de isteğe bağlı."
3. Alanlar: placeholder yok; etiketler "Okul No (isteğe bağlı)" ve "Sınıf (isteğe bağlı)".
4. Buton: projenin kaydetme eylemleriyle aynı yeşil, metni "Kaydet ve Devam Et", kartın solunda.
5. Öğrenci kullanım listesi: tablo yerine her öğrenci için küçük kart; boş durum tek kartta gri yazı.
6. Rol etiketleri: yazılar aynı kalır, kullanıcı tablosundaki rol hücresi renkli rozet olur (USER mavi, ADMIN yeşil, SUPER_ADMIN gri).

## Hedef dışı

- Veritabanı şeması, migration veya `dev.db` içeriği değişikliği yok.
- Yetki, giriş, çerez, `lastUsedAt` yazımı veya form doğrulama davranışı değişmiyor.
- Rol kodları (`USER`, `ADMIN`, `SUPER_ADMIN`) aynen kalıyor; yalnızca görünüm değişiyor.
- `globals.css` veya uygulama geneli tema değişmiyor; yalnızca bu iki ekran düzenleniyor.
- Ad/soyad formda sorulmuyor; kaynak `User.displayName` (öğretmen `/admin/users` "Ad" alanı) olduğu için mevcut akış korunuyor.
- Ayrı ad/soyad alanları, alan uzunluğu/format kısıtı bu turda yok.

## Kısıtlar

- Mevcut görsel kalıplar korunur: `rounded-lg border bg-white`, `bg-gray-50` tablo başlığı, `text-sm text-gray-600` açıklama, `StatusBadge` ton sınıfları, yeşil kaydet / mavi düzenle / kırmızı sil.
- Her `.ts/.tsx` dosyasının üstünde kısa Sade + Teknik notu kalır; `@ts-ignore`, `any` ve gereksiz import silme kullanılmaz.
- Eski `NeredeO_v1` salt referans; dokunulmaz. `.env` değerleri yazılmaz/ekrana basılmaz.
- Doğrulama: `npm test`, `npx tsc --noEmit --incremental false`, `npm run lint` temiz olmalı.

## Yaklaşımlar

- **A — Bu iki dosyada inline Tailwind düzenlemesi (seçildi).** En küçük değişiklik; mevcut bileşen yapısı ve testleri korunur. Bedeli: aynı kart düzeni başka sayfalarda tekrarlanır, ortak bir bileşen olmaz.
- **B — Ortak `FormCard` / `RoleBadge` bileşeni çıkar.** Tutarlılık merkezî olur; fakat iki kullanım yeri için fazla dosya ve yeni test yükü getirir. Seçilmedi.
- **C — `globals.css`'de global tema değişikliği.** Tüm uygulamayı etkiler, istenmeyen yan etki riski yüksek. Seçilmedi.

## Kararlaştırılan uygulama

### 1. `src/app/student-profile/page.tsx`

- Kart: `rounded-lg border bg-white p-6 shadow-sm`.
- Alanlar: `grid gap-4 sm:grid-cols-2`; her input `w-full rounded border px-3 py-2`, `placeholder` attribute'u kaldırılır.
- Etiketler: `Okul No` / `Sınıf` + alt tonlu `<span>(isteğe bağlı)</span>`.
- Açıklama metni yukarıdaki kısa hâle geçer; başlık aynı.
- Buton alanı: `mt-5 border-t pt-4`; buton `rounded bg-green-600 px-4 py-2 font-medium text-white hover:bg-green-700`; metin "Kaydet ve Devam Et".

### 2. `src/app/admin/(protected)/users/page.tsx`

- "Öğrenci Kullanımı" başlığı ve açıklaması aynı kalır.
- Tablo kaldırılır; `studentUsage.map` yerine her satır için `rounded-lg border bg-white p-3` kart: ad `font-semibold`, bilgi satırı `text-sm text-gray-600` biçiminde `Okul No: … · Sınıf: … · Son: …`.
- `lastUsedAt` değeri `toLocaleString("tr-TR")` ile yazılır; boş değer `—` olur.
- Boş liste: tek kart içinde `Henüz öğrenci kullanımı yok.` gri yazı.
- Rol hücresinde `StatusBadge` kullanılır; ton eşlemesi için `src/lib/domain.ts` içine `ROLE_TONES` (`Record<string, "blue" | "green" | "gray">`) eklenir; bilinmeyen rol griye düşer.

### 3. `src/lib/domain.ts`

- `ROLE_LABELS` değişmez: `USER → Görevli Öğrenci`, `ADMIN → Görevli Öğretmen`, `SUPER_ADMIN → Admin`.
- `getRoleLabel` değişmez. Yalnızca `ROLE_TONES` eklenir.

### 4. Testler

- `src/app/student-profile/page.test.ts`: yeni başlık/açıklama, `(isteğe bağlı)` etiketleri, placeholder olmaması ve yeşil buton sınıfı pinlenir (RED → GREEN).
- `src/lib/domain.test.ts`: `ROLE_TONES` için üç rol eşlemesi eklenir.
- `src/app/admin/(protected)/users/page.test.ts` (yeni): satır kartlarının ve boş durumun React çıktısında bulunduğunu, rol rozetlerinin tonlarını doğrular.

## Doğrulama

- `npm test` — tüm dosyalar yeşil.
- `npx tsc --noEmit --incremental false` — çıktısız.
- `npm run lint` — 0 hata (mevcut uyarılar dışında yeni uyarı yok).
- `next dev` ile `/student-profile` (USER oturumu) ve `/admin/users` (yönetici oturumu) ekranlarında son görünüm kontrol edilir.

## Builder'a kalan

- Kart iç boşlukları ve kırılma noktası (`sm` yerine `md`) gibi küçük ölçü kararları, ekran görüntüsünde kötü duruyorsa uygulama sırasında verilir.
- Test dosyası adı/yeri, mevcut test altyapısıyla uyumlu olacak şekilde netleşir.

## Onay

Bu not onaylanmadan üretim kodu yazılmayacak. Onay sonrası sıradaki adım: `writing-plans` ile uygulama planı.
