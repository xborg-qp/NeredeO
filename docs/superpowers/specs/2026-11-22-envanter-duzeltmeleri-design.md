# Envanter düzen düzeltmeleri ve boş durum animasyonu — Kısa tasarım

Tarih: 2026-11-22 · Durum: onay bekliyor · Seçimler: `4, 2, 3, 2, 3`

## Niyet / neden

Ana envanterde filtre çipleri formun altında, “Ekleyen” kartın alt şerbinde; eşya detayında açıklama düz metin. Boş durum animasyonu ise sayfa açıldıktan birkaç saniye sonra görünüyor. Beş nokta da aynı görsel dilde, daha az boşlukla ve anında görünen bir boş durumla çözülecek.

## Kök neden (animasyon)

- `EmptyStateLottie` sunucuda **boş `<div>`** render ediyor.
- Tarayıcı hydration'ı bitirdikten sonra `useEffect` çalışıyor; önce JSON `fetch`, cevap gelince `import("lottie-web")` yapılıyor. İki ağ isteği **sıralı** ve hydration sonrası başlıyor.
- Lottie tam derlemesi ≈300 KB, JSON ≈56 KB; üçüncü adımda SVG ağacı kuruluyor. Bu zincir tamamlanana kadar ekranda hiçbir şey yok.
- Yerel ölçümde dosyalar ≈3 ms'de servis ediliyor; gecikme dosya sunucusunda değil, tarayıcıdaki yükleme/çizim zincirinde.

## Kararlar

| # | Konu | Seçim |
|---|------|-------|
| 1 | Filtre çipleri | `Filtrele ▾` satırının **sağında**, her zaman görünür (kapalıyken de). Formun altındaki ayrı çip satırı kalkar. |
| 2 | Başlık yazısı | Katlanır başlık `Filtrele ▾`; içteki buton `Uygula` (kelime tekrarı olmasın). İçteki `Temizle` bağlantısı kalır. |
| 3 | Kartta “Ekleyen” | Kart gövdesinin **sağ üstünde**, alan/tür satırıyla aynı hizada. Alt şeritte solda durum rozeti, sağda `Detay →` olur; gövdede ayrı rozet kalmaz. |
| 4 | Açıklama (eşya detayı) | Açık gri (`bg-gray-50`) ince çerçeveli kutu; başlık `Açıklama`, metin altında. |
| 5 | Animasyon | JSON koda gömülür + hafif Lottie derlemesi (`lottie_light`, ≈165 KB) + yükleme paralel başlar + **anında görünen hafif yer tutucu**; Lottie hazır olunca yer tutucunun yerini alır. |

## Hedefler

- `src/app/page.tsx`: çipler `form` içindeki başlık satırına taşınır; `details/summary` metni ve buton değişir; kartta `ContributorBadge` sağ üste, `StatusBadge` alt şeride geçer.
- `src/app/items/[id]/page.tsx`: `description` bloku hafif gri kutuya alınır.
- `src/components/EmptyStateLottie.tsx`: JSON statik import edilir; `lottie_light` dinamik import'u modül yüklenirken (`typeof window` korumalı) başlar; `useEffect` yalnızca hazır promise'i bağlar; SSR çıktısı yer tutucu SVG/CSS olur; sökülmede `destroy()` çağrılır.
- `public/animations/bos-durum-animasyonu.json` yeri ve içeriği değişmez; `appPath` yardımcısı artık bu bileşende kullanılmaz (fetch kalktığı için).
- Testler: çip satırı ve kart yerleşimi sayfa testinde; yer tutucu SSR HTML'inde; Lottie bileşeni testi JSON importu ve hafif derleme yolunu doğrular.

## Hedef dışı

- Cihaz/sarf detayları, liste sayfaları, admin ekranları ve veritabanı değişmez.
- Animasyon dosyası yeniden çizilmez, Lottie sürümü yükseltilmez, yeni paket kurulmaz.
- `NeredeO_v1`, `LOGO/`, `.env`, `dev.db` ve `public/uploads` gerçek dosyalarına dokunulmaz.
- Kullanıcı girişi, roller, stok paneli ve ana envanter filtre mantığı aynı kalır.

## Uygulama notu (tasarım onayından sonra)

Bu not onaylanmadan üretim kodu yazılmayacak. Onay sonrası `writing-plans` ile kısa uygulama planı çıkarılacak; plan onayı sonrası uygulama ve doğrulama (`test`, `tsc`, `lint`, `build`, canlı smoke) yapılacak.
