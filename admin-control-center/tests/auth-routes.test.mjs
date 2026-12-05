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
    getHeader(name) { return this.headers[name]; },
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
  test(name + " route fails closed until Preview configuration and owner allowlist exist", async () => {
    const previous = {
      url: process.env.ADMIN_SUPABASE_URL,
      key: process.env.ADMIN_SUPABASE_PUBLISHABLE_KEY,
      owners: process.env.ADMIN_OWNER_USER_IDS,
    };
    process.env.ADMIN_SUPABASE_URL = "https://example-project.supabase.co";
    process.env.ADMIN_SUPABASE_PUBLISHABLE_KEY = "not-a-real-key";
    delete process.env.ADMIN_OWNER_USER_IDS;
    try {
      const res = mockResponse();
      await handler({ method, headers: { origin: "https://preview.example", host: "preview.example" }, body: {} }, res);
      assert.equal(res.statusCode, 503);
      assert.equal(res.body.error.code, "ADMIN_AUTH_NOT_CONFIGURED");
      assert.equal(res.body.error.message, "Owner authentication is not configured.");
      assert.ok(res.body.meta.requestId);
      assert.equal(res.headers["Cache-Control"], "no-store, max-age=0");
      assert.equal(res.headers["X-Content-Type-Options"], "nosniff");
      assert.ok(res.headers["X-Request-Id"]);
      assert.equal(JSON.stringify(res.body).includes("example-project"), false);
    } finally {
      if (previous.url === undefined) delete process.env.ADMIN_SUPABASE_URL;
      else process.env.ADMIN_SUPABASE_URL = previous.url;
      if (previous.key === undefined) delete process.env.ADMIN_SUPABASE_PUBLISHABLE_KEY;
      else process.env.ADMIN_SUPABASE_PUBLISHABLE_KEY = previous.key;
      if (previous.owners === undefined) delete process.env.ADMIN_OWNER_USER_IDS;
      else process.env.ADMIN_OWNER_USER_IDS = previous.owners;
    }
  });

  test(name + " route rejects unsupported methods", async () => {
    const res = mockResponse();
    await handler({ method: method === "GET" ? "POST" : "GET", headers: {} }, res);
    assert.equal(res.statusCode, 405);
    assert.equal(res.headers.Allow, method);
    assert.equal(res.body.error.code, "METHOD_NOT_ALLOWED");
  });
}

test("state-changing auth routes reject cross-origin requests", async () => {
  const res = mockResponse();
  await signIn({ method: "POST", headers: { origin: "https://attacker.invalid", host: "preview.example" }, body: {} }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.error.code, "CSRF_REJECTED");
  assert.equal(res.headers["Cache-Control"], "no-store, max-age=0");
});
