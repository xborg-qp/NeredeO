# 50 Kayıtlı Sayfalama — Kısa Tasarım

**Durum: onaylandı ve uygulanacak**

## Amaç ve neden

Yük testi sırasında oluşan çok sayıda kayıt yüzünden listeleme sayfaları bütün satırları veritabanından çekip ekrana basıyor; sayfalar yavaşlıyor. Test verisini silmeden veya 1000’e indirmeden önce, kullanıcı arayüzünün **tek bir sayfada en fazla 50 kayıt** göstermesi gerekiyor. Bu, temizlik öncesinde bile uygulamanın kullanılabilir kalmasını sağlar.

## Kök neden notu

Geçici yük testi betiğindeki worker havuzu hatası nedeniyle 1940 yerine ~68.800 test kaydı oluştu; koşu durduruldu. Bu tasarım yalnızca sayfalama davranışını kapsar; veri temizliği/indirgeme ayrı bir karardır.

## Hedefler

- Listeleme sayfalarında ekranda aynı anda **en fazla 50 kayıt** görünür.
- Sayfa numarası URL’de tutulur: `?page=1`, `?page=2`, …; filtre/arama parametreleri korunur.
- Önceki / Sonraki kontrolleri ve “Sayfa X / Y” bilgisi gösterilir.
- Geçersiz sayfa değeri (0, negatif, sayı değil, son sayfadan büyük) güvenli aralığa çekilir.
- Filtre değişince sayfa 1’e dönülür; aksi halde filtre sonucu boş görünebilir.
- Mevcut filtre davranışı, sıralama, rozetler, görsel yolları ve tasarım dili değişmez.

## Varsayılan kapsam

`/`, `/items`, `/devices`, `/admin`, `/admin/devices`, `/admin/consumables`.

Talep/denetim listeleri (`/requests`, `/onay-paneli`, `/admin/requests`, `/admin/audit`, `/admin/users`) bu kapsamda **yok**; kullanıcı isterse eklenir.

## Hedef dışı

- Veritabanı seviyesinde `skip/take` + `count()` optimizasyonu (C seçeneği). Filtre mantığı TypeScript’te olduğu için bu turda yapılmayacak.
- Üretim verisinin silinmesi veyaindirgenmesi; bu ayrı bir onay ve ayrı bir adımdır.
- Şema, migration, `.env`, yeni paket, `/requests`, `assertAdminAccess`, rota kapıları ve onay akışları değişmez.
- Kök `mangala-oyunu.jpg`, `NeredeO_v1/`, `LOGO/` dokunulmaz.

## Yaklaşımlar ve seçim

1. **A — Sadece üst sınır:** Filtre sonucunun ilk 50 kaydı gösterilir, “Toplam N, ilk 50” notu düşülür. En hızlı ama 51. kayda erişilemez.
2. **B — URL’li sayfalama (seçildi):** `?page=` ile 50’şer kayıt, Önceki/Sonraki ve sayfa bilgisi. Bütün kayıtlar hâlâ DB’den çekilir ama DOM 50 kayıtla sınırlıdır. Mevcut filtre yapısıyla en az riskli yol.
3. **C — DB seviyesinde sayfalama:** En performanslı; filtreleri SQL’e taşımayı gerektirir, bu yüzden şu an riskli ve büyük.

Kullanıcı B’yi seçti.

## Uygulama notları

- Saf bir yardımcı fonksiyon: `paginate<T>(rows: T[], page: number|undefined, pageSize=50)` → `{items, page, pageCount, total}`. Geçersiz `page` değerleri 1’e veya son sayfaya çekilir.
- URL oluşturma: mevcut filtre parametreleri korunur, yalnızca `page` değiştirilir. Filtre formlarında `?page=` kalmaz; form anahtarları buna göre güncellenir.
- Rozet/toplam sayı filtrelenmiş toplamı göstermeye devam eder; sayfa bilgisi ayrı gösterilir.
- Her sayfa için sunucu tarafı testler ve saf yardımcı için birim testi yazılır; TDD uygulanır.
- Geçici yük testi betik ve verileri `/tmp/opencode/load-test/` altında kalır; depoya yalnızca bu tasarım ve uygulama planı gider.

## Kullanıcı kararları (onaylandı)

- **Kapsam:** 6 envanter listesi (`/`, `/items`, `/devices`, `/admin`, `/admin/devices`, `/admin/consumables`). Talep/denetim listeleri dahil değil.
- **Test verisi:** Sayfalama tamamlandıktan sonra yük testi kayıtları **1000’e indirilecek**; her tabloda ~250 temsilci kayıt bırakılacak, gerisi silinecek. Böylece sabah ~20 sayfalık gerçek veriyle test mümkün olacak.
- **Tasarım:** Onaylandı; TDD ile uygulanacak.

## Doğrulama

- `npx tsc --noEmit --incremental false`, `npm test -- --runInBand`, `npx prisma migrate status`.
- 6 rota için anon/admin smoke: `?page=1`, `?page=2`, geçersiz `page` değerleri, filtre + sayfa birlikte.
- DB sayıları: 4 tabloda toplam ~1000 kayıt; `/uploads` altında yalnızca temsilci kayıtların görselleri kalır, `inceleme.jpg` ve `mangala-oyunu.jpg` korunur.
