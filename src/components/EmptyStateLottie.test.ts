// Sade: Boş durumun anında görünen yer tutucusunu ve Lottie oynatıcısını doğrular.
// Teknik: bileşen kaynağında statik JSON importu, window korumalı lottie_light importu ve fetch yokluğu pinlenir; react-dom/server SSR çıktısında yer tutucu SVG'yi kanıtlar.
import { existsSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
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
    expect(source).toContain('import("lottie-web/build/player/lottie_light")');
    expect(source).not.toContain('import lottie from "lottie-web"');
    expect(source).not.toContain("fetch(");
    expect(source).toContain("typeof window");
    expect(source).toContain("animationData: animationData");
    expect(source).toContain("loop: true");
    expect(source).toContain("setSpeed(1)");
    expect(source).toContain("destroy()");
    expect(source).toContain('aria-hidden="true"');
    expect(source).toContain('h-[170px] w-[170px]');
  });

  it("sunucuda yer tutucu SVG prerender edilir", () => {
    const html = renderToStaticMarkup(createElement(EmptyStateLottie));

    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("h-[170px] w-[170px]");
    expect(html).toContain("<svg");
    expect(html).toContain("animate-pulse");
  });

  it("boş durum animasyon dosyası geçerli bir Lottie", () => {
    expect(data.fr).toBeGreaterThan(0);
    expect(data.op).toBeGreaterThan(data.fr);
    expect(data.layers.length).toBeGreaterThan(0);
  });
});
