# Onay Paneli + Kayıt Rozeti — Kısa Tasarım

Tarih: 2026-11-23 · Durum: **onaylandı ve uygulandı** · Yeni klasör: `NeredeO`

## Niyet / neden

İki küçük kullanılabilirlik sorunu var:

1. `/admin` eşya yönetiminde `n kayıt` rozeti başlıkla `+ Yeni Eşya` düğmesi arasında, ortaya kayıyor. Kullanıcı rozetin “Eşya Yönetimi” yazısının yanında sabit durmasını istiyor.
2. Görevli öğrenci (`USER`) giriş yaptığında üst menüde `Onaya Gönder · Eşya / Cihaz / Sarf` diye üç ayrı bağlantı, `/admin` menüsünde de aynı işleri yapan bir “Onaya Gönder” sekmesi var. Kullanıcı bunların yerine yönetim paneli görünümünde tek bir **Onay Paneli** istiyor.

Telefondan erişim ayrıca doğrulandı: geliştirme sunucusu tüm arayüzlere açık (`*:3000`), Wi‑Fi IP `192.168.1.70`, aynı ağdaki telefondan `http://192.168.1.70:3000` çalışıyor. Bu bir yapılandırma değişikliği gerektirmiyor; tasarım kapsamı dışında.

## Seçimler (kullanıcı onayı)

| Karar | Seçim |
| --- | --- |
| Panel yeri | Yeni, bağımsız sayfa: `/onay-paneli`; üst menüde tek bağlantı. |
| Panel içeriği | Üç öneri kartı + kendi taleplerinin durum özeti (bekleyen/onaylanan/reddedilen) + `Taleplerim` bağlantısı. |
| Eski bağlantılar | Üst menüdeki üç öneri bağlantısı ve `/admin` içindeki `Onaya Gönder` sekmesi kaldırılır. |
| Yaklaşım | A — Panel `/admin` alanının dışında; rota kapıları ve izinler karışmaz. |

## Kararlaştırılan uygulama

### 1. Kayıt rozeti (`src/app/admin/(protected)/page.tsx`)

- Başlık bloğu şu an üç eşit çocuklu `flex justify-between` olduğu için rozet ortada kalıyor.
- Rozet, `Eşya Yönetimi` başlığını ve açıklamayı içeren `<div>`'in içine, `h1` ile aynı satırda (`flex items-center gap-3`) taşınır. `+ Yeni Eşya` düğmesi tek başına sağda kalır.
- Rozetin metni (`${rows.length} kayıt`) ve görünümü (mavi zeminli hap + yeşil nokta) değişmez; pano şeridi de genel toplamları göstermeye devam eder.

### 2. Onay Paneli (`src/app/onay-paneli/page.tsx` — yeni)

- Sunucu bileşeni. `getActor()` + `isProposalActor()` kapısı: oturum yoksa `/login`, öğrenci değilse `/admin` yönlendirmesi. `/admin/(protected)` kapısı kullanılmaz.
- Başlık: `Onay Paneli` + kısa açıklama (“Yeni öneri gönderin, taleplerinizi takip edin.”). Kart görünümü mevcut ortak tasarım dilinde: `rounded-lg border bg-white`, mavi vurgu, küçük üst etiket.
- Üç öneri kartı: `Eşya`, `Cihaz`, `Sarf Malzeme`; bağlantılar sırasıyla mevcut `/admin/items/new`, `/admin/devices/new`, `/admin/consumables/new` formlarına. Formların ve action'ların kendileri değişmez; `submitLabel` öğrenci için hâlâ “Onaya Gönder” döner.
- Talep özeti: `listMyRequests(actor.id)` sonucundan `PENDING`, `APPROVED`, `REJECTED` sayıları; etiket ve tonlar `statusPresentation()` (`requestSummary.ts`) ile tutarlı olur. `CANCELLED` özet kutularına girmez. Talep yoksa kısa bilgi metni + `Taleplerim` bağlantısı gösterilir.
- En altta `Taleplerim →` bağlantısı. `/requests` sayfasının kendisi, filtreleri ve rota kapıları değişmez.
- Yeni paket, yeni Lottie, şema/migration veya `.env` değişikliği yok.

### 3. Üst genel menü (`src/app/layout.tsx`)

- Satır 38–44'teki üç `Onaya Gönder · …` bağlantısı kaldırılır; yerine tek `{proposing && <Link href="/onay-paneli">Onay Paneli</Link>}` konur.
- `Taleplerim` ve `Öğrenci Bilgilerim` bağlantıları, yönetici `Yönetim Paneli` ve bekleyen talep sayısı olduğu gibi kalır. `proposing` değişkeni korunur.

### 4. Yönetim menüsü (`src/app/admin/layout.tsx`)

- `isProposalActor` importu ve yalnızca `USER` için üretilen `Onaya Gönder` grubu kaldırılır; `groups` dizisi yönetici gruplarından oluşur.
- Öğrenci öneri formlarını `/admin` dışındaki bu kabuk altında açmaya devam eder; grup kalmadığı için boş menü çıkmaması adına `<AdminNavTabs>` yalnızca `groups.length > 0` ise render edilir.
- `AdminNavTabs` bileşeni, `adminNav.ts` ve `resolveActiveKey` mantığı değişmez.

