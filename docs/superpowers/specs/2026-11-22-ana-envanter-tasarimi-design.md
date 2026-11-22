# Ana Envanter Ekranı — Kısa Tasarım

Tarih: 2026-11-22 · Durum: **onaylandı** · Yeni klasör: `NeredeO`

## Niyet / neden

Ana envanter sayfası (`/`) işlevsel olsa da başlık, filtreler ve kartlar görsel olarak dağınıktı. Kullanıcı dört parçayı, her biri için dört numaralı seçenekle tarayıcıda inceledi; filtreler için ek turlar ve canlı denemeler yapıldı. Bu not nihai dört kararı ve Lottie kararını kalıcı hâle getirir.

## Hedefler

1. Başlık: `Envanter` solda, kısa açıklama altta, kayıt sayısı sağda mavi rozet (**3 — Sayı rozetli**).
2. Filtreler: arama her zaman açık; tür/alan/durum “Filtreler ▾” panelinde gizli; seçili filtreler çip olarak görünüp tek tıkla kaldırılabilir, “Temizle” hepsini sıfırlar (**8 — Katlanır + seçili filtre çipleri**).
3. Sonuçlar: tablo/liste değil, görseli solda 170 px ile tek satırlık büyük kartlar; ad 20 px, tür ve alan etiketli, alt şeritte katkıda bulunan ve “Detay →” (**4 — Tek satır, büyük kart**). Öncelik: görsel ve metin anlaşılabilirliği.
4. Boş durum: iki ayrı durum. Filtre boşsa “Filtrelerle eşleşen kayıt yok.” + “Filtreleri temizle”; hiç kayıt yoksa “Henüz envanter kaydı yok.” + “İlk kaydı ekle” (**3 — İki ayrı durum**).
5. Animasyon: kullanıcının getirdiği `public/animations/bos-durum-animasyonu.json` boş durumda gösterilir; 170 px, hız `1×`, döngü açık. Başka animasyon yazılmaz.

## Hedef dışı

- Veritabanı şeması, migration, `dev.db` içeriği, servisler veya filtreleme/arama mantığı değişikliği yok.
- Yetki, giriş, çerez ve `lastUsedAt` akışları değişmiyor.
- Diğer ekranlar (`/admin/*`, `/student-profile`) bu turda düzenlenmiyor; `globals.css` ve genel tema değişmiyor.
- Ortak `FormCard` / `EmptyState` bileşeni çıkarılmıyor; önceki turda seçilen **Yaklaşım A** (ilgili dosyada inline Tailwind) korunuyor. Tek istisna, Lottie için zorunlu küçük istemci bileşeni.
- `.env` değerleri yazılmaz/ekrana basılmaz; eski `NeredeO_v1` salt referans, dokunulmaz.

## Kısıtlar

- Mevcut kalıplar korunur: `rounded-lg border bg-white`, `text-sm text-gray-600`, `StatusBadge` / `ContributorBadge` tonları, mavi filtre / yeşil kaydet düğmeleri.
- Sayfa sunucu bileşeni olarak kalır; filtre paneli ve çipler için ek istemci bileşeni gerekmez. `<details>/<summary>` ve `<Link>` yeterlidir.
- `lottie-web` bağımlılığı package.json + package-lock.json'a eklenir; paketin kendi `index.d.ts` tip tanımı kullanılır.
- Ham `fetch` yolu basePath'e tabi olmadığından Lottie dosya yolu `appPath()` ile üretilir; `<Link>` zaten basePath'i kendisi uygular.
- Her `.ts/.tsx` dosyası üstünde kısa Sade + Teknik notu korur; `@ts-ignore`, `any` ve gereksiz import silme yok.
- Doğrulama: `npm test`, `npx tsc --noEmit --incremental false`, `npm run lint` temiz olmalı.

## Yaklaşımlar

- **A — `src/app/page.tsx` içinde inline Tailwind + yalnızca Lottie için istemci bileşeni (seçildi).** En küçük değişiklik; veri katmanı ve mevcut bileşenler korunur.
- **B — Ortak filtre/kart/boş-durum bileşenleri çıkar.** Şu an tek kullanım yeri olduğu için ek dosya ve test yükü getirir. Seçilmedi.
- **C — Tablo veya kompakt liste.** Önceki turda beğenilmedi; okunabilirlik önceliğiyle çelişir. Seçilmedi.
- **D — Animasyonu ben üretmek.** Kullanıcı kendi JSON dosyasını getirdi; gereksiz. Seçilmedi.

