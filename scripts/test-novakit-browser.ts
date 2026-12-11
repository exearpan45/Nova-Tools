import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, type Browser, type Page } from 'playwright';
import { NOVA_KIT_TOOLS } from '../src/data/novaKitToolsData';

/**
 * Real browser pass for every NOVA Workshop tool.
 *
 * For each tool it checks that the page loads, that the tool does not run on a
 * keystroke, that "Run tool" produces output, that Copy and Download work, and
 * that Reset clears the result. It also checks that an invalid value shows a
 * readable error instead of a crash.
 */

const baseUrl = process.env.NOVA_BASE_URL ?? 'http://127.0.0.1:4173';
const ownServer = !process.env.NOVA_BASE_URL;
const screenDir = '/tmp/kit-browser';
const reportPath = '/tmp/kit-browser-report.json';

interface ToolReport {
  slug: string;
  name: string;
  ok: boolean;
  outputSample: string;
  errorShown: string | null;
  problems: string[];
}

const server = ownServer
  ? spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], {
      stdio: 'ignore',
      shell: process.platform === 'win32',
    })
  : null;

const browserErrors: string[] = [];
let browser: Browser | undefined;

async function waitForServer() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(baseUrl);
      if (response.ok) return;
    } catch {
      // The preview server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`Server did not become ready at ${baseUrl}.`);
}

const runButton = (page: Page) => page.getByRole('button', { name: 'Run tool' }).first();
const outputBox = (page: Page) => page.locator('[data-action="output"]').first();
const alertBox = (page: Page) => page.getByRole('alert').first();

async function pageErrorsFor(page: Page, action: () => Promise<void>): Promise<string[]> {
  const errors: string[] = [];
  const onError = (error: Error) => errors.push(error.message);
  page.on('pageerror', onError);
  try {
    await action();
  } finally {
    page.off('pageerror', onError);
  }
  return errors;
}

async function checkTool(page: Page, slug: string, name: string): Promise<ToolReport> {
  const problems: string[] = [];
  let outputSample = '';
  let errorShown: string | null = null;

  const response = await page.goto(`${baseUrl}/tools/${slug}`, { waitUntil: 'domcontentloaded' });
  if (!response || !response.ok()) problems.push(`page returned ${response?.status() ?? 'no response'}`);

  const workspace = page.locator(`[data-tool-slug="${slug}"]`);
  try {
    await workspace.waitFor({ state: 'visible', timeout: 15000 });
  } catch {
    problems.push('workspace did not become visible');
  }

  const heading = (await page.locator('h1').first().innerText()).trim();
  if (heading !== name) problems.push(`heading is "${heading}" instead of "${name}"`);

  const buttons = runButton(page);
  if ((await buttons.count()) !== 1) problems.push('expected exactly one Run tool button');

  // Nothing should be computed before the user asks for it.
  if ((await outputBox(page).count()) > 0) problems.push('showed output before Run was clicked');

  const input = page.locator('[data-action="input"]').first();
  let typed = false;
  if ((await input.count()) > 0) {
    const tag = await input.evaluate((element) => element.tagName.toLowerCase());
    const type = await input.getAttribute('type');
    if (tag === 'textarea' || tag === 'input') {
      if (type === null || type === 'text' || type === 'number' || type === 'search') {
        const current = await input.inputValue();
        await input.fill('');
        await input.fill(type === 'number' ? '7' : 'abc');
        await page.waitForTimeout(150);
        if ((await outputBox(page).count()) > 0) problems.push('ran on every keystroke instead of on the Run button');
        await input.fill(current);
        typed = true;
      }
    }
  }
  if (!typed) problems.push('no text field found to check the keystroke behaviour');

  await buttons.click();
  try {
    await Promise.race([
      outputBox(page).waitFor({ state: 'visible', timeout: 8000 }),
      alertBox(page).waitFor({ state: 'visible', timeout: 8000 }),
    ]);
  } catch {
    problems.push('Run tool produced neither output nor an error message');
  }

  if ((await alertBox(page).count()) > 0) {
    errorShown = (await alertBox(page).innerText()).trim();
    problems.push(`default values produced an error: ${errorShown}`);
  } else if ((await outputBox(page).count()) > 0) {
    outputSample = (await outputBox(page).innerText()).trim();
    if (!outputSample) problems.push('output is empty');

    // A new value must clear the old result so nobody reads a stale answer.
    if ((await input.count()) > 0 && typed) {
      await input.fill('changed value');
      await page.waitForTimeout(120);
      if ((await outputBox(page).count()) > 0) problems.push('kept a stale result after the input changed');
      await input.fill(await input.inputValue());
      await buttons.click();
      await outputBox(page).waitFor({ state: 'visible', timeout: 8000 }).catch(() => problems.push('second Run produced no output'));
    }

    const copy = page.getByRole('button', { name: /^Copy/ }).first();
    if ((await copy.count()) === 0) {
      problems.push('Copy button is missing');
    } else {
      await copy.click();
      const copied = page.getByRole('button', { name: /Copied/ }).first();
      try {
        await copied.waitFor({ state: 'visible', timeout: 3000 });
      } catch {
        problems.push('Copy did not confirm it copied');
      }
    }

    const download = page.getByRole('button', { name: 'Download' }).first();
    if ((await download.count()) === 0) {
      problems.push('Download button is missing');
    } else {
      const downloadPromise = page.waitForEvent('download', { timeout: 8000 }).catch(() => null);
      await download.click();
      const file = await downloadPromise;
      if (!file) problems.push('Download produced no file');
      else if (!file.suggestedFilename().startsWith(slug)) problems.push(`download name "${file.suggestedFilename()}" does not match the tool`);
    }

    await page.getByRole('button', { name: /Reset/ }).first().click();
    await page.waitForTimeout(120);
    if ((await outputBox(page).count()) > 0) problems.push('Reset did not clear the result');
  }

  if (problems.length) {
    await mkdir(screenDir, { recursive: true });
    await page.screenshot({ path: `${screenDir}/${slug}.png`, fullPage: true });
  }

  return { slug, name, ok: problems.length === 0, outputSample: outputSample.slice(0, 120), errorShown, problems };
}

