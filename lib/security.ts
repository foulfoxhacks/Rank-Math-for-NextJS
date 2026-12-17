import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { RuntimeState } from "@/lib/rank-math";

export const ADMIN_COOKIE = "rank_math_admin";
const SESSION_SECONDS = 12 * 60 * 60;

function sameSecret(left: string, right: string) {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(left), digest(right));
}

const sign = (expires: string, token: string) => createHmac("sha256", token).update(`rank-math-session:${expires}`).digest("hex");

/** Returns a signed, expiring session value. Changing the admin token ends every session. */
export function createAdminSession(token: string, now = Date.now()) {
  const expires = String(now + SESSION_SECONDS * 1000);
  return `${expires}.${sign(expires, token)}`;
}

function validSession(request: Request, token: string) {
  const cookie = request.headers.get("cookie")?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${ADMIN_COOKIE}=`));
  const [expires, signature] = cookie?.slice(ADMIN_COOKIE.length + 1).split(".") ?? [];
  return Boolean(expires && signature && Number(expires) > Date.now() && sameSecret(signature, sign(expires, token)));
}

export function adminCookie(value: string) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${ADMIN_COOKIE}=${value}; Path=/api/rank-math; HttpOnly; SameSite=Strict; Max-Age=${value ? SESSION_SECONDS : 0}${secure}`;
}

export function isAdminToken(value: unknown) {
  const expected = process.env.RANK_MATH_ADMIN_TOKEN;
  return Boolean(expected && typeof value === "string" && sameSecret(value, expected));
}

export function rejectCrossOrigin(request: Request): Response | null {
  const origin = request.headers.get("origin");
  if (!origin) return null;
  // Behind a reverse proxy request.url can carry the internal host, so prefer the Host header.
  const host = request.headers.get("host") || new URL(request.url).host;
  if (URL.canParse(origin) && new URL(origin).host === host) return null;
  return Response.json({ error: "Cross-origin request rejected." }, { status: 403 });
}

/** Guards every admin read. Open only in development when no token is configured. */
export function authorizeAdmin(request: Request): Response | null {
  const expected = process.env.RANK_MATH_ADMIN_TOKEN;
  if (!expected) {
    if (process.env.NODE_ENV !== "production") return null;
    return Response.json({ error: "RANK_MATH_ADMIN_TOKEN is required in production." }, { status: 503 });
  }
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || request.headers.get("x-rank-math-token");
  if (isAdminToken(supplied) || validSession(request, expected)) return null;
  return Response.json({ error: "Sign in to continue." }, { status: 401, headers: { "Cache-Control": "no-store" } });
}

export function authorizeAdminMutation(request: Request): Response | null {
  return authorizeAdmin(request) ?? rejectCrossOrigin(request);
}

export function hasSeoCapability(state: RuntimeState, role: string, capability: string) {
  return Boolean(state.roles[role]?.includes(capability));
}
