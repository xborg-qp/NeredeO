# Eşya Görseli Temizliği — Kısa Tasarım

Tarih: 2026-11-22 · Durum: onaylı (kullanıcı: "düzeltelim")

## Niyet / neden

Bir eşyanın görseli değiştirildiğinde veya "Mevcut fotoğrafı kaldır" denildiğinde, eski dosya `public/uploads` klasöründe kalıyordu. Cihaz ve sarf modellerinde aynı sorun zaten çözülmüş; eşya tarafı eksik kalmış.

## Hedefler

- `item.service.ts` içindeki `updateItem()`, eski görsel yolu yeni yoldan farklıysa `deleteUploadFile()` çağırsın.
- Kural cihaz ve sarfla **aynı** olsun: `if (existing.imagePath && existing.imagePath !== nextImagePath) await deleteUploadFile(existing.imagePath);`
- Silme, güncelleme başarılı olduktan sonra yapılsın; güvenli yol kontrolü `upload.ts` içinde zaten var.

## Hedef dışı

- Eski `dev.db`, eski `public/uploads` dosyaları ve diğer kalıntılar **hiç kopyalanmayacak**.
- Yeni bir silme altyapısı, periyodik temizlik işi veya veritabanı değişikliği yok.
- Görsel yükleme/içe aktarım akışına dokunulmaz.

## Kısıtlar

- Dosya dosyaya ilerleme; her `.ts` dosyasının üstünde kısa `//` notu.
- `upload.ts` → `deleteUploadFile()` yalnızca güvenli `/uploads/...` yollarını siler; ENOENT (dosya yok) hatası sessizce geçilir.
- Semptom gizleme yok: `@ts-ignore`, `any`, import silme kullanılmaz.

## Yaklaşımlar

- **A — Eksik kontrolü ekle (seçildi):** cihaz/sarf ile aynı tek satır. En küçük, en düşük riskli, mevcut davranışla tutarlı.
- **B — Ortak "görsel değişimini yönet" yardımcısı çıkar:** üç servisi yeniden yazmayı ister; tek eksik yer varken gereksiz.
- **C — Zamanlı/setron temizlik:** boşa düşmüş dosyaları tarayıp siler; ek iş ve yan etki riski, ayrıca biz eski dosyaları zaten kopyalamıyoruz.

## Doğrulama

- Vitest: `updateItem` görsel değiştirince eski dosyayı siler; aynı yol kalınca silmez; `removeImage: true` ise siler.
- `npx tsc --noEmit --incremental false` → çıktı yok.
