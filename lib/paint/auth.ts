// Who's allowed in on the painting page, and how we remember them.
//
// Two shared codes, no individual accounts:
//   - PAINT_ADMIN_CODE  (Vercel env var) — Steven's admin side.
//   - PAINT_PAINTER_CODE (Vercel env var) — the code painters are given.
//     The admin can replace it from the admin page; the replacement lives
//     in the database (hashed) and wins over the env var from then on.
// A correct code sets a signed, httpOnly cookie carrying only the role and
// an expiry. The signing key is derived from the admin code, so changing
// that code signs everyone out. Wrong guesses are counted per address and
// overall (see recentFailures) before any code is even compared.
import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { dbConfigured, getSetting, recentFailures, recordFailure, setSetting } from "@/lib/paint/db";
import { makeRateLimiter } from "@/lib/rate-limit";

export type Role = "painter" | "admin";
export type Session = { role: Role };

const SESSION_COOKIE = "paint_session";
const DEVICE_COOKIE = "paint_device";
const PAINTER_DAYS = 180;
const ADMIN_DAYS = 30;

export const codesConfigured = (): boolean => Boolean(process.env.PAINT_ADMIN_CODE);

const sha = (s: string) => crypto.createHash("sha256").update(s).digest();
const equal = (a: string, b: string) => crypto.timingSafeEqual(sha(a), sha(b));
const signingKey = () => sha(`paint-session|${process.env.PAINT_ADMIN_CODE ?? ""}`);
const sign = (payload: string) => crypto.createHmac("sha256", signingKey()).update(payload).digest("base64url");

// scrypt for the painter code stored in the database: slow to brute-force
// if the database ever leaked, cheap enough for one check per login.
function hashCode(code: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(code.normalize("NFKC"), salt, 32).toString("hex");
  return `${salt}:${hash}`;
}
function checkHash(code: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const got = crypto.scryptSync(code.normalize("NFKC"), salt, 32);
  return crypto.timingSafeEqual(got, Buffer.from(hash, "hex"));
}

/** The painter code currently in force: the database one if the admin set one, else the env var. */
async function painterCodeMatches(code: string): Promise<boolean> {
  const stored = await getSetting("painter_code_hash");
  if (stored) return checkHash(code, stored);
  const env = process.env.PAINT_PAINTER_CODE;
  return Boolean(env) && equal(code, env!);
}

export async function setPainterCode(code: string): Promise<void> {
  await setSetting("painter_code_hash", hashCode(code));
}

/** Per-instance first line (shared church Wi-Fi counts as one address, so generous); the database count below is the real ceiling. */
const burst = makeRateLimiter(40, 15 * 60_000);

export type LoginResult = { ok: true; role: Role } | { ok: false; reason: "wrong" | "slow_down" | "not_set_up" };

/** Check a code (admin first, then painter) with wrong-guess limits. */
export async function attemptLogin(rawCode: string, ip: string): Promise<LoginResult> {
  if (!codesConfigured() || !dbConfigured()) return { ok: false, reason: "not_set_up" };
  const code = rawCode.trim();
  if (burst(ip)) return { ok: false, reason: "slow_down" };
  const failures = await recentFailures(ip);
  if (failures.ip >= 8 || failures.all >= 150) return { ok: false, reason: "slow_down" };

  const admin = process.env.PAINT_ADMIN_CODE!;
  if (code && equal(code, admin)) return { ok: true, role: "admin" };
  if (code && (await painterCodeMatches(code))) return { ok: true, role: "painter" };
  await recordFailure(ip);
  return { ok: false, reason: "wrong" };
}

// ---- session cookie ------------------------------------------------------

function token(role: Role): string {
  const exp = Date.now() + (role === "admin" ? ADMIN_DAYS : PAINTER_DAYS) * 86_400_000;
  const payload = `${role}.${exp}`;
  return `${payload}.${sign(payload)}`;
}

function parseToken(t: string | undefined): Session | null {
  if (!t) return null;
  const [role, exp, sig] = t.split(".");
  if ((role !== "painter" && role !== "admin") || !exp || !sig) return null;
  const expected = sign(`${role}.${exp}`);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  if (Number(exp) < Date.now()) return null;
  return { role };
}

const cookieOpts = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/paint" };

/** Only from a Server Function or Route Handler (cookies can't be set while rendering). */
export async function startSession(role: Role): Promise<void> {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token(role), { ...cookieOpts, maxAge: (role === "admin" ? ADMIN_DAYS : PAINTER_DAYS) * 86_400 });
  if (!jar.get(DEVICE_COOKIE)?.value) {
    jar.set(DEVICE_COOKIE, crypto.randomBytes(16).toString("hex"), { ...cookieOpts, maxAge: 400 * 86_400 });
  }
}

export async function endSession(): Promise<void> {
  (await cookies()).delete({ name: SESSION_COOKIE, path: "/paint" });
}

export async function getSession(): Promise<Session | null> {
  if (!codesConfigured()) return null;
  return parseToken((await cookies()).get(SESSION_COOKIE)?.value);
}

/** A random id per phone/browser, so painters can edit the sign-ups they made. */
export async function getDeviceId(): Promise<string> {
  return (await cookies()).get(DEVICE_COOKIE)?.value ?? "";
}
