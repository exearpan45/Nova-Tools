/**
 * Post-deploy smoke check.
 *
 * Fetches the live site and checks the homepage, a tool page, /creator and
 * /about: HTTP status, tab title and main heading. Then it opens every footer
 * link and checks the same. A bad deploy fails here in one step.
 *
 * Run: npm run smoke:live
 * Other target: npm run smoke:live -- https://your-preview-url.vercel.app
 */
import { COMPANY, EXPLORE, LEGAL, type FooterLink } from '../src/components/Footer';
import { titleForPath } from '../src/utils/documentTitle';

const BASE_URL = (process.argv[2] || process.env.SMOKE_BASE_URL || 'https://nova-tools-dun.vercel.app').replace(/\/+$/, '');
const TIMEOUT_MS = 20_000;
const CONCURRENCY = 4;

const KEY_PAGES = ['/', '/tools/pdf-compressor', '/creator', '/about'];
const FOOTER_GROUPS: { name: string; links: FooterLink[] }[] = [
  { name: 'Explore', links: EXPLORE },
  { name: 'Company', links: COMPANY },
  { name: 'Legal', links: LEGAL },
];

let failures = 0;
const pass = (message: string) => console.log('ok   ' + message);
const fail = (message: string) => {
  failures += 1;
  console.error('FAIL ' + message);
};

interface PageResult {
  path: string;
  title: string;
  h1: string;
}

function decode(value: string) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ');
}

async function load(path: string): Promise<PageResult> {
  const url = BASE_URL + path;
  const response = await fetch(url, {
    redirect: 'follow',
    headers: { 'user-agent': 'NOVA-Tools-smoke-check/1.0', accept: 'text/html' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status !== 200) throw new Error(`HTTP ${response.status}`);
  const html = await response.text();

  const title = decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '').trim());
  const h1Raw = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? '';
  const h1 = decode(h1Raw.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

  return { path, title, h1 };
}

async function checkPage(path: string): Promise<PageResult | undefined> {
  const expected = titleForPath(path);
  try {
    const page = await load(path);
    pass(`${path} returned HTTP 200`);
    if (page.title !== expected) fail(`${path} tab title is "${page.title}", expected "${expected}"`);
    else pass(`${path} tab title is "${expected}"`);
    if (!page.h1) fail(`${path} has no h1 heading`);
    else pass(`${path} shows the heading "${page.h1}"`);
    return page;
  } catch (error) {
    fail(`${path} did not load: ${(error as Error).message}`);
    return undefined;
  }
}

async function runPool<T>(items: T[], worker: (item: T) => Promise<void>) {
  let index = 0;
  const runners = Array.from({ length: Math.min(CONCURRENCY, items.length) }, async () => {
    while (index < items.length) {
      const item = items[index];
      index += 1;
      await worker(item);
    }
  });
  await Promise.all(runners);
}

async function main() {
  console.log(`NOVA Tools live smoke check: ${BASE_URL}\n`);

  const loaded = new Map<string, PageResult>();
  for (const path of KEY_PAGES) {
    const page = await checkPage(path);
    if (page) loaded.set(path, page);
  }

  // Every footer link must exist in the shipped footer and open its own page.
  const footerLinks = FOOTER_GROUPS.flatMap((group) => group.links.map((link) => ({ ...link, group: group.name })));
  const seen = new Set<string>();
  const uniqueLinks = footerLinks.filter((link) => {
    if (seen.has(link.path)) return false;
    seen.add(link.path);
    return true;
  });

  console.log(`\nFooter links: ${footerLinks.length} across ${FOOTER_GROUPS.length} groups (${uniqueLinks.length} unique pages)\n`);
  for (const group of FOOTER_GROUPS) {
    if (group.links.length === 0) fail(`footer group "${group.name}" has no links`);
  }

  await runPool(uniqueLinks, async (link) => {
    if (loaded.has(link.path)) {
      pass(`footer link "${link.label}" (${link.group}) points to ${link.path}, already checked`);
      return;
    }
    const page = await checkPage(link.path);
    if (page) loaded.set(link.path, page);
  });

  if (failures > 0) {
    console.error(`\n${failures} smoke check(s) FAILED on ${BASE_URL}`);
    process.exit(1);
  }
  console.log(`\nPASS: ${BASE_URL} serves the key pages and all ${uniqueLinks.length} footer link targets with the right tab titles.`);
}

main().catch((error) => {
  console.error('Smoke check could not run:', error);
  process.exit(1);
});
