// Sade: Boş durum animasyonunun dosyasını, yolunu ve istemci bileşenini doğrular.
// Teknik: node:fs ile varlık ve bileşen kaynağı okunur; Lottie alanları tipli cast ile kontrol edilir; appPath alt klasör prefixini pinler, DOM bağımlılığı eklenmez.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { appPath } from "../lib/paths";

type LottieData = { nm: string; fr: number; op: number; layers: unknown[] };

const componentPath = new URL("./EmptyStateLottie.tsx", import.meta.url);
const assetPath = new URL("../../public/animations/deneme_animasyon.json", import.meta.url);
const data = JSON.parse(readFileSync(assetPath, "utf8")) as LottieData;

describe("boş durum Lottie animasyonu", () => {
  it("istemci bileşeni lottie oynatıcısını kurar", () => {
    expect(existsSync(componentPath)).toBe(true);
    const source = readFileSync(componentPath, "utf8");
    expect(source).toContain('"use client"');
    expect(source).toContain("loadAnimation");
  });

  it("boş durum animasyon dosyası geçerli bir Lottie", () => {
    expect(data.fr).toBeGreaterThan(0);
    expect(data.op).toBeGreaterThan(data.fr);
    expect(data.layers.length).toBeGreaterThan(0);
  });

  it("animasyon yolu alt klasör deploy'da prefixlenir", () => {
    expect(appPath("/animations/deneme_animasyon.json", "/neredeo"))
      .toBe("/neredeo/animations/deneme_animasyon.json");
    expect(appPath("/animations/deneme_animasyon.json", ""))
      .toBe("/animations/deneme_animasyon.json");
  });
});