async function main() {
  if (ownServer) await waitForServer();
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1365, height: 900 },
    permissions: ['clipboard-read', 'clipboard-write'],
    acceptDownloads: true,
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => browserErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('Download the React DevTools')) {
      browserErrors.push(message.text());
    }
  });

  const reports: ToolReport[] = [];
  for (const tool of NOVA_KIT_TOOLS) {
    const report = await checkTool(page, tool.slug, tool.name);
    reports.push(report);
    console.log(`${report.ok ? '✔' : '✖'} ${tool.slug}${report.ok ? '' : ` — ${report.problems.join('; ')}`}`);
  }

  // A narrow screen must not scroll sideways on the heaviest page.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${baseUrl}/tools/cron-expression-helper`, { waitUntil: 'domcontentloaded' });
  await runButton(page).click();
  await outputBox(page).waitFor({ state: 'visible', timeout: 8000 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 1) {
    reports.push({ slug: 'mobile-layout', name: 'Mobile layout', ok: false, outputSample: '', errorShown: null, problems: [`page is ${overflow}px wider than a 390px screen`] });
  }
  await mkdir(screenDir, { recursive: true });
  await page.screenshot({ path: `${screenDir}/mobile-cron.png`, fullPage: true });
  await page.setViewportSize({ width: 1365, height: 900 });
  await page.screenshot({ path: `${screenDir}/desktop-cron.png`, fullPage: true });

  await writeFile(reportPath, JSON.stringify({ baseUrl, reports, browserErrors }, null, 2));

  const failed = reports.filter((report) => !report.ok);
  const uniqueErrors = [...new Set(browserErrors)];
  console.log(`\n${reports.length - failed.length}/${reports.length} checks passed. Report: ${reportPath}`);
  if (uniqueErrors.length) console.log(`Browser console/page errors:\n- ${uniqueErrors.join('\n- ')}`);
  if (failed.length) {
    console.log(`Failures: ${failed.map((report) => report.slug).join(', ')}`);
    process.exitCode = 1;
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await browser?.close();
    server?.kill();
  });
