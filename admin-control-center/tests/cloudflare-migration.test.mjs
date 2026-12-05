import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const root = new URL("../", import.meta.url);
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const worker = readFileSync(new URL("../functions/api/admin/v1/auth/[[path]].js", import.meta.url), "utf8");
const dataWorker = readFileSync(new URL("../functions/api/admin/v1/data/[[path]].js", import.meta.url), "utf8");
const headers = readFileSync(new URL("../_headers", import.meta.url), "utf8");
const routes = JSON.parse(readFileSync(new URL("../_routes.json", import.meta.url), "utf8"));
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

test("Cloudflare Pages function and build configuration exist", () => {
  assert.ok(existsSync(new URL("../functions/api/admin/v1/auth/[[path]].js", import.meta.url)));
  assert.equal(pkg.dependencies["@supabase/ssr"], "0.12.7");
  assert.match(pkg.scripts.build, /build\.mjs/);
});

test("static shell loads assets from the Cloudflare Pages root", () => {
  assert.match(html, /href="\/styles\.css"/);
  assert.match(html, /src="\/app\.js"/);
  assert.doesNotMatch(html, /\/control-center\/(styles\.css|app\.js)/);
});

test("admin API function exposes only the required auth endpoints", () => {
  for (const route of ["session", "sign-in", "mfa/enroll", "mfa/enroll-verify", "mfa/challenge", "mfa/verify", "refresh", "sign-out"]) {
    assert.ok(worker.includes('"'+route+'"'), route);
  }
  assert.match(worker, /ADMIN_OWNER_USER_IDS/);
  assert.match(worker, /ADMIN_SUPABASE_URL/);
  assert.match(worker, /ADMIN_SUPABASE_PUBLISHABLE_KEY/);
});

test("server enforces owner allowlist, TOTP assurance, CSRF and HttpOnly cookies", () => {
  assert.match(worker, /owners\.includes\(user\.id\)/);
  assert.match(worker, /currentLevel === "aal2"/);
  assert.match(worker, /request\.headers\.get\("Origin"\) !== url\.origin/);
  assert.match(worker, /httpOnly: true/);
  assert.match(worker, /secure: true/);
  assert.match(worker, /SameSite=/);
  assert.match(worker, /Cache-Control/);
});

test("client never stores auth tokens and includes no public registration", () => {
  assert.doesNotMatch(app, /localStorage|sessionStorage/);
  assert.doesNotMatch(html + app, /signUp\(|sign-up|create account|register/i);
  assert.match(app, /mfa\/enroll-verify/);
});

test("static hosting security headers prevent framing and indexing", () => {
  assert.match(headers, /frame-ancestors 'none'/);
  assert.match(headers, /X-Frame-Options: DENY/);
  assert.match(headers, /connect-src 'self'/);
  assert.match(readFileSync(new URL("../robots.txt", import.meta.url), "utf8"), /Disallow: \/$/m);
});

test("live ratings lookup is owner-authenticated and read-only", () => {
  assert.ok(existsSync(new URL("../functions/api/admin/v1/data/[[path]].js", import.meta.url)));
  assert.match(dataWorker, /ADMIN_OWNER_USER_IDS/);
  assert.match(dataWorker, /currentLevel !== "aal2"/);
  assert.match(dataWorker, /nova-tools-dun\.vercel\.app\/api\/ratings/);
  assert.match(dataWorker, /stats\.success !== true/);
  assert.match(app, /api\/admin\/v1\/data\/rating/);
  assert.match(app, /Live community rating aggregates/);
  assert.match(app, /state\.ratingStats/);
});
