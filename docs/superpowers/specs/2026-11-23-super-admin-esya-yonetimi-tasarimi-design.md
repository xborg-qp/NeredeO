# Süper Admin Eşya Yönetimi + Yönetim Menüsü — Kısa Tasarım

Tarih: 2026-11-23 · Durum: **onaylandı ve uygulandı** · Yeni klasör: `NeredeO`

## Niyet / neden

`/admin` eşya yönetimi hâlâ eski pano + tablo düzeninde; üstteki üç yönetim grubu da üç satır gri hap olarak duruyor. Ana envanter, listeler ve cihaz detayı zaten yeni ortak tasarım diline taşındı. Kullanıcı tam sayfa web ön izlemeleriyle tüm parçaları tek tek seçti; ayrıca üst genel menüde `SUPER_ADMIN` iken görünen “Taleplerim” bağlantısının yalnızca `USER` rolünde görünmesini istedi.

## Seçimler (web ön izleme turları)

| Parça | Seçim | Sonuç |
| --- | --- | --- |
| Kapsam | 1 | Tek sayfa kalır: pano şeridi + eşya listesi. Adres `/admin`, menü ve tüm bağlantılar aynı. |
| Genel görünüm | 2 | Tablo kalkar; yerini ana envanterdeki büyük kartlar alır. Arama/filtre bir kartta, işlemler kart alt şeridinde. |
| Başlık | 2 | Mavi `n kayıt` rozeti + yeşil `+ Yeni Eşya` yan yana. |
| Filtreler | 1 | Arama açık; `Alan`, `Durum`, `Ekleyen` katlanır `Filtrele ▾` panelinde. Seçimler çip, `Temizle` hepsini sıfırlar. |
| Kart | 1 | 170 px görsel, üstte ALAN etiketi + ad, sağda Ekleyen; alt şeritte durum rozeti + `Düzenle` / `Görüntüle` / `Sil` + en sağda `Detay →`. |
| Boş durum | 2 | Ortak `EmptyStateLottie`. Ham liste boşsa “Henüz eşya yok.” + `İlk kaydı ekle`; filtre boşsa “Filtrelerle eşleşen eşya yok.” + `Filtreleri temizle`. |
| Yönetim menüsü | 4 | Üç grup üstte sekme; yalnızca açık grubun bağlantıları alt şeritte görünür. |

## Kararlaştırılan uygulama

### 1. Yönetim menüsü (`src/app/admin/layout.tsx`)

- Mevcut `groups` dizisi (rol bazlı bağlantı listeleri) **aynen korunur**; değişen yalnızca sunumu.
- Üç sekme: `Ürün Yönetimi`, `Onay Akışı`, `Ana Ayarlar`. `USER` için yalnızca `Onaya Gönder` sekmesi görünür.
- Açık sekme, `usePathname()` ile grupların linklerinden türetilir: önce tam `href === pathname` eşleşmesi (ör. USER için `/admin/items/new` → Onaya Gönder), yoksa en uzun `href` öneki (ör. `/admin/items/3/edit` → `/admin` → Ürün Yönetimi), yoksa ilk grup. Sabit rota eşleme listesi gerekmez; öneri formları doğru gruba düşer.
- Sekmeye tıklamak sayfayı yönlendirmez, yalnızca alt bağlantı şeridini değiştirir; alt şeritteki `<Link>`'ler normal şekilde yönlendirir. Yol değişince seçim `useEffect` ile yola göre sıfırlanır (layout yeniden render olmadığı için `useState` tek başına yeterli değildir). Aktif **bağlantı** vurgusu her zaman gerçek yolu izler; açık sekme ile karıştırılmaz.
- `admin/layout.tsx` sunucu bileşeni kalır; rol bazlı hazırlanan `groups` dizisi tek küçük istemci bileşeni `AdminNavTabs`'e prop olarak geçirilir. Prop yalnızca serializable veridir (`title`, `links[{href,label}]`); `actor`, `can` veya fonksiyon geçirilmez. Yeni paket gerekmez.
- Görünüm: alt çizgili aktif sekme (mavi), `rounded-lg border bg-white` alt şerit, mevcut sayfaya denk gelen bağlantı `bg-blue-50 text-blue-700`. Dar ekranda sekmeler sarar.

### 2. Eşya yönetimi sayfası (`src/app/admin/(protected)/page.tsx`)

- Başlık: `Eşya Yönetimi` + açıklama + filtrelenmiş kayıt sayısı rozeti + `+ Yeni Eşya`. Pano şeridi (6 sayı) korunur ve **genel** toplamları göstermeye devam eder.
- Filtre kartı: `q`, `area`, `status`, `createdBy`, `error` değerleri URL'den okunur; form `key` filtre sorgusundan türetilir. `searchParams` tipi bu anahtarları kapsar.
- Seçenek kaynakları: `Alan` → `listAreas()` (değer `area.id`, etiket `area.name`); `Durum` → ana envanterle aynı dört değer (`arizali`, `stok_yok`, `uyari`, `aktif`), etiket `STATUS_FILTER_LABELS`; `Ekleyen` → kayıtların benzersiz `createdBy.displayName` değerleri (ekleyeni olmayan kayıtlar bu filtreye girmez).
- `q` yalnızca `item.name` üzerinde, `toLocaleLowerCase("tr-TR")` ile büyük/küçük harfe duyarsız aranır. `status` filtresi `matchesItemStatusFilter(value, presentation, presentation.tone)` çağrısıyla uygulanır (3. argüman `presentation.tone`).
- Filtreleme sayfa içinde yapılır; `listItems()` / `listStatuses()` / `listAreas()` / `getAdminDashboard()` imzaları değişmez. `src/lib/listFilters.ts` (q/type/area) **değiştirilmez**; admin'e özel okuma, çip ve URL mantığı yeni `src/lib/adminItemFilters.ts` içinde toplanır (kendi testiyle).
- Çipler `Arama: …`, `Alan: …`, `Durum: …`, `Ekleyen: …` biçiminde; her çip yalnızca kendi parametresini kaldırır ve diğerlerini (hata dahil) korur. `Temizle` `/admin` adresine gider; tüm filtreler ve `error` kalkar.
- Kartlar dikey `space-y-3` liste; `uploadUrl()` görseli, `getItemStatusPresentation()` durumu, `ContributorBadge` ekleyeni kullanılır. Silme formu `deleteItemAction`, düzenleme `/admin/items/{id}/edit`, görüntüleme `/items/{id}`.
- Boş durumda `EmptyStateLottie` (170 px) kullanılır; “ilk kaydı ekle” `/admin/items/new` bağlantısıdır.

