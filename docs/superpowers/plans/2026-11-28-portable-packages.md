# NeredeO Portable Packages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Linux ve Windows için kendi Node'u ile çevrimdışı tek tıkla açılan/kapanan NeredeO paketleri ve çok detaylı `KURULUM.md` üretmek.

**Architecture:** Next `standalone` çıktısı, paketlenmiş Node, Prisma CLI/motorları, migration şablon DB ve platform betikleri bir zip'te toplanır. `idle-server.js`, Next `server.js`'i require etmeden önce HTTP isteklerini izler ve 60 dk boşta kalınıca nazikçe kapatır. Windows'ta tek masaüstü kısayolu aç/kapat anahtarıdır. Uygulama kaynak kodu değişmez; tek istisna `binaryTargets` listesine `windows-x64` eklemektir.

**Tech Stack:** Next 16 standalone, Node v22.16.0, Prisma 5.22 (SQLite), Bash, Windows batch + PowerShell COM, Python 3 `zipfile`, Vitest 2.1.

**Spec:** `docs/superpowers/specs/2026-11-28-portable-packages-design.md`

## Global Constraints

- Node sürümü tam olarak `v22.16.0`; SHA-256: linux `f4cb75bb036f0d0eddf6b79d9596df1aaab9ddccd6a20bf489be5abe9467e84e`, win `21c2d9735c80b8f86dab19305aa6a9f6f59bbc808f68de3eef09d5832e3bfbbd`.
- Port `3000`; `PORT` ile değiştirilebilir. Bağlama `0.0.0.0`; `BIND_HOST=127.0.0.1` ile yerel.
- Boşta eşik `NEREDEO_IDLE_MINUTES` varsayılan `60`; kontrol aralığı `NEREDEO_IDLE_CHECK_MS` varsayılan `30000`; `0` dakika kapatmayı devre dışı bırakır. Herhangi bir HTTP isteği sayacı sıfırlar.
- Kapanma nazik olur: `server.close()` → boş bağlantıları kapat → açık istekleri bekle → `process.exit(0)`. Elle durdurmada yalnızca son çare `kill -9` / `taskkill /F`.
- İlk yönetici şifresi kullanıcı makinesinde 16 karakter rastgele üretilir ve `data/admin-password.txt` dosyasına yazılır; pakette/repoda sabit şifre veya `.env` olmaz.
- `data/db/app.db` varsa asla üzerine yazılmaz; yoksa `data/db/template.db`'den kopyalanır. Şablon DB'de kullanıcı/şifre/demo verisi yoktur.
- Betiklerin ilk iki satırı mevcut house style ile `Sade:` / `Teknik:` notlarıdır (`.bat` için `REM Sade:` / `REM Teknik:`).
- `dist/` ve `.cache/` zaten `.gitignore` içindedir; üretilmiş zip ve indirilen Node arşivleri commit edilmez.
- Kök örnek dosyası `PROGEB_Atolye_Envanter_Takip_2026_2027.xlsx` bilinçli untracked; dokunulmaz.
- GitHub bu turda kapsam dışı; remote eklenmez, `gh` kurulmaz.
- Mevcut doğrulama tabanı: 58 test dosyası / 405 test, typecheck 0, lint 0 error / 12 mevcut warning, build 0.

## Review Focus

- **Paket kökü yanlış çözülürse** başlatma/dururma `app/`, `data/`, `runtime/` yollarını bulamaz; test: Task 2 marker tabanlı kök çözümünü ve fake pakette gerçek aç/kapat akışını doğrular.
- **Windows Prisma motoru/CLI eksikse** Windows paketi ilk açılışta çalışmaz; test: Task 4 şemada `windows-x64` ve zip içinde her iki motor + `prisma/build/index.js` dosyalarını doğrular.
- **Boşta kapanma açık isteği keserse veya hiç tetiklenmezse** veri kaybı ya da sürekli açık sunucu olur; test: Task 1 sahte saatle eşik/istek sıfırlama/kesilmemiş istek senaryoları, Task 5 gerçek 1 dakikalık kapanma smoke'u.
- **İlk şifre sabit/sızdırılmış ya da mevcut DB ezilirse** güvenlik ve veri kaybı olur; test: Task 2 iki ayrı pakette üretilen şifrelerin farklılığını ve mevcut `app.db` içeriğinin korunmasını doğrular.
- **Zip'te çalıştırma izni veya `public`/`.next/static` eksikse** sayfalar 404 döner ya da `BASLAT.sh` açılmaz; test: Task 5 zip yapısı + izin kontrolü ve Linux smoke'ta `/`, `/login`, `/items`, `/devices` 200.

