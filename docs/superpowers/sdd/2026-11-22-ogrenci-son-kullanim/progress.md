# SDD ledger — plan: docs/superpowers/plans/2026-11-22-ogrenci-son-kullanim.md

Ruling: git reposu yok — commit adımları atlanıyor, görev tamamlandı kaydı bu dosyaya yazılıyor — maliyeti: geri alma için commit geçmişi yok, dosyalar elle geri alınır.
Ruling: planın ön koşulu "85 kaynak dosya taşınacak" idi; `npx tsc --noEmit --incremental false` temiz olduğu için kapı açıldı, kalan dosyalar çoğunlukla test/altyapı — maliyeti: testler çalıştırılmadan önce vitest altyapısının taşınması gerekiyor.
Ruling: kullanıcı "ilk önce testlere geçelim, mevcut testlere ek testleri güncellemeyi önermiştin" diyecek; test altyapısı ve mevcut testler önce taşınacak, sonra planın yeni testleri RED→GREEN yazılacak — maliyeti: uygulama kodu geçici olarak eski davranışını korur.
Task 1: complete (git yok, commit yok; tests: npm test → 26/26 dosya, 219/219 test geçti; RED: undefined to be null, GREEN: prisma generate sonrası PASS)

Task 2: complete (git yok, commit yok; RED: modül yok, GREEN: 6/6; tests: npm test → 26/26 dosya, 224/224 test geçti)

Task 3: complete (git yok, commit yok; RED: touchStudentUsage 0 çağrı; mevcut actions.test.ts'e student-profile mocku eklendi; tests: npm test → 27/27 dosya, 226/226 test geçti)

Task 4: complete (git yok, commit yok; RED: çerez modülü yok, GREEN: 3/3; tsc temiz; tests: npm test → 28/28 dosya, 229/229 test geçti)

Task 4: Ruling: plan /student-profile sayfasını ve action'ı tarif ediyor ama öğrenciyi oraya götüren bağlantı yok — giriş yönlendirmesini /requests olarak bırakıp üst menüye yalnızca USER'a görünen "Öğrenci Bilgilerim" linkini ekledim — maliyeti: öğrenci formu otomatik açılmıyor, bağlantıya tıklaması gerekiyor; Task 3'ün redirect sözleşmesi bozulmadı.

Task 5: complete (git yok, commit yok; RED: getRoleLabel/ROLE_LABELS yok, GREEN: 10/10; users/page.tsx ve audit/page.tsx etiketleri değişti, value kodları aynı; tsc temiz; tests: npm test → 28/28 dosya, 232/232 test geçti)

Task 6: complete (git yok, commit yok; users/page.tsx altına "Öğrenci Kullanımı" tablosu eklendi, rol yazılmaz; authorization.test.ts mevcut 8/8 geçti — USER user:manage yok; tsc temiz; tests: npm test → 28/28 dosya, 232/232 test geçti)

Task 7: complete (git yok, commit yok; RED: 2 testte spy 0 çağrı, aynı yol testi geçti; GREEN: cihaz/sarf ile aynı tek kontrol updateItem sonrasına eklendi; tests: item.service.test.ts 3/3; npm test → 29/29 dosya, 235/235 test geçti; npx tsc --noEmit --incremental false çıktısız)

Final: planın 7 görevi tamamlandı; 29 test dosyası / 235 test geçti, tsc temiz.

Git: kullanıcı isteğiyle `main` dalında repo kuruldu, yerel kimlik global ayarlardan kopyalandı (Joker-qp), `.gitignore` eklendi (sırlar, node_modules, .next, *.db, uploads hariç). Planın 7 ayrı Commit adımı yerine tek kök commit atıldı — maliyeti: görev bazlı geçmiş yok, geri alma dosya bazında değil tüm kök commit bazında; faydası: temiz sürüm tek ve tutarlı bir başlangıç noktasına sahip. Kök commit: 46f8057 (kullanıcı onaylı 120 dosya; .env/dev.db/uploads/LOGO/node_modules asla eklenmedi).

Bağımlılık notu: Task 2 (öğrenci servisi) → Task 1 alanları; Task 3/4/6 → Task 2 servis imzaları; Task 5 → Task 6 etiket yardımcısı; Task 7 bağımsız. Task 2'nin `touchStudentUsage` USER dışı rolleri yazmaması ile Task 3'ün "USER ise çağır" koşulu tutarlı. Task 7 `item.service.ts` içinde zaten var olan `deleteUploadFile` importunu kullanıyor, çakışma yok.
