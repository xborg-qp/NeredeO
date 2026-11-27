// Sade: Sunucu bir saat istek almazsa kendisini güvenli şekilde kapatır; yeni istek gelince süreyi sıfırlar.
// Teknik: Task 1 idle-guard'ını kurar, eşik dolunca açık istekleri bitirip boş bağlantıları kapatır ve 0 koduyla çıkar; ardından Next standalone server.js yüklenir.
/* eslint-disable @typescript-eslint/no-require-imports -- Next standalone girişi pakette CommonJS olarak çalışır. */

const { createIdleGuard } = require("./idle-guard.js");

function minutesFromEnv() {
  const raw = process.env.NEREDEO_IDLE_MINUTES;
  if (raw === undefined || raw.trim() === "") return 60;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 60;
}

function checkMsFromEnv() {
  const raw = process.env.NEREDEO_IDLE_CHECK_MS;
  if (raw === undefined || raw.trim() === "") return 30000;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 30000;
}

const minutes = minutesFromEnv();
let exiting = false;

createIdleGuard({
  http: require("http"),
  https: require("https"),
  idleMs: minutes === 0 ? 0 : minutes * 60 * 1000,
  checkMs: checkMsFromEnv(),
  onIdle(servers) {
    if (exiting) return;
    exiting = true;
    process.stdout.write(
      `[BILGI] ${minutes} dakika boyunca istek gelmedi; NeredeO sunucusu güvenli şekilde kapatılıyor.\n`
    );

    const fallback = setTimeout(() => process.exit(0), 10000);
    fallback.unref?.();

    let pending = servers.length;
    const done = () => {
      pending -= 1;
      if (pending <= 0) {
        clearTimeout(fallback);
        process.exit(0);
      }
    };

    if (pending === 0) {
      clearTimeout(fallback);
      process.exit(0);
      return;
    }

    for (const server of servers) {
      try {
        server.close(done);
        if (typeof server.closeIdleConnections === "function") server.closeIdleConnections();
      } catch {
        done();
      }
    }
  },
});

require("./server.js");
