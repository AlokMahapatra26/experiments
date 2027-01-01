import type { Context, Next } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";

export type PartnerId = "A" | "B";

export interface SessionUser {
  partner: PartnerId;
  name: string;
  exp: number;
}

export type AppBindings = Env & {
  AUTH_SECRET?: string;
  PARTNER_A_NAME?: string;
  PARTNER_B_NAME?: string;
  PARTNER_A_PASS?: string;
  PARTNER_B_PASS?: string;
};

export interface AppVariables {
  user: SessionUser;
}

const COOKIE_NAME = "our_vault_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str: string): Uint8Array<ArrayBuffer> {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (str.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function getHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

/** Constant-time string comparison using SHA-256 digests so lengths don't leak. */
export async function timingSafeStringEqual(a: string, b: string): Promise<boolean> {
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(a)),
    crypto.subtle.digest("SHA-256", encoder.encode(b)),
  ]);
  const viewA = new Uint8Array(hashA);
  const viewB = new Uint8Array(hashB);
  let diff = 0;
  for (let i = 0; i < viewA.length; i++) {
    diff |= viewA[i] ^ viewB[i];
  }
  return diff === 0;
}

export async function signSessionToken(payload: SessionUser, secret: string): Promise<string> {
  const body = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await getHmacKey(secret);
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(body));
  return `${body}.${toBase64Url(new Uint8Array(sig))}`;
}

export async function verifySessionToken(token: string, secret: string): Promise<SessionUser | null> {
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return null;

  const body = token.slice(0, dotIdx);
  const sigStr = token.slice(dotIdx + 1);

  try {
    const key = await getHmacKey(secret);
    const sigBytes = fromBase64Url(sigStr);
    const valid = await crypto.subtle.verify("HMAC", key, sigBytes, encoder.encode(body));
    if (!valid) return null;

    const parsed = JSON.parse(decoder.decode(fromBase64Url(body))) as SessionUser;
    if (!parsed || (parsed.partner !== "A" && parsed.partner !== "B")) return null;
    if (typeof parsed.exp !== "number" || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getAuthSecret(env: AppBindings): string {
  if (!env.AUTH_SECRET) {
    throw new Error("AUTH_SECRET is not configured");
  }
  return env.AUTH_SECRET;
}

export function setSessionCookie(c: Context, token: string): void {
  const isHttps = new URL(c.req.url).protocol === "https:";
  setCookie(c, COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "Lax",
    secure: isHttps,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(c: Context): void {
  deleteCookie(c, COOKIE_NAME, { path: "/" });
}

export function getSessionCookie(c: Context): string | undefined {
  return getCookie(c, COOKIE_NAME);
}

export async function requireAuth(
  c: Context<{ Bindings: AppBindings; Variables: AppVariables }>,
  next: Next
) {
  const token = getSessionCookie(c);
  if (!token) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  const secret = getAuthSecret(c.env);
  const user = await verifySessionToken(token, secret);
  if (!user) {
    return c.json({ error: "Session expired or invalid" }, 401);
  }
  c.set("user", user);
  await next();
}
