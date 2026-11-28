# NeredeO

Atölye envanter takip uygulaması. Eşya, cihaz ve sarf malzemelerini tek yerde takip eder;
talep ve onay akışı, rol tabanlı yetkilendirme ve Excel dışa aktarma sunar.

> **Kurulum kılavuzu:** [KURULUM.md](KURULUM.md) — çevrimdışı Linux/Windows paketleri, ilk
> giriş, boşta kapanma, LAN/güvenlik duvarı ve sorun giderme adımları.

## Hızlı başlangıç (geliştirme)

Gereksinim: Node.js 20.9 veya üzeri (çevrimdışı paketlerde Node 22.16.0 gömülüdür).

```bash
npm install
cp .env.example .env
# .env dosyasındaki ADMIN_PASSWORD değerini güçlü bir şifreyle değiştirin
npm run dev
```

Uygulama <http://localhost:3000> adresinde açılır. Örnek kayıtlar için `npm run seed`
çalıştırabilirsiniz. `.env` dosyası asla commit edilmez; ilk yönetici şifresi ilk girişte
veritabanında hash'lenerek saklanır.

## Çevrimdışı paketler

```bash
npm run build
npm run package -- --platform all --out dist
```

Çıktı: `dist/neredeo-linux-x64.zip`, `dist/neredeo-windows-x64.zip` ve
`dist/SHA256SUMS.txt`. Paketler Node çalışma zamanı, uygulama ve veritabanı şablonunu
içerir; kurulum sırasında internet gerekmez. `dist/` git tarafından izlenmez — bu repo
yalnızca kaynak kodu içerir. Paketleri açma, ilk giriş ve günlük kullanım için
[KURULUM.md](KURULUM.md) dosyasını izleyin.

- **Linux:** `BASLAT.sh` ile açılır, `DURDUR.sh` ile kapanır.
- **Windows:** `KURULUM.bat` masaüstüne tek kısayol kurar; aynı kısayol ilk tıkta açar,
  ikinci tıkta kapatır.
- **Boşta kapanma:** varsayılan 60 dakika boyunca hiçbir HTTP isteği gelmezse yalnızca
  NeredeO sunucusu kapanır; bilgisayar kapanmaz. `NEREDEO_IDLE_MINUTES=0` ile devre dışı
  bırakılabilir.

## Komutlar

| Komut | Açıklama |
| --- | --- |
| `npm run dev` | Geliştirme sunucusunu başlatır |
| `npm run build` | Üretim derlemesi oluşturur |
| `npm start` | Derlenmiş uygulamayı çalıştırır |
| `npm test` | Testleri çalıştırır (Vitest) |
| `npm run typecheck` | TypeScript kontrolü |
| `npm run lint` | ESLint kontrolü |
| `npm run seed` | Örnek veri yükler |
| `npm run package -- --platform all --out dist` | Çevrimdışı paketleri üretir |

## Yapı

| Dizin | İçerik |
| --- | --- |
| `src/app` | Next.js sayfaları ve sunucu aksiyonları |
| `src/components` | Arayüz bileşenleri |
| `src/services` | İş mantığı, yetkilendirme, dışa aktarma |
| `prisma` | Şema ve migration'lar |
| `scripts/package` | Paketleyici ve boşta kapanma sarmalayıcısı |
| `scripts/portable` | Linux/Windows başlatma betikleri ve kısayol kurulumu |
| `KURULUM.md` | Son kullanıcı kurulum kılavuzu |

## Doğrulama

`npm test`, `npm run typecheck`, `npm run lint` ve `npm run build` birlikte çalıştırılır.
Paketler için zip yapısı, dosya izinleri ve SHA-256 özetleri `scripts/package` testleriyle
doğrulanır; çevrimdışı kurulum akışı gerçek bir paket üzerinden smoke testiyle kontrol
edilmiştir.
