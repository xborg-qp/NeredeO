# 2000 Görsel Yük Testi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `inceleme.jpg` örneğinin adı değiştirilerek üretilen 2000 kopyayı gerçek HTTP formları ve servis/DB katmanı üzerinden sisteme yükleyip yük altındaki davranışı ölçmek ve test verisini güvenle temizlemek.

**Architecture:** Tüm geçici betikler, kopyalar, manifest ve rapor `/tmp/opencode/load-test/` altında tutulur; üretim koduna dokunulmaz. Önce 60 yükleme gerçek Next server action formlarıyla (eşzamanlılık 5) yapılır, ardından kalan 1940 yükleme Prisma üzerinden doğrudan disk + DB yazımıyla 10 → 50 → 100 eşzamanlılık kademelerinde gönderilir. Her oluşturulan satır/dosya manifest’e yazılır; aynı manifest temizlik için tek kaynak kullanır.

**Tech Stack:** Node 26 (global `fetch`, `FormData`, `Blob`), `@prisma/client` (mevcut `node_modules`, `NODE_PATH` ile), SQLite `dev.db`, Next 15/16 server action multipart formları, `curl -w` ile yanıt süresi ölçümü. Yeni paket yok.

**Spec:** `docs/superpowers/specs/2026-11-23-2000-gorsel-yuk-testi-design.md`

## Global Constraints

- Kaynak görsel: `public/uploads/inceleme.jpg` (1080×1080 JPEG, 67 KB) değişmez; kopyalar `/tmp/opencode/load-test/images/inceleme-0001.jpg … inceleme-2000.jpg` adlarında ve aynı baytlardır.
- Gerçek HTTP ayağı: toplam **60** yükleme, eşya / cihaz / sarf için **20’şer**, eşzamanlılık **5**.
- Hacim ayağı: toplam **1940** yükleme, kademeler **`p10` 640 @ 10**, **`p50` 650 @ 50**, **`p100` 650 @ 100**; türler `item`, `device`, `consumable`, `changeRequest` sırayla döner (her türden 485).
- Toplam: **2000** yükleme, yaklaşık **134 MB** dosya, 2000 DB satırı.
- Çalışan `http://localhost:3000` geliştirme sunucusu kullanılır; test için durdurulmaz veya yeniden başlatılmaz.
- Oturum token’ları ve `.env` değerleri stdout’a basılmaz; çerez daima `Cookie` başlığı olarak gönderilir (`curl -b` ile düz `ad=değer` dosyası **kullanılmaz** — kök neden: `curl` bu dosyayı göndermiyor, başlıkla istek 200 dönüyor).
- Üretim kodu, yeni paket, Prisma şeması, migration, `.env`, `NEXT_PUBLIC_BASE_PATH`, `/requests`, `assertAdminAccess`, rota kapıları ve öneri formları değişmez.
- `dev.db` dosyası silinmez/değiştirilmez; yalnızca geçici satırlar eklenir ve temizlikle geri alınır. `mangala-oyunu.jpg`, `NeredeO_v1/`, `LOGO/` dokunulmaz.
- Geçici her şey `/tmp/opencode/load-test/` altındadır; depoya yalnızca tasarım notunun güncellenmiş hali gider.
- Temizlik yalnızca manifest’teki kimlikleri ve dosya yollarını siler; `inceleme.jpg` ve kullanıcı dosyaları asla silinmez.

## Review Focus

- **Çerez yanlış gönderimi:** düz `ad=değer` çerez dosyası `curl -b` ile gönderilmez ve HTTP ayağı 307 `/login` döner. Test: Task 1 `verify-setup.mjs`, `Cookie` başlığıyla `/admin/items/new` isteğinin 200 döndüğünü doğrular.
- **Yanlış action kimliği / form alanı:** server action bulunamazsa veya alan adı yanlışsa kayıt oluşmaz, yönlendirme `?error=` içerir. Test: Task 2 `verify-http-leg.mjs`, her türden 20 satırın varlığını ve `imagePath`’inin `/uploads/` ile başladığını doğrular.
- **Kısmi disk/DB yazımı:** yük altında bazı dosyalar yazılıp DB satırı oluşmayabilir veya tersi olabilir. Test: Task 3 `verify-service-leg.mjs`, manifest’teki her `imagePath` için dosyayı ve DB satırını, ayrıca dosya hash’inin kaynakla aynı olduğunu doğrular.
- **Fazla geniş temizlik:** temizlik yanlışlıkla örnek görseli, kullanıcı dosyasını veya test dışı satırları silebilir. Test: Task 4 `verify-cleanup.mjs`, sentinel satır/dosyaları silip test dışı bir satırın ve dosyanın hayatta kaldığını doğrular.
- **Şema/veri kalıcılığı sızıntısı:** migration veya şema değişmesi, ya da test satırlarının kalması. Test: Task 5 `verify-report.mjs`, temizlik sonrası DB/file sayılarının baseline ile aynı olduğunu ve `prisma migrate status` çıktısında bekleyen migration olmadığını doğrular.

