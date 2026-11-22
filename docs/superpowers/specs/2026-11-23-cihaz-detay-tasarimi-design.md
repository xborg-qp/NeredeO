# Cihaz Detayı Sayfası — Kısa Tasarım

Tarih: 2026-11-23 · Durum: **onaylandı** · Yeni klasör: `NeredeO`

## Niyet / neden

`/devices/[id]` sayfası, onaylanmış eşya detayı ve liste sayfalarının tasarım diliyle uyumlu değildi: dönüş bağlantısı `← Cihazlara dön` idi, başlıkta durum rozeti yoktu, durum bilgi kartında düz metin olarak tekrar ediyordu, kartlar keskin kenarlıydı ve boş durumlar farklı biçimlerde yazılmıştı. Kullanıcı, her parça için dört seçenekli tam sayfa ön izlemeleri inceleyip beş kararı kilitledi; bu not o kararları kalıcı hâle getirir. Amaç cihaz detayını da aynı arayüz ailesine sokmak, arıza ve uyumlu sarf gibi cihaza özel içeriği korumaktır.

## Hedefler

1. **Üst yol ve başlık (seçenek 2):** `← Cihazlara dön` kalkar; üstte `← Envanter` (`/`), hemen altında `Envanter › Cihazlar › {ad}` yolu gelir. Başlık `text-2xl font-bold` kalır, hemen yanında `StatusBadge` durumu gösterir (`ACTIVE` → `green`, `PASSIVE` → `gray`). Tür altyazısı kalkar; ekleyen/onaylayan `ContributorBadge` satırı korunur.
2. **Yerleşim (seçenek 1):** mevcut iki sütunlu düzen korunur. Sol: ayrı görsel kartı, ayrı `Cihaz Bilgileri`, ayrı `Arıza Takibi`. Sağ: `Uyumlu Sarf Malzemeleri`. Eşya detayındaki tek kart düzine geçilmez.
3. **Bilgi kartı (seçenek 4):** 160 px etiketli `<dl>` satırları yerine kompakt iki sütunlu etiket/değer ızgarası (`grid grid-cols-2 gap-…`) gelir. Başlıktaki rozetle aynı durumu tekrar eden `Durum` satırı kaldırılır. `Ad` satırı da kalkar (başlıkta var); `Tür`, `Marka / Model`, `Alan`, `Konum Notu`, `Özellikler`, `Yetenekler` satırları kalır. `Desteklenen Malzemeler` çipleri bu kartın içinde, ızgaranın altında durur.
4. **Arıza Takibi (seçenek 4):** kart başlığında `Açık arıza: n` kırmızı rozeti (yalnızca `n > 0` ise) ve `Arıza ekle →` bağlantısı olur. Bağlantıya tıklayınca eşya detayındaki stok paneli gibi hafif karartma (`bg-black/30`) üzerinde ortalanmış küçük bir panel açılır; panelde başlık, açıklama, durum seçimi, gönder düğmesi ve `Kapat` bulunur. Mevcut arıza satırları `rounded-lg border border-gray-200 bg-gray-50 p-3` yumuşak kutulara döner; durum düz metin yerine `StatusBadge` olur (`OPEN` → `red`, `IN_PROGRESS` → `yellow`, `RESOLVED` → `green`). Admin'in `updateDeviceIssueStatusAction` / `deleteDeviceIssueAction` formları olduğu gibi kalır.
5. **Uyumlu sarf ve boş durumlar (seçenek 3):** sağ sütundaki her sarf yumuşak kutu olur; `Stok: n` yerine `StatusBadge` benzeri bir rozet gösterilir (`n <= 0` → `Stok yok` kırmızı, `1–4` → `Stok n · az` kırmızı, `>= 5` → `Stok n` yeşil), renk kutusu korunur. Görsel yok, arıza yok ve sarf yok için aynı kesikli kutu dili kullanılır: `rounded-lg border border-dashed border-gray-300 bg-gray-50 p-4 text-sm text-gray-500`; metinler sırasıyla `Görsel eklenmemiş`, `Kayıtlı arıza yok.`, `Uyumlu sarf yok.`.

