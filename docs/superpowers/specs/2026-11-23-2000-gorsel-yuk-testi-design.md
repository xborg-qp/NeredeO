# 2000 Görsel Yük Testi — Kısa Tasarım

**Durum: onaylandı**

## Amaç ve neden

Sistemin 2000 görsel yükü altında nasıl davrandığını ölçmek. Elimizdeki tek örnek görselin (`public/uploads/inceleme.jpg`, 1080×1080 JPEG, 67 KB) adı değiştirilerek 2000 kopya üretilecek ve bunlar sisteme farklı yollarla yüklenecek. Kullanıcı amaçları arasında gerçek form yolunun doğrulanması ve hacim altında disk/DB davranışının görülmesi var.

## Hedefler

- `/tmp/opencode/load-test/images/` altında `inceleme-0001.jpg … inceleme-2000.jpg` adlı 2000 kopya (aynı baytlar).
- ~60 yüklemeyi gerçek HTTP form yoluyla yapmak: çalışan sunucuya SUPER_ADMIN çereziyle, form HTML’indeki gizli action kimliği üzerinden multipart POST; eşya / cihaz / sarf formlarından ~20’şer istek, eşzamanlılık 5.
- Kalan ~1940 yüklemeyi `/tmp/opencode` altındaki düz Node + `@prisma/client` betiğiyle yapmak: dosyaları upload klasörüne yazmak, eşya/cihaz/sarf/talep karışık kayıtlar oluşturmak, eşzamanlılığı 10 → 50 → 100 kademeli artırmak.
- Ölçümü kaydetmek: toplam süre, yükleme/s, p50–p95 gecikme, hata sayısı, dosya adedi ve toplam MB, DB satır sayısı; yük öncesi/sonrası `/`, `/items`, `/admin` yanıt süreleri (`curl -w`).
- `/tmp/opencode/load-test/cleanup.mjs` ile yalnızca bu testin ürettiği kayıtları ve dosyaları silmek; ölçüm bitince çalıştırmak, kullanıcı isterse veriyi bırakmak.

## Hedef dışı

- Üretim kodu, yeni paket, şema/migration, `.env`, `NEXT_PUBLIC_BASE_PATH` değişiklikleri.
- Tarayıcı otomasyonu (Playwright/Puppeteer kurulmayacak).
- Kök `mangala-oyunu.jpg`, `NeredeO_v1`, `LOGO/`, `public/uploads/inceleme.jpg` değişmez.
- `/requests`, `assertAdminAccess`, rota kapıları ve öneri formları değişmez.

## Kısıtlar ve notlar

- Yükleme servisi gelen dosya adını kullanmaz: imzayı doğrular, diske `zaman-rastgeleBayt.ext` adıyla yazar, kayda `/uploads/...` yolunu koyar. Kopyaların farklı adları veritabanında görünmez; ölçülen şey yük ve yollardır.
- Geçici betikler, kopyalar, ölçüm çıktıları ve temizlik listesi `/tmp/opencode/load-test/` altında kalır; depoya girmez. Repo’ya yalnızca bu tasarım notu gider.
- `.env` değerleri betikler tarafından `process.env`’e atanabilir; değerler ve oturum token’ları stdout’a basılmaz.
- Çalışan 3000 portundaki geliştirme sunucusu kullanılır; test için durdurulmaz.

## Yaklaşımlar ve seçim

1. **Yalnızca gerçek HTTP form yolu:** En gerçekçi ölçüm; action kimlikleri ve yönlendirmeler kırılgan, koşu uzun.
2. **Yalnızca servis/DB seviyesi:** Hızlı ve kontrolü; HTTP/action katmanını hiç ölçmez.
3. **Hibrit (seçildi):** Önce az sayıda gerçek HTTP yüklemesiyle yollar doğrulanır, ardından servis seviyesinde hacim basıncı uygulanır. İki katmanın ikisi de ölçülür.

Kullanıcı 3. yaklaşımı seçti.

## Uygulayıcıya bırakılanlar

- Form HTML’indeki gizli action alanının tam adı/şekli ve multipart POST başlıkları örnek bir istekle doğrulanır; gerekirse yöntem düzeltilir.
- Parti boyutları, eşzamanlılık kademeleri ve zaman aşımları ölçüm amacına göre ayarlanır.
- Temizlik betiği, silinecek kayıt/dosya kimliklerini test sırasında tutar; doğrulama sonrası çalıştırılır.
