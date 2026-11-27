# NeredeO — Tek Tıkla Linux/Windows Paketleri (Tasarım)

Tarih: 2026-11-28
Durum: Onay bekliyor

## 1. Amaç ve kapsam

Kullanıcı hiçbir komut yazmadan, ek bir şey indirmeden ve kod düzenlemeden uygulamayı çalıştırabilsin:

- Linux: zip'i aç, `BASLAT.sh`'a çift tıkla (veya terminalden çalıştır) → sunucu açılır, tarayıcı açılır.
- Windows: bir kez `KURULUM.bat`'a çift tıkla → masaüstünde **NeredeO** kısayolu oluşur. Sonrasında **tek tık** açar, aynı kısayola **ikinci tık** kapatır.
- 60 dakika boyunca sunucuya **hiçbir HTTP isteği** gelmezse yalnızca NeredeO sunucusu kendini güvenli biçimde kapatır. Bilgisayar kapanmaz, uyku moduna girmez, başka hiçbir şey değişmez. Kısayola basınca tekrar açılır.
- Kurulum adımları `KURULUM.md` içinde son derece detaylı, sıra sıra ve hatsız takip edilebilir olur.

Kapsam dışı: bilgisayarı kapatmak, GitHub'a yüklemek (şimdilik), otomatik güncelleme, HTTPS kurulumu, veritabanına demo verisi koymak.

**C (hibrit) seçeneği saklıdır:** ileride paketlenmiş Node eksik/bozuksa otomatik indirip onaran bir katman eklenecek; bu tasarımda uygulanmaz, yalnızca `KURULUM.md` ve bu dosyada gelecek plan olarak not edilir.

## 2. Onaylanan kararlar

