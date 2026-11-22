// Sade: Şifreyi geri okunamaz hale çevirir ve girişte doğrular; aynı şifre bile her seferinde farklı saklanır.
// Teknik: Node crypto scrypt (N=16384, r=8, p=1) + 16 bayt rastgele tuz; "scrypt$N$r$p$tuz$özet" biçimi; karşılaştırma timingSafeEqual ile sabit sürede yapılır; düz metin eski kayıtlar needsRehash ile taşınır.
import { randomBytes, scryptSync, timingSafeEqual } from "crypto";

const SCRYPT_PREFIX = "scrypt";
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LEN = 64;
const SALT_LEN = 16;

export function isPasswordHash(stored: string) {
  return stored.startsWith(`${SCRYPT_PREFIX}$`);
}

export function hashPassword(password: string) {
  const salt = randomBytes(SALT_LEN);
  const derived = scryptSync(password, salt, KEY_LEN, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P });
  return [
    SCRYPT_PREFIX,
    String(SCRYPT_N),
    String(SCRYPT_R),
    String(SCRYPT_P),
    salt.toString("base64"),
    Buffer.from(derived).toString("base64"),
  ].join("$");
}

function verifyHash(password: string, stored: string) {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== SCRYPT_PREFIX) return false;
  const [, nStr, rStr, pStr, saltB64, hashB64] = parts;
  const N = Number(nStr);
  const r = Number(rStr);
  const p = Number(pStr);
  if (!Number.isFinite(N) || !Number.isFinite(r) || !Number.isFinite(p)) return false;
  try {
    const salt = Buffer.from(saltB64, "base64");
    const expected = Buffer.from(hashB64, "base64");
    const derived = scryptSync(password, salt, expected.length, { N, r, p });
    if (derived.length !== expected.length) return false;
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function verifyAdminPassword(password: string, expected: string | undefined) {
  return verifyStoredPassword(password, expected).valid;
}

export function verifyStoredPassword(password: string, stored: string | undefined): { valid: boolean; needsRehash: boolean } {
  if (!stored) return { valid: false, needsRehash: false };
  if (isPasswordHash(stored)) {
    return { valid: verifyHash(password, stored), needsRehash: false };
  }
  // Legacy plaintext (DB/env) migration path
  const valid = password === stored;
  return { valid, needsRehash: valid };
}
