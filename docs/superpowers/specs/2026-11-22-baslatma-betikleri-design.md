# Başlatma Betikleri Klasörlemesi — Kısa Tasarım

Tarih: 2026-11-22 · Durum: **onay bekliyor** · Klasör: `NeredeO`

## Niyet / neden

Kök dizindeki dört başlatma/durdurma betiği yer kaplıyor. Bunlar `scripts/` altına taşınacak, Linux portable betikleriyle aynı çatı altında ama ayrı klasörlerde duracak. İçerikler yeni konuma göre düzeltilecek; hem günlük geliştirme hem de Windows dağıtım hedefi (`next start`) için ayrı betikler olacak.

## Hedefler

1. Kök dizinde başlatma betiği kalmasın.
2. Geliştirme betikleri `scripts/dev/`, paket içi portable betikler `scripts/portable/` altında olsun.
3. Her iki mod için Windows ve Linux betiği bulunsun: production (`start-*`) ve geliştirme (`start-dev-*`); durdurma betikleri iki mod için ortak olsun.
4. Betikler taşındıktan sonra doğru dizinde çalışsın: uygulama köküne geçip `node_modules`, `.env`, `prisma/` ve `package.json` dosyalarını orada bulsun.
5. Çalışma zamanı dosyaları (PID, log) da kökü kirletmesin.
6. Paketleme hattı (`scripts/portable/start.sh`, `stop.sh`, `package-linux-portable.sh`) bozulmasın.

## Kapsam dışı

- `README.md`, `README-PORTABLE.md` ve `scripts/package-linux-portable.sh` bu turda aktarılmıyor.
- Next.js uygulama kodu, `.env` değerleri, `dev.db`, `node_modules`, `.next` için değişiklik yok.
- Portable betiklerinin davranışı değişmiyor; yalnızca üst not ekleniyor.
- Windows betikleri bu ortamda (Linux) çalıştırılamayacak; gerçek çalışma doğrulaması Windows'ta yapılacak.

## Kısıtlar

- Her `.bat` dosyasında `REM`, her `.sh` dosyasında `#` ile kısa Sade + Teknik notu olacak.
- `.bat` iletileri ASCII kalacak (Windows konsol kodlaması sorunu olmasın).
- Migration yalnızca `prisma migrate deploy` ile uygulanacak; `migrate dev` ve `dev.db`'ye dokunma yok.
- `NEXT_PUBLIC_BASE_PATH` boş, `NEREDEO_SECURE_COOKIES=0` (düz HTTP LAN).
- Git'e yalnızca onaylı dosyalar girer; `.env` ve çalışma zamanı dosyaları git dışında kalır.

## Yaklaşımlar

1. **Tek `scripts/` klasörü** — dört betik `scripts/` içine, portable üçlü aynı yerde. Dosya sayısı az ama geliştirme ve paket betikleri karışır. Kullanıcı reddetti.
2. **`scripts/dev/` + `scripts/portable/` (seçilen)** — amaç ayrımı net; paketleme betiğinin göreli yolları değişmez. Windows kullanıcısı bir klasör daha derine iner; kabul edildi.
3. **Kökte `launchers/` + `scripts/`** — iki üst düzey klasör olur; kullanıcı reddetti.

Sunucu modu için üç seçenek sunuldu; kullanıcı **ikisini de ekle** kararını verdi: production betikleri `npm run start`, geliştirme betikleri `npm run dev`.

## Dosya düzeni

```
scripts/
  dev/
    start-windows.bat       production
    start-dev-windows.bat   geliştirme
    stop-windows.bat        ortak
    start-linux.sh          production
    start-dev-linux.sh      geliştirme
    stop-linux.sh           ortak
    .run/                   PID + log (git dışı, ilk çalıştırmada oluşur)
  portable/
    start.sh                paket içi, davranış aynı
    stop.sh                 paket içi, davranış aynı
  package-linux-portable.sh  bu turda yok (v1'de referans)
```

## Uygulama kararları (bana ait)

- Betikler önce kendi dizininden uygulama köküne geçer: Windows `cd /d "%~dp0..\.."`, Linux `cd "$(dirname "$0")/../.."`.
- `node_modules` yoksa: `package-lock.json` varsa `npm ci`, yoksa `npm install`.
- Her başlatma betiği `npx prisma migrate deploy` çalıştırır (idempotent); production betiği ayrıca `.next` yoksa `npm run build` yapar.
- PID ve log `scripts/dev/.run/` altına yazılır; `.gitignore` bu dizini kapsar.
- Windows durdurma: başlatmanın yazdığı PID dosyasıyla `taskkill /PID ... /T /F`; PID yoksa eski pencere başlığı yöntemine düşer.
- Linux durdurma: mevcut nazik sonlandırma + 5 saniye sonra `kill -9` davranışı korunur, yol `.run/` olur.
- Portable betikler birebir kopyalanır; yalnızca `# Sade` / `# Teknik` satırları eklenir.

## Doğrulama

- `bash -n` ile yeni `.sh` dosyalarının sözdizimi kontrolü.
- Statik kontrol: her betikte üst not, kök dizine dönüş satırı ve doğru mod komutu (`npm run start` / `npm run dev`) var mı.
- `.gitignore` doğrulaması: `scripts/dev/.run/` git tarafından yok sayılıyor mu.
- Uygulama doğrulaması tekrar: `npm run lint`, `npx tsc --noEmit --incremental false`, `npm test`.
- Windows çalıştırma testi kullanıcı tarafında yapılır; burada taklit edilmez.