---

### Task 1: Boşta kapanma çekirdeği (`idle-guard`)

**Files:**
- Create: `scripts/package/idle-guard.js`
- Create: `scripts/package/idle-guard.test.ts`

**Interfaces:**
- Consumes: yok (bağımsız).
- Produces: `createIdleGuard(options)` → `{ noteActivity(), tick(), dispose(), servers() }`.
  - `options`: `{ http, https, now?: () => number, schedule?: (fn, ms) => unknown, cancel?: (id) => void, idleMs?: number, checkMs?: number, onIdle?: (servers: unknown[]) => void }`.
  - `idleMs = 3600000`, `checkMs = 30000`; `idleMs = 0` kapatmayı devre dışı bırakır.
  - `http.createServer` / `https.createServer` sarılır, her sunucunun `request` olayında `noteActivity()` çağrılır; `tick()` yalnızca eşik aşılınca ve bir kez `onIdle(servers())` çağrır; `dispose()` yamaları ve zamanlayıcıyı geri alır.

- [ ] **Step 1: Write the failing test**

`scripts/package/idle-guard.test.ts` içine (`node:events` `EventEmitter`, Vitest `vi`, sahte `http`/`https` ve kontrol edilebilir saat kullanın):

```ts
it("istek sayacını sıfırlar, eşik dolmadan kapatmaz, dolduktan sonra bir kez kapatır", () => {
  let time = 0;
  const server = new EventEmitter();
  const fakeHttp = { createServer: () => server };
  const closed: unknown[][] = [];
  const guard = createIdleGuard({
    http: fakeHttp, https: { createServer: () => server }, now: () => time,
    idleMs: 60000, checkMs: 1000, onIdle: (servers) => closed.push(servers),
  });
  time = 50000; guard.tick();
  expect(closed).toHaveLength(0);
  server.emit("request");
  time = 100000; guard.tick();
  expect(closed).toHaveLength(0);
  time = 110000; guard.tick(); guard.tick();
  expect(closed).toHaveLength(1);
});

it("idleMs=0 kapatmaz ve dispose yamaları/zamanlayıcıyı geri alır", () => {
  const original = fakeHttp.createServer;
  const onIdle = vi.fn();
  const guard = createIdleGuard({ http: fakeHttp, https: { createServer: () => server }, idleMs: 0, onIdle });
  expect(fakeHttp.createServer).not.toBe(original);
  guard.tick();
  expect(onIdle).not.toHaveBeenCalled();
  guard.dispose();
  expect(fakeHttp.createServer).toBe(original);
});
```

Ek bir test: iki sunucu yakalanıp `onIdle` argümanında `servers()` ile aynı listeyi verir.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run scripts/package/idle-guard.test.ts`
Expected: FAIL — modül/export bulunamıyor veya davranış eksik.

- [ ] **Step 3: Implement `createIdleGuard` in `scripts/package/idle-guard.js`**

CommonJS dosyası; `http`/`https` `createServer` yamaları orijinal fonksiyonu çağırıp dönen sunucuya `request` dinleyicisi ekler. `lastActivity` başlangıçta `now()` değeridir. `tick()` eşik kontrolünü yapar, `closed` bayrağıyla tek seferliliği garanti eder; `dispose()` `cancel` ve orijinal yamaları kullanır.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run scripts/package/idle-guard.test.ts`
Expected: PASS (3 test).

- [ ] **Step 5: Commit**

```bash
git add scripts/package/idle-guard.js scripts/package/idle-guard.test.ts
git commit -m "feat: add testable idle shutdown guard"
```

### Task 2: `idle-server.js` girişi ve Linux başlat/durdur betikleri

**Files:**
- Create: `scripts/package/idle-server.js`
- Modify: `scripts/portable/start.sh`
- Modify: `scripts/portable/stop.sh`
- Modify: `scripts/portable.test.ts`
- Create: `scripts/portable/linux-launcher.test.ts`