### 3. Üst genel menüde “Taleplerim” (`src/app/layout.tsx`)

- **Kök neden:** satır 36'daki bağlantı `actor &&` koşuluyla render ediliyor; giriş yapmış her rol görüyor.
- **Düzeltme:** koşul, aynı dosyadaki diğer öğrenci bağlantılarının kullandığı `proposing` (`isProposalActor(actor)`, yalnızca `USER`) ile değiştirilir.
- Kapsam yalnızca menü bağlantısı: `/requests` sayfası ve rota kapıları değişmez. `actor` değişkeni çıkış düğmesi ve bekleyen talep sayısı için kalır.

### 4. Testler

- Önce `src/test/roleNavigation.test.ts` içinde “Taleplerim” bağlantısının `actor &&` yerine `proposing` ile koşullandığını zorunlu kılan **başarısız** test eklenir; ardından tek satırlık düzeltme yapılır (TDD). Test biçime dayanıklı bir eşleşme kullanır.
- Yeni: `src/components/AdminNavTabs.test.tsx` — rol bazlı sekme görünürlüğü (ADMIN / SUPER_ADMIN / USER), tıklamanın yönlendirmemesi, yol değişince sekimin sıfırlanması, bağlantı vurgusunun yolu izlemesi.
- Yeni: `src/lib/adminItemFilters.test.ts` — çip etiketleri, tek parametreyi kaldırma, `Temizle`, tr-TR arama.
- Yeni: `src/app/admin/(protected)/page.test.ts` — filtreli sayı rozeti, dört filtrenin uygulanması, iki boş durum, alt işlem şeridi (`Düzenle` / `Görüntüle` / `Sil` ve `Detay →`; `Görüntüle` ile `Detay →` ikisi de `/items/{id}`).
- `react19FormProps.test.ts` kapsamı korunur: silme formu `deleteItemAction.bind(null, item.id)` ile `<form action={...}>` biçiminde kalır; `formAction` prop'u kullanılmaz.

## Hedef dışı

- Rol tanımları, izin kümeleri, `assertAdminAccess`, `/requests` sayfası ve tüm rota kapıları.
- `/admin/items` ayrı sayfası açılmaz; menüdeki “Eşyalar” `/admin`'e gitmeye devam eder.
- Diğer yönetim sayfalarının içerikleri; yalnızca `/admin` altındaki yönetim menüsünün sunumu değişir. Global üst menüde ise yalnızca “Taleplerim” koşulu değişir.
- Veritabanı şeması, migration, `dev.db`, servis imzaları, yeni paket veya yeni Lottie dosyası.
- `NeredeO_v1`, `LOGO/`, `.env`, `public/uploads`, kökteki `mangala-oyunu.jpg` dokunulmaz.

## Kısıtlar ve doğrulama

- Her `.ts`/`.tsx` dosyasında kısa `// Sade:` + `// Teknik:` notu; `@ts-ignore`, `any`, gereksiz import yok.
- Next.js sürümünün `node_modules/next/dist/docs/` rehberi, koda başlamadan önce ilgili konularda okunur (AGENTS.md kuralı).
- `NEXT_PUBLIC_BASE_PATH` boş kalır; `.env` değerleri yazılmaz/ekrana basılmaz.
- Doğrulama: `npm test`, `npx tsc --noEmit --incremental false`, `npm run lint`, `npm run build`; build öncesi 3000'deki geliştirme sunucusu durdurulur, sonrasında `scripts/dev/` betiğiyle yeniden başlatılır. Canlı smoke `/admin`, `/admin/devices`, `/admin/users` ve rol bazlı menü için `scripts/dev/` / `scripts/portable/` betikleri kullanılır.

## Onay

Kullanıcı web ön izlemesinde sırasıyla **2, 2, 1, 1, 2, 4** seçti; birleşik ön izlemeyi “güzel olmuş” diye onayladı. Ardından üst menüdeki “Taleplerim” düzeltmesini kodlamadan önce istedi ve kapsamı **sadece üst menü** olarak belirledi. Tasarım onayı sonrası sıradaki adım `writing-plans`.

Doğrulama (2026-11-23): `npm test` → 49 dosya / 356 test geçti; `npx tsc --noEmit --incremental false` → temiz; `npm run lint` → 0 hata, 12 mevcut uyarı; `npm run build` → başarılı (21 statik sayfa). Canlı smoke (SUPER_ADMIN oturumuyla): `/admin`, `/admin/devices`, `/admin/users` → 200; `/admin` HTML'inde `Eşya Yönetimi`, `Filtrele ▾` ve `Ürün Yönetimi` sekmesi var, `Taleplerim` bağlantısı yok. Kimliksiz istekler korumalı rota gereği `/login`'e 307 yönlendirilir.
