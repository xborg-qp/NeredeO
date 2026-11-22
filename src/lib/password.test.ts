// Sade: Şifre saklama ve doğrulamayı korur.
// Teknik: scrypt hash doğrulanır; yanlış şifre reddedilir; eski düz metin şifre kabul edilip yeniden hash için işaretlenir.
import { describe, expect, it } from "vitest";
import { hashPassword, isPasswordHash, verifyAdminPassword, verifyStoredPassword } from "./password";

describe("password helpers", () => {
  it("hashPassword produces a verifiable scrypt hash", () => {
    const hash = hashPassword("secret-123");
    expect(isPasswordHash(hash)).toBe(true);
    expect(hash).not.toContain("secret-123");
    expect(verifyStoredPassword("secret-123", hash)).toEqual({ valid: true, needsRehash: false });
  });

  it("verifyStoredPassword rejects wrong password for hash", () => {
    const hash = hashPassword("secret-123");
    expect(verifyStoredPassword("wrong", hash)).toEqual({ valid: false, needsRehash: false });
  });

  it("legacy plaintext is accepted and marked for rehash", () => {
    expect(verifyStoredPassword("secret", "secret")).toEqual({ valid: true, needsRehash: true });
    expect(verifyAdminPassword("secret", "secret")).toBe(true);
  });

  it("verifyStoredPassword rejects invalid or missing stored values", () => {
    expect(verifyStoredPassword("wrong", "secret")).toEqual({ valid: false, needsRehash: false });
    expect(verifyStoredPassword("secret", undefined)).toEqual({ valid: false, needsRehash: false });
    expect(verifyStoredPassword("", "secret")).toEqual({ valid: false, needsRehash: false });
  });
});
