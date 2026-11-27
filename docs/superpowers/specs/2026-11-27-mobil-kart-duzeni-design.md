# Mobil kart düzeni — kısa tasarım

**Tarih:** 27 Kasım 2026
**Durum:** Tasarım önerisi — onay bekliyor

## Niyet ve neden

Kullanıcı uygulamayı telefonda açtığında envanter listelerindeki kartlarda yazılar birbirine giriyor. Masaüstü görünümü beğeniliyor ve değiştirilmemeli. Sorun, kart satırındaki sabit 170px görsel kolonu ile aynı satırdaki katkı sahibi rozetinin dar ekranda metne yer bırakmaması.

## Hedefler

- 320px ve üstü tüm telefon genişliklerinde kart metni okunabilir, taşmasız ve çakışmasız olsun.
- Masaüstü/tablet görünümü (640px ve üstü) **birebir aynı** kalsın.
- Üç herkese açık liste (`/`, `/items`, `/devices`) aynı davranışı göstersin.

## Kapsam dışı

- Üst menü, admin tabloları, detay sayfaları ve sayfalama kontrolleri değişmeyecek.
- Yeni paket, şema, `.env` veya rota değişikliği yok.
- Sunucu tarafında cihaz algılama yok; yalnızca CSS kırılma noktası kullanılacak.

## Kısıtlar

- Ekran genişliği eşiği Tailwind `sm` = 640px (benim kararım). Telefonlar dikeyde bu eşiğin altında kalır; 640px üstü cihazlar masaüstü düzenini görür.
- Mevcut testlerin çoğu kaynak metin doğrulaması; yeni test bu alışkanlığa uygun yazılacak.
- Rozet bileşeni (`ContributorBadge`) ortak kullanıldığı için değiştirilmeyecek; kart içinde konumu değişecek.

## Yaklaşımlar

1. **Responsive class değişikliği (seçilen):** Üç sayfadaki kart bloğuna mobil dikey düzen, `sm:` üstünde eski yatay düzen eklenir. Kazanç: küçük diff, düşük risk, masaüstü garantili aynı. Bedel: kart işaretlemesi üç yerde kalır.
2. **Ortak `InventoryCard` bileşeni:** Düzen tek yerde tanımlanır, tekrar biter. Bedel: daha büyük değişiklik ve mevcut kaynak-metin testlerinde güncelleme riski. Bu turda yapılmayacak.
3. **Görseli küçültüp yatay düzeni korumak:** En az değişiklik ama 320px'te metin alanı hâlâ dardır; "her telefona uygun" hedefini karşılamaz.

## Tasarım (seçilen yaklaşımın ayrıntısı)

Üç listede kart gövdesi:

- Dış satır: `flex flex-col gap-3 p-4 sm:flex-row sm:gap-4` — mobilde dikey, 640px+ yatay.
- Görsel bağlantısı: mobilde `w-full`, görsel `h-40 w-full object-cover`; `sm:` üstünde `w-[170px] shrink-0` ve `sm:h-[170px] sm:w-[170px]` — masaüstü piksel değerleri korunur.
- Metin + rozet kabı: mobilde `flex flex-col gap-2`, `sm:` üstünde `flex-row items-start justify-between gap-3` — rozet mobilde kendi satırına iner.
- Uzun kelimeler için metin alanında `min-w-0 break-words`; rozetin kendi `truncate` davranışı korunur.
- Kart alt satırına `gap-2` eklenir; durum rozetleri ile "Detay →" çakışmaz.

Bileşen API'si, veri akışı, filtreler ve sayfalama değişmez.

## Doğrulama

1. Uygulamadan önce üç sayfanın mobil sınıflarını arayan küçük bir test yazılır (başlangıçta kırmızı).
2. Uygulama sonrası `npm test`, `npm run typecheck` ve `npm run lint` çalıştırılır.
3. Gerekirse yerel sunucuyla HTTP üzerinden HTML'de yeni sınıflar doğrulanır.
4. Nihai görsel doğrulama kullanıcının telefonunda yapılır; bu ortamda tarayıcı render'ı yoktur.

## Onay

Bu belge onaylanmadan uygulama koduna dokunulmayacak.
