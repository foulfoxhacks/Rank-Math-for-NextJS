import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { authorizeAdminMutation } from "../lib/security.ts";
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

test("JSON-LD cannot close its script element", () => {
  const value = { name: "</script><script>alert(1)</script>" };
  assert.ok(!serializeJsonLd(value).includes("<"));
  assert.deepEqual(JSON.parse(serializeJsonLd(value)), value);
});