## Kararlaştırılan uygulama

### 1. Başlık

- `Envanter` başlığı ve kısa açıklama (“Eşyalar, cihazlar ve sarf malzemeleri.”) aynı satır bloğunda kalır.
- Ayrı `{n} kayıt bulundu.` satırı kaldırılır; sayı başlığın sağında `rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-700` rozetine taşınır.

### 2. Filtre kartı

- Form `rounded-lg border bg-white p-4` kartında kalır; arama alanı her zaman görünür.
- Tür/alan/durum select'leri bir `<details>` içine taşınır; `<summary>` metni “Filtreler ▾” olur. Mevcut “Filtrele” düğmesi panelin içinde kalır (davranış kaybı olmasın). “Temizle” bağlantısı da korunur.
- Seçili `q`, `kind`, `area`, `status` değerleri için çipler üretilir; her çip ilgili parametreyi URL'den çıkaran bir `<Link>`'tir. Parça kaldırınca diğer parametreler korunur. “Temizle” tümünü sıfırlar.
- Çip etiketleri: arama için `Arama: …`, tür için `INVENTORY_KIND_LABELS`, alan için alan adı, durum için mevcut select etiketi.

### 3. Sonuç kartları

- Izgara (`grid sm:grid-cols-2 lg:grid-cols-3`) yerine dikey liste (`space-y-3`) kullanılır.
- Her kayıt tek satırlık kart: solda `w-[170px]` görsel (yoksa “Fotoğraf eklenmedi” alanı), sağda `kind · area`, `text-xl font-bold` ad, `subtitle`, `StatusBadge`.
- Kart altında `border-t` ayırıcı ve şerit: solda `ContributorBadge`, sağda `Detay →` bağlantısı. `ContributorBadge` artık görselin üzerinde mutlak konumlanmaz.
- Tıklanabilirlik ve `href`, görsel yolunun `uploadUrl()` ile basePath'e uyarlanması korunur.

### 4. Boş durum

- `entries.length === 0` ise “hiç kayıt yok” görünümü; değilse filtre sonucu boş görünümü seçilir.
- İki görünüm de aynı Lottie animasyonunu 170 px boyutunda gösterir.
- Filtre boş: “Filtrelerle eşleşen kayıt yok.” + “Arama kelimesini veya seçimleri değiştirin.” + mavi “Filtreleri temizle” bağlantısı (`/`).
- Hiç kayıt yok: “Henüz envanter kaydı yok.” + “İlk kaydı ekleyerek başlayın.” + yeşil “İlk kaydı ekle” bağlantısı (`/admin/items/new`).

### 5. Dosyalar ve testler

- Değişiklik: `src/app/page.tsx`, `package.json`, `package-lock.json`.
- Yeni: `src/components/EmptyStateLottie.tsx`, `src/lib/inventoryFilters.ts`, `src/components/EmptyStateLottie.test.ts`, `src/lib/inventoryFilters.test.ts`, `src/app/page.test.ts`.
- Varlık: `public/animations/bos-durum-animasyonu.json` (kullanıcı dosyası, taşındı).
- Testler sunucu bileşenini doğrudan çağırıp React çıktısını `JSON.stringify` ile inceler; yeni DOM bağımlılığı eklenmez. Servisler taklit edilir.

## Doğrulama

- `npm test` — tüm dosyalar yeşil.
- `npx tsc --noEmit --incremental false` — çıktısız.
- `npm run lint` — 0 hata (mevcut uyarılar dışında yeni uyarı yok).
- `npm run dev` ile `/` sayfasında üç görünüm (sonuç var / filtre boş / hiç kayıt yok), çip kaldırma ve Lottie oynatımı gözle kontrol edilir; `.env` değerleri ekrana basılmaz.

## Onay

Düzen kullanıcı tarafından 5/5 birleşik önizlemede onaylandı. Sıradaki adım: `writing-plans` ile uygulama planı; plan onaylanmadan üretim kodu yazılmayacak.