---

### Task 1: Ölçüm iskeleti, oturum ve görsel kopyaları

**Files:**
- Create: `/tmp/opencode/load-test/config.mjs`
- Create: `/tmp/opencode/load-test/env.mjs`
- Create: `/tmp/opencode/load-test/measure.mjs`
- Create: `/tmp/opencode/load-test/session.mjs`
- Create: `/tmp/opencode/load-test/make-images.mjs`
- Create: `/tmp/opencode/load-test/verify-setup.mjs`
- Create: `/tmp/opencode/load-test/baseline.mjs`

**Interfaces:**
- Consumes: `ROOT/.env` (değerler okunur, yazdırılmaz), `ROOT/public/uploads/inceleme.jpg`, ayakta olan `http://localhost:3000`, mevcut `@prisma/client`.
- Produces:
  - `config.mjs` sabitleri: `ROOT`, `ENV_PATH`, `SOURCE_IMAGE`, `TEST_DIR`, `IMAGES_DIR`, `STATE_DIR`, `COOKIE_HEADER_PATH`, `MANIFEST_PATH`, `REPORT_PATH`, `BASE_URL`, `HTTP_TOTAL=60`, `HTTP_PER_KIND=20`, `HTTP_CONCURRENCY=5`, `SERVICE_PHASES=[{name:"p10",count:640,concurrency:10},{name:"p50",count:650,concurrency:50},{name:"p100",count:650,concurrency:100}]`, `KINDS=["item","device","consumable","changeRequest"]`, `IMAGE_PREFIX="inceleme"`.
  - `loadEnv(): void` — `.env` değerlerini yalnızca tanımsız `process.env` anahtarlarına kopyalar, log basmaz.
  - `createAdminCookieHeader(): Promise<{header: string; sessionId: number; actorId: number}>` — aktif ilk `SUPER_ADMIN` için 12 saatlik oturum açar, ham `neredeo_admin=<token>` değerini `COOKIE_HEADER_PATH` dosyasına yazar, token’ı yazdırmaz, `{kind:"session", id: sessionId}` manifest kaydını ekler.
  - `percentile(values: number[], p: number): number`, `summarize(values: number[]): {count,min,max,avg,p50,p95,totalMs}`, `appendManifest(entry: ManifestEntry): void`, `readManifest(): ManifestEntry[]`, `writeJson(path: string, value: unknown): void`.
  - `ManifestEntry` alanları: `{leg:"http"|"service"|"session", phase:string, kind:"item"|"device"|"consumable"|"changeRequest"|"session", id:number, imagePath:string|null, sourceName:string}`.
  - `make-images.mjs`: 2000 dosyayı yazar (idempotent), `images/inceleme-0001.jpg … inceleme-2000.jpg`.
  - `state/baseline.json`: `/`, `/items`, `/admin` için 5’er `curl -w time_total` örneği, DB model sayıları (`item`, `device`, `consumable`, `changeRequest`, `session`), `public/uploads` dosya sayısı ve toplam bayt.

- [ ] **Step 1: `verify-setup.mjs` başlangıç testini yaz**

```js
// /tmp/opencode/load-test/verify-setup.mjs
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { config, IMAGES_DIR, SOURCE_IMAGE, COOKIE_HEADER_PATH, BASE_URL } from "./config.mjs";

const names = (await readdir(IMAGES_DIR)).filter((n) => /^inceleme-\d{4}\.jpg$/.test(n)).sort();
assert.equal(names.length, 2000, "2000 görsel kopyası olmalı");
assert.equal(names[0], "inceleme-0001.jpg");
assert.equal(names.at(-1), "inceleme-2000.jpg");
const sha = (b) => createHash("sha256").update(b).digest("hex");
const sourceHash = sha(await readFile(SOURCE_IMAGE));
for (const n of [names[0], names[999], names.at(-1)]) {
  assert.equal(sha(await readFile(`${IMAGES_DIR}/${n}`)), sourceHash, `${n} baytları kaynakla aynı olmalı`);
}
const header = (await readFile(COOKIE_HEADER_PATH, "utf8")).trim();
assert.match(header, /^neredeo_admin=[A-Za-z0-9_-]+$/, "çerez başlık dosyası ham token içermeli");
const res = await fetch(`${BASE_URL}/admin/items/new`, { headers: { Cookie: header }, redirect: "manual" });
assert.equal(res.status, 200, "Cookie başlığıyla admin formu 200 dönmeli");
assert.equal((await readFile(`${config.STATE_DIR}/baseline.json`, "utf8")).includes("routeTimings"), true);
```

