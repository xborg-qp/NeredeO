# Başlatma Betikleri Klasörlemesi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kök dizindeki dört başlatma/durdurma betiğini `scripts/dev/` altına taşımak, production ve geliştirme modları için Windows/Linux betikleri eklemek, portable betikleri `scripts/portable/` altına almak ve çalışma zamanı dosyalarını kök dışına çıkarmak.

**Architecture:** Betikler kendi dizininden uygulama köküne geçer; ortak `.run/` dizininde PID ve log tutar. Production betikleri migration + gerekirse build + `npm run start`, geliştirme betikleri `npm run dev` çalıştırır. Durdurma betikleri iki mod için ortaktır. Paket içi portable betiklerinin davranışı değişmez.

**Tech Stack:** Windows `.bat` (cmd/PowerShell), Linux bash, Vitest (statik dosya testleri), `.gitignore`.

**Spec:** `docs/superpowers/specs/2026-11-22-baslatma-betikleri-design.md`

## Global Constraints

- Kök dizinde başlatma betiği kalmayacak.
- Her `.bat` dosyasında `REM Sade:` ve `REM Teknik:` üst notu; her `.sh` dosyasında shebang sonrası `# Sade:` ve `# Teknik:` üst notu.
- `.bat` iletileri ASCII kalacak.
- Betikler uygulama köküne geçecek: Windows `cd /d "%~dp0..\.."`, Linux `cd "$(dirname "$0")/../.."`.
- `node_modules` yoksa: `package-lock.json` varsa `npm ci`, yoksa `npm install`.
- Her başlatma betiği `npx prisma migrate deploy` çalıştıracak; production betiği ayrıca `.next` yoksa `npm run build` yapacak.
- PID ve log `scripts/dev/.run/` altında; bu dizin `.gitignore` içinde olacak.
- `NEXT_PUBLIC_BASE_PATH` boş, `NEREDEO_SECURE_COOKIES=0`; migration yalnızca `prisma migrate deploy`, `migrate dev` yok, `dev.db`'ye dokunulmaz.
- `.env` değerleri yazılmaz/ekrana basılmaz; `node_modules`, `.next`, `dist`, `.cache`, `.git` aktarılmaz.
- Windows betikleri bu Linux ortamında çalıştırılamaz; doğrulama statik test + kullanıcı tarafında Windows çalıştırmasıdır.

## Review Focus

1. Taşınan betik kendi klasöründe kalırsa `node_modules` bulunamaz → Task 1/2 testleri `cd` satırını pinler.
2. `package-lock.json` varken `npm install` sürümleri kaydırır → Task 1/2 testleri `npm ci` ve fallback dallarını pinler.
3. Production betiği build veya migration atlarsa ilk açılışta eksik şema/çıktı oluşur → Task 1/2 testleri iki komutun da varlığını pinler.
4. PID/log köke yazılırsa kök kirlenir ve git'e girer → Task 1/2 testleri `.run/` yollarını, Task 3 testi `.gitignore` satırını pinler.
5. Portable betiklerinin paket yolları bozulursa Linux paketleme çalışmaz → Task 3 testi `runtime/node`, `app/server.js`, `bin/stop.sh` işaretlerini ve paketleme betiğinin değişmediğini pinler.

---

### Task 1: Windows başlatma/durdurma betikleri

**Files:**
- Create: `scripts/dev/windows.test.ts`
- Create: `scripts/dev/start-windows.bat`
- Create: `scripts/dev/start-dev-windows.bat`
- Create: `scripts/dev/stop-windows.bat`

**Interfaces:**
- Consumes: yok (ilk görev).
- Produces: `scripts/dev/.run/neredeo.pid` ve `scripts/dev/.run/neredeo.log` yazan Windows betikleri; `npm run start` (production) ve `npm run dev` (geliştirme) komutları.

- [ ] **Step 1: STATIK testi yaz — dosyaların varlığı ve içerik sözleşmesi**