## Hedef dışı

- `/items/[id]`, `/consumables/[id]`, `/requests`, `/admin/*`, `/student-profile`, `/` ve liste sayfaları değişmez.
- Veritabanı şeması, migration, `prisma/dev.db`, servisler, action imzaları ve yetki kuralları değişmez; yeni paket kurulmaz.
- `globals.css`, genel tema, ortak `FormCard` / `RoleBadge` bileşeni ve `StatusBadge` bileşeni değişmez.
- `NeredeO_v1` ve `LOGO/` salt referanstır; `.env` değerleri yazılmaz, ekrana basılmaz; gerçek `public/uploads` dosyalarına dokunulmaz.
- Kök `mangala-oyunu.jpg` kullanıcının ilgisiz dosyasıdır; eklenmez ve silinmez.

## Kısıtlar

- Yeni/ değişen her `.ts`/`.tsx` dosyası üstte kısa `// Sade:` ve `// Teknik:` notu taşır; `@ts-ignore`, `any` ve gereksiz import yok.
- Mevcut kalıplar korunur: `rounded-lg border bg-white`, `text-sm text-gray-600`, `ContributorBadge`, `StatusBadge` tonları, `uploadUrl()` ile basePath'e uyarlanan görsel yolu.
- `StatusBadge` ton eşlemesi sayfa içinde küçük bir yerel yardımcıyla yapılır; yeni domain eşleme tablosu veya servis eklenmez. Etiket metinleri `PRINTER_OPERATIONAL_LABELS` ve `ISSUE_STATUS_LABELS` üzerinden `getLabel(...)` ile alınır.
- Arıza paneli için yeni bir istemci bileşeni gerekir; bu, `EmptyStateLottie` ve `StockUpdatePanel` sonrasında üçüncü istemci bileşeni istisnasıdır. Panelin aç/kapat durumu istemcide tutulur; submit yine sayfada seçilmiş olan `createDeviceIssueAction.bind(null, device.id)` veya `proposeIssueAction.bind(null, device.id)` action'ına gider. Kullanıcı rolüne göre bağlantı ve düğme metni: `isProposalActor(actor)` ise `Arıza Bildir` / `Arıza Bildir →`, aksi hâlde `Arıza Ekle` / `Arıza Ekle →`.
- `getDevice` + `getActor` paralel çağrısı, `params`/`searchParams` Promise okuması, `decisionMessage` mesaj bloğu ve geçersiz id için `notFound()` korunur.
- Doğrulama: `npm test`, `npx tsc --noEmit --incremental false`, `npm run lint`, `npm run build` temiz olmalı; `:3000` sunucusu build öncesi durdurulup sonrasında yeniden açılmalı.

## Yaklaşımlar

- **A — Mevcut sayfada inline Tailwind + arıza paneli için küçük istemci bileşeni (seçildi).** Sunucu bileşeni, veri katmanı ve mevcut bileşenler korunur; yalnızca panelin aç/kapat durumu istemciye taşınır.
- **B — Ortak `detail info` / `detail card` bileşeni çıkar.** Eşya ve cihaz detayında yeniden kullanılabilir ama kullanıcı 2/5'te mevcut iki sütunlu gövdeyi seçti; ortak bileşen bu düzeni zorlar ve ek dosya/test yükü getirir. Seçilmedi.
- **C — Cihaz detayını eşya detayıyla birebir tek-kart düzene taşı.** Kullanıcı 2/5'te bunu reddetti; arıza takibi ve sarf sütunu ayrı kutularda kaldı. Seçilmedi.

## Kararlaştırılan uygulama