Not: test dosyası `config.mjs` içinden `config`, `IMAGES_DIR`, `SOURCE_IMAGE`, `COOKIE_HEADER_PATH`, `BASE_URL` adlarıyla içe aktarır; `config.mjs` bu adların tamamını `export` eder.

- [ ] **Step 2: testin başlangıçta başarısız olduğunu doğrula**

Run: `cd /tmp/opencode/load-test && node verify-setup.mjs`
Expected: FAIL — `ENOENT` (görsel klasörü / çerez dosyası / baseline henüz yok).

- [ ] **Step 3: `env.mjs`, `config.mjs`, `measure.mjs`, `session.mjs` ve `make-images.mjs` uygula**

- `env.mjs`: `loadEnv()` yukarıdaki imzayla; `.env` satırlarını `KEY=VALUE` olarak ayrıştırır, tırnakları soyutar, yalnızca boşsa atar, hiçbir değeri loglamaz.
- `config.mjs`: Global Constraints’teki sabitleri birebir tanımlar; `TEST_DIR="/tmp/opencode/load-test"`, `IMAGES_DIR`, `STATE_DIR`, `MANIFEST_PATH`, `REPORT_PATH`, `COOKIE_HEADER_PATH` türetilir; `config` adlı toplu export da sağlanır.
- `measure.mjs`: `percentile` en yakın sıra yöntemiyle; `summarize` p50/p95 dahil; `appendManifest` JSONL satırı ekler; `readManifest` boş/bozuk satırları atlar; `writeJson` `JSON.stringify(value, null, 2)` yazar.
- `session.mjs`: `loadEnv()` çağırır; Prisma ile `role:"SUPER_ADMIN", isActive:true` ilk kullanıcıyı bulur; `randomBytes(32).toString("base64url")` token, SHA-256 özeti, 12 saat `expiresAt`; `session.create` sonrası ham başlığı dosyaya yazar; `appendManifest({leg:"session",phase:"setup",kind:"session",id:session.id,imagePath:null,sourceName:"session"})` çağırır; dönen nesnede `actorId` kullanıcı id’sidir. Token/hash/`.env` değeri stdout’a çıkmaz.
- `make-images.mjs`: kaynak dosyayı bir kez okur; `inceleme-0001.jpg` … `inceleme-2000.jpg` adlarında aynı `Buffer`’ı yazar; mevcut dosya varsa hash doğrulayıp geçer.

- [ ] **Step 4: `baseline.mjs` uygula ve testi geçir**

`baseline.mjs`: `loadEnv()`; her rota için 5 kez `curl -s -o /dev/null -w '%{time_total}' -H "Cookie: $(cat COOKIE_HEADER_PATH)" BASE_URL+path` çalıştırır (`/admin` için çerez başlığı, `/` ve `/items` için gerekmez ama gönderilebilir); Prisma ile model sayılarını alır; `public/uploads` dosya sayısı ve toplam baytı hesaplar; `state/baseline.json` yazar.

Run: `cd /tmp/opencode/load-test && node session.mjs && node make-images.mjs && node baseline.mjs && node verify-setup.mjs`
Expected: son komut PASS; ayrıca `curl -s -o /dev/null -w '%{http_code}' -H "Cookie: $(cat state/cookie.header)" http://localhost:3000/admin/items/new` → `200`.

- [ ] **Step 5: ilerleme notunu kaydet (repo commit yok)**

`/tmp/opencode/load-test/progress.md` dosyasına Task 1’in tamamlandığını, 2000 kopya ve baseline’ın hazır olduğunu yaz. Spec gereği depoya geçici dosya ekleme.

---

### Task 2: Gerçek HTTP form yükleri (60 yükleme)

**Files:**
- Create: `/tmp/opencode/load-test/http-leg.mjs`
- Create: `/tmp/opencode/load-test/verify-http-leg.mjs`

**Interfaces:**
- Consumes: Task 1 `config.mjs`, `env.mjs`, `measure.mjs`, `session.mjs` (çerez başlığı), `images/inceleme-0001.jpg … inceleme-0060.jpg`, `appendManifest`.
- Produces: `state/manifest.jsonl` içinde `leg:"http"` olan **60** kayıt (tür başına 20), `state/http-metrics.json`, DB’de karşılık gelen 60 satır ve 60 yeni `/uploads/...jpg` dosyası.

