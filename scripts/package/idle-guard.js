// Sade: Sunucuya istek gelmediğinde tek seferlik güvenli kapanma sinyali verir; istek gelince süreyi sıfırlar.
// Teknik: http/https createServer yamaları request olayında lastActivity'yi tazeler; tick eşiği aşınca onIdle'ı bir kez çağırır, dispose korumayı etkisizleştirip yamaları, dinleyicileri ve zamanlayıcıyı geri alır.

function createIdleGuard(options) {
  const {
    http,
    https,
    now = Date.now,
    schedule = (fn, ms) => setInterval(fn, ms),
    cancel = (id) => clearInterval(id),
    idleMs = 3600000,
    checkMs = 30000,
    onIdle = () => {},
  } = options;

  const captured = [];
  let lastActivity = now();
  let closed = false;

  function noteActivity() {
    lastActivity = now();
  }

  function servers() {
    return captured;
  }

  function tick() {
    if (closed || idleMs === 0) return;
    if (now() - lastActivity >= idleMs) {
      closed = true;
      onIdle(servers());
    }
  }

  function wrap(createServer) {
    return function (...args) {
      const server = createServer.apply(this, args);
      if (!captured.includes(server)) {
        captured.push(server);
        server.on("request", noteActivity);
      }
      return server;
    };
  }

  const originalHttp = http.createServer;
  const originalHttps = https.createServer;
  http.createServer = wrap(originalHttp);
  https.createServer = wrap(originalHttps);

  const timer = idleMs === 0 ? null : schedule(tick, checkMs);

  function dispose() {
    closed = true;
    if (timer !== null) cancel(timer);
    http.createServer = originalHttp;
    https.createServer = originalHttps;
    for (const server of captured) {
      server.off("request", noteActivity);
    }
  }

  return { noteActivity, tick, dispose, servers };
}

module.exports = { createIdleGuard };
