import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");

test("admin application JavaScript parses", () => {
  assert.doesNotThrow(() => new Function(app));
});

test("all ten NOVA modules have navigation and renderers", () => {
  const pages = ["overview","tools","analytics","ratings","inbox","cms","seo","health","settings","security"];
  const renderers = app.slice(app.indexOf("const renderers="), app.indexOf("function render()"));
  for (const page of pages) {
    assert.ok(html.includes('data-page="' + page + '"'), page + " navigation item");
    assert.ok(renderers.includes(page), page + " renderer mapping");
  }
});

test("Adminator shell structure and responsive styles are present", () => {
  assert.match(html, /class="sidebar d-sidebar"/);
  assert.match(html, /class="topbar d-topbar"/);
  assert.match(css, /--bg-body:#0b1120/);
  assert.match(css, /\.nav-item\.active/);
  assert.match(css, /@media\(max-width:760px\)/);
  assert.match(css, /prefers-reduced-motion/);
});

test("Preview boundary, auth gate, and local assets are explicit", () => {
  assert.match(html, /\/control-center\/styles\.css/);
  assert.match(html, /\/control-center\/app\.js/);
  assert.match(html, /PREVIEW ENVIRONMENT/);
  assert.match(html, /Production protected/);
  assert.match(html, /approved owner account/);
  assert.match(html, /id="authGate"/);
  assert.match(html, /id="adminApp" hidden/);
  assert.match(html, /id="signOutBtn"/);
});

test("no inline event handlers or demo authentication bypass exist", () => {
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i);
  assert.doesNotMatch(app, /\sonclick\s*=/i);
  assert.doesNotMatch(app, /[?&]demo=1|localDemoHost/);
});

test("dynamic values are escaped before entering HTML", () => {
  assert.match(app, /const escapeHTML = value =>/);
  assert.match(app, /escapeHTML\(state\.query\)/);
  assert.match(app, /escapeHTML\(title\)/);
  assert.match(app, /escapeHTML\(tool\.name\)/);
});

test("dashboard does not fabricate analytics, inbox, SEO or audit records", () => {
  assert.doesNotMatch(app, /12,840|38,219|21,604|2m 48s|DEMO RESULTS|SAMPLE DATA|Ticket #/);
  assert.match(app, /INTEGRATION NOT CONNECTED/);
  assert.match(app, /No placeholder data/);
  assert.match(app, /api\/admin\/v1\/data\/catalog/);
  assert.match(app, /api\/admin\/v1\/data\/rating/);
});

test("frontend has no provider secrets or browser token storage", () => {
  assert.doesNotMatch(app + html, /SUPABASE_SERVICE_ROLE_KEY|RESEND_API_KEY|service_role/i);
  assert.doesNotMatch(app, /localStorage|sessionStorage/);
});

test("owner authentication gate protects the dashboard and supports sign out", () => {
  assert.match(app, /bootOwnerAuth\(\)/);
  assert.match(app, /credentials:"same-origin"/);
  assert.match(app, /authRequest\("sign-in"/);
  assert.match(app, /authRequest\("sign-out"/);
});

test("Control Center build copy includes only the static app shell", () => {
  const script = readFileSync(new URL("../../scripts/copy-admin-control-center.mjs", import.meta.url), "utf8");
  assert.match(script, /public\/control-center/);
  assert.match(script, /"index.html", "app.js", "styles.css"/);
});

test("all dynamic HTML sinks use the CSP-approved Trusted Types policy", () => {
  assert.match(app, /createPolicy\("nova"/);
  assert.match(app, /function setHTML\(element, markup\)/);
  assert.match(app, /setHTML\(content,renderers\[page\]\(\)\)/);
  assert.match(app, /setHTML\(\$\("#modalBody"\)/);
  assert.doesNotMatch(app, /createPolicy\("nova-auth-ui"/);
});

test("Adminator attribution and MIT license are retained", () => {
  assert.match(html, /Dashboard UI based on Adminator by/);
  assert.match(html, /colorlib\.com/);
  assert.match(css, /Adminator-inspired shell/);
});

const dataApi = readFileSync(new URL("../functions/api/admin/v1/data/[[path]].js", import.meta.url), "utf8");

test("tool management is backed by owner-protected Supabase data", () => {
  assert.match(app, /adminStatus/);
  assert.match(app, /data-action="edit-tool"/);
  assert.match(app, /apiSend\("\/api\/admin\/v1\/data\/tool","PATCH"/);
  assert.match(dataApi, /\.from\("admin_tool_overrides"\)/);
  assert.match(dataApi, /\.upsert\(row, \{ onConflict: "tool_id" \}\)/);
  assert.match(dataApi, /admin_audit_logs/);
  assert.match(dataApi, /owners\.includes\(userData\.user\.id\)/);
  assert.match(dataApi, /request\.headers\.get\("Origin"\)/);
  assert.doesNotMatch(dataApi, /SUPABASE_SERVICE_ROLE_KEY/);
});

test("tool management keeps source code and publishing outside the metadata editor", () => {
  assert.match(app, /source code and public publishing remain separate/);
  assert.match(dataApi, /TOOL_NOT_FOUND/);
  assert.match(dataApi, /pending_patch: patch/);
  assert.match(css, /\.check-row/);
});