`scripts/dev/windows.test.ts` içinde `readFileSync` ile şunları doğrula:
- üç dosya da var;
- her dosyanın ilk iki satırı `REM Sade:` / `REM Teknik:` ile başlıyor;
- `start-windows.bat`: `%~dp0..\..`, `npm ci`, `npx prisma migrate deploy`, `npm run start`, `.run\neredeo.pid`, `.run\neredeo.log` içeriyor ve `npm run dev` içermiyor;
- `start-dev-windows.bat`: aynı kök geçişi, `npx prisma migrate deploy`, `npm run dev`, `.run\` yolları; `npm run start` ve `npm run build` içermiyor;
- `stop-windows.bat`: `.run\neredeo.pid`, `taskkill /PID` ve `neredeO` (yedek pencere başlığı) içeriyor.

- [ ] **Step 2: Testin kırmızı olduğunu doğrula**

Run: `npm test -- scripts/dev/windows.test.ts`
Expected: FAIL — "ENOENT: no such file or directory, open .../start-windows.bat"

- [ ] **Step 3: Üç `.bat` dosyasını yaz**

Her dosyada önce REM notları, sonra `cd /d "%~dp0..\.."`, ardından `%CD%\scripts\dev\.run` klasörünü oluşturma. Başlatmalar: `package-lock.json` varsa `npm ci` yoksa `npm install`, `npx prisma migrate deploy`, production'da `.next` yoksa `npm run build`, sonra hedef komut. PID'yi PowerShell `-PassThru` ile alıp `.run/neredeo.pid`'ye yaz; log `.run/neredeo.log`. Durdurma: PID dosyası varsa `taskkill /PID <pid> /T /F`, yoksa eski `taskkill /FI "WINDOWTITLE eq neredeO*"` yedeği. İletiler ASCII, Türkçe karakter yok.

- [ ] **Step 4: Testi yeşile çevir**

Run: `npm test -- scripts/dev/windows.test.ts`
Expected: PASS (3+ test)

- [ ] **Step 5: Commit**

```bash
git add scripts/dev/windows.test.ts scripts/dev/start-windows.bat scripts/dev/start-dev-windows.bat scripts/dev/stop-windows.bat
git commit -m "feat: Windows başlatma betikleri — scripts/dev altında production ve geliştirme modu"
```

---

### Task 2: Linux başlatma/durdurma betikleri

**Files:**
- Create: `scripts/dev/linux.test.ts`
- Create: `scripts/dev/start-linux.sh`
- Create: `scripts/dev/start-dev-linux.sh`
- Create: `scripts/dev/stop-linux.sh`

**Interfaces:**
- Consumes: Task 1'deki `.run/neredeo.pid` ve `.run/neredeo.log` isimleri.
- Produces: aynı PID/log dosyalarını kullanan Linux betikleri; `bash -n` ile sözdizimi doğrulanan dosyalar.

- [ ] **Step 1: STATIK testi yaz**

`scripts/dev/linux.test.ts` içinde:
- üç dosya var; ilk satır `#!/usr/bin/env bash`, 2/3. satırlar `# Sade:` / `# Teknik:`;
- `start-linux.sh`: `cd "$(dirname "$0")/../.."`, `npm ci`, `npx prisma migrate deploy`, `npm run build`, `npm run start`, `scripts/dev/.run`, `neredeo.pid`, `neredeo.log`; `npm run dev` içermiyor;
- `start-dev-linux.sh`: aynı kök geçişi, `npx prisma migrate deploy`, `npm run dev`, `.run` yolları; `npm run start` içermiyor;
- `stop-linux.sh`: `scripts/dev/.run`, `neredeo.pid`, `kill -9`, `rm -f`;
- her dosya için `execFileSync("bash", ["-n", dosya])` hata vermiyor.

- [ ] **Step 2: Testin kırmızı olduğunu doğrula**

Run: `npm test -- scripts/dev/linux.test.ts`
Expected: FAIL — dosyalar bulunamadı.

