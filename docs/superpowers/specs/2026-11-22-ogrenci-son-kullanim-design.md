# Öğrenci Son Kullanım Kaydı + Rol Etiketleri — Kısa Tasarım

Tarih: 2026-11-22 · Durum: **onay bekliyor** · Yeni klasör: `NeredeO`

## Niyet / neden

Okul içinde "**hangi öğrenci en son ne zaman sistemi kullandı?**" sorusuna hızlı cevap verilmesi istendi.
Görevlilerin (ADMIN / SUPER_ADMIN) adı zaten erişim koduyla bağlı; onlar için ek kayıt yok.
Öğrencilerin (USER) adı da hesapta var; sadece **son kullanım zamanı** ve isteğe bağlı **okul no / sınıf** bilgisi ekleniyor.

## Hedefler

1. `User` kaydına üç alan: `lastUsedAt`, `okulNo?`, `sinif?`.
2. Başarılı **USER** girişinde `lastUsedAt = şu an` yazılır. ADMIN/SUPER_ADMIN için yazılmaz (kararım: onlar "öğrenci kullanımı" listesine girmez).
3. Öğrenci ilk girişte okul no / sınıf formunu görür; **ad + soyad sorulmaz** (hesapta var).
4. Aynı tarayıcıda form **bir kez** gösterilir; tarayıcı anahtarı hatırlatır. Telefonlar kişisel, bilgisayar paylaşımlı olabilir — anahtar tarayıcıya özeldir.
5. Listeyi yalnızca kod tarafındaki `ADMIN` ve `SUPER_ADMIN` görür; `USER` göremez.
6. Rol kodları **değişmez**; sadece ekrandaki yazılar: `USER → Görevli Öğrenci`, `ADMIN → Görevli Öğretmen`, `SUPER_ADMIN → Admin`.

## Hedef dışı (bu turda yok)

- "Şu an aktif mi?" takibi (iptal edildi).
- Her giriş için ayrı geçmiş kaydı; sadece **en son** zaman tutulur.
- Misafir/ziyaretçi rolü veya ayrı kayıt (iptal edildi).
- Görsel/tasarım değişiklikleri — vakti gelince birlikte yapılacak.
- Gerçek `.env`, `dev.db`, `public/uploads` — henüz taşınmayacak.

## Kısıtlar

- Eski `NeredeO_v1` salt referans; dokunulmaz. Yeni klasörde dosya dosyaya ilerlenir.
- Windows hedef: Node 22 LTS, `npm ci`, `next start`, düz HTTP LAN, `NEREDEO_SECURE_COOKIES=0`.
- Mevcut veri korunur; yeni alanlar boş başlar.
- Rol kodları (`USER`/`ADMIN`/`SUPER_ADMIN`) yetki kontrollerinde aynen kalır.
- Semptom gizleme yok: `@ts-ignore`, `any`, import silme kullanılmaz.

## Yaklaşımlar

- **A — Mevcut `User` kaydına alan ekle (seçildi).** Yeni tablo yok, yetki akışına dokunulmaz, mevcut veri boş alanlarla devam eder. Bedeli: sadece "en son" bilgisi var, geçmiş yok (istenmiyor zaten).
- **B — Ayrı kullanım kaydı tablosu.** Her girişte satır, geçmiş görünür; daha fazla dosya/migration/test. İptal edilen "aktif takip"e yaklaşır. Seçilmedi.
- **C — `Session` tablosundan türetmek.** Oturum çıkışta siliniyor, kayıp kayıt riski; güvenilir değil. Seçilmedi.

## Kararlaştırılan uygulama

- **Şema:** `prisma/schema.prisma` → `User` modeline `lastUsedAt DateTime?`, `okulNo String?`, `sinif String?`.
- **Migration:** mevcut iki migration'ın yanına yeni bir klasör; SQL el ile yazılır (SQLite `ALTER TABLE ... ADD COLUMN`). `dev.db` taşınana kadar veritabanı dosyasına **dokunulmaz**; `prisma migrate dev` çalıştırılmaz.
- **Giriş:** `src/app/actions/auth.actions.ts` içindeki `accessCodeLoginAction` → kullanıcı `USER` ise `lastUsedAt` güncellenir, sonra `/requests`'e yönlendirilir. `superAdminLoginAction` dokunulmaz.
- **Öğrenci formu:** `/student-profile` adlı küçük, korumalı sayfa; yalnızca `USER` açabilir. Okul no / sınıf boşsa ve tarayıcı anahtarı yoksa gösterilir. Anahtar: kalıcı, `httpOnly`, `sameSite: lax`, `secure` değeri `NEREDEO_SECURE_COOKIES === "1"` kuralına bağlı (mevcut çerez kuralıyla aynı).
- **Admin görünümü:** mevcut `/admin/users` sayfasına "Öğrenci Kullanımı" başlıklı ayrı bölüm; sadece `USER` satırları → ad, okul no, sınıf, son kullanım. Yeni rota eklenmez (kararım).
- **Rol etiketleri:** `src/lib/domain.ts` içine `ROLE_LABELS` + `getRoleLabel()`; 4 gösterim yeri güncellenir: kullanıcı tablosundaki rol hücresi, rol seçenekleri, denetim ekranındaki iki filtre. `value` değerleri kod olarak kalır.
- **Sıra:** önce kalan kaynak dosyaların taşınması (`session.service.ts` ve diğerleri) tamamlanır → şema/migration → giriş güncellemesi → öğrenci formu → admin listesi + rol etiketleri → doğrulama.

## Doğrulama

- `npx tsc --noEmit --incremental false` → hata yok.
- `npm test` (Vitest) — `esbuild` kurulum scripti daha önce bloklanmıştı; sorun çıkarsa izin istenecek.
- `diff` ile kopyalanan dosyaların kod kısmı birebir karşılaştırılır; not satırları hariç değişiklik olmaz.

## Builder'a kalan

- Formun görsel düzeni ve metinleri (tasarım turu ayrı, birlikte yapılacak).
- Okul no için format kısıtı eklenip eklenmeyeceği — şimdilik **yok**, boş geçilebilir.
- Testlerin kapsamı ve exact dosya adları uygulama sırasında netleşir.

## Onay

Bu döküman onaylanmadan üretim kodu yazılmayacak. Onay sonrası sıradaki adım: `writing-plans` ile uygulama planı.
Not: yeni klasör henüz git reposu olmadığı için commit atılmadı.
