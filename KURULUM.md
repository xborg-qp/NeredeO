# NeredeO Kurulum Kılavuzu (Linux ve Windows, tek tıkla)

Bu dosya hem deponun kökünde hem de her iki paketin içinde aynıdır. Paketi açtıktan sonra
`KURULUM.md`'yi paket klasöründe de bulabilirsiniz.

NeredeO; envanter, cihaz, sarf malzemesi ve talep takibi yapan, tarayıcıdan kullanılan bir
uygulamadır. Bu paketler uygulamayı **kurulum gerektirmeden** çalıştırır.

---

## 1. Paket nedir, nelerin dahil, çevrimdışı mı?

İki ayrı dosya vardır; işletim sisteminize uygun olanı indirin/copy edin:

| Dosya | Hedef sistem |
|---|---|
| `neredeo-linux-x64.zip` | Linux x86-64 (Ubuntu, Debian, Fedora vb.) |
| `neredeo-windows-x64.zip` | Windows 10/11 x86-64 |

`SHA256SUMS.txt` iki zip'in SHA-256 özetlerini içerir; dosyaların bozulmadığını doğrulamak
için kullanılır.

Paketin içinde şunlar **hazır gelir**:

- **Node.js v22.16.0** — sisteminize Node kurmanıza gerek yoktur; paket kendi kopyasıyla gelir.
- **Uygulamanın derlenmiş hâli** (`app/`), gerekli tüm kütüphaneler ve Prisma motorları.
- **Boş veritabanı şablonu** (`data/db/template.db`) — içinde demo veri, kullanıcı veya şifre yoktur.
- **Prisma şeması ve migration'lar** (`prisma/`).
- **Başlatma/durdurma betikleri** — Linux'ta `BASLAT.sh` / `DURDUR.sh`; Windows'ta
  `BASLAT.bat`, `DURDUR.bat`, `NEREDEO.bat` ve `KURULUM.bat`.
- Bu kılavuz (`KURULUM.md`).

**İnternet gerekmez.** Paket bir kez açıldıktan sonra hiçbir yerden yazılım indirmez; tüm
bağımlılıklar zip'in içindedir. İlk açılışta yerel olarak rastgele bir yönetici şifresi
üretilir; paketin içinde sabit/kodu gömülü bir şifre **yoktur**.