**Interfaces:**
- Consumes: Task 1 `createIdleGuard`.
- Produces: `app/idle-server.js` (pakete kopyalanır); `scripts/portable/start.sh` ve `stop.sh` dosyaları, pakette `BASLAT.sh` / `DURDUR.sh` adlarıyla aynı içerik.

- [ ] **Step 1: Write the failing tests**

`scripts/portable.test.ts` öğelerini genişletin:

```ts
it("başlatma idle sarmalayıcısını ve rastgele şifre dosyasını kullanır", () => {
  const src = read("start.sh");
  expect(src).toContain("app/idle-server.js");
  expect(src).toContain("data/admin-password.txt");
  expect(src).toContain("data/db/template.db");
  expect(src).toContain('HOSTNAME="${BIND_HOST:-0.0.0.0}"');
  expect(src).toContain("NEREDEO_OPEN_BROWSER");
  expect(src).toContain('if [ -d "${SCRIPT_DIR}/app" ]');
});
```

`scripts/portable/linux-launcher.test.ts` içinde gerçek fake paket kurun: `runtime/node/bin/node` → `process.execPath` symlink'i, `app/idle-server.js` env'i JSON olarak yazıp `sleep 30`, `prisma/schema.prisma`, `data/db/template.db` boş dosya, `data/db/app.db` içine `marker` yazılır. `NEREDEO_OPEN_BROWSER=0` ile `bash BASLAT.sh` çalıştırılır:

```ts
expect(readJson(envDump).ADMIN_PASSWORD).toMatch(/^[A-Za-z0-9]{16}$/);
expect(envDump.HOSTNAME).toBe("0.0.0.0");
expect(envDump.PORT).toBe("3000");
expect(envDump.DATABASE_URL).toContain("/data/db/app.db");
expect(envDump.NEREDEO_UPLOADS_DIR).toContain("/data/uploads");
expect(existsSync(pidFile)).toBe(true);
expect(readFileSync(appDb, "utf8")).toBe("marker"); // mevcut DB korundu
```

Ardından `bash DURDUR.sh`: PID dosyası silinir, süreç kapanır. İkinci bir temp pakette üretilen şifrenin ilkinden farklı olduğunu doğrulayın.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run scripts/portable.test.ts scripts/portable/linux-launcher.test.ts`
Expected: FAIL — yeni sözleşme dizeleri ve davranış yok.

- [ ] **Step 3: Implement**

  - `scripts/package/idle-server.js`: `process.env.NEREDEO_IDLE_MINUTES` (varsayılan 60) ve `NEREDEO_IDLE_CHECK_MS` (varsayılan 30000) okunur; `createIdleGuard` `onIdle` geri çağrısı `[BILGI] ... güvenli şekilde kapatılıyor` yazar, her sunucuda `close()` ve varsa `closeIdleConnections()` çağırır, `close` callback'inde veya en fazla 10 sn sonra `process.exit(0)` yapar. Son satırda `require("./server.js")`.
  - `start.sh`: kökü `SCRIPT_DIR` (içinde `app/` varsa) ya da ebeveyni olarak çözer; dizinleri oluşturur; PID kontrolü yapar; `app.db` yoksa `template.db`'den kopyalar; `admin-password.txt` yoksa `${NODE_BIN} -e` ile 16 karakter üretip `chmod 600` yapar; migration CLI varsa `migrate deploy` çalıştırır (yoksa `app.db` varsa uyarıyla devam); `HOSTNAME`, `PORT`, `DATABASE_URL`, `NEREDEO_DATA_DIR`, `NEREDEO_UPLOADS_DIR`, `NEREDEO_SECURE_COOKIES=0`, `ADMIN_PASSWORD` env'ini export eder; `NEREDEO_OPEN_BROWSER != 0` ve `DISPLAY` varsa `xdg-open`; `nohup node app/idle-server.js` ile PID yazar.
  - `stop.sh`: aynı kök çözümü, PID doğrulaması, `SIGTERM`, 10 sn polling, gerekirse `kill -9`, PID silme.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run scripts/portable.test.ts scripts/portable/linux-launcher.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/package/idle-server.js scripts/portable scripts/portable.test.ts scripts/portable/linux-launcher.test.ts
git commit -m "feat: add idle wrapper and linux portable launchers"
```

### Task 3: Windows aç/kapat betikleri ve masaüstü kısayolu