### 1. Üst yol ve başlık
- `← Cihazlara dön` kaldırılır; `← Envanter` → `/` ve altında `Envanter / Cihazlar / {ad}` yolu konur. Son parça düz metindir.
- Başlık satırı: ad + `StatusBadge` (ton yerel yardımcıdan). Tür altyazısı kalkar. `ContributorBadge` satırı aynen kalır.
- `success`/`error` mesaj bloğu yolun altında kalır.

### 2. Gövde ve görsel
- `grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]` korunur; sol ve sağ kolon aynı yerleşimde kalır.
- Görsel kartı ve `object-contain` / `max-h-[420px]` sınıfları korunur; boş görsel yeni kesikli kutu diliyle gösterilir.

### 3. Bilgi kartı
- `<dl>` satırları kaldırılır; yerine `grid grid-cols-2 gap-x-4 gap-y-2 text-sm` içinde etiket (`text-xs text-gray-500`) / değer çiftleri konur. Tür satırı burada durur; Ad ve Durum satırı olmaz.
- `Desteklenen Malzemeler` varsa çipler aynı kartın altında, mevcut `MATERIAL_TAG_LABELS` etiketleriyle gösterilir.

### 4. Arıza Takibi ve panel
- Başlıkta `Açık arıza: n` rozeti ve `Arıza ekle →` / `Arıza Bildir →` bağlantısı durur; `n = device.issues.filter(issue => issue.status === "OPEN").length`.
- Her arıza yumuşak kutudur: başlık + `StatusBadge` + tarih, varsa açıklama, admin için altta `Güncelle` / `Sil` formları.
- Yeni `src/components/DeviceIssuePanel.tsx` (istemci): açık/kapalı durumu ve alan değerlerini tutar; `action`, `submitLabel`, `statuses` prop'larını alır. `Kapat` paneli kapatır; gönder action'ı sayfada bağlanmış gelir.
- Arıza yoksa kesikli boş kutu (`Kayıtlı arıza yok.`) gösterilir; panel bağlantısı yine görünür.

### 5. Uyumlu Sarf Malzemeleri
- Sağ sütun başlığı ve açıklama cümlesi korunur; her sarf `rounded-lg border border-gray-200 bg-gray-50 p-3` kutu olur.
- Stok rozeti yukarıdaki eşik kuralıyla gösterilir; renk kutusu ve `/consumables/{id}` bağlantısı korunur.
- Uyumlu sarf yoksa kesikli boş kutu (`Uyumlu sarf yok.`) gösterilir.

### 6. Dosyalar ve testler
- Değişiklik: `src/app/devices/[id]/page.tsx`.
- Yeni: `src/components/DeviceIssuePanel.tsx` ve `src/components/DeviceIssuePanel.test.ts`.
- Yeni: `src/app/devices/[id]/page.test.ts` — sunucu bileşeni doğrudan çağrılıp `JSON.stringify` çıktısı incelenir; servisler/action'lar taklit edilir, panel test çıktısı için basit div'e indirgenir.
- Testler: yol ve rozet, tekrar eden Durum satırının yokluğu, kompakt bilgi ızgarası, `Açık arıza: n` Sayacı, arıza durum rozetleri, sarf stok rozetleri, üç kesikli boş durum ve rol bazlı panel metni.

## Doğrulama

- `npm test` — tüm dosyalar yeşil.
- `npx tsc --noEmit --incremental false` — çıktısız.
- `npm run lint` — 0 hata; mevcut uyarılar dışında yeni uyarı yok.
- `npm run build` — başarılı; `:3000` sunucusu yeniden açılır.
- Canlı kontrol: bir cihaz detayında iki satır yol, yeşil/gri durum rozeti, kompakt bilgi ızgarası, arıza rozetleri, `Arıza ekle →` paneli ve yumuşak sarf kutuları görülür; görsel/arıza/sarf boş durumları aynı kesikli kutudur.

## Onay

Beş parçanın tamamı kullanıcı tarafından, tam sayfa ön izlemeler üzerinden onaylandı. Sıradaki adım: `writing-plans` ile uygulama planı; plan onaylanmadan üretim kodu yazılmayacak.