### 5. Testler (TDD: önce kırmızı, sonra yeşil)

- `src/test/roleNavigation.test.ts`: üst menüde `href="/onay-paneli"` ve `Onay Paneli` zorunlu; `Onaya Gönder ·` / `/admin/items/new` bağlantıları artık olmamalı; admin layout'da `Onaya Gönder` grubu bulunmamalı.
- Yeni `src/app/onay-paneli/page.test.ts`: rol kapısı (`/login`, `/admin`), üç kartın doğru formlara gitmesi, üç durum sayısının doğru üretilmesi, talep yoksa bilgi metni.
- `src/app/admin/(protected)/page.test.ts`: rozetin `Eşya Yönetimi` başlığıyla aynı kapta olduğunu doğrulayan küçük eklenti; mevcut filtre/kart testleri korunur.
- `react19FormProps.test.ts` ve diğer action testleri kapsamı korunur.

## Hedef dışı

- Rol tanımları, izin kümeleri, `assertAdminAccess`, `/requests`, `/admin/(protected)` kapısı ve tüm rota kapıları.
- Öneri formları, server action'lar, servis imzaları, veritabanı şeması, migration, `dev.db`.
- `NeredeO_v1`, `LOGO/`, `.env`, `public/uploads`, kökteki `mangala-oyunu.jpg` dokunulmaz.
- Geliştirme sunucusunun bağlama adresi veya telefon erişim ayarları (zaten çalışıyor).

## Kısıtlar ve doğrulama

- Her `.ts`/`.tsx` dosyasında kısa `// Sade:` + `// Teknik:` notu; `@ts-ignore`, `any`, gereksiz import yok.
- Koda başlamadan önce ilgili Next.js rehberi `node_modules/next/dist/docs/` altında okunur (AGENTS.md kuralı).
- `NEXT_PUBLIC_BASE_PATH` boş kalır; `.env` değerleri yazılmaz/ekrana basılmaz.
- Doğrulama: `npm test`, `npx tsc --noEmit --incremental false`, `npm run lint`, `npm run build`; build öncesi 3000'deki sunucu durdurulur, sonrasında `scripts/dev/start-dev-linux.sh` ile geri açılır. Rol bazlı canlı smoke: `USER` ile `/onay-paneli` 200 ve üç kart, `/admin` 307→`/requests`, üst menüde tek “Onay Paneli”; `SUPER_ADMIN` ile `/admin` 200 ve rozet başlığın yanında.

## Onay

Kullanıcı üç kapsam sorusunu `Yeni sayfa /onay-paneli`, `Üç kart + talep özeti`, `İkisi de kaldırılsın` şeklinde yanıtladı; uygulama yaklaşımı olarak **A**'yı seçti. Tasarım notu onayı sonrası sıradaki adım `writing-plans`.

## Ek karar — Filtrele başlığındaki son üçgen (2026-11-23)

Kullanıcı, `Filtrele ▾` başlığında iki üçgen birden göründüğünü bildirdi: `<details>` öğesinin tarayıcı öntanımlı **baştaki** işareti korunacak, kelimenin **sonundaki** yazı karakteri `▾` kaldırılacak. Kapsamı dört sayfa olarak seçti: `/`, `/items`, `/devices`, `/admin`. `<details>/<summary>` yapısı, panel içeriği ve davranışı değişmez; yalnızca `<summary>` metni `Filtrele ▾` → `Filtrele` olur. Bu iş planın 4. görevi olarak son doğrulamadan önce yapılır; önceki tasarım notlarındaki `Filtrele ▾` metinleri o tarihte alınmış kararların kaydıdır, geriye dönük değiştirilmez.

## Doğrulama ve smoke kaydı — 2026-11-23 (Task 5)

- `npm test`: **50 dosya / 360 test PASS**.
- `npx tsc --noEmit --incremental false`: **temiz**.
- `npm run lint`: **0 hata / 12 uyarı** (mevcut kabul edilen).
- `npm run build`: **PASS** (`✓ Generating static pages using 15 workers (22/22)`, `/onay-paneli` route üretildi).
- Build bloğu, task worktree'inde `node_modules` symlink'i nedeniyle geçmişti; controller gerçek kopya (`cp -a`) yaptı, build yeniden **PASS** oldu.
- Smoke (dev server): kimliksiz `/onay-paneli` → **307 → `/login`**; USER `/onay-paneli` → **200** (`Onay Paneli`, üç kart href, `Bekliyor`/`Onaylandı`/`Reddedildi`, `Bekleyen` yok, tek menü linki); USER `/admin` → **307 → `/requests`**; SUPER_ADMIN `/admin` → **200** (rozet `Eşya Yönetimi` başlık+badge aynı satırda, `Filtrele` var / `Filtrele ▾` yok); SA aynı `Filtrele` kontrolü `/`, `/items`, `/devices` → geçti.
