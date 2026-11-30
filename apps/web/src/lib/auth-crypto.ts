import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const parameters = { N: 2 ** 17, r: 8, p: 1, maxmem: 160 * 1024 ** 2 };

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, parameters, (error, key) => error ? reject(error) : resolve(key));
  });
}

export function normalizeEmail(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const email = input.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

export function usernameIsValid(input: unknown): input is string {
  return typeof input === "string" && /^(?=.*[a-z_])[a-z0-9_]{3,32}$/.test(input);
}

export function passwordIsValid(input: unknown, registration = true): input is string {
  if (typeof input !== "string" || input.length > 256) return false;
  const length = Array.from(input).length;
  return length >= (registration ? 15 : 1) && length <= 128;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `scrypt:131072:8:1:${salt.toString("hex")}:${key.toString("hex")}`;
}

export async function verifyPassword(password: string, hash?: string): Promise<boolean> {
  const match = hash?.match(/^scrypt:131072:8:1:([0-9a-f]{32}):([0-9a-f]{128})$/);
  const salt = match?.[1] ? Buffer.from(match[1], "hex") : Buffer.alloc(16);
  const expected = match?.[2] ? Buffer.from(match[2], "hex") : Buffer.alloc(64);
  const equal = timingSafeEqual(await derive(password, salt), expected);
  return Boolean(match) && equal;
}

export const SESSION_COOKIE = "__Host-arrakis_session";
export const SESSION_SECONDS = 7 * 24 * 60 * 60;
export const sessionCookieOptions = {
  secure: true, httpOnly: true, sameSite: "lax", path: "/", maxAge: SESSION_SECONDS,
} as const;
export const newSessionToken = () => randomBytes(32).toString("base64url");
export const sessionTokenIsValid = (token: string | undefined): token is string =>
  typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);
export const hashSessionToken = (token: string) => createHash("sha256").update(token).digest("hex");
export const telemetryScope = (token: string) =>
  createHash("sha256").update("arrakis telemetry:").update(token).digest("hex");