- [ ] **Step 1: `verify-http-leg.mjs` testini yaz**

```js
// /tmp/opencode/load-test/verify-http-leg.mjs
import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import { STATE_DIR, ROOT } from "./config.mjs";
import { readManifest } from "./measure.mjs";
import { loadEnv } from "./env.mjs";
loadEnv();
const { PrismaClient } = await import("@prisma/client");
const db = new PrismaClient();

const entries = readManifest().filter((e) => e.leg === "http");
assert.equal(entries.length, 60, "60 gerçek HTTP yüklemesi olmalı");
for (const kind of ["item", "device", "consumable"]) {
  assert.equal(entries.filter((e) => e.kind === kind).length, 20, `${kind} için 20 yükleme olmalı`);
}
const models = { item: db.item, device: db.device, consumable: db.consumable };
for (const e of entries) {
  const row = await models[e.kind].findUnique({ where: { id: e.id } });
  assert.ok(row, `${e.kind}#${e.id} DB’de olmalı`);
  assert.match(row.imagePath, /^\/uploads\/[A-Za-z0-9_-]+\.jpg$/, "imagePath güvenli upload yolu olmalı");
  await access(`${ROOT}/public${row.imagePath}`);
}
const metrics = JSON.parse(await (await import("node:fs/promises")).readFile(`${STATE_DIR}/http-metrics.json`, "utf8"));
assert.equal(metrics.successes, 60);
assert.equal(metrics.failures, 0);
await db.$disconnect();
```

- [ ] **Step 2: testin başlangıçta başarısız olduğunu doğrula**

Run: `cd /tmp/opencode/load-test && node verify-http-leg.mjs`
Expected: FAIL — manifest’te `leg:"http"` kaydı yok (0 !== 60).

- [ ] **Step 3: `http-leg.mjs` uygula**

- `loadEnv()` ve Prisma ile ilk aktif alanın `id`’sini, ilk status `key`’ini, actor id’sini al.
- Çerez başlığını `COOKIE_HEADER_PATH` dosyasından oku; tüm isteklerde `headers: { Cookie: header }` kullan; asla `curl -b` veya `jar` kullanma.
- Her form URL’si için (`/admin/items/new`, `/admin/devices/new`, `/admin/consumables/new`) çerezle GET atıp HTML’i al; içinde `name="name"` ve `name="image"` geçen `<form>` bloğundaki `name="$ACTION_ID_..."` gizli alanını çıkar. Form bulunamazsa veya action id yoksa hatayı `state/http-metrics.json` içinde kaydedip dur.
- `FormData` oluştur: action id alanı + her tür için alanlar:
  - `item`: `name="Yük Testi Eşya HTTP ${i}"`, `areaId=<ilk alan id>`, `quantityTotal=1`, `quantityAvailable=1`, `status=<ilk status key>`, `image=Blob(inceleme-00NN.jpg)`.
  - `device`: `name="Yük Testi Cihaz HTTP ${i}"`, `deviceType="COMPUTER"`, `operationalStatus="ACTIVE"`, `areaId=<ilk alan id>`, `image=Blob(...)`.
  - `consumable`: `name="Yük Testi Sarf HTTP ${i}"`, `consumableType="GENERAL"`, `unit="ADET"`, `stockQty=1`, `image=Blob(...)`.
- POST’u `redirect:"manual"` ile gönder; başarı ölçütü: 3xx ve `location` `?error=` içermiyor **veya** 200 + DB’de benzersiz `name` ile satır bulundu. `?error=` varsa failure say.
- Başarılı her istekten sonra DB’den `name` ile satırı bul, `appendManifest({leg:"http", phase:"http", kind, id:row.id, imagePath:row.imagePath, sourceName})` çağır.
- 5 eşzamanlı worker kullan; her isteğin `ms`, `status`, `ok` değerini `summarize()` için tut; `state/http-metrics.json` yaz (`successes`, `failures`, `p50`, `p95`, `totalMs`, `perKind`).

Not: görsel adları HTTP ayağında `inceleme-0001.jpg … inceleme-0060.jpg` aralığını kullanır; sıralama tür bazında değil, toplam 60 istek üzerinden 1’den 60’a gider.

- [ ] **Step 4: testi geçir**

Run: `cd /tmp/opencode/load-test && node http-leg.mjs && node verify-http-leg.mjs`
Expected: son komut PASS; `http-metrics.json` içinde `successes=60`, `failures=0`.

- [ ] **Step 5: ilerleme notunu güncelle (repo commit yok)**

`progress.md` dosyasına HTTP ayağının 60/60 başarılı olduğunu ve p50/p95 değerlerini yaz.

---

### Task 3: Servis seviyesi hacim yükü (1940 yükleme)

**Files:**
- Create: `/tmp/opencode/load-test/service-leg.mjs`
- Create: `/tmp/opencode/load-test/verify-service-leg.mjs`

**Interfaces:**
- Consumes: Task 1 `config.mjs`, `env.mjs`, `measure.mjs`, `images/inceleme-0061.jpg … inceleme-2000.jpg`, `appendManifest`; Task 2’nin actor id’sini DB’den yeniden okur.
- Produces: `state/manifest.jsonl` içinde `leg:"service"` olan **1940** kayıt; `state/service-metrics.json`; DB’de 1940 satır (485’er tür) ve 1940 dosya.

- [ ] **Step 1: `verify-service-leg.mjs` testini yaz**

```js
// /tmp/opencode/load-test/verify-service-leg.mjs
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { createHash } from "node:crypto";
import { STATE_DIR, ROOT, SOURCE_IMAGE, SERVICE_PHASES } from "./config.mjs";
import { readManifest } from "./measure.mjs";
import { loadEnv } from "./env.mjs";
loadEnv();
const { PrismaClient } = await import("@prisma/client");
const db = new PrismaClient();

