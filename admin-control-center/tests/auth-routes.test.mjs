import test from "node:test";
import assert from "node:assert/strict";

import session from "../../api/admin/v1/auth/session.js";
import signIn from "../../api/admin/v1/auth/sign-in.js";
import challenge from "../../api/admin/v1/auth/mfa/challenge.js";
import verify from "../../api/admin/v1/auth/mfa/verify.js";
import refresh from "../../api/admin/v1/auth/refresh.js";
import signOut from "../../api/admin/v1/auth/sign-out.js";

function mockResponse() {
  return {
    headers: {},
    statusCode: 200,
    body: null,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

const routes = [
  ["session", session, "GET"],
  ["sign-in", signIn, "POST"],
  ["MFA challenge", challenge, "POST"],
  ["MFA verify", verify, "POST"],
  ["refresh", refresh, "POST"],
  ["sign-out", signOut, "POST"],
];

for (const [name, handler, method] of routes) {
  test(name + " route fails closed until staging auth is implemented", () => {
    const oldUrl = process.env.ADMIN_SUPABASE_URL;
    const oldKey = process.env.ADMIN_SUPABASE_PUBLISHABLE_KEY;
    process.env.ADMIN_SUPABASE_URL = "https://production-looking.invalid";
    process.env.ADMIN_SUPABASE_PUBLISHABLE_KEY = "not-a-real-key";
    try {
      const res = mockResponse();
      handler({ method, headers: {} }, res);
      assert.equal(res.statusCode, 503);
      assert.equal(res.body.error.code, "ADMIN_AUTH_NOT_CONFIGURED");
      assert.equal(res.body.error.message, "Owner authentication is not available yet.");
      assert.ok(res.body.meta.requestId);
      assert.equal(res.headers["Cache-Control"], "no-store, max-age=0");
      assert.equal(res.headers["X-Content-Type-Options"], "nosniff");
      assert.ok(res.headers["X-Request-Id"]);
      assert.equal(JSON.stringify(res.body).includes("production-looking"), false);
    } finally {
      if (oldUrl === undefined) delete process.env.ADMIN_SUPABASE_URL;
      else process.env.ADMIN_SUPABASE_URL = oldUrl;
      if (oldKey === undefined) delete process.env.ADMIN_SUPABASE_PUBLISHABLE_KEY;
      else process.env.ADMIN_SUPABASE_PUBLISHABLE_KEY = oldKey;
    }
  });

  test(name + " route rejects unsupported methods", () => {
    const res = mockResponse();
    handler({ method: method === "GET" ? "POST" : "GET", headers: {} }, res);
    assert.equal(res.statusCode, 405);
    assert.equal(res.headers.Allow, method);
    assert.equal(res.body.error.code, "METHOD_NOT_ALLOWED");
  });
}
