# Envanter Excel dışa aktarma — kısa tasarım

**Tarih:** 28 Kasım 2026
**Durum:** Tasarım önerisi — onay bekliyor (kullanıcı C yaklaşımını "tek buton + ayrı sayfa" değişikliğiyle seçti)

## Niyet ve neden

Süper admin, envanteri (eşya, cihaz, sarf malzemesi) görselleriyle birlikte Excel dosyasına aktarmak istiyor. Kullanıcı arayüzde form/girdi alanı istemiyor: `/admin` sayfasında **tek bir buton** olacak, buton bir seçim sayfasına götürecek, indirme oradan tek tıkla yapılacak. Bu özellik, son aşama paketleme işinden önce yapılacak.

Kök dizindeki `PROGEB_Atolye_Envanter_Takip_2026_2027.xlsx` yalnızca **görsel stil referansı**dır; kullanıcı açıkça "bu sadece örnek, biz yine yapacağımız gibi yapalım" dedi. Sayfa yapısı (tür bazlı sayfalar) örnekten kopyalanmayacak; yalnızca renk, başlık bandı ve tablo biçimi alınacak.

## Hedefler

- Yalnızca `SUPER_ADMIN` butonu görebilir ve dışa aktarma sayfasına/faylına erişebilir; `ADMIN` ve `USER` yönlendirilir.
- `/admin` (Eşya Yönetimi) sayfasında tek buton: **Excel'e Aktar**.
- Buton `/admin/export` sayfasını açar; burada dört seçenek vardır: **Tüm envanter**, **Eşyalar**, **Cihazlar**, **Sarf Malzemeler**. Seçenekler serbest metin girişi değil, hazır bağlantılardır.
- Seçilen kapsam, görseller **hücre içinde gömülü** olarak `.xlsx` dosyası indirir. Eksik/güvenli olmayan görsel yolu boş hücre bırakır; hata vermez.
- **Her seçenekte sayfalar alan adlarına göre ayrılır** (kullanıcı kararı): `Tümü` seçiminde her alan sayfasında o alana ait eşya + cihaz + sarf kayıtları; tür seçimlerinde yalnızca o türe ait kayıtlar yine alan sayfalarında toplanır. Alanı olmayan kayıtlar `Alan Belirtilmemiş` sayfasına gider. Kaydı olmayan alanlar için boş sayfa açılmaz.
- Dağıtımdaki taşınabilir pakette de çalışır: görseller `NEREDEO_UPLOADS_DIR` ile çözümlenir.

## Kapsam dışı

- Şema, migration, mevcut sayfaların düzeni, filtreler, sayfalama ve RBAC kuralları değişmez.
- Excel dosyasını açıp düzenleme, içe aktarma (import), toplu güncelleme yok.
- Görsel yeniden boyutlandırma/kırpma yok; hücre içinde sabit küçük önizleme (48×48 px) kullanılır.
- Paketleme, README ve kalıcı yedek işleri bu özellik tamamlandıktan sonraya ertelenir.

## Kısıtlar ve kararlar