const entries = readManifest().filter((e) => e.leg === "service");
assert.equal(entries.length, 1940, "1940 servis yüklemesi olmalı");
for (const phase of SERVICE_PHASES) {
  assert.equal(entries.filter((e) => e.phase === phase.name).length, phase.count, `${phase.name} sayısı ${phase.count} olmalı`);
}
for (const kind of ["item", "device", "consumable", "changeRequest"]) {
  assert.equal(entries.filter((e) => e.kind === kind).length, 485, `${kind} için 485 kayıt olmalı`);
}
const sourceHash = createHash("sha256").update(await readFile(SOURCE_IMAGE)).digest("hex");
const models = { item: db.item, device: db.device, consumable: db.consumable, changeRequest: db.changeRequest };
for (const e of entries) {
  assert.ok(e.imagePath?.startsWith("/uploads/"));
  const bytes = await readFile(`${ROOT}/public${e.imagePath}`);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), sourceHash, "yüklenen dosya kaynakla aynı olmalı");
  const row = await models[e.kind].findUnique({ where: { id: e.id } });
  assert.ok(row, `${e.kind}#${e.id} DB’de olmalı`);
  if (e.kind === "changeRequest") assert.equal(row.status, "PENDING");
}
const metrics = JSON.parse(await readFile(`${STATE_DIR}/service-metrics.json`, "utf8"));
assert.equal(metrics.successes, 1940);
assert.equal(metrics.failures, 0);
await db.$disconnect();
```

- [ ] **Step 2: testin başlangıçta başarısız olduğunu doğrula**

Run: `cd /tmp/opencode/load-test && node verify-service-leg.mjs`
Expected: FAIL — `leg:"service"` kaydı yok (0 !== 1940).

- [ ] **Step 3: `service-leg.mjs` uygula**

- `loadEnv()`; upload klasörünü proje kuralıyla çöz: `NEREDEO_UPLOADS_DIR` varsa o, yoksa `NEREDEO_DATA_DIR/uploads`, yoksa `${ROOT}/public/uploads`; çözülen yolun upload kökü içinde olduğunu doğrula.
- Prisma ile actor id’sini (ilk aktif `SUPER_ADMIN`), ilk aktif `Area.id` ve ilk `Status.key` değerini al.
- Görsel sırası `0061…2000` olmak üzere toplam 1940 iş oluştur; `kind = KINDS[globalIndex % 4]` (globalIndex 0’dan başlar). Böylece her türden 485 kayıt olur.
- Dosya adı üretimi: `${Date.now()}-${randomBytes(4).toString("hex")}.jpg`; baytları ilgili `images/inceleme-NNNN.jpg` dosyasından oku ve diske yaz; DB satırını aynı `imagePath` ile oluştur:
  - `item`: `name="Yük Testi Eşya SVC ${n}"`, `areaId`, `status`, `imagePath`, `createdById:actorId`, `approvedById:actorId`.
  - `device`: `name="Yük Testi Cihaz SVC ${n}"`, `deviceType:"COMPUTER"`, `operationalStatus:"ACTIVE"`, `imagePath`, `createdById`, `approvedById`.
  - `consumable`: `name="Yük Testi Sarf SVC ${n}"`, `consumableType:"GENERAL"`, `unit:"ADET"`, `stockQty:1`, `imagePath`, `createdById`, `approvedById`.
  - `changeRequest`: `entityType:"ITEM"`, `operation:"CREATE"`, `payload:JSON.stringify({name, sourceName})`, `imagePath`, `status:"PENDING"`, `createdById:actorId`.
- `SERVICE_PHASES` dizisini sırayla çalıştır; her faz kendi `concurrency` değeriyle basit worker pool kullansın. Her işin süresi dosya yazımı + DB create’i kapsasın.
- Başarılı her iş için hemen `appendManifest({leg:"service",phase,kind,id:row.id,imagePath,sourceName})` çağır; hata olursa `failures` artır ve ilk 10 hatanın özetini (token/çerez içermeden) metrics’e ekle.
- `state/service-metrics.json` yaz: `successes`, `failures`, `p50`, `p95`, `totalMs`, `perPhase` (faz başına `count`, `concurrency`, `p50`, `p95`, `throughputPerSec`).

- [ ] **Step 4: testi geçir**

Run: `cd /tmp/opencode/load-test && node service-leg.mjs && node verify-service-leg.mjs`
Expected: son komut PASS; `service-metrics.json` içinde `successes=1940`, `failures=0`.

- [ ] **Step 5: ilerleme notunu güncelle (repo commit yok)**

`progress.md` dosyasına üç fazın sürelerini, p50/p95 ve toplam throughput’u yaz.

---

### Task 4: Manifest tabanlı temizlik ve güvenlik testi

**Files:**
- Create: `/tmp/opencode/load-test/cleanup.mjs`
- Create: `/tmp/opencode/load-test/verify-cleanup.mjs`

**Interfaces:**
- Consumes: `config.mjs`, `env.mjs`, `manifest` (varsayılan `MANIFEST_PATH`, `--manifest <path>` ile geçersiz kılınabilir), `--dry-run` bayrağı.
- Produces: manifest’teki satır/dosyaların silinmesi, `state/cleanup-report.json`; test dışı veriler değişmeden kalır.

- [ ] **Step 1: `verify-cleanup.mjs` güvenlik testini yaz**

```js
// /tmp/opencode/load-test/verify-cleanup.mjs
import assert from "node:assert/strict";
import { writeFile, readFile, access, unlink } from "node:fs/promises";
import { STATE_DIR, ROOT } from "./config.mjs";
import { loadEnv } from "./env.mjs";
loadEnv();
const { PrismaClient } = await import("@prisma/client");
const db = new PrismaClient();

