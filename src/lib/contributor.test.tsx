// Sade: Katkı sahibi rozetinin görünümünü doğrular.
// Teknik: Palet rengi ada göre kararlı; baş harfler ve avatar rengi gösterilir; createdBy boşsa bilinmiyor rozeti basılır.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ContributorBadge from "@/components/ContributorBadge";
import { AVATAR_COLORS, FALLBACK_AVATAR_COLOR, avatarColor, initialsOf } from "./contributor";

describe("katkı rozeti yardımcıları", () => {
  it.each([
    ["Ali Veli", "AV"],
    ["  Ayşe   Yılmaz  ", "AY"],
    ["Zeynep", "Z"],
    ["Çiğdem Öztürk", "ÇÖ"],
    ["ali veli", "AV"],
  ])("%s adından %s baş harflerini üretir", (name, expected) => {
    expect(initialsOf(name)).toBe(expected);
  });

  it.each([undefined, null, "", "   "])("boş ad (%s) için güvenli fallback üretir", (name) => {
    expect(initialsOf(name)).toBe("?");
  });

  it("aynı ad için aynı palet rengini, boş ad için sabit rengi döndürür", () => {
    expect(avatarColor("Ali Veli")).toBe(avatarColor("Ali Veli"));
    expect(AVATAR_COLORS).toContain(avatarColor("Ali Veli"));
    expect(avatarColor(undefined)).toBe(FALLBACK_AVATAR_COLOR);
    expect(avatarColor("")).toBe(FALLBACK_AVATAR_COLOR);
  });
});

describe("ContributorBadge", () => {
  it("baş harfleri, adı ve verilen avatar rengini gösterir", () => {
    const html = renderToStaticMarkup(
      <ContributorBadge name="Ayşe Yılmaz" avatarColor="#123456" />
    );
    expect(html).toContain("AY");
    expect(html).toContain("Ayşe Yılmaz");
    expect(html).toContain("#123456");
    expect(html).toContain("rounded-full");
  });

  it("etiket verildiğinde Ekleyen/Onaylayan rolünü gösterir", () => {
    const html = renderToStaticMarkup(
      <ContributorBadge name="Ali Veli" label="Onaylayan" />
    );
    expect(html).toContain("Onaylayan");
    expect(html).toContain("Ali Veli");
  });

  it("createdBy null olduğunda kırılmadan bilinmiyor rozeti gösterir", () => {
    const html = renderToStaticMarkup(<ContributorBadge name={null} label="Ekleyen" />);
    expect(html).toContain("?");
    expect(html).toContain("Bilinmiyor");
    expect(html).toContain("Ekleyen");
  });
});