- Görsel gömme için `exceljs` bağımlılığı eklenir (MIT, sunucu tarafı). Mevcut kütüphanelerden hiçbiri XLSX'e görsel gömemiyor; elle OOXML yazmak kırılgan, CSV + klasör ise istenen sonuç değil. Son kullanıcı ek indirme yapmaz; bağımlılık pakete dahil edilir.
- İndirme, istemci tarafı `Blob` yerine sunucu `route handler` ile yapılır: `GET /admin/export/download?kind=all|items|devices|consumables` → `Content-Disposition: attachment`. Böylece butonlar düz bağlantıdır, ek JS gerekmez.
- Yetki kontrolü hem sayfada hem route handler'da yapılır; route handler layout'a tabi olmadığı için kendi kapısını kendisi kurar.
- DB'deki görsel yolu `/uploads/<dosya>` biçimindedir; yalnızca `basename` alınır ve `getUploadsDir()` altında aranır. `..` veya mutlak yol içeren değerler atlanır.
- Dosya adı: `neredeo-envanter-<YYYY-MM-DD>.xlsx`; tür seçilirse `neredeo-envanter-<tür>-<tarih>.xlsx`.
- "Kısmı seçme" işi butonlarla halledilir; arayüzde metin kutusu/select yok (kullanıcının açık isteği).
- Stil referansı (örnek dosyadan, kullanıcı onayıyla): lacivert `#17324F` başlık bandı ve tablo başlığı, teal `#087E8B` vurgu, açık mavi `#EAF3F6` ikinci satır, beyaz kalın 17px ana başlık, 5. satırda tablo başlıkları, sabit kolon genişlikleri. Sayfa sayısı/sütun isimleri örnekten alınmaz; örnek dosya ürüne kopyalanmaz (repo'ya eklenmesi ayrı kullanıcı kararı).

## Yaklaşımlar

1. **A — Tek "Tümünü dışa aktar" butonu:** alan bazlı tek dosya. En az iş, ama "isteğe bağlı kısım" kullanıcıya kalır.
2. **B — Mevcut filtreleri kullanan buton:** ekrandaki alt küme aktarılır. Bedeli: filtre girdileri zaten var olsa da buton yine girdiye bağlı olur; cihaz/sarf filtresi yok.
3. **C — Dört hazır seçenekli ayrı sayfa (seçilen, kullanıcı değişikliğiyle):** arayüzde tek buton; seçim sayfasında dört bağlantı; her biri ilgili kapsamı indirir. "Input yok" kuralını korur, kapsam seçimini de sağlar. Bedeli: bir sayfa + bir route handler daha.

## Tasarım ayrıntısı

### Arayüz

- `src/app/admin/(protected)/page.tsx`: başlıktaki `+ Yeni Eşya` butonunun yanına, yalnızca `can(actor, "super:manage")` ise `Excel'e Aktar` bağlantısı eklenir. Diğer rollere buton gösterilmez.
- `src/app/admin/export/page.tsx`: `getActor()` + `can(actor, "super:manage")` kapısı; dört kart/bağlantı ve kısa açıklama ("Görseller dosyanın içine gömülür"). Yetkisiz `redirect("/admin")`.
- `src/app/admin/export/download/route.ts`: `kind` parametresini doğrular; yetki kontrolü; workbook üretimi; `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` yanıtı. Geçersiz `kind` → 400; yetkisiz → 307/303 yönlendirme.

### Veri ve dosya üretimi

- `src/services/export.service.ts`: `listItems`, `listDevices`, `listConsumables` (ve gerekirse alan/durum adları) çağrılır; her kayıt için satır ve gömülü görsel üretilir.
- Ortak sütunlar: `ID`, `Ad`, `Tür` (Eşya/Cihaz/Sarf), `Marka/Model`, `Alan`, `Durum`, `Stok`, `Ekleyen`, `Görsel`, `Oluşturulma`. Sayfa zaten alan adına göre ayrıldığı için `Alan` sütunu yine de tutarlılık için yazılır.
- Görsel okuma: `getUploadsDir()` + sanitize edilmiş dosya adı; dosya yoksa hücre boş kalır, satır yine yazılır.
- Sayfa adları DB'deki `Area.name` değerleridir (Excel 31 karakter sınırına kırpılır, yasaklı karakterler temizlenir, çakışma olursa numara eklenir). Sayfa sırası alan adına göre sıralıdır.
- `Tümü`: her alan sayfası üç türün kayıtlarını içerir; satırlarda `Tür` sütunu hangi kaynağa ait olduğunu belirtir. `Eşyalar` / `Cihazlar` / `Sarf`: aynı alan sayfaları, yalnızca ilgili türün satırlarıyla.
- Her sayfada örnekteki görsel dil uygulanır: birleştirilmiş başlık bandı, alt başlık, 5. satırda kalın başlıklar, donmuş başlık satırı, lacivert/teal renkler ve makul kolon genişlikleri. Örnekteki "GENEL ÖZET + 10 atölye sayfası" şablonu **kopyalanmaz**; sayfalar verideki alanlardan üretilir.
- Hiç kayıt yoksa tek bir `Envanter` sayfası açılır ve yalnızca başlıklar yazılır; indirilen dosya geçerli bir XLSX olur.

### Doğrulama

1. Önce kırmızı test: export servisi ve yetki/kapsam testleri yazılır, uygulama yokken çalıştırılır.
2. `exceljs` kurulur; servis, sayfa, route ve buton eklenir.
3. `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` geçer.
4. Canlı smoke: süper admin girişi yapılır; `/admin` HTML'inde tek buton, `/admin/export` dört seçenek, her `kind` için indirilen dosyanın ZIP imzası ve içindeki görsel doğrulanır; ADMIN/USER erişimi reddedilir. Smoke sonrası oluşan oturum silinir, DB temiz bırakılır.

## Onay

Bu belge onaylanmadan ürün kodu, bağımlılık veya dosya değiştirilmeyecek.
