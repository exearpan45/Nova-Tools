/**
 * NOVA tool QA runner.
 *
 * Opens every registered tool in a real Chromium browser and records:
 *   route, render, console errors, mobile overflow and (where a case exists)
 *   a real interaction whose output is checked.
 *
 * Status rules:
 *   PASS     – route, render, controls, console, mobile layout and scripted interaction pass.
 *   PARTIAL  – route, render, controls, console and mobile layout pass, but no interaction case exists.
 *   FAIL     – any required route, render, controls, console, mobile or scripted interaction check fails.
 *   NOT TESTED – the tool was filtered out of this run (never saved as PASS).
 *
 * Usage:
 *   QA_BASE_URL=https://example.com npm run qa:tools
 *   QA_LIMIT=20 npm run qa:tools
 *
 * The script never starts a server. Run `npm run build && npm run preview`
 * first, then point QA_BASE_URL at that server.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium, type Page } from 'playwright';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import sharp from 'sharp';
import { TOOLS_DATA } from '../src/data/toolsData';
import { QA_CASES, type QaCase, type QaFixtures } from './qa/tool-qa-cases';

type Status = 'PASS' | 'PARTIAL' | 'FAIL' | 'NOT TESTED';
const BASE_URL = (process.env.QA_BASE_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const LIMIT = Number(process.env.QA_LIMIT || 0);
const ONLY_SLUG = process.env.QA_SLUG || '';
const ONLY_SUITE = process.env.QA_SUITE || '';
const OUT_DIR = resolve('qa');
const PUBLIC_SUMMARY = resolve('public/qa/tool-qa-summary.json');

const CASES = new Map(QA_CASES.map((item) => [item.slug, item]));

const HOST_NOISE = [/manifest\.json/i, /favicon/i, /service worker/i];

interface ToolResult {
  slug: string;
  name: string;
  suite: string;
  status: Status;
  checks: {
    route: boolean;
    render: boolean;
    interactive: boolean;
    console: boolean;
    mobile: boolean;
    interaction?: boolean;
  };
  detail: string;
  consoleErrors: string[];
  durationMs: number;
}

async function makeFixtures(): Promise<QaFixtures> {
  mkdirSync('/tmp/nova-qa', { recursive: true });
  const imagePath = '/tmp/nova-qa/sample.png';
  const secondImagePath = '/tmp/nova-qa/sample2.png';
  await sharp({ create: { width: 320, height: 240, channels: 3, background: { r: 40, g: 90, b: 200 } } })
    .png()
    .toFile(imagePath);
  await sharp({ create: { width: 160, height: 120, channels: 3, background: { r: 200, g: 80, b: 40 } } })
    .png()
    .toFile(secondImagePath);

  const makePdf = async (file: string, size: [number, number] = [300, 200]) => {
    const doc = await PDFDocument.create();
    doc.addPage(size);
    writeFileSync(file, await doc.save());
  };
  const pdfPath = '/tmp/nova-qa/one.pdf';
  const secondPdfPath = '/tmp/nova-qa/two.pdf';
  const blankPdfPath = '/tmp/nova-qa/blank-pages.pdf';
  await makePdf(pdfPath);
  await makePdf(secondPdfPath, [612, 792]);
  const blankDoc = await PDFDocument.create();
  const font = await blankDoc.embedFont(StandardFonts.Helvetica);
  const firstPage = blankDoc.addPage([300, 200]);
  firstPage.drawText('Hello NOVA', { x: 30, y: 100, size: 18, font, color: rgb(0, 0, 0) });
  blankDoc.addPage([300, 200]);
  writeFileSync(blankPdfPath, await blankDoc.save());
  return { imagePath, secondImagePath, pdfPath, secondPdfPath, blankPdfPath };
}

function toolFilter(): typeof TOOLS_DATA {
  let tools = TOOLS_DATA;
  if (ONLY_SLUG) tools = tools.filter((tool) => tool.slug === ONLY_SLUG);
  if (ONLY_SUITE) tools = tools.filter((tool) => tool.suite === ONLY_SUITE);
  if (LIMIT > 0) tools = tools.slice(0, LIMIT);
  return tools;
}

function gitCommit(): string {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

async function checkTool(
  page: Page,
  tool: { slug: string; name: string; suite: string },
  fixtures: QaFixtures,
): Promise<ToolResult> {
  const startedAt = Date.now();
  const consoleErrors: string[] = [];
  const onConsole = (message: { type: () => string; text: () => string }) => {
    if (message.type() !== 'error') return;
    const text = message.text();
    if (HOST_NOISE.some((pattern) => pattern.test(text))) return;
    consoleErrors.push(text.slice(0, 200));
  };
  const onPageError = (error: Error) => consoleErrors.push(`pageerror: ${error.message.slice(0, 200)}`.slice(0, 220));

  page.on('console', onConsole);
  page.on('pageerror', onPageError);

  const result: ToolResult = {
    slug: tool.slug,
    name: tool.name,
    suite: tool.suite,
    status: 'FAIL',
    checks: { route: false, render: false, interactive: false, console: true, mobile: true },
    detail: '',
    consoleErrors,
    durationMs: 0,
  };

  try {
    const response = await page.goto(`${BASE_URL}/tools/${tool.slug}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    result.checks.route = Boolean(response && response.ok());

    const wrapper = `[data-tool-slug="${tool.slug}"]`;
    await page.waitForSelector(wrapper, { timeout: 20000 });

    const mounted = await page.waitForFunction(
      (root) => {
        const el = document.querySelector(root);
        if (!el) return false;
        const text = el.textContent || '';
        if (/Loading (tool workspace|.*\.\.\.)/.test(text)) return false;
        return !!el.querySelector('input, textarea, select, button, canvas, svg, table') || text.trim().length > 20;
      },
      wrapper,
      { timeout: 20000 },
    ).then(() => true).catch(() => false);

    const body = await page.locator(wrapper).innerText();
    const failed = /did not start|encountered an error|Something went wrong/i.test(body);
    const controls = await page.locator(`${wrapper} input, ${wrapper} textarea, ${wrapper} select, ${wrapper} button, ${wrapper} canvas`).count();

    result.checks.render = mounted && !failed;
    result.checks.interactive = controls > 0;

    // Mobile layout: one overflow measurement at 375 px, then back to desktop.
    await page.setViewportSize({ width: 375, height: 780 });
    await page.waitForTimeout(120);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    result.checks.mobile = overflow <= 2;
    await page.setViewportSize({ width: 1280, height: 900 });

    const qaCase: QaCase | undefined = CASES.get(tool.slug);
    if (qaCase && result.checks.render) {
      const attempt = await qaCase.run(page, fixtures).catch((error: unknown) => ({
        ok: false,
        detail: `Case error: ${error instanceof Error ? error.message.slice(0, 160) : 'unknown'}`,
      }));
      result.checks.interaction = attempt.ok;
      result.detail = `${qaCase.title}: ${attempt.detail}`;
    } else if (qaCase) {
      result.detail = `${qaCase.title}: skipped, the tool did not render`;
    } else {
      result.detail = 'Automatic checks only: no scripted interaction case for this tool.';
    }

    result.checks.console = consoleErrors.length === 0;
    const passed = result.checks.route && result.checks.render && result.checks.interactive && result.checks.console && result.checks.mobile && (result.checks.interaction ?? true);
    result.status = passed ? (result.checks.interaction === undefined ? 'PARTIAL' : 'PASS') : 'FAIL';
  } catch (error) {
    result.detail = error instanceof Error ? error.message.slice(0, 200) : 'Unknown failure';
    result.status = 'FAIL';
  } finally {
    page.off('console', onConsole);
    page.off('pageerror', onPageError);
    result.durationMs = Date.now() - startedAt;
  }

  return result;
}

async function main() {
  const tools = toolFilter();
  const allTools = TOOLS_DATA.length;
  const fixtures = await makeFixtures();
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const results: ToolResult[] = [];

  console.log(`NOVA tool QA: ${tools.length} of ${allTools} tools against ${BASE_URL}`);

  for (const tool of tools) {
    const result = await checkTool(page, tool, fixtures);
    results.push(result);
    console.log(`[${result.status}] ${tool.slug} (${result.durationMs} ms) ${result.detail}`);
  }

  await browser.close();

  const testedSlugs = new Set(results.map((item) => item.slug));
  const notTested = TOOLS_DATA.filter((tool) => !testedSlugs.has(tool.slug)).map((tool) => ({
    slug: tool.slug,
    name: tool.name,
    suite: tool.suite,
    status: 'NOT TESTED' as const,
  }));

  const counts = {
    total: allTools,
    tested: results.length,
    pass: results.filter((item) => item.status === 'PASS').length,
    fail: results.filter((item) => item.status === 'FAIL').length,
    partial: results.filter((item) => item.status === 'PARTIAL').length,
    notTested: notTested.length,
  };

  const report = {
    generatedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    commit: gitCommit(),
    counts,
    tools: results,
    notTested,
  };

  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(resolve(OUT_DIR, 'tool-qa-report.json'), JSON.stringify(report, null, 2));

  const summary = {
    generatedAt: report.generatedAt,
    commit: report.commit,
    counts,
    failures: results.filter((item) => item.status === 'FAIL'),
    partialTools: results.filter((item) => item.status === 'PARTIAL').map((item) => item.slug),
    notTestedSlugs: notTested.map((item) => item.slug),
  };
  mkdirSync(resolve('public/qa'), { recursive: true });
  writeFileSync(PUBLIC_SUMMARY, JSON.stringify(summary, null, 2));

  console.log('\nQA summary:', counts);
  if (counts.fail > 0) {
    console.log('Failures:');
    for (const failure of results.filter((item) => item.status === 'FAIL')) {
      console.log(` - ${failure.slug}: ${failure.detail}`);
    }
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
