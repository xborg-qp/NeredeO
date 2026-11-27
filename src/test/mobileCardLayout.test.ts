// Sade: Üç herkese açık liste kartının dar ekranda dikey, geniş ekranda yatay kaldığını korur.
// Teknik: Kaynak dosyalar okunur; görsel doğrulama kullanıcı tarafından telefonda yapılır.
import { readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const PAGES = [
  "src/app/page.tsx",
  "src/app/items/page.tsx",
  "src/app/devices/page.tsx",
];

function source(relative: string): string {
  return readFileSync(path.join(process.cwd(), relative), "utf8");
}

describe("liste kartları mobil düzen", () => {
  it.each(PAGES)("%s kartı dar ekranda dikey, geniş ekranda yatay", (file) => {
    const text = source(file);
    expect(text).toContain('flex flex-col gap-3 p-4 sm:flex-row sm:gap-4');
    expect(text).toContain('w-full sm:w-[170px] sm:shrink-0');
    expect(text).toContain('h-40 w-full rounded object-cover sm:h-[170px] sm:w-[170px]');
    expect(text).toContain('flex h-40 w-full items-center justify-center rounded bg-gray-100 text-center text-sm text-gray-400 sm:h-[170px] sm:w-[170px]');
    expect(text).toContain('flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3');
    expect(text).toContain('min-w-0 space-y-2 break-words');
    expect(text).toContain('label="Ekleyen" className="self-start" />');
    expect(text).toContain('justify-between gap-2 border-t px-4 py-3');
  });

  it.each(PAGES)("%s masaüstü sabit 170px görsel sınıflarını koruyor", (file) => {
    const text = source(file);
    expect(text).not.toContain('className="w-[170px] shrink-0"');
    expect(text).not.toContain('className="h-[170px] w-[170px] rounded object-cover"');
    expect(text).toContain('sm:w-[170px]');
    expect(text).toContain('sm:h-[170px]');
  });
});
