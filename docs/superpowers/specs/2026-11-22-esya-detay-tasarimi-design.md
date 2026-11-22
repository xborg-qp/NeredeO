# Eşya Detayı Sayfası — Kısa Tasarım

Tarih: 2026-11-22 · Durum: **onaylandı** · Yeni klasör: `NeredeO`

## Niyet / neden

Ana envanterden bir eşyaya tıklayınca açılan `/items/[id]` sayfası eski düzendeydi: en üstte “Hızlı Stok Güncelleme” kartı, altında iki sütunlu bilgi kartı; durum düz metin, görsel kırpılıyor, geri dönüş `/items` adresine gidiyordu. Kullanıcı beş parçayı, her biri için numaralı ve çoğu önizlemeli turlarla inceledi. Bu not nihai kararları kalıcı hâle getirir.

## Hedefler

1. **Yerleşim:** mevcut iki sütunlu düzen korunur; üstteki hızlı stok kartı sayfadan kaldırılır (**1 — Şu anki, stoksuz**).
2. **Geri dönüş:** üstte kısa `← Envanter` bağlantısı, hemen altında `Envanter › Eşyalar › Ad` yolu (**4 — İki satır yol**).
3. **Görsel:** geniş görsel alanı korunur; `object-contain` ile fotoğraf kırpılmaz, tamamı görünür; alt yazı eklenmez (**1 — Şu anki geniş**).
4. **Bilgi ve durum:** başlığın yanında `StatusBadge`; ekleyen/onaylayan rozetleri; bilgiler sol etiketli satırlar olarak dizilir (**2 — Rozetli başlık**, varyant **4 — Sol etiketli**). Durum düz metin satırı kaldırılır, rozet yeterlidir.
5. **Stok işlemi:** kart veya düğme yok; bilgi kartının içinde, sol etiketli satırların altında düz mavi `Stok güncelle →` bağlantısı (**4 — Sadece bağlantı**, yer **6 — Kart içi sol alt**). Tıklayınca sayfa kaymaz; hafif karartma üzerinde ortalanmış küçük panel açılır (**3 — Ekran ortası**). Panelde `− / +`, mevcut adet, **Onaya Gönder** / **Güncelle** düğmesi ve **Kapat** olur.

## Hedef dışı

- Cihaz (`/devices/[id]`) ve sarf (`/consumables/[id]`) detay sayfaları bu turda değişmiyor.
- Veritabanı şeması, migration, `dev.db` içeriği, servisler, `adjustStockAction` ve yetki kuralları değişmiyor.
- `globals.css`, genel tema veya ortak `FormCard` / `RoleBadge` bileşeni değişmiyor; önceki turdaki **Yaklaşım A** (ilgili dosyada inline Tailwind) korunuyor.
- Eski `NeredeO_v1` salt referans, dokunulmaz. `.env` değerleri yazılmaz/ekrana basılmaz.
- Kök klasöre kullanıcının koyduğu `mangala-oyunu.jpg` yalnızca tarayıcı önizlemesi için geçici örnektir; git’e eklenmez, istendiğinde silinir.

## Kısıtlar

- Mevcut kalıplar korunur: `rounded-lg border bg-white`, `text-sm text-gray-600`, `ContributorBadge` ve `StatusBadge` tonları.
- Durum etiketi/tonu `getItemStatusPresentation(...)` çıktısından gelir; yeni bir durum eşlemesi yazılmaz.
- Görsel yolu `uploadUrl()` ile basePath’e uyarlanır; `<Link>` zaten basePath’i uygular. Panel sayfa içi anchor kullanmaz; istemci durumuyla açılır/kapanır.
- Mevcut form bölümü kaldırılır; alanlar ortalanmış panelin içine taşınır. Aç/kapat ve `− / +` için küçük bir istemci bileşeni gerekir; Lottie istisnasına benzer ikinci istisnadır. `adjustStockAction.bind(null, "ITEM", item.id)` korunur. USER için `submitLabel(actor, true)` “Onaya Gönder”, onay yetkisi için “Güncelle” üretmeye devam eder.
- Her `.ts/.tsx` dosyası üstündeki kısa Sade + Teknik notu korur; `@ts-ignore`, `any` ve gereksiz import silme yok.
- Doğrulama: `npm test`, `npx tsc --noEmit --incremental false`, `npm run lint`, `npm run build` temiz olmalı.