| Karar | Seçim |
|---|---|
| Paketleme yaklaşımı | **A — tamamen paketli, çevrimdışı** (her pakette kendi Node'u) |
| GitHub | Şimdilik yerel `dist/` çıktısı; depo URL'si verildiğinde Releases'a yükleme ayrı adım |
| İlk yönetici şifresi | İlk açılışta rastgele üretilir, `data/admin-password.txt` dosyasına yazılır; repoda/zip'te sabit şifre yok |
| Boşta ölçütü | Herhangi bir HTTP isteği (sayfa, görsel, indirme, `_next` varlıkları dâhil) sayacı sıfırlar |
| Boşta süresi | 60 dakika; `NEREDEO_IDLE_MINUTES` ile değiştirilebilir, `0` kapatır |
| Kapanma biçimi | Nazik: yeni istek kabulünü durdur, açık istekleri bitir, boştaki bağlantıları kapat, çık; asla `kill -9` ile zorla kesme |
| Port | 3000 (1024 üstü → sudo/UAC gerekmez); `PORT` ile değiştirilebilir |
| Bağlama adresi | `0.0.0.0` (LAN erişimi); `BIND_HOST=127.0.0.1` ile yalnızca yerel |
| Node sürümü | `v22.16.0` (nodejs.org'dan sabit sürüm + SHA-256 doğrulaması) |

## 3. Paket yapısı

İki ayrı zip üretilir: `dist/neredeo-linux-x64.zip`, `dist/neredeo-windows-x64.zip` ve `dist/SHA256SUMS.txt`.

```
neredeo-<platform>/
├── BASLAT.sh | BASLAT.bat          # başlat, ilk kurulumu yap, tarayıcıyı aç
├── DURDUR.sh | DURDUR.bat          # nazik durdurma
├── NEREDEO.bat                     # yalnızca Windows: aç/kapat anahtarı
├── KURULUM.bat                     # yalnızca Windows: masaüstü kısayolunu kurar
├── KURULUM.md                      # çok detaylı kurulum (repo köküyle aynı)
├── runtime/node/                   # paketlenmiş Node v22.16.0 (platforma özel)
├── app/
│   ├── idle-server.js              # boşta kapanma sarmalayıcısı
│   ├── server.js                   # Next standalone girişi (olduğu gibi)
│   ├── .next/standalone/...        # sunucu, sunucu chunk'ları, exceljs burada
│   ├── .next/static/...            # tarayıcı varlıkları
│   ├── public/...                  # statik dosyalar
│   ├── node_modules/
│   │   ├── .prisma/client/         # Linux + Windows motorları
│   │   ├── @prisma/client/
│   │   ├── @prisma/engines/
│   │   └── prisma/                 # migrate deploy için CLI (çevrimdışı)
│   └── package.json
├── prisma/
│   ├── schema.prisma
│   └── migrations/                 # 3 mevcut migration
└── data/
    ├── db/template.db              # paketleme anında migration'lar uygulanmış boş DB
    ├── db/app.db                   # ilk başlatmada template.db'den kopyalanır
    ├── admin-password.txt          # ilk başlatmada rastgele üretilir (erişim kısıtlı)
    ├── uploads/
    ├── logs/neredeo.log
    └── run/neredeo.pid
```

`data/` hiçbir zaman başlatma/dururma/kapanma sırasında silinmez; yükseltmede kullanıcı `data/` klasörünü korur.

## 4. İlk açılış ve kimlik bilgileri

1. `app.db` yoksa `template.db` kopyalanır; varsa **asla** üzerine yazılmaz.
2. `migrate deploy` her başlatmada çalıştırılır (idempotent); CLI yoksa ve `app.db` varsa uyarı verilip devam edilir.
3. `admin-password.txt` yoksa paketlenmiş Node ile 16 karakterlik rastgele şifre üretilir; dosyaya yazılır ve erişim kısıtlanır (Linux `chmod 600`, Windows `icacls` ile yalnızca oturum açan kullanıcı).
4. Şifre `ADMIN_PASSWORD` olarak sunucu sürecine verilir. Uygulama ilk başarılı süper yönetici girişinde `Setting.admin_password` değerini hash'leyerek DB'ye yazar; bundan sonra DB değeri üstünlük sağlar.
5. KURULUM.md: giriş yapılır yapılmaz **Ayarlar → Görevli Şifresini Değiştir** ile şifrenin değiştirilmesi ve `admin-password.txt` dosyasının silinmesi istenir.
6. Uygulama kodu (sayfa/servis/şema) bu paketleme için değiştirilmez; tek istisna Prisma `binaryTargets` listesine `windows-x64` eklenmesidir.

## 5. Boşta kapanma mekanizması

`app/idle-server.js`, `server.js` require edilmeden önce çalışır:

- `node:http` ve `node:https` `createServer` çağrılarını sarmalar, oluşturulan sunucuyu yakalar ve her `request` olayında `lastActivity = Date.now()` yapar.
- `setInterval` ile (varsayılan 30 sn) `Date.now() - lastActivity >= 60 dk` kontrol edilir.
- Eşik aşılınca günlüğe `[BILGI] 60 dakika istek yok; NeredeO sunucusu güvenli şekilde kapatılıyor` yazılır, `server.close()` çağrılır, boştaki keep-alive bağlantıları `closeIdleConnections()` ile kapatılır; devam eden istekler tamamlanır, sonra süreç `0` koduyla çıkar.
- `NEREDEO_IDLE_MINUTES=0` ile devre dışı bırakılabilir (test ve özel kullanım için). Kontrol aralığı `NEREDEO_IDLE_CHECK_MS` ile değiştirilebilir.
- Testlerde sahte saat/sahte `http` nesnesi kullanılır: istek sayacı sıfırlama, eşik öncesi kapanmama, eşik sonrası kapanma, devam eden isteğin kesilmemesi, devre dışı mod.

Tarayıcı başlatmada açıldığı için ilk istek sayacı sıfırlar; sekme açık kalsa bile istek gelmediği sürece sunucu kapanır ve kısayol tekrar açar.

## 6. Başlatma / durdurma / Windows kısayolu

**Linux**
- `BASLAT.sh`: mevcut `scripts/portable/start.sh` temel alınır; PID kontrolü, dizinler, şifre üretimi, migration, env (`HOSTNAME=0.0.0.0`, `PORT`, `DATABASE_URL`, `NEREDEO_DATA_DIR`, `NEREDEO_UPLOADS_DIR`, `NEREDEO_SECURE_COOKIES=0`, `ADMIN_PASSWORD`) ve `node app/idle-server.js` arka planda başlatılır; `DISPLAY` varsa `xdg-open` ile tarayıcı açılır; adres ve şifre dosyası yolu ekrana yazılır.
- `DURDUR.sh`: PID doğrulanır, `SIGTERM` gönderilir, en fazla 10 sn beklenir; hâlâ yaşıyorsa son çare `kill -9` (yalnızca elle durdurmada), PID dosyası silinir.

**Windows**
- `BASLAT.bat`: `%~dp0` ile paket kökü, PowerShell ile rastgele şifre, `start /B` ile Node, PID dosyası, `start "" http://localhost:3000`.
- `DURDUR.bat`: PID dosyası + `tasklist` doğrulaması, `taskkill /PID ...` (nazik), 10 sn sonra `/F`, PID silinir.
- `NEREDEO.bat`: kısayolun hedefi. PID dosyası ve süreç/3000 dinleyicisi kontrol edilir; çalışıyorsa `DURDUR.bat`, değilse `BASLAT.bat` çağrılır. Tek kısayol aç/kapat yapar.
- `KURULUM.bat`: PowerShell `WScript.Shell` COM ile masaüstüne `NeredeO` kısayolu oluşturur (kullanıcı dizinine yazdığı için yönetici yetkisi gerekmez), `cmd /c ""<paket>\NEREDEO.bat""` hedefini kurar.
- Port 3000 için UAC gerekmez. Windows Defender ilk LAN erişiminde "Özel ağlara izin ver" diyaloğu çıkarabilir; kullanıcıya KURULUM.md'de bunu onaylaması söylenir; güvenlik duvarı kuralı sessizce değiştirilmez. Linux'ta LAN erişimi engelleniyorsa isteğe bağlı `sudo ufw allow 3000/tcp` komutu belgelenir.

## 7. Paketleme ve doğrulama

`npm run package` → `scripts/package/build.ts`:

1. `prisma generate` (şemada `windows-x64` dâhil), `npm run build`.
2. Node `v22.16.0` Linux tar.xz / Windows zip indirilir, sabit SHA-256 ile doğrulanır, `scripts/package/.cache/` altında saklanır (git tarafından yok sayılır; sonraki paketlemeler çevrimdışı kullanır).
3. Standalone çıktı, `.next/static`, `public`, Prisma CLI/client/engines, şema ve migration'lar kopyalanır; `idle-server.js` ve platform betikleri yerleştirilir.
4. Boş `template.db` geçici bir dizinde `migrate deploy` ile oluşturulur; içinde kullanıcı/şifre/demo verisi olmaz.
5. `python3` `zipfile` ile zip oluşturulur; Linux betiğine çalıştırma izni zip içinde korunur; `SHA256SUMS.txt` yazılır.
6. Doğrulama: zip içi dosya listesi, Node sürümü (`node --version`), Linux paketinde gerçek başlat/durur smoke, kısa `NEREDEO_IDLE_MINUTES` ile otomatik kapanma smoke, `/`, `/login`, `/items`, `/devices` 200, `/admin` 307, XLSX indirme 200, DB oturum sayısı 0, logda kapanma satırı. Windows paketi Linux makinede çalıştırılamadığı için yapı/hash/statik betik kontrolüyle sınırlıdır; bu sınırlama KURULUM.md'de belirtilir.

Ek olarak birim testler: idle guard, başlatma/durdurma betikleri sözleşmesi, paketleme çıktıları ve mevcut 405 test; typecheck, lint, build.

## 8. KURULUM.md içeriği

Repo kökünde ve her paket içinde aynı dosya; bölümler:

1. Paket nedir / neler dahil / offline notu
2. Windows: zip açma, "Unblock" gerekiyorsa, `KURULUM.bat`, masaüstü kısayolu, ilk tık
3. Linux: zip açma, `chmod +x BASLAT.sh` (gerekirse), çift tık / terminal, ilk tık
4. İlk giriş: şifre dosyasını okuma, giriş, şifre değiştirme, dosyayı silme
5. Kullanım: tarayıcı adresi, LAN adresi, ikinci tıkla kapatma, `DURDUR.*`
6. Otomatik kapanma: 60 dk, ne sayılır, nasıl iptal/değiştirilir
7. Port ve güvenlik duvarı: 3000, `PORT`, Windows izin diyaloğu, `ufw`
8. Veri yeri, yedekleme (`data/` klasörünü kopyala), geri yükleme, yükseltme
9. Sorun giderme: port meşgul, şifre unutuldu, dosya kilitli, Prisma hatası, tarayıcı açılmadı, kısayol görünmedi, otomatik kapanma too early
10. Kaldırma: klasörü sil, kısayolu kaldır; verilerin yeri
11. Gelecek plan: C hibrit otomatik onarım

## 9. Değiştirilecek / eklenecek dosyalar (özet)

- `prisma/schema.prisma`: `binaryTargets` → `windows-x64` eklenir.
- `scripts/portable/start.sh`, `stop.sh`: idle wrapper, rastgele şifre, `0.0.0.0` ve yeni env sözleşmesi.
- `scripts/portable/windows/*.bat`: yeni Windows betikleri.
- `scripts/package/build.ts`, `idle-server.js` ve testleri; `package.json` → `package` scripti.
- `.gitignore`: mevcut `dist/` ve `.cache/` kuralları zaten yeterli; değişiklik gerekmez.
- `KURULUM.md`: yeni, çok detaylı.
- `scripts/portable.test.ts`: yeni sözleşmeler.
- `docs/superpowers/plans/2026-11-28-portable-packages.md`: uygulama planı (onay sonrası).

## 10. Riskler ve alınan önlemler

| Risk | Önlem |
|---|---|
| Windows motoru olmadan Prisma çalışmaz | `binaryTargets` + her iki motor pakette |
| Migration/şifre yüzünden ilk açılış bozulur | Boş şemalı `template.db`, idempotent migrate, rastgele şifre dosyası |
| Kapanma veriyi bozar | `server.close()` + açık isteklerin tamamlanması; SQLite journal temiz |
| GitHub'a sabit şifre sızar | Şifre üretimi kullanıcı makinesinde; repoda gizli yok |
| 150+ MB paket repo'yu şişirir | `dist/` gitignored; GitHub sonraya bırakıldı |
| Windows betiği Linux'ta test edilemez | Statik sözleşme + hash; gerçek tık testi Windows kullanıcısında |
| LAN erişimi güvenlik duvarı engeli | Kullanıcıya belgelenmiş tek seferlik izin; sessiz kural değişikliği yok |