Paketi çalıştırmak için **yönetici (root / Yönetici) yetkisi gerekmez**: 3000 numaralı port
ayrıcalıklı bir port değildir (1024'den büyüktür).

> **İleri plan (şimdi yok):** Gelecekte paketlenmiş Node bozuksa otomatik indirip onaran
> "hibrit onarım" katmanı eklenebilir. Bu sürümde böyle bir indirme yapılmaz; paket
> bütünlüğünü korumak sizin elinizdedir (bkz. bölüm 10).

---

## 2. Windows: kurulum ve ilk açılış

1. `neredeo-windows-x64.zip` dosyasını bilgisayarınıza kopyalayın. Mümkünse kalıcı bir
   yere açın, örneğin `C:\Kullanicilar\<Adiniz>\NeredeO\`. Geçici klasörlerden çalıştırmayın;
   verileriniz paketin içinde tutulur.
2. Zip'i açın: dosyaya sağ tık → **Tümünü Ayıkla...** → bir klasör seçin → **Ayıkla**.
   - Windows "İndirilen dosyalar" uyarısı gösterirse zip'in Özellikler penceresinde
     **Genel** sekmesindeki **Engelle'yi Kaldır (Unblock)** kutusunu işaretleyip
     **Uygula** → **Tamam** deyin, sonra yeniden ayıklayın. Bu, internetten gelen dosyaları
     Windows'un engellemesini kaldırır; paket kendi başına bu ayarı değiştirmez.
3. Ayıklanan klasöre girin ve **`KURULUM.bat`** dosyasına çift tıklayın.
   - Bir siyah komut penceresi açılıp kapanır; masaüstünüzde **NeredeO** adlı bir kısayol
     oluşur. Yönetici olarak çalıştırmaya gerek yoktur.
   - Kısayol oluşmadıysa bölüm 10'a bakın.
4. Masaüstündeki **NeredeO** kısayoluna **bir kez tıklayın**.
   - İlk tıkta uygulama başlar ve tarayıcı `http://localhost:3000` adresine açılır.
   - Aynı kısayola **ikinci kez tıkladığınızda uygulama kapanır** (bilgisayar kapanmaz).
   - Tek kısayol aç/kapat anahtarıdır; ayrıca `BASLAT.bat` (sadece açar) ve
     `DURDUR.bat` (sadece kapatır) dosyalarını da kullanabilirsiniz.
5. İlk açılışta siyah pencerede şuna benzer bir satır görürsünüz:
   `[BILGI] Ilk yonetici sifresi olusturuldu: data\admin-password.txt`.
   Şifrenizi bölüm 4'te anlatıldığı şekilde alın.

**Güvenlik duvarı:** Uygulama aynı ağdaki cihazlardan da erişilebilir (`0.0.0.0`).
Windows Defender/ Güvenlik Duvarı ilk başlatmada "**Özel ağlara izin ver**" sorusu
çıkarabilir. Yalnızca kendi bilgisayarınızdan kullanacaksanız **İptal** deyebilirsiniz;
telefon/diğer bilgisayarlardan erişmek istiyorsanız **Özel ağlara izin ver**'i onaylayın.
Betikler güvenlik duvarı kuralını sessizce değiştirmez; bu karar sizindir (bkz. bölüm 7).

> Windows paketinin gerçek çift tık / kısayol / `taskkill` davranışı bu paketi hazırlayan
> Linux ortamında çalıştırılamadığı için doğrulanamadı. Zip yapısı, dosya izinleri, SHA-256
> özetleri ve `.bat` betiklerinin statik sözleşmeleri doğrulandı; ilk gerçek tık testini
> Windows'ta siz yapacaksınız. Bir sorun olursa bölüm 10'daki kontrol listesini izleyin.

---

## 3. Linux: kurulum ve ilk açılış

> **Ön koşul:** Sistemde OpenSSL çalışma zamanı kütüphaneleri (`libssl3` / `libcrypto3`)
> bulunmalıdır. Ubuntu, Debian, Fedora, Arch gibi masaüstü dağıtımlarında zaten hazırdır;
> ayrıca bir kurulum gerekmez. Minimal sistemlerde ve bazı konteyner imajlarında eksikse
> veritabanı motoru açılamaz ve sayfalar 500 döner; Debian/Ubuntu'da
> `sudo apt-get install -y libssl3` ile giderilir. Sistemde ayrıca Node kurulu olmasına
> gerek yoktur; paket kendi Node'unu içerir.

1. `neredeo-linux-x64.zip` dosyasını kalıcı bir klasöre kopyalayın, örneğin
   `~/NeredeO/`. `/tmp` gibi geçici dizinler kullanmayın.
2. Zip'i açın:

   ```bash
   mkdir -p ~/NeredeO
   unzip neredeo-linux-x64.zip -d ~/NeredeO
   cd ~/NeredeO
   ```

   Arayüzden açıyorsanız dosya yöneticisinde zip'e sağ tık → **Buraya Ayıkla** seçin.
3. Başlatma betiğine çalıştırma izni verin (zip bunu genellikle zaten korur; komut
   zararsızdır):

   ```bash
   chmod +x BASLAT.sh DURDUR.sh runtime/node/bin/node
   ```

4. Başlatın:

   - **Çift tıklayarak:** Dosya yöneticisinde `BASLAT.sh`'a sağ tık →
     **Program Olarak Çalıştır** / **Yürütülebilir olarak çalıştır**. Bazı masaüstleri
     "Güvenilmeyen uygulama" uyarısı verir; paketi siz açtığınız için devam edin.
   - **Terminalden (daha güvenilir):**

     ```bash
     cd ~/NeredeO
     ./BASLAT.sh
     ```

   İlk tıkta sunucu arka planda başlar, tarayıcı açılır (`xdg-open` varsa) ve ekrana adres
   ile şifre dosyasının yolu yazılır. Aynı betiği tekrar çalıştırmak kapatmaz; "zaten
   çalışıyor" der. Kapatmak için `./DURDUR.sh` kullanın.
5. Durdurmak için:

   ```bash
   cd ~/NeredeO
   ./DURDUR.sh
   ```

   Bu komut önce nazikçe kapanmayı ister, 10 saniye bekler ve yalnızca son çare olarak
   süreci zorla sonlandırır. Bilgisayarı kapatmaz.

---

## 4. İlk giriş, şifre ve şifre değiştirme

1. Paket klasöründe `data/admin-password.txt` dosyasını açın. İçinde **16 karakterlik**
   rastgele bir şifre vardır (örnek: `a3F7kQ2mZ9pL4xRt`). Linux'ta dosya yalnızca sizin
   kullanıcınız tarafından okunur (`chmod 600`); Windows'ta `icacls` ile yalnızca oturum
   açan kullanıcıya okuma/yazma izni verilir.
2. Tarayıcıda `http://localhost:3000/login` adresine gidin → **Ana Yönetici** sekmesini
   seçin → şifreyi **Ana Yönetici Şifresi** alanına yapıştırın → giriş yapın.
   - İlk başarılı girişte uygulama bu şifreyi veritabanında hash'leyerek saklar; bundan
     sonra kaynak `data/admin-password.txt` değil, veritabanıdır.
3. **Giriş yapar yapmaz** şifreyi değiştirin:
   - Sağ üstteki yönetici alanından **Ayarlar** (doğrudan `http://localhost:3000/admin/settings`)
     sayfasına gidin.
   - **Görevli Şifresini Değiştir** bölümünde *Mevcut Şifre*'ye
     `data/admin-password.txt` içindeki şifreyi, *Yeni Şifre* ve *Yeni Şifre (Tekrar)*
     alanlarına en az 8 karakterli yeni bir şifre yazın → **Şifreyi Güncelle**.
4. Değişiklik başarılı mesajını gördüğünüzde `data/admin-password.txt` dosyasını **silin**.
   Artık gerekli değildir; yeni şifreniz veritabanındadır. Dilerseniz yeni şifrenizi
   güvenli bir yere (şifre yöneticisi) not edin.
5. Günlük kullanımda çalışanlar **Erişim Kodu** sekmesinden giriş yapar. Ana yönetici
   şifresi yalnızca yönetici işlemleri içindir; paylaşmayın.

**Şifreyi değiştirmeden dosyayı silerseniz** uygulama bir sonraki açılışta yeni bir rastgele
şifre üretir (dosya yoksa üretir); veritabanındaki hash hâlâ eski şifreyi göstereceği için
karışıklık olabilir. Bu yüzden önce değiştirin, sonra silin.

---

## 5. Günlük kullanım, adresler ve kapatma

| İşlem | Linux | Windows |
|---|---|---|
| Aç | `./BASLAT.sh` veya dosyaya çift tık | **NeredeO** kısayoluna 1. tık |
| Kapat | `./DURDUR.sh` | **Aynı kısayola** 2. tık veya `DURDUR.bat` |
| Yerel adres | `http://localhost:3000` | `http://localhost:3000` |
| Ağ adresi | `http://<bilgisayar-ip>:3000` (örn. `http://192.168.1.70:3000`) | aynı |

Kendi IP'nizi Linux'ta `ip addr`, Windows'ta `ipconfig` ile öğrenebilirsiniz. Ağ adresi
yalnızca aynı Wi-Fi/LAN'a bağlı cihazlarda çalışır ve güvenlik duvarı izni gerektirir
(bölüm 7).

Sunucu çalışırken PID dosyası (`data/run/neredeo.pid`) tutulur. Günlük kayıtları
`data/logs/neredeo.log` içindedir. Tarayıcı sekmesini kapatmak sunucuyu kapatmaz; sunucu
arka planda çalışmaya devam eder.

---

## 6. Otomatik kapanma (boşta kapanma)

- Varsayılan olarak, **60 dakika boyunca uygulamaya hiçbir HTTP isteği gelmezse yalnızca
  NeredeO sunucusu kendini kapatır**. Bilgisayar kapanmaz, uykuya dalmaz, başka programlar
  etkilenmez.
- Sayfa yenileme, görsel/JS/CSS ve `_next` varlıkları, Excel indirme, API çağrısı —
  **herhangi bir HTTP isteği** sayacı sıfırlar. Tarayıcı sekmesi açık kalsa bile istek
  gelmediği sürece sayaç ilerler; sunucu kapanır, kısayolla tekrar açılabilirsiniz.
- Kapanma naziktir: yeni istek kabulü durur, açık istekler tamamlanır, boştaki
  bağlantılar kapatılır ve günlüğe şu satır yazılır:
  `[BILGI] 60 dakika istek yok; NeredeO sunucusu güvenli şekilde kapatılıyor`.
- **Süreyi değiştirmek / kapatmak:** başlatmadan önce ortam değişkeni kullanın.

  Linux (terminalden):

  ```bash
  NEREDEO_IDLE_MINUTES=15 ./BASLAT.sh      # 15 dakika
  NEREDEO_IDLE_MINUTES=0 ./BASLAT.sh       # otomatik kapanmayı tamamen kapatır
  ```

  Windows: paket klasöründe yeni bir `OZEL-BASLAT.bat` oluşturun:

  ```bat
  @echo off
  set "NEREDEO_IDLE_MINUTES=0"
  call "%~dp0NEREDEO.bat"
  ```

  Kısayolun hedefini bu dosyaya çevirmeniz gerekir (kısayola sağ tık →
  **Özellikler → Hedef**). Varsayılanı kullanıyorsanız bir şey yapmanıza gerek yoktur.

- Gelişmiş: kontrol aralığı `NEREDEO_IDLE_CHECK_MS` (varsayılan `30000` ms = 30 saniye)
  ile değiştirilebilir. Değer, kapanmanın ne kadar hassas olacağını belirler; dakika
  sınırını değiştirmez.
- Otomatik kapanmadan sonra `data/run/neredeo.pid` dosyası kalabilir; bu normaldir ve
  zararlı değildir. Bir sonraki açılışta betik eski PID'i fark edip temizler. Elle kapatmada
  (`DURDUR.*` / ikinci tık) PID dosyası hemen silinir.
- "Çok erken kapandı" şikâyeti için bölüm 10'a bakın.

---

## 7. Port 3000 ve güvenlik duvarı

- Varsayılan port **3000**, bağlama adresi **0.0.0.0**'dır (yerel + LAN). Port 1024'ten
  büyük olduğu için `sudo` / "Yönetici olarak çalıştır" gerekmez.
- **Portu değiştirmek** (örneğin 3001):

  Linux: `PORT=3001 ./BASLAT.sh`  
  Windows: bölüm 6'daki `OZEL-BASLAT.bat` içine `set "PORT=3001"` satırı ekleyin ve
  tarayıcıya `http://localhost:3001` yazın.

- **Sadece bu bilgisayardan erişim:** `BIND_HOST=127.0.0.1` ayarlayın (Linux:
  `BIND_HOST=127.0.0.1 ./BASLAT.sh`; Windows: özel betikte `set "BIND_HOST=127.0.0.1"`).
- **Windows:** İlk başlatmada güvenlik duvarı diyaloğu çıkarsa, aynı ağdaki cihazlardan
  erişecekseniz **Özel ağlara izin ver**'i seçin. Diyaloğu kaçırdıysanız:
  Windows **Ayarlar → Güncelleştirme ve güvenlik → Windows Güvenlik → Güvenlik Duvarı →
  Bir uygulamanın güvenlik duvarından geçmesine izin ver** yolundan `node.exe`'ye özel
  ağ izni verin. Betik bu ayarı otomatik yapmaz; izin vermek sizin kararınızdır.
- **Linux (ufw kullanılıyorsa):** LAN erişimi engelleniyorsa bir kez, yönetici yetkisiyle:

  ```bash
  sudo ufw allow 3000/tcp
  sudo ufw status
  ```

  Yalnızca yerel kullanımda bu komutu çalıştırmayın. `firewalld` kullanıyorsanız
  `sudo firewall-cmd --add-port=3000/tcp --permanent && sudo firewall-cmd --reload`.
- HTTPS bu paketin kapsamı dışındadır. İnternete açmayın; yalnızca güvendiğiniz yerel ağda
  kullanın.

---

## 8. Veri nerede, yedekleme, geri yükleme ve yükseltme

**Tüm kullanıcı verileri paketin `data/` klasöründedir:**

```
data/
├── db/
│   ├── template.db          # paketle gelen boş şablon; ASLA DEĞİŞTİRMEYİN
│   └── app.db               # gerçek verileriniz (ilk açılışta şablondan kopyalanır)
├── uploads/                 # yüklenen görseller/dosyalar
├── admin-password.txt       # ilk şifre (değiştirdikten sonra silin)
├── logs/neredeo.log         # günlük
└── run/neredeo.pid          # çalışan sürecin numarası (geçici)
```

- **Yedekleme:** Uygulamayı kapatın (`DURDUR.sh` / kısayolun 2. tıkı / `DURDUR.bat`),
  sonra **tüm `data/` klasörünü** bir yere kopyalayın. `app.db` ve `uploads/` birlikte
  yedeklenmelidir; sadece birini almak yetersizdir. Günlük ve PID dosyalarını dahil
  etmeniz zararlı değildir.
- **Geri yükleme:** Uygulamayı kapatın, yedekteki `data/` klasörünü paket içindeki `data/`
  yerine kopyalayın, sonra yeniden açın. Üzerine yazmadan önce mevcut `data/` klasörünü
  başka bir adla saklayın.
- **Yükseltme:** Yeni zip'i açın, **eski paketin `data/` klasörünü koruyun**; yeni pakete
  kopyalayın (varsa yeni `template.db`'nin üzerine eskisini koymayın — yeni şablon yeni
  şemaya aittir; `app.db` korunur). Uygulama her açılışta migration'ları uygular; içiniz
  rahat olsun diye yükseltmeden önce yedek alın.
- `data/` klasörü başlatma, durdurma veya otomatik kapanma sırasında **asla silinmez**.
- Zip içinde `.env` dosyası yoktur; şifre yalnızca sizin makinenizde üretilir.

---

## 9. Sorun giderme

| Belirti | Kontrol / çözüm |
|---|---|
| "Paketlenmiş Node.js bulunamadı" (`BASLAT.sh`) | Zip'i eksiksiz açtığınızdan emin olun; `runtime/node/bin/node` dosyası var ve çalıştırılabilir olmalı. `chmod +x runtime/node/bin/node BASLAT.sh DURDUR.sh` çalıştırın. SHA-256 doğrulaması yapın (bölüm 1). |
| Windows'ta `node.exe bulunamadı` | `runtime\node\node.exe` var mı? Zip'i "Unblock" yapıp yeniden ayıkladınız mı (bölüm 2)? |
| Port zaten kullanılıyor / sayfa açılmıyor | Başka bir NeredeO veya port 3000 kullanan uygulama olabilir. Linux: `ss -ltnp \| grep 3000`; Windows: `netstat -ano \| findstr :3000`. `DURDUR.*` ile kapatın veya `PORT=3001` kullanın (bölüm 7). |
| Girişte "Ana yönetici şifresi hatalı" | `data/admin-password.txt` dosyasını yeniden okuyun (boşluk kopyalamayın). Şifreyi daha önce değiştirdiyseniz **yeni şifrenizi** kullanın. Dosyayı sildikten sonra şifreyi değiştirmediyseniz veritabanındaki hash eski şifredir; dosyayı silmeden önce değiştirmeliydiniz — bölüm 4'teki sırayı tekrar uygulayın. |
| Şifre dosyası yok | Uygulamayı kapatıp `data/admin-password.txt` dosyasını silin; bir sonraki açılışta yeni rastgele şifre üretilir. Veritabanında zaten bir şifre varsa önce **Ayarlar → Görevli Şifresini Değiştir** ile eşitleyin. |
| "Dosya kilitli" / silinemiyor (Windows) | Uygulama hâlâ çalışıyor olabilir. Kısayola ikinci tıkla kapatın veya `DURDUR.bat`'ı çalıştırın, birkaç saniye bekleyin. Görev Yöneticisi'nde `node.exe` görüyorsanız kapatın. |
| Prisma / `migrate deploy` uyarısı | Pakette şema hazır ve `template.db` migration'lı geldiği için uyarı çoğu durumda zararsızdır; uygulama mevcut DB ile açılır. Yine de kapanmıyorsa `data/logs/neredeo.log` dosyasına bakın. Windows paketinde Prisma CLI yalnızca Linux schema-engine içerir; bu yüzden migrate adımı uyarı verebilir — **ilk açılış şablon DB ile çalışır**. |
| Tarayıcı kendiliğinden açılmadı | Adresi elle yazın: `http://localhost:3000`. Linux'ta `xdg-open` kurulu olmayabilir; Windows'ta kısayol yalnızca varsayılan tarayıcıyı açar. Sunucunun çalıştığını logdan doğrulayın. |
| Windows masaüstünde kısayol görünmedi | Paket klasöründeki `KURULUM.bat`'a yeniden çift tıklayın. Kullanıcı klasörüne yazdığı için yönetici yetkisi gerekmez. Kısayolu elle de oluşturabilirsiniz: hedef `cmd /c ""<paket>\NEREDEO.bat""`, çalışma dizini paket klasörü. |
| Uygulama çok erken kapandı | Son 60 dakikada hiçbir HTTP isteği gelmemiş olabilir. Sekme açık olsa bile istek yoksa sayaç sıfırlanmaz. Süreyi bölüm 6'daki `NEREDEO_IDLE_MINUTES` ile artırın veya `0` yapın. Logda kapanma satırı var mı kontrol edin. |
| İkinci tık kapatmadı | `data\run\neredeo.pid` içindeki numaraya karşılık gelen süreç var mı? El ile `DURDUR.bat` çalıştırın. `NEREDEO.bat` yalnızca paket klasöründen çağrılmalı; kısayolun hedef/çalışma dizinini kontrol edin. |
| Paket bozuk/şüpheli | `sha256sum -c SHA256SUMS.txt` (Linux) veya PowerShell `Get-FileHash` ile zip özetini kontrol edin; uyuşmuyorsa dosyayı yeniden alın. |

Günlük dosyası her şeyin özetidir: `data/logs/neredeo.log`. Windows'ta hata ayrıca
`data/logs/neredeo-error.log` içine yazılabilir.

---

## 10. Kaldırma ve temizlik

1. Uygulamayı kapatın: `./DURDUR.sh` / `DURDUR.bat` / kısayolun ikinci tıkı.
2. **Verilerinizi saklamak istiyorsanız** önce `data/` klasörünü yedekleyin (bölüm 8).
3. Paket klasörünü tümüyle silin. Windows'ta masaüstündeki **NeredeO** kısayolunu da silin.
4. Sistemde başka bir şey kurulmadığı için ek temizlik gerekmez: Node, veritabanı ve
   kütüphaneler yalnızca paket klasörünün içindeydi.
5. Geri dönüş yoktur: `data/` silindiyse veriler geri getirilemez (yedekten
   geri yükleyin).

Bütünlük kontrolü (opsiyonel, paketleri aldığınız klasörde):

```bash
cd <paketlerin-oldugu-klasor>
sha256sum -c SHA256SUMS.txt
```

Windows'ta PowerShell ile:

```powershell
Get-FileHash .\neredeo-windows-x64.zip -Algorithm SHA256
```

Çıkan değeri `SHA256SUMS.txt` içindeki ilgili satırla karşılaştırın.

---

## 11. Geliştirici notları ve gelecek plan

- Paketler `npm run package -- --platform all --out dist` ile üretilir. Paketleme işlemi
  şu an **Linux/macOS ana makinede** desteklenir; Windows ana makinede çalıştıran
  `npm.cmd` çağrısı için kabuk (shell) ayarı gerektiğinden, Windows'tan paket üretimi
  şimdilik desteklenmez. Bu, kullanıcıya verilen hazır paketleri etkilemez.
- Prisma şemasında `"windows-x64"` hedefi korunur; Prisma 5.x bu adı üretim sırasında
  `"windows"` olarak normalleştirir. Kaynak kodu elle `prisma generate` ile
  derlemeye çalışırsanız bu ad farkı nedeniyle hata alabilirsiniz; paket üretimi bunu
  otomatik halleder.
- **Gelecek plan (C — hibrit onarım):** Paketlenmiş Node eksik/bozuksa otomatik olarak
  güvenli bir kaynaktan indirip SHA-256 ile doğrulayarak onaran bir katman eklenebilir.
  Bu sürümde **yoktur**; çevrimdışı çalışma garantisi bu yüzden paket bütünlüğüne bağlıdır.
- Uygulama kaynak kodu bu paketleme için değiştirilmedi; tek istisna Prisma
  `binaryTargets` listesine Windows motorunun eklenmesidir.
