# Eşyalar ve Cihazlar Listeleri — Kısa Tasarım

Tarih: 2026-11-23 · Durum: **onaylandı** · Yeni klasör: `NeredeO`

## Niyet / neden

Ana envanter (`/`), eşya detayı (`/items/[id]`) ve öğrenci formu yeni tasarım diliyle uyumlu hâle getirildi. Kullanıcı “tüm arayüzlerde aynı uyumu istiyorum” diyerek sıradaki turu listelere yönlendirdi. `/items` ve `/devices` hâlâ eski düz görünümde: 3 sütun ızgara, düz filtre formu, tek satırlık boş durum mesajı. Bu not iki listenin de ana envanterle aynı görsel dili kullanmasını kalıcı hâle getirir. Cihazlar listesi, kullanıcının isteği üzerine aynı tura dahil edildi; üstteki tür sekmeleri kaldırıldı.

## Hedefler

1. **Başlık (seçenek 3):** her iki sayfada üstte küçük `← Envanter` bağı; ardından `Eşyalar` / `Cihazlar` başlığı ve kısa açıklama; sağda mavi `n kayıt` rozeti. Ayrı “n eşya bulundu.” satırı kalkar.
2. **Filtreler (seçenek 2):** arama her zaman açık; diğer alanlar `Filtrele ▾` panelinde. Eşyalarda yalnızca `Alan`; cihazlarda `Tür` ve `Alan` select'leri + `Uygula` düğmesi. Seçili `q` / `area` / `type` değerleri çip olarak görünür, tek tıkla kendi parametresini kaldırır; `Temizle` tümünü sıfırlar. Cihazlardaki eski üst tür sekmeleri (Tümü, Bilgisayar, …) tamamen kaldırılır; tür filtresi panelin içine taşınır.
3. **Kartlar (seçenek 2):** 3 sütun ızgara yerine dikey `space-y-3` liste. Her kart: solda 170 px görsel (`uploadUrl` ile, yoksa “Fotoğraf eklenmedi”), sağda üstte `ALAN` (cihazlarda `TÜR · ALAN`), kalın ad, altında kısa açıklama, en sağda `Ekleyen` rozeti. Alt `border-t` şeridinde solda durum rozeti, sağda `Detay →`. Cihazlarda açık arıza varsa ikinci rozet durum rozetinin yanında durur.
4. **Boş durum (seçenek 2):** aynı `EmptyStateLottie` animasyonu. Ham liste boşsa “Henüz eşya yok.” / “Henüz cihaz yok.” + ilk kaydı ekleme bağlantısı (`/admin/items/new`, `/admin/devices/new`); filtre sonucu boşsa “Filtrelerle eşleşen eşya yok.” / “Filtrelerle eşleşen cihaz yok.” + `Filtreleri temizle`.

## Hedef dışı

- `/items/[id]`, `/devices/[id]`, `/consumables/[id]` detay sayfaları değişmez (kullanıcı açıkça yalnızca cihaz **listesini** istedi).
- `/requests`, `/admin/*`, `/student-profile`, `/` ana envanter bu turda düzenlenmez.
- Veritabanı şeması, migration, `dev.db` içeriği, servisler ve yetkilendirme değişmez.
- `globals.css`, genel tema ve ortak başlık (`src/app/layout.tsx`) değişmez.
- Yeni paket, yeni Lottie dosyası veya yeni UI bileşeni çıkarılmaz.

## Kısıtlar

- Mevcut kalıplar korunur: `rounded-lg border bg-white`, `text-sm text-gray-600`, `StatusBadge` / `ContributorBadge` tonları, mavi filtre / yeşil kaydet düğmeleri.
- Sayfalar sunucu bileşeni olarak kalır; `<details>/<summary>` ve `<Link>` yeterlidir. Ek istemci bileşeni gerekmez.
- Filtre formuna, ana envanterdeki aynı gerekçeyle sorguya bağlı bir `key` verilir; böylece çip bağlantılarıyla değişen URL'de kontrolsüz alanlar bayat kalmaz.
- FiltreValues tipleri ve çip/URL üretimi için küçük bir `src/lib/listFilters.ts` yardımcısı çıkarılabilir (UI bileşeni değil); mantık iki sayfada kopyalanmaz.
- Cihaz listesinde `listDevices({ type, search })` çağrısı korunur; `Alan` filtresi sayfa içinde `device.area.name` üzerinden uygulanır (servis imzası değişmez).
- Her `.ts`/`.tsx` dosyası üstünde kısa Sade + Teknik notu korur; `@ts-ignore`, `any` ve gereksiz import silme yok.
- `.env` değerleri yazılmaz/ekrana basılmaz; `NeredeO_v1`, `LOGO/`, eski `.env`, `prisma/dev.db`, `public/uploads` gerçek dosyalarına dokunulmaz.
- Doğrulama: `npm test`, `npx tsc --noEmit --incremental false`, `npm run lint`, `npm run build`; canlı smoke `/items` ve `/devices`.