## Yaklaşımlar

- **A — `src/app/items/[id]/page.tsx` içinde inline Tailwind + panel için küçük istemci bileşeni (seçildi).** Sunucu bileşeni, veri katmanı ve mevcut bileşenler korunur; tek ek istemci bileşeni panelin aç/kapat ve `− / +` durumunu yönetir.
- **B — Ortak “detail info” bileşeni çıkar.** Şu an tek kullanım yeri olduğu için ek dosya/test yükü getirir. Seçilmedi.
- **C — Hızlı stok kartını üstte bırak.** Kullanıcı ilk adımda kaldırılmasını istedi. Seçilmedi.
- **D — Bağlantı aşağıdaki forma kaydırır.** Kullanıcı kaydırma istemedi; yerini ortalanmış panel aldı. Seçilmedi.

## Kararlaştırılan uygulama

### 1. Üst yol

- `← Eşyalara dön` / `/items` bağlantısı kaldırılır.
- Yerine üstte `← Envanter` → `/` bağlantısı, altında `Envanter / Eşyalar / {ad}` yolu konur. `Envanter` `/`'a, `Eşyalar` `/items`'a gider; son parça düz metindir.
- Başarı/hata mesajı varsa mevcut `decisionMessage(...)` bloğu yolun altında kalır.

### 2. Görsel kolon

- Mevcut `img` korunur; sınıf `object-cover` → `object-contain` olur, kırpma kalkar.
- Boş durumdaki “Fotoğraf yok” alanı ve `uploadUrl(item.imagePath)` kullanımı aynı kalır.

### 3. Bilgi kolonu

- Başlık `text-2xl font-bold` kalır; hemen yanında `StatusBadge text={presentation.label} tone={presentation.tone}` gösterilir.
- `ContributorBadge` satırı korunur.
- Düz `<p>` satırları sol etiketli iki kolonlu satırlara çevrilir: `Alan`, `Adet`, `Kategori` (varsa), `Konum detayı` (varsa).
- Eski `Durum:` satırı kaldırılır. `Açıklama` ve `Son güncelleme` blokları korunur.

### 4. Stok bağlantısı ve panel

- Bilgi satırlarının altına, kartın içinde sola yaslı `Stok güncelle →` bağlantısı konur. Sayfa kaydırılmaz.
- Tıklayınca ekran ortasında, hafif karartma (`bg-black/30`) üzerinde küçük bir panel açılır. Panel: “Stok güncelle”, “Mevcut adet: x / y”, `− [1] +`, `submitLabel(actor, true)` düğmesi ve “Kapat” bağlantısı.
- Panel açık/kapalı durumu ve adet farkı istemci bileşeninde tutulur; submit yine `adjustStockAction.bind(null, "ITEM", item.id)` action'ına gider.
- Üstteki hızlı stok kartı tamamen kaldırılır; USER onay akışı bozulmaz.

### 5. Dosyalar ve testler

- Değişiklik: `src/app/items/[id]/page.tsx`.
- Yeni: `src/components/StockUpdatePanel.tsx` (istemci) ve `src/components/StockUpdatePanel.test.ts`.
- Yeni/güncellenen test: `src/app/items/[id]/page.test.ts` (varsa) veya envanter detayını sınayan eşdeğer test dosyası; sunucu bileşeni doğrudan çağrılıp React çıktısı `JSON.stringify` ile incelenir.
- Servisler taklit edilir; panel testinde aç/kapat ve `− / +` davranışı doğrulanır.

## Doğrulama

- `npm test` — tüm dosyalar yeşil.
- `npx tsc --noEmit --incremental false` — çıktısız.
- `npm run lint` — 0 hata (mevcut uyarılar dışında yeni uyarı yok).
- `npm run build` — başarılı.
- Canlı kontrol: bir eşya detayında üst yol, kırpılmayan görsel, durum rozeti, sol etiketli satırlar ve kart içi `Stok güncelle →` görülür; tıklayınca ortalanmış panel açılır, `− / +` çalışır, USER girişinde düğme “Onaya Gönder” olur, Kapat paneli kapatır.

## Onay

Düzenin tamamı kullanıcı tarafından onaylandı. Sıradaki adım: `writing-plans` ile uygulama planı; plan onaylanmadan üretim kodu yazılmayacak.
