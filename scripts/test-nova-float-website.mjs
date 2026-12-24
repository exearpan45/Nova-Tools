import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";

const port = 4177;
const origin = `http://127.0.0.1:${port}`;
const server = spawn("npm", ["run", "dev", "--", "--host", "127.0.0.1", "--port", String(port)], {
  stdio: "ignore",
  env: { ...process.env, CI: "1" },
});
let browser;

try {
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(origin);
      if (response.ok) { ready = true; break; }
    } catch {}
    await delay(1000);
  }
  assert.equal(ready, true, "Vite dev server becomes ready");

  browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.goto(origin, { waitUntil: "domcontentloaded" });
  const navbar = page.locator(".nova-topbar");
  const launcher = page.getByRole("button", { name: "Toggle NOVA Float" });
  await launcher.waitFor({ state: "visible", timeout: 20000 });
  assert.equal(await navbar.locator('[aria-label="Toggle NOVA Float"]').count(), 1, "NOVA Float occupies the existing topbar launcher position");
  assert.equal(await page.getByRole("button", { name: "Open NOVA Float" }).count(), 0, "no separate floating launcher is rendered");
  await launcher.click();

  const panel = page.getByRole("dialog", { name: "NOVA Float workspace" });
  await panel.waitFor({ state: "visible" });
  const initialPanelBox = await panel.boundingBox();
  const topbarBox = await navbar.boundingBox();
  assert.ok(initialPanelBox && topbarBox && initialPanelBox.y >= topbarBox.y + topbarBox.height - 1, "Float panel opens below the top toolbar");
  const appTabs = [
    ["Calculator", "Calculator expression"],
    ["Quick Notes", "Quick notes text"],
    ["Focus Timer", "Mini timer"],
    ["Color Inspector", "HEX color value"],
    ["Unit Converter", "Value to convert"],
    ["Stopwatch", "Stopwatch"],
    ["Quick Scratchpad", "Quick scratchpad text"],
  ];

  for (const [tabName, expectedControl] of appTabs) {
    await panel.getByRole("button", { name: tabName, exact: true }).click();
    if (tabName === "Focus Timer") {
      await panel.getByRole("group", { name: /Mini timer/i }).waitFor({ state: "visible" });
    } else if (tabName === "Stopwatch") {
      await panel.getByRole("button", { name: "Start", exact: true }).waitFor({ state: "visible" });
    } else {
      await panel.getByLabel(expectedControl).waitFor({ state: "visible" });
    }
  }

  await panel.getByRole("button", { name: "Quick Notes", exact: true }).click();
  await panel.getByLabel("Quick notes text").fill("NOVA Float website persistence check");
  await panel.getByRole("button", { name: "Color Inspector", exact: true }).click();
  await panel.getByRole("button", { name: "Quick Notes", exact: true }).click();
  assert.equal(await panel.getByLabel("Quick notes text").inputValue(), "NOVA Float website persistence check", "notes remain available after switching tabs");

  await launcher.click();
  await panel.waitFor({ state: "detached" });
  assert.equal(await launcher.getAttribute("aria-expanded"), "false", "toolbar reflects the closed state");
  await launcher.click();
  await panel.waitFor({ state: "visible" });

  await page.setViewportSize({ width: 390, height: 844 });
  await panel.waitFor({ state: "visible" });
  const panelBox = await panel.boundingBox();
  assert.ok(panelBox && panelBox.x >= 0 && panelBox.x + panelBox.width <= 390, "Float panel fits mobile viewport");
  await panel.getByRole("button", { name: "Close NOVA Float" }).click();
  await panel.waitFor({ state: "detached" });
  assert.deepEqual(pageErrors, [], "Float produces no uncaught browser errors");

  console.log("✓ NOVA Float website tests passed: persistent launcher, all seven apps, note persistence, mobile fit, close/reopen and no uncaught page errors.");
} finally {
  if (browser) await browser.close();
  server.kill("SIGTERM");
}