const stamp = Date.now();
const sentinel = await db.item.create({ data: { name: `Temizlik Sentinel ${stamp}`, areaId: (await db.area.findFirstOrThrow()).id } });
const unrelated = await db.item.create({ data: { name: `Temizlik Unrelated ${stamp}`, areaId: (await db.area.findFirstOrThrow()).id } });
const sentinelFile = `${ROOT}/public/uploads/selftest-${stamp}.jpg`;
const unrelatedFile = `${ROOT}/public/uploads/selftest-unrelated-${stamp}.jpg`;
await writeFile(sentinelFile, await readFile(`${ROOT}/public/uploads/inceleme.jpg`));
await writeFile(unrelatedFile, await readFile(`${ROOT}/public/uploads/inceleme.jpg`));
const testManifest = `${STATE_DIR}/cleanup-test-manifest.jsonl`;
await writeFile(testManifest, [
  JSON.stringify({ leg: "service", phase: "selftest", kind: "item", id: sentinel.id, imagePath: "/uploads/selftest-" + stamp + ".jpg", sourceName: "selftest" }),
  "",
].join("\n"));

// cleanup.mjs burada --manifest testManifest --dry-run=false ile çalıştırılır.

assert.equal(await db.item.count({ where: { id: sentinel.id } }), 0, "sentinel satırı silinmeli");
assert.equal(await db.item.count({ where: { id: unrelated.id } }), 1, "test dışı satır korunmalı");
await assert.rejects(() => access(sentinelFile), "sentinel dosyası silinmeli");
await access(unrelatedFile);
const report = JSON.parse(await readFile(`${STATE_DIR}/cleanup-report.json`, "utf8"));
assert.equal(report.deletedRows, 1);
assert.equal(report.deletedFiles, 1);

