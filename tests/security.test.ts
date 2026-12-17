import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { adminCookie, authorizeAdmin, authorizeAdminMutation, createAdminSession } from "../lib/security.ts";
import { serializeJsonLd } from "../lib/seo/json-ld.ts";

const env = process.env as Record<string, string | undefined>;
const request = (headers: Record<string, string> = {}) => new Request("https://site.test/api/rank-math/state", { method: "PATCH", headers });

afterEach(() => { delete env.RANK_MATH_ADMIN_TOKEN; delete env.NODE_ENV; });

test("production refuses mutations when no admin token is configured", () => {
  env.NODE_ENV = "production";
  assert.equal(authorizeAdminMutation(request())?.status, 503);
});

test("development works without a token", () => {
  env.NODE_ENV = "development";
  assert.equal(authorizeAdminMutation(request()), null);
});

test("a configured token must match", () => {
  env.NODE_ENV = "production";
  env.RANK_MATH_ADMIN_TOKEN = "expected";
  assert.equal(authorizeAdminMutation(request())?.status, 401);
  assert.equal(authorizeAdminMutation(request({ authorization: "Bearer wrong" }))?.status, 401);
  assert.equal(authorizeAdminMutation(request({ authorization: "Bearer expected" })), null);
});

test("reads need a token in production", () => {
  env.NODE_ENV = "production";
  assert.equal(authorizeAdmin(request())?.status, 503);
  env.RANK_MATH_ADMIN_TOKEN = "expected";
  assert.equal(authorizeAdmin(request())?.status, 401);
});

test("a signed session is accepted until it expires or the token changes", () => {
  env.NODE_ENV = "production";
  env.RANK_MATH_ADMIN_TOKEN = "expected";
  const cookie = adminCookie(createAdminSession("expected"));
  assert.match(cookie, /HttpOnly; SameSite=Strict/);
  assert.match(cookie, /; Secure/);
  const headers = { cookie: cookie.split(";")[0] };
  assert.equal(authorizeAdmin(request(headers)), null);
  assert.equal(authorizeAdminMutation(request({ ...headers, origin: "https://evil.test" }))?.status, 403);
  assert.equal(authorizeAdminMutation(request({ ...headers, origin: "null" }))?.status, 403);
  assert.equal(authorizeAdmin(request({ cookie: `rank_math_admin=${createAdminSession("expected", 0)}` }))?.status, 401);
  assert.equal(authorizeAdmin(request({ cookie: "rank_math_admin=9999999999999.forged" }))?.status, 401);
  env.RANK_MATH_ADMIN_TOKEN = "rotated";
  assert.equal(authorizeAdmin(request(headers))?.status, 401);
});

test("JSON-LD cannot close its script element", () => {
  const value = { name: "</script><script>alert(1)</script>" };
  assert.ok(!serializeJsonLd(value).includes("<"));
  assert.deepEqual(JSON.parse(serializeJsonLd(value)), value);
});