**Files:**
- Create: `scripts/portable/windows/BASLAT.bat`
- Create: `scripts/portable/windows/DURDUR.bat`
- Create: `scripts/portable/windows/NEREDEO.bat`
- Create: `scripts/portable/windows/KURULUM.bat`
- Create: `scripts/portable/windows.test.ts`

**Interfaces:**
- Consumes: Task 1/2 `idle-server.js`; dosya yolu sözleşmesi (`runtime\node\node.exe`, `app\idle-server.js`, `data\...`).
- Produces: paket köküne kopyalanacak dört `.bat`; `NEREDEO.bat` tek aç/kapat giriş noktası.

- [ ] **Step 1: Write the failing test**

`scripts/portable/windows.test.ts`:

```ts
it("Windows betikleri paket kökünü, idle sunucusunu ve şifre dosyasını kullanır", () => {
  expect(read("BASLAT.bat")).toContain("runtime\\node\\node.exe");
  expect(read("BASLAT.bat")).toContain("app\\idle-server.js");
  expect(read("BASLAT.bat")).toContain("data\\admin-password.txt");
  expect(read("BASLAT.bat")).toContain('start "" http://localhost:');
  expect(read("DURDUR.bat")).toContain("taskkill /F /PID");
  expect(read("NEREDEO.bat")).toContain("BASLAT.bat");
  expect(read("NEREDEO.bat")).toContain("DURDUR.bat");
  expect(read("KURULUM.bat")).toContain("WScript.Shell");
  expect(read("KURULUM.bat")).toContain("NeredeO.lnk");
});
```

Ayrıca dört dosyanın ilk iki satırı `REM Sade:` / `REM Teknik:` olmalı.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run scripts/portable/windows.test.ts`
Expected: FAIL — dosyalar yok.

- [ ] **Step 3: Implement the four `.bat` files**

Ortak kök çözümü: `set "ROOT=%~dp0"`; `if not exist "%ROOT%app" set "ROOT=%~dp0.."`.
- `BASLAT.bat`: dizinler; `app.db` yoksa template kopyası; `admin-password.txt` yoksa PowerShell `Get-Random` ile 16 karakter ve `icacls` kısıtlaması; şifreyi `ADMIN_PASSWORD` env'ine al; `prisma migrate deploy` (CLI varsa); `Start-Process -PassThru` ile gizli Node, PID yazımı; `NEREDEO_OPEN_BROWSER != 0` ise `start "" http://localhost:%PORT%`.
- `DURDUR.bat`: PID dosyası + `tasklist` doğrulaması; `taskkill /PID`; 10 sn `timeout /t 1`; gerekirse `taskkill /F /PID`; `del` PID.
- `NEREDEO.bat`: PID dosyası ve süreç yaşıyorsa `DURDUR.bat`, değilse `BASLAT.bat` çağrısı.
- `KURULUM.bat`: PowerShell COM `WScript.Shell.CreateShortcut` ile masaüstünde `NeredeO.lnk`; hedef `cmd.exe /c ""<ROOT>NEREDEO.bat""`, çalışma dizini `ROOT`; kullanıcı dizinine yazdığı için admin yetkisi yok.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run scripts/portable/windows.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/portable/windows scripts/portable/windows.test.ts
git commit -m "feat: add windows toggle launcher and desktop shortcut installer"
```

### Task 4: Prisma Windows motoru ve paketleme betiği

**Files:**
- Modify: `prisma/schema.prisma` (`binaryTargets` dizisi)
- Modify: `package.json` (`package` scripti)
- Create: `scripts/package/build.mjs`
- Create: `scripts/package/zip.py`
- Create: `scripts/package/build.test.ts`

**Interfaces:**
- Consumes: Task 2/3 platform betikleri ve `idle-server.js`; Next `.next/standalone` çıktısı.
- Produces: `npm run package -- --platform linux|windows|all --out dist`; `resolveLayout(repoRoot, platform)`, `parseArgs(argv)`, `verifySha256(filePath, expected)`; `dist/<platform>.zip` ve `dist/SHA256SUMS.txt`.

- [ ] **Step 1: Write the failing tests**

`scripts/package/build.test.ts`:

```ts
it("Node sürümü ve SHA values sabittir", () => {
  expect(NODE_VERSION).toBe("v22.16.0");
  expect(NODE_SHA256.linux).toBe("f4cb75bb036f0d0eddf6b79d9596df1aaab9ddccd6a20bf489be5abe9467e84e");
  expect(NODE_SHA256.windows).toBe("21c2d9735c80b8f86dab19305aa6a9f6f59bbc808f68de3eef09d5832e3bfbbd");
});

