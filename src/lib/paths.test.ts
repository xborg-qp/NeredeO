// Sade: Base path_url üretimini doğrular.
// Teknik: Kök deployda yol değişmez; alt klasörde prefix eklenir; çift prefix önlenir; string olmayan değer boş sayılır.
import { afterEach, describe, expect, it, vi } from "vitest";
import { appPath, normalizeBasePath, stripBasePath, uploadUrl } from "./paths";

describe("normalizeBasePath", () => {
  it.each([
    ["", ""],
    ["/", ""],
    ["///", ""],
    ["   ", ""],
    ["/neredeo", "/neredeo"],
    ["/neredeo/", "/neredeo"],
    ["neredeo", "/neredeo"],
    ["//neredeo//", "/neredeo"],
    ["  /neredeo  ", "/neredeo"],
    ["/a/b", "/a/b"],
  ])("normalizeBasePath(%j) === %j", (input, expected) => {
    expect(normalizeBasePath(input)).toBe(expected);
  });

  it("string olmayan değeri boş kabul eder", () => {
    expect(normalizeBasePath(null)).toBe("");
    expect(normalizeBasePath(undefined)).toBe("");
  });
});

describe("appPath", () => {
  it("kök deploy'da yolu değiştirmez", () => {
    expect(appPath("/items", "")).toBe("/items");
    expect(appPath("/", "")).toBe("/");
  });

  it("alt klasör deploy'da yolu prefixler", () => {
    expect(appPath("/items", "/neredeo")).toBe("/neredeo/items");
    expect(appPath("/", "/neredeo")).toBe("/neredeo");
  });

  it("zaten prefixlenmiş yolu iki kez prefixlemez", () => {
    expect(appPath("/neredeo/items", "/neredeo")).toBe("/neredeo/items");
    expect(appPath("/neredeo", "/neredeo")).toBe("/neredeo");
  });

  it("mutlak dış URL ve göreli yolu dokunmadan bırakır", () => {
    expect(appPath("https://example.com/a", "/neredeo")).toBe("https://example.com/a");
    expect(appPath("relative/path", "/neredeo")).toBe("relative/path");
  });
});

describe("uploadUrl", () => {
  it("boş değerleri null döndürür", () => {
    expect(uploadUrl(null)).toBeNull();
    expect(uploadUrl(undefined)).toBeNull();
  });

  it("ham uploads yolunu basePath ile birleştirir", () => {
    expect(uploadUrl("/uploads/a.png", "")).toBe("/uploads/a.png");
    expect(uploadUrl("/uploads/a.png", "/neredeo")).toBe("/neredeo/uploads/a.png");
  });

  it("dış URL ve data URI'leri değiştirmez", () => {
    expect(uploadUrl("https://cdn.example.com/a.png", "/neredeo")).toBe("https://cdn.example.com/a.png");
    expect(uploadUrl("data:image/png;base64,AAA", "/neredeo")).toBe("data:image/png;base64,AAA");
  });
});

describe("stripBasePath", () => {
  it("basePath yoksa yolu değiştirmez", () => {
    expect(stripBasePath("/items", "")).toBe("/items");
  });

  it("prefixli yolu app-relative yola indirger", () => {
    expect(stripBasePath("/neredeo/items", "/neredeo")).toBe("/items");
    expect(stripBasePath("/neredeo", "/neredeo")).toBe("/");
  });

  it("prefix içermeyen yolu değiştirmez", () => {
    expect(stripBasePath("/items", "/neredeo")).toBe("/items");
  });

  it("segment sınırı olmadan eşleşmez", () => {
    expect(stripBasePath("/neredeox/items", "/neredeo")).toBe("/neredeox/items");
  });
});

describe("BASE_PATH", () => {
  const original = process.env.NEXT_PUBLIC_BASE_PATH;

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    if (original === undefined) delete process.env.NEXT_PUBLIC_BASE_PATH;
    else process.env.NEXT_PUBLIC_BASE_PATH = original;
  });

  it("NEXT_PUBLIC_BASE_PATH ortam değişkenini okur", async () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/subpath/");
    vi.resetModules();
    const loaded = await import("./paths");
    expect(loaded.BASE_PATH).toBe("/subpath");
  });

  it("değişken yoksa kök deploy kabul edilir", async () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "");
    vi.resetModules();
    const loaded = await import("./paths");
    expect(loaded.BASE_PATH).toBe("");
  });
});
