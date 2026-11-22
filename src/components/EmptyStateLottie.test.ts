// Sade: Boş durum animasyonunun dosyasını, yolunu, istemci bileşenini ve SSR güvenliğini doğrular.
// Teknik: node:fs ile varlık ve bileşen kaynağı okunur; Lottie alanları tipli cast ile kontrol edilir; appPath alt klasör prefixini pinler; react-dom/server bileşenin sunucuda document gerektirmeden prerender edildiğini kanıtlar.
import { existsSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { appPath } from "../lib/paths";
import EmptyStateLottie from "./EmptyStateLottie";

type LottieData = { nm: string; fr: number; op: number; layers: unknown[] };

const componentPath = new URL("./EmptyStateLottie.tsx", import.meta.url);
const assetPath = new URL("../../public/animations/bos-durum-animasyonu.json", import.meta.url);
const data = JSON.parse(readFileSync(assetPath, "utf8")) as LottieData;

describe("boş durum Lottie animasyonu", () => {
  it("istemci bileşeni lottie oynatıcısını kurar", () => {
    expect(existsSync(componentPath)).toBe(true);
    const source = readFileSync(componentPath, "utf8");
    expect(source).toContain('"use client"');
    expect(source).toContain("loadAnimation");
    expect(source).toContain('import("lottie-web")');
    expect(source).not.toContain('import lottie from "lottie-web"');
    expect(source).toContain("appPath(ANIMATION_PATH)");
    expect(source).toContain("loop: true");
    expect(source).toContain("setSpeed(1)");
    expect(source).toContain("destroy()");
    expect(source).toContain('aria-hidden="true"');
    expect(source).toContain('h-[170px] w-[170px]');
  });

  it("sunucuda document gerektirmeden boş div olarak prerender edilir", () => {
    const html = renderToStaticMarkup(createElement(EmptyStateLottie));

    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("h-[170px] w-[170px]");
  });

  it("boş durum animasyon dosyası geçerli bir Lottie", () => {
    expect(data.fr).toBeGreaterThan(0);
    expect(data.op).toBeGreaterThan(data.fr);
    expect(data.layers.length).toBeGreaterThan(0);
  });

  it("animasyon yolu alt klasör deploy'da prefixlenir", () => {
    expect(appPath("/animations/bos-durum-animasyonu.json", "/neredeo"))
      .toBe("/neredeo/animations/bos-durum-animasyonu.json");
    expect(appPath("/animations/bos-durum-animasyonu.json", ""))
      .toBe("/animations/bos-durum-animasyonu.json");
  });
});
