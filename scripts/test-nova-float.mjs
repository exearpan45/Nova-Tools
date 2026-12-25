import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const root = process.cwd();
const contentPath = resolve(root, "extension/content.js");
const contentSource = await readFile(contentPath, "utf8");
new Function(contentSource);

const server = createServer((_req, res) => {
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(`<!doctype html><html><head><style>
    body { font: 16px sans-serif; } .launcher { display: none !important; }
    .window { opacity: 0 !important; }
  </style></head><body><h1>Host page</h1><input aria-label="Host input"></body></html>`);
});
await new Promise((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
const address = server.address();
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });

try {
  const page = await browser.newPage();
  await page.addInitScript(() => {
    const store = {};
    Object.defineProperty(window, "chrome", {
      configurable: true,
      value: {
        storage: {
          local: {
            get: async (key) => ({ [key]: store[key] }),
            set: async (values) => Object.assign(store, values),
          },
        },
        runtime: { sendMessage: async () => undefined },
      },
    });
    const attachShadow = Element.prototype.attachShadow;
    Element.prototype.attachShadow = function (options) {
      const shadow = attachShadow.call(this, options);
      if (options?.mode === "closed") window.__novaFloatTestShadow = shadow;
      return shadow;
    };
  });
  await page.goto(`http://127.0.0.1:${address.port}/`);
  await page.addScriptTag({ path: contentPath });

  const evalInFloat = (fn, ...args) => page.evaluate(
    ({ fnSource, args: values }) => {
      const shadow = window.__novaFloatTestShadow;
      if (!shadow) throw new Error("NOVA Float shadow root was not created");
      return (new Function("shadow", "args", `return (${fnSource})(shadow, ...args)`))(shadow, values);
    },
    { fnSource: fn.toString(), args },
  );
  const click = (selector) => evalInFloat((shadow, s) => {
    const target = shadow.querySelector(s);
    if (!target) throw new Error(`Missing NOVA Float control: ${s}`);
    target.click();
  }, selector);
  const text = (selector) => evalInFloat((shadow, s) => shadow.querySelector(s)?.textContent?.trim() ?? "", selector);
  const tab = (name) => click(`.tab[data-app="${name}"]`);

  assert.equal(await text(".app-title"), "Quick Calculator", "calculator opens by default");
  for (const key of ["(", "7", "+", "3", ")", "×", "2", "="]) {
    await click(`[data-key="${key}"]`);
  }
  assert.equal(await text(".display"), "20", "calculator evaluates grouped expressions");

  await tab("timer");
  assert.equal(await text(".app-title"), "Focus Timer", "focus timer opens");
  await click('[data-min="5"]');
  assert.equal(await text(".time"), "05:00", "timer presets update the countdown");
  await click('[data-action="toggle"]');
  await page.waitForTimeout(1150);
  assert.equal(await text(".time"), "04:59", "timer counts down while active");
  await click('[data-action="toggle"]');
  await click('[data-action="reset"]');
  assert.equal(await text(".time"), "05:00", "timer pauses and resets");

  await tab("notes");
  const note = "NOVA Float browser acceptance test";
  await evalInFloat((shadow, value) => {
    const area = shadow.querySelector("#nova-note");
    area.value = value;
    area.dispatchEvent(new Event("input", { bubbles: true }));
  }, note);
  await page.waitForTimeout(650);
  await tab("calc");
  await tab("notes");
  await page.waitForTimeout(100);
  assert.equal(await evalInFloat((shadow) => shadow.querySelector("#nova-note")?.value), note, "notes persist in extension storage");

  await tab("convert");
  await evalInFloat((shadow) => {
    shadow.querySelector("#convert-value").value = "10";
    shadow.querySelector("#convert-value").dispatchEvent(new Event("input", { bubbles: true }));
    shadow.querySelector("#convert-kind").value = "km-mi";
    shadow.querySelector("#convert-kind").dispatchEvent(new Event("change", { bubbles: true }));
  });
  assert.match(await text("#convert-result"), /^6\.21371 mi$/, "unit converter calculates kilometres to miles");

  await tab("watch");
  assert.equal(await text(".app-title"), "Stopwatch", "stopwatch opens");
  await click('[data-watch="toggle"]');
  await page.waitForTimeout(1150);
  assert.match(await text(".time"), /00:00:01\.[1-9]/, "stopwatch advances");
  await click('[data-watch="toggle"]');
  await click('[data-watch="reset"]');
  assert.match(await text(".time"), /^00:00:00\.0$/, "stopwatch resets");

  const hostStyles = await evalInFloat((shadow) => {
    const launcher = shadow.querySelector(".launcher");
    const panel = shadow.querySelector(".window");
    launcher.hidden = false;
    panel.hidden = false;
    return {
      launcherDisplay: getComputedStyle(launcher).display,
      panelOpacity: getComputedStyle(panel).opacity,
    };
  });
  assert.notEqual(hostStyles.launcherDisplay, "none", "host-page CSS cannot hide the Float launcher");
  assert.equal(hostStyles.panelOpacity, "1", "host-page CSS cannot restyle the Float panel");

  await click(".close");
  assert.equal(await evalInFloat((shadow) => shadow.querySelector(".launcher").hidden), false, "close returns to the launcher");
  await click(".launcher");
  assert.equal(await evalInFloat((shadow) => shadow.querySelector(".window").hidden), false, "launcher reopens the panel");

  const manifest = JSON.parse(await readFile(resolve(root, "extension/manifest.json"), "utf8"));
  assert.equal(manifest.manifest_version, 3, "extension uses Manifest V3");
  assert.deepEqual(manifest.permissions, ["activeTab", "scripting", "storage"], "extension keeps minimal permissions");

  const popupPage = await browser.newPage();
  await popupPage.setContent('<button id="launch">Launch</button><p id="message" role="status"></p>');
  await popupPage.evaluate(() => {
    Object.defineProperty(window, "chrome", {
      configurable: true,
      value: {
        tabs: { query: async () => [{ id: 17, url: "https://example.com/" }] },
        scripting: { executeScript: async (options) => { window.__novaFloatInjection = options; } },
      },
    });
    window.close = () => { window.__novaFloatPopupClosed = true; };
  });
  await popupPage.addScriptTag({ path: resolve(root, "extension/popup.js") });
  await popupPage.locator("#launch").click();
  assert.equal(await popupPage.locator("#message").textContent(), "NOVA Float is ready on this page.", "popup reports successful launch");
  assert.equal(await popupPage.evaluate(() => window.__novaFloatInjection?.target?.tabId), 17, "popup injects into the active tab");
  assert.deepEqual(await popupPage.evaluate(() => window.__novaFloatInjection?.files), ["content.js"], "popup injects only its local content script");
  assert.equal(await popupPage.evaluate(() => window.__novaFloatPopupClosed), true, "popup closes after successful launch");

  const restrictedPage = await browser.newPage();
  await restrictedPage.setContent('<button id="launch">Launch</button><p id="message" role="status"></p>');
  await restrictedPage.evaluate(() => {
    window.chrome = {
      tabs: { query: async () => [{ id: 18, url: "chrome://settings/" }] },
      scripting: { executeScript: async () => { throw new Error("Must not inject into restricted pages"); } },
    };
  });
  assert.equal(await restrictedPage.evaluate(() => Boolean(window.chrome?.tabs)), true, "restricted-page test provides the extension API mock");
  await restrictedPage.addScriptTag({ path: resolve(root, "extension/popup.js") });
  await restrictedPage.locator("#launch").click();
  await restrictedPage.waitForFunction(() => /regular website first/i.test(document.querySelector("#message")?.textContent || ""));
  assert.match(await restrictedPage.locator("#message").textContent(), /regular website first/i, "popup explains restricted browser pages");
  assert.equal(await restrictedPage.locator("#launch").isEnabled(), true, "popup allows retry after a blocked page");

  console.log("✓ NOVA Float browser tests passed: popup launch/restrictions, calculator, timer, notes, converter, stopwatch, panel controls, minimal permissions and Shadow DOM isolation.");
} finally {
  await browser.close();
  await new Promise((resolveClose, rejectClose) => server.close((error) => error ? rejectClose(error) : resolveClose()));
}