## Yaklaşımlar

- **A — İki sayfanın içinde inline Tailwind + mevcut bileşenlerin yeniden kullanımı (seçildi).** En küçük değişiklik; veri katmanı ve onaylanmış diğer sayfalar korunur. Küçük bir URL/çip yardımcısıyla mantık tek yerde toplanır.
- **B — Ortak `ListCard` / `ListFilter` UI bileşenleri çıkar.** İki kullanım yeri olsa da mevcut bileşenler (`StatusBadge`, `ContributorBadge`, `EmptyStateLottie`) zaten ortak; yeni soyutlama test yükünü artırır. Seçilmedi.
- **C — `/items` ve `/devices` yerine `/?kind=item` ve `/?kind=device` yönlendirmesi.** Sayfaların kimliğini ve ayrı başlıklarını kaybettirir; üst menü bağlantıları da kırılır. Seçilmedi.

## Kararlaştırılan uygulama

### 1. Ortak iskelet

- Her iki sayfa: `← Envanter` bağlantısı + başlık bloğu + mavi sayı rozeti + filtre kartı + sonuçlar.
- Sayı rozeti filtrelenmiş satır sayısını gösterir (ana envanterdeki `unified.length` davranışı).
- Görsel yolu `uploadUrl()` ile basePath'e uyarlanır; tıklanabilir bağlantılar `href="/items/{id}"` / `href="/devices/{id}"`.

### 2. Filtre kartı

- Form `rounded-lg border bg-white p-4` kartında; `key` sorgu değerlerinden türetilir.
- Arama input'u her zaman görünür. `Filtrele ▾` özetinin açtığı panelde ilgili select'ler ve `Uygula` düğmesi yer alır.
- Çipler özetle aynı satırın sağında, her zaman görünür; her çip yalnızca kendi parametresini kaldırır, diğerlerini korur. `Temizle` tümünü sıfırlar.
- Çip etiketleri: `Arama: …`, `Alan: …`, cihazlar için ayrıca `Tür: …` (etiket `DEVICE_TYPE_FILTER_LABELS`'ten gelir).

### 3. Kartlar

- Izgara kalkar; dikey liste. Görsel 170×170, metin tarafı `min-w-0 flex-1`.
- Üst etiket küçük büyük harf: eşyalarda alan adı; cihazlarda `Tür · Alan` (alan yoksa yalnızca tür).
- Ad `text-xl font-bold`; alt satır eşyalarda `durum · n/m adet`, cihazlarda `marka model` (yoksa tür etiketi).
- `ContributorBadge label="Ekleyen"` metin tarafının sağ üstünde. Alt şerit: solda `StatusBadge` (+ cihazlarda arıza rozeti), sağda `Detay →`.

### 4. Boş durum

- Ham veri boşsa “ilk kayıt” eylemi; yalnızca filtre boşsa “filtreleri temizle” eylemi. İki görünüm de aynı Lottie bileşenini kullanır.
- Metinler: “Henüz eşya yok.” / “Henüz cihaz yok.” ve “Filtrelerle eşleşen eşya yok.” / “Filtrelerle eşleşen cihaz yok.”

### 5. Dosyalar ve testler

- Değişiklik: `src/app/items/page.tsx`, `src/app/devices/page.tsx`.
- Yeni: `src/lib/listFilters.ts` + testi, `src/app/items/page.test.ts`, `src/app/devices/page.test.ts` (şu an yok).
- Testler sunucu bileşenlerini doğrudan çağırıp React çıktısını `JSON.stringify` ile inceler; servisler taklit edilir. Her iki sayfa için: başlık/rozet, çip bağlantıları, kart yerleşimi, iki boş durum, cihazlarda tür seçiminin panelde olduğu ve üst sekme satırının bulunmadığı.
- Sunucu 3000'de açık olduğu için build öncesi durdurulur, sonrasında yeniden başlatılır.

## Onay

Kullanıcı dört turda sırasıyla **3, 2, 2, 2** seçti; cihazlar listesi için üst sekmelerin kaldırılmasını ve eşyalarla birebir aynı düzeni onayladı. Arıza rozetinin kalmasını istedi. Tasarım 2026-11-23'te onaylandı; sıradaki adım `writing-plans` ile uygulama planı.