await db.item.deleteMany({ where: { id: unrelated.id } });
await unlink(unrelatedFile).catch(() => {});
await unlink(testManifest).catch(() => {});
await db.$disconnect();
```

Not: test, `cleanup.mjs` çağrısını `child_process.execFileSync("node", ["cleanup.mjs", "--manifest", testManifest, "--dry-run=false"])` ile yapar; yukarıdaki yorum satırı gerçek çağrıyla değiştirilir.

- [ ] **Step 2: testin başlangıçta başarısız olduğunu doğrula**

Run: `cd /tmp/opencode/load-test && node verify-cleanup.mjs`
Expected: FAIL — `cleanup.mjs` henüz yok (`ENOENT`).

- [ ] **Step 3: `cleanup.mjs` uygula**

- Argümanları `process.argv`’dan oku: `--manifest <path>` (varsayılan `MANIFEST_PATH`), `--dry-run` (varsa hiç silme, sadece say).
- Manifest satırlarını `readManifest()` ile oku; `kind:"session"` için `session.deleteMany({where:{id}})`, diğer türler için ilgili modelin `deleteMany({where:{id}})` çağrısını yap.
- Dosya silmeden önce `imagePath` için güvenlik kontrolü: `/uploads/` ile başlamalı, `..` içermemeli, çözülen mutlak yol upload kökünün içinde olmalı ve dosya adı test desenine uymalı (`^\d+-[0-9a-f]{8}\.jpg$` veya `--manifest` ile verilen `selftest-*.jpg`). Aksi halde atla ve `skippedUnsafe` sayısını artır. `inceleme.jpg` ve `mangala-oyunu.jpg` asla silinmez.
- `ENOENT` sessiz geçilir; `deletedRows`, `deletedFiles`, `skippedUnsafe`, `dryRun` alanlarını `state/cleanup-report.json` yazar.

- [ ] **Step 4: testi geçir**

Run: `cd /tmp/opencode/load-test && node verify-cleanup.mjs`
Expected: PASS; sentinel satır/dosya silinmiş, unrelated satır/dosya duruyor.

- [ ] **Step 5: ilerleme notunu güncelle (repo commit yok)**

`progress.md` dosyasına temizlik güvenlik testinin geçtiğini yaz.

---

### Task 5: Tam koşu, rapor, doğrulama ve teslim

**Files:**
- Create: `/tmp/opencode/load-test/run-all.mjs`
- Create: `/tmp/opencode/load-test/verify-report.mjs`
- Modify: `docs/superpowers/specs/2026-11-23-2000-gorsel-yuk-testi-design.md`

**Interfaces:**
- Consumes: Task 1–4 betikleri ve `state/baseline.json`, `state/http-metrics.json`, `state/service-metrics.json`, `state/cleanup-report.json`.
- Produces: `state/report.json`, güncellenmiş spec durumu ve ölçüm özeti, temizlenmiş veritabanı/dosya sistemi (unless `--keep-data`).

- [ ] **Step 1: `verify-report.mjs` doğrulama testini yaz**

```js
// /tmp/opencode/load-test/verify-report.mjs
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { REPORT_PATH, STATE_DIR, ROOT } from "./config.mjs";
import { loadEnv } from "./env.mjs";
loadEnv();
const { PrismaClient } = await import("@prisma/client");
const db = new PrismaClient();

