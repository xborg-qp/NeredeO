// Sade: Boşta kalan sunucunun eşik dolmadan kapanmadığını ve istek gelince süresinin yenilendiğini doğrular.
// Teknik: EventEmitter sahte sunucu, sahte http/https ve kontrol edilebilir now/schedule/cancel ile createIdleGuard saf olarak sınanır.
import { EventEmitter } from "node:events";
import { describe, expect, it, vi } from "vitest";
import { createIdleGuard } from "./idle-guard.js";

describe("idle guard", () => {
  it("istek sayacını sıfırlar, eşik dolmadan kapatmaz, dolduktan sonra bir kez kapatır", () => {
    let time = 0;
    const server = new EventEmitter();
    const fakeHttp = { createServer: () => server };
    const fakeHttps = { createServer: () => server };
    const closed: unknown[][] = [];
    const schedule = vi.fn(() => 42);
    const cancel = vi.fn();
    const guard = createIdleGuard({
      http: fakeHttp,
      https: fakeHttps,
      now: () => time,
      schedule,
      cancel,
      idleMs: 60000,
      checkMs: 1000,
      onIdle: (servers: unknown[]) => closed.push(servers),
    });

    expect(schedule).toHaveBeenCalledWith(expect.any(Function), 1000);

    const created = fakeHttp.createServer();
    expect(created).toBe(server);

    time = 50000;
    guard.tick();
    expect(closed).toHaveLength(0);

    server.emit("request");
    time = 100000;
    guard.tick();
    expect(closed).toHaveLength(0);

    time = 110000;
    guard.tick();
    guard.tick();
    expect(closed).toHaveLength(1);

    guard.dispose();
    expect(cancel).toHaveBeenCalledWith(42);
  });

  it("idleMs=0 kapatmaz ve dispose yamaları/zamanlayıcıyı geri alır", () => {
    const server = new EventEmitter();
    const original = () => server;
    const fakeHttp = { createServer: original };
    const originalHttps = () => server;
    const fakeHttps = { createServer: originalHttps };
    const onIdle = vi.fn();
    const guard = createIdleGuard({
      http: fakeHttp,
      https: fakeHttps,
      now: () => 0,
      schedule: () => 7,
      cancel: vi.fn(),
      idleMs: 0,
      onIdle,
    });

    expect(fakeHttp.createServer).not.toBe(original);
    guard.tick();
    expect(onIdle).not.toHaveBeenCalled();

    guard.dispose();
    expect(fakeHttp.createServer).toBe(original);
    expect(fakeHttps.createServer).toBe(originalHttps);
  });

  it("iki sunucu yakalanır ve onIdle argümanında servers() ile aynı listeyi verir", () => {
    let time = 0;
    const httpServer = new EventEmitter();
    const httpsServer = new EventEmitter();
    const fakeHttp = { createServer: () => httpServer };
    const fakeHttps = { createServer: () => httpsServer };
    let notified: unknown[] | undefined;
    const guard = createIdleGuard({
      http: fakeHttp,
      https: fakeHttps,
      now: () => time,
      schedule: () => 1,
      cancel: () => {},
      idleMs: 1000,
      checkMs: 100,
      onIdle: (servers: unknown[]) => {
        notified = servers;
      },
    });

    const createdHttp = fakeHttp.createServer();
    const createdHttps = fakeHttps.createServer();
    expect(guard.servers()).toEqual([createdHttp, createdHttps]);

    time = 1000;
    guard.tick();
    expect(notified).toBe(guard.servers());
    expect(notified).toEqual([httpServer, httpsServer]);

    guard.dispose();
  });

  it("dispose sonrası tick çağrılsa bile onIdle tetiklenmez", () => {
    let time = 0;
    const server = new EventEmitter();
    const fakeHttp = { createServer: () => server };
    const fakeHttps = { createServer: () => server };
    const onIdle = vi.fn();
    const guard = createIdleGuard({
      http: fakeHttp,
      https: fakeHttps,
      now: () => time,
      schedule: () => 1,
      cancel: () => {},
      idleMs: 1000,
      checkMs: 100,
      onIdle,
    });

    fakeHttp.createServer();
    guard.dispose();

    time = 5000;
    guard.tick();
    expect(onIdle).not.toHaveBeenCalled();
  });
});