- [ ] **Step 3: Üç `.sh` dosyasını yaz**

Shebang + `# Sade:`/`# Teknik:` sonrası `cd "$(dirname "$0")/../.."`, `RUN_DIR="scripts/dev/.run"` ve `mkdir -p "$RUN_DIR"`. `node_modules` yoksa lock varsa `npm ci` yoksa `npm install`; `npx prisma migrate deploy`; production'da `.next` yoksa `npm run build`; sonra `npm run start` veya `npm run dev`. `nohup ... >> "$RUN_DIR/neredeo.log" 2>&1 &`, PID `$!` ile yazılır; 30 saniye `curl` bekleme ve `xdg-open` önceki davranış korunur. Durdurma: kayıtlı PID'ye `kill`, 5 saniye bekle, sonra `kill -9`, PID dosyasını sil; PID yoksa riskli toplu sonlandırma yapma (mevcut davranış). `chmod +x` gerektiğini unutma.

- [ ] **Step 4: Testi yeşile çevir**

Run: `npm test -- scripts/dev/linux.test.ts`
Expected: PASS (3+ test)

- [ ] **Step 5: Commit**

```bash
git add scripts/dev/linux.test.ts scripts/dev/start-linux.sh scripts/dev/start-dev-linux.sh scripts/dev/stop-linux.sh
git commit -m "feat: Linux başlatma betikleri — scripts/dev altında production ve geliştirme modu"
```

---

### Task 3: Portable betikler, gitignore ve genel doğrulama

**Files:**
- Create: `scripts/portable.test.ts`
- Create: `scripts/portable/start.sh`
- Create: `scripts/portable/stop.sh`
- Modify: `.gitignore`

**Interfaces:**
- Consumes: Task 1/2'nin `.run` dizini ve test dosyaları.
- Produces: paket içi portable betikler (davranış aynı) ve git tarafından yok sayılan `scripts/dev/.run/`.

- [ ] **Step 1: STATIK testi yaz**

`scripts/portable.test.ts` içinde:
- `scripts/portable/start.sh` ve `stop.sh` var; `# Sade:` / `# Teknik:` notları var;
- `start.sh`: `runtime/node/bin/node`, `app/server.js`, `data/db`, `data/run/neredeo.pid`, `prisma/migrations` içeriyor;
- `stop.sh`: `data/run/neredeo.pid`, `kill -9`, `rm -f` içeriyor;
- her ikisi `bash -n` ile doğrulanıyor;
- kök dizinde `start-windows.bat`, `stop-windows.bat`, `start-linux.sh`, `stop-linux.sh` dosyaları **yok**;
- `.gitignore` içinde `scripts/dev/.run/` satırı var.

- [ ] **Step 2: Testin kırmızı olduğunu doğrula**

Run: `npm test -- scripts/portable.test.ts`
Expected: FAIL — portable dosyalar bulunamadı.

- [ ] **Step 3: Portable betikleri aktar ve gitignore'u güncelle**

`NeredeO_v1/scripts/portable/start.sh` ve `stop.sh` içeriğini birebir kopyala; yalnızca shebang'dan sonra `# Sade:` / `# Teknik:` notlarını ekle (paket yolları ve komutlar aynı kalacak). `.gitignore` dosyasına `scripts/dev/.run/` satırını ekle, mevcut sıralamayı bozma.

- [ ] **Step 4: Testi ve tüm doğrulamayı yeşile çevir**

Run: `npm test -- scripts/portable.test.ts && npm test`
Expected: PASS — yeni test dahil tüm test dosyaları geçiyor.
Run: `npm run lint && npx tsc --noEmit --incremental false`
Expected: lint 0 hata, tsc çıktısız.

- [ ] **Step 5: Commit**

```bash
git add scripts/portable.test.ts scripts/portable/start.sh scripts/portable/stop.sh .gitignore
git commit -m "chore: portable betikler ve çalışma zamanı dizini — scripts altında tamamlandı"
```