const r = JSON.parse(await readFile(REPORT_PATH, "utf8"));
assert.equal(r.totals.uploads, 2000);
assert.equal(r.totals.failures, 0);
assert.equal(r.http.successes, 60);
assert.equal(r.service.successes, 1940);
for (const route of ["/", "/items", "/admin"]) {
  assert.ok(r.routes[route].baseline.p50 > 0);
  assert.ok(r.routes[route].loaded.p95 > 0);
}
for (const model of ["item", "device", "consumable", "changeRequest", "session"]) {
  assert.equal(r.afterCleanup.db[model], r.baseline.db[model], `${model} sayısı baseline’a dönmeli`);
}
assert.equal(r.afterCleanup.uploadFiles, r.baseline.uploadFiles);
assert.equal(r.afterCleanup.uploadBytes, r.baseline.uploadBytes);
assert.equal(r.cleanup.deletedRows > 0, true);
await db.$disconnect();
```

- [ ] **Step 2: testin başlangıçta başarısız olduğunu doğrula**

Run: `cd /tmp/opencode/load-test && node verify-report.mjs`
Expected: FAIL — `state/report.json` yok.

- [ ] **Step 3: `run-all.mjs` uygula**

Sıra: `session.mjs` → `make-images.mjs` → `baseline.mjs` → `http-leg.mjs` → `service-leg.mjs` → yüklü halde rota ölçümleri → `state/report.json` yaz → `cleanup.mjs` (unless `--keep-data`). Rota ölçümleri `baseline.mjs` ile aynı yöntemi kullanır ve `loaded` adı altında kaydedilir. `report.json` şu alanları içerir: `startedAt`, `finishedAt`, `totals{uploads,failures,wallMs,throughputPerSec}`, `routes{"/","/items","/admin":{baseline:{samples,p50,p95},loaded:{samples,p50,p95}}}`, `http{metrics}`, `service{metrics,perPhase}`, `baseline{db,uploadFiles,uploadBytes}`, `loadedSnapshot{db,uploadFiles,uploadBytes}`, `cleanup{...}`, `afterCleanup{db,uploadFiles,uploadBytes}`. Hiçbir alana token/`.env` değeri yazılmaz. `--keep-data` verilirse cleanup atlanır ve raporda `cleanup.skipped=true` olur; bu durumda `afterCleanup` alanı `loadedSnapshot` ile aynı olur ve verify-report bu durumu kabul eder.

- [ ] **Step 4: tam koşuyu çalıştır ve raporu doğrula**

Run: `cd /tmp/opencode/load-test && node run-all.mjs && node verify-report.mjs`
Expected: `verify-report.mjs` PASS; `state/report.json` içinde 2000 yükleme, 0 hata, tüm faz p50/p95 değerleri mevcut.

- [ ] **Step 5: bağımsız doğrulamaları çalıştır**

Run (repo kökünde):
```bash
git status -sb
npx prisma migrate status
npx tsc --noEmit --incremental false
npm test -- --runInBand
for p in / /items /devices /admin /onay-paneli; do printf '%s ' "$p"; curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' "http://localhost:3000$p"; done
```
Expected: git durumunda yalnızca `?? mangala-oyunu.jpg`; migration bekliyor değil; TypeScript temiz; testler geçiyor; `/` `/items` `/devices` 200, `/admin` ve `/onay-paneli` 307 `/login` (anon). Şema dosyası ve migration klasörü değişmemiş.

- [ ] **Step 6: spec’i güncelle ve commit et**

`docs/superpowers/specs/2026-11-23-2000-gorsel-yuk-testi-design.md` dosyasında durumu `**onaylandı ve uygulandı**` yap; altına kısa ölçüm özeti ekle: toplam süre, yükleme/s, HTTP p50/p95, üç fazın p50/p95, hata sayısı, dosya/DB artışı, temizlik sonrası durum.

Run:
```bash
git add docs/superpowers/specs/2026-11-23-2000-gorsel-yuk-testi-design.md
git commit -m "docs: record 2000-image load test results"
git status -sb
```
Expected: commit oluşur; çalışma ağacında yalnızca `?? mangala-oyunu.jpg` kalır.

- [ ] **Step 7: kullanıcıya özet ver**

Kullanıcıya şunları söyle: 2000 görsel üretildi, 60’ı gerçek formlardan 1940’ı servis katmanından yüklendi, toplam süre/throughput/p50/p95/hata sayısı ne kadar, temizliğin yapıldığı (veya `--keep-data` ile verinin korunduğu), geçici betiklerin `/tmp/opencode/load-test/` altında olduğu ve repo’ya yalnızca spec güncellemesinin gittiği.

## Self-Review

- **Spec coverage:** 2000 kopya ve adlandırma → Task 1; 60 HTTP / 20’şer / eşzamanlılık 5 → Task 2; 1940 servis / 10-50-100 → Task 3; ölçüm alanları → Task 1 + 2 + 3 + 5; temizlik → Task 4; “repo’ya yalnızca tasarım notu” → tüm görevlerde repo commit yok, Task 5’te yalnızca spec commit’i; `.env`/token gizliliği → Task 1 `loadEnv`/`session` ve tüm doğrulamalar.
- **Step scan:** her adım tek bir somut çıktı üretiyor; test adımlarında kesin sayılar ve davranışlar var; kod adımlarında imzalar ve alan adları sabit.
- **Type consistency:** `ManifestEntry` alanları (`leg`, `phase`, `kind`, `id`, `imagePath`, `sourceName`) tüm görevlerde aynı; faz adları `p10`/`p50`/`p100`; metrik alanları `successes`, `failures`, `p50`, `p95`, `totalMs` ortak.
- **Review Focus:** beş risk maddesinin her biri için bir doğrulama testi ilgili göreve bağlandı.
- **Proportion:** plan, geçici test altyapısının dosya ve veri sözleşmesini tanımlıyor; üretim kodu içermediği için spec’ten uzun ama gereksiz algoritma detayı yok.
