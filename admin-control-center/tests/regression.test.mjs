import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("admin application JavaScript parses", () => {
  assert.doesNotThrow(() => new Function(app));
});

test("all ten planned modules have navigation and renderers", () => {
  const pages = ["overview", "tools", "analytics", "ratings", "inbox", "cms", "seo", "health", "settings", "security"];
  const renderers = app.slice(app.indexOf("const renderers="), app.indexOf("function render()"));
  for (const page of pages) {
    assert.ok(html.includes('data-page="' + page + '"'), page + " navigation item");
    assert.ok(renderers.includes(page), page + " renderer mapping");
  }
});

test("page loads local assets and clearly identifies the standalone demo", () => {
  assert.match(html, /\/control-center\/styles\.css/);
  assert.match(html, /\/control-center\/app\.js/);
  assert.match(html, /Standalone preview/);
  assert.match(html, /Nothing here is connected to or changes the live NOVA Tools website/);
});

test("no inline event handlers are present in the app shell or app script", () => {
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i);
  assert.doesNotMatch(app, /\sonclick\s*=/i);
});

test("dynamic rendering uses an HTML escaping helper", () => {
  assert.match(app, /const escapeHTML=value=>/);
  assert.match(app, /escapeHTML\(state\.query\)/);
  assert.match(app, /escapeHTML\(title\)/);
});

test("HTML escaping encodes all markup-sensitive characters", () => {
  const match = app.match(/const escapeHTML=value=>[^\n]+/);
  assert.ok(match, "escapeHTML helper must exist");
  const escapeHTML = vm.runInNewContext(match[0] + "; escapeHTML");
  assert.equal(escapeHTML('<script title="x">A & B</script>'), '&lt;script title=&quot;x&quot;&gt;A &amp; B&lt;/script&gt;');
  assert.equal(escapeHTML("owner's input"), "owner&#39;s input");
});

test("demo tool category input is length-bounded", () => {
  assert.match(app, /id="toolCategory" maxlength="60"/);
  assert.match(app, /\.slice\(0,60\)/);
});

test("frontend source does not contain known provider secret identifiers", () => {
  assert.doesNotMatch(app + html, /SUPABASE_SERVICE_ROLE_KEY|RESEND_API_KEY|service_role/i);
});

test("CSV cells neutralize spreadsheet formula prefixes", () => {
  const match = app.match(/function csvCell\(value\)\{[^}]*\}/);
  assert.ok(match, "csvCell helper must exist");
  const csvCell = vm.runInNewContext(match[0] + "; csvCell");
  for (const payload of ["=1+1", "+cmd", "-2+3", "@SUM(A1:A2)", "  =HYPERLINK(\"https://example.invalid\")", "\t@SUM(1,2)"]) {
    assert.equal(csvCell(payload).charCodeAt(1), 39, "formula-like value should be prefixed with an apostrophe");
  }
  assert.equal(csvCell('plain "text"'), '"plain ""text"""');
});

test("API design stays documented as proposed rather than implemented", () => {
  const contracts = readFileSync(new URL("../ADMIN-API-CONTRACTS.md", import.meta.url), "utf8");
  assert.match(contracts, /Design specification only/);
  assert.match(contracts, /No production API/);
  assert.match(contracts, /Integration gate/);
});

test("owner authentication gate protects the dashboard shell", () => {
  assert.match(html, /id="authGate"/);
  assert.match(html, /id="adminApp" hidden/);
  assert.match(html, /id="signOutBtn"/);
  assert.match(app, /bootOwnerAuth\(\)/);
  assert.match(app, /localDemoHost&&new URLSearchParams\(location.search\).get\("demo"\)==="1"/);
  assert.match(app, /mfa\/challenge/);
  assert.match(app, /mfa\/verify/);
  assert.match(app, /credentials:"same-origin"/);
  assert.doesNotMatch(app, /localStorage|sessionStorage/);
});

test("Control Center build copy includes only the static app shell", () => {
  const script = readFileSync(new URL("../../scripts/copy-admin-control-center.mjs", import.meta.url), "utf8");
  assert.match(script, /public\/control-center/);
  assert.match(script, /"index.html", "app.js", "styles.css"/);
});
