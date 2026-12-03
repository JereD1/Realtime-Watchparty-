// lib/session.ts
// The admin's sign-in: one password (ADMIN_PASSWORD), and a cookie that proves
// it was typed, signed with a key made from that password. Changing the password
// signs everyone out. Uses Web Crypto, so it works in the middleware too.

export const COOKIE = "wp_admin";
export const DAYS = 30;

const encoder = new TextEncoder();

async function key(password: string): Promise<CryptoKey> {
  const raw = await crypto.subtle.digest("SHA-256", encoder.encode(`watchparty-admin:${password}`));
  return crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
const bytes = (h: string) => new Uint8Array((h.match(/../g) ?? []).map((b) => parseInt(b, 16)));

/** A cookie value that lasts DAYS days */
export async function signSession(password: string, now = Date.now()): Promise<string> {
  const until = String(now + DAYS * 864e5);
  return `${until}.${hex(await crypto.subtle.sign("HMAC", await key(password), encoder.encode(until)))}`;
}

export async function validSession(value: string | undefined, password: string | undefined, now = Date.now()): Promise<boolean> {
  if (!value || !password) return false;
  const [until, sig] = value.split(".");
  if (!/^\d+$/.test(until ?? "") || Number(until) < now || !/^[0-9a-f]{64}$/.test(sig ?? "")) return false;
  return crypto.subtle.verify("HMAC", await key(password), bytes(sig), encoder.encode(until));
}

/** The typed password against the real one, taking the same time either way */
export async function samePassword(typed: string, password: string): Promise<boolean> {
  const [a, b] = await Promise.all([crypto.subtle.digest("SHA-256", encoder.encode(typed)), crypto.subtle.digest("SHA-256", encoder.encode(password))]);
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