it("layout her platformda gerekli dosyaları eşler", () => {
  const layout = resolveLayout("/repo", "windows");
  expect(layout.rootScripts.BASLAT).toBe("scripts/portable/windows/BASLAT.bat");
  expect(layout.app).toContain("scripts/package/idle-server.js");
  expect(layout.prisma).toContain("prisma/migrations");
  expect(layout.runtime).toBe("runtime/node");
});

it("parseArgs varsayılanları ve geçersiz platformu yönetir", () => {
  expect(parseArgs([])).toEqual({ platforms: ["linux", "windows"], out: "dist" });
  expect(() => parseArgs(["--platform", "macos"])).toThrow(/platform/);
});

it("schema windows-x64 motorunu içerir", () => {
  expect(readFileSync("prisma/schema.prisma", "utf8")).toContain('"windows-x64"');
});
```

Ayrıca `verifySha256` için geçici dosya + bilinen SHA testi.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run scripts/package/build.test.ts`
Expected: FAIL — modül ve schema değişikliği yok.

- [ ] **Step 3: Implement**

  - `prisma/schema.prisma`: `binaryTargets` dizisine `"windows-x64"` ekle; `npx prisma generate` ile motorları üret.
  - `scripts/package/build.mjs`: ESM, dışa aktarılan sabitler/fonksiyonlar yukarıdaki gibi; `main()` yalnızca doğrudan çalıştırıldığında `npm run build` + `prisma generate`, Node arşivini `scripts/package/.cache/` altına indirip SHA doğrula, çıkar, `resolveLayout` ile `app/`, `prisma/`, `data/`, `bin/`, `runtime/` ağacını kur, boş `template.db`'yi geçici `DATABASE_URL` ile `migrate deploy` yaparak oluştur, `zip.py` ile zip ve SHA256SUMS yaz. `--skip-build` seçeneği smoke tekrarları için.
  - `scripts/package/zip.py`: `python3 zip.py <source_dir> <zip_path>`; `os.walk`, `ZipInfo`; `BASLAT.sh` ve `DURDUR.sh` için `0o755`, diğerleri için `0o644`.
  - `package.json`: `"package": "node scripts/package/build.mjs"`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run scripts/package/build.test.ts && npm run package -- --platform linux --skip-build`
Expected: testler PASS; `dist/neredeo-linux-x64.zip` oluşur, `unzip -l` eşdeğer Python kontrolü dosya listesini gösterir.

- [ ] **Step 5: Commit**

```bash
git add prisma/schema.prisma package.json scripts/package
git commit -m "feat: build offline linux and windows portable packages"
```

### Task 5: `KURULUM.md` ve uçtan uca doğrulama

**Files:**
- Create: `KURULUM.md`
- Create: `scripts/package/docs.test.ts`
- Modify: `scripts/package/build.mjs` (KURULUM.md'yi her pakete kopyalamak için `layout.docs` eşlemesi)

**Interfaces:**
- Consumes: Task 4 `resolveLayout` ve üretilen zips.
- Produces: repo kökü ve her paket içinde aynı `KURULUM.md`.

- [ ] **Step 1: Write the failing test**

`scripts/package/docs.test.ts`:

```ts
it("kurulum dosyası tüm kritik adımları içerir", () => {
  const doc = readFileSync("KURULUM.md", "utf8");
  for (const token of ["KURULUM.bat", "BASLAT.sh", "NEREDEO.bat", "admin-password.txt", "NEREDEO_IDLE_MINUTES", "data/"]) {
    expect(doc).toContain(token);
  }
  expect(doc).toMatch(/^# .*Kurulum/m);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run scripts/package/docs.test.ts`
Expected: FAIL — dosya yok.

- [ ] **Step 3: Write `KURULUM.md`**

Spec'in 8. bölümündeki 11 bölümü eksiksiz yaz: paket içeriği/offline notu, Windows zip açma + Unblock + `KURULUM.bat` + kısayol, Linux `BASLAT.sh`, ilk şifre okuma/değiştirme/silme, günlük kullanım ve kapatma, 60 dk otomatik kapanma + `NEREDEO_IDLE_MINUTES=0`, port/güvenlik duvarı (3000, `PORT`, Windows diyaloğu, `sudo ufw allow 3000/tcp`), `data/` yedekleme/geri yükleme/yükseltme, sorun giderme (port meşgul, şifre unutuldu, kilitli dosya, Prisma hatası, tarayıcı açılmadı, kısayol yok, erken kapanma), kaldırma, C hibrit gelecek plan. Windows tık testinin Linux'ta yapılamadığını açıkça belirt. `build.mjs` `layout.docs` ile dosyayı her pakete kopyalar.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run scripts/package/docs.test.ts`
Expected: PASS.

- [ ] **Step 5: End-to-end smoke (manual, evidence in final report)**

```bash
npm run package -- --platform all
python3 - <<'PY'
import zipfile
for name in ["dist/neredeo-linux-x64.zip", "dist/neredeo-windows-x64.zip"]:
    with zipfile.ZipFile(name) as z:
        assert "app/idle-server.js" in z.namelist()
        assert "KURULUM.md" in z.namelist()
        assert any(p.startswith("runtime/node/") for p in z.namelist())
PY
rm -rf /tmp/opencode/pkg-smoke-linux && mkdir -p /tmp/opencode/pkg-smoke-linux
python3 -c 'import zipfile; zipfile.ZipFile("dist/neredeo-linux-x64.zip").extractall("/tmp/opencode/pkg-smoke-linux")'
chmod +x /tmp/opencode/pkg-smoke-linux/BASLAT.sh /tmp/opencode/pkg-smoke-linux/DURDUR.sh
cd /tmp/opencode/pkg-smoke-linux && NEREDEO_IDLE_MINUTES=1 NEREDEO_IDLE_CHECK_MS=2000 NEREDEO_OPEN_BROWSER=0 ./BASLAT.sh
for p in / /login /items /devices; do curl -sS -o /dev/null -w "$p %{http_code}\n" "http://127.0.0.1:3000$p"; done
curl -sS -o /dev/null -w "/admin %{http_code}\n" http://127.0.0.1:3000/admin
```

Expected: dört genel sayfa 200, `/admin` 307; `data/admin-password.txt` 16 karakter; `runtime/node/bin/node --version` → `v22.16.0`.

Süper admin XLSX smoke için paket DB'sine geçici oturum ekleyin: paket Node'u ile `@prisma/client` üzerinden `SUPER_ADMIN` kullanıcısı ve `sha256(token)` `tokenHash` oluşturun; `Cookie: neredeo_admin=<token>` ile `/admin/export/download?kind=all` 200 ve `PK` imzası doğrulanır; ardından `Session` silinir.

Otomatik kapanma: son istekle birlikte 70 sn bekleyin; PID dosyası silinmiş, `data/logs/neredeo.log` içinde `güvenli şekilde kapatılıyor` satırı, sunucu kapalı olmalı. `./BASLAT.sh` tekrar çalışınca `/` 200 dönmeli. Windows zip'i için yapı/hash/statik betik kontrolü yapılır; `wine cmd /c` denenebilir ama zorunlu değildir.

Son olarak ana depoda `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` tekrar çalıştırılır.

- [ ] **Step 6: Commit**

```bash
git add KURULUM.md scripts/package/docs.test.ts scripts/package/build.mjs
git commit -m "docs: add detailed portable setup guide and final layout copy"
```

## Self-Review

- Spec bölümleri: paket yapısı Task 4, ilk açılış/şifre Task 2+3+4, idle Task 1+2+5, başlat/durdur+kısayol Task 2+3, paketleme/doğrulama Task 4+5, KURULUM.md Task 5, C hibrit Task 5 (not). Boşluk yok.
- Tipler/arayüzler: `createIdleGuard` Task 1'de tanımlı, Task 2'de aynı isimle kullanılıyor; `resolveLayout`, `parseArgs`, `verifySha256`, `NODE_SHA256` Task 4'te sabit; `layout.docs` Task 5'te aynı anahtarla ekleniyor.
- Review Focus maddelerinin her birinin bir testi var (Task 2, 4, 1+5, 2, 5).
- Plan, spec'ten kısa; kod blokları yalnızca test iddiaları ve komutlar, uygulama gövdesi çoğunlukla bırakıldı.
