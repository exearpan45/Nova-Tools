/**
 * Permanent SEO audit for the production build in dist/.
 * Run after `vite build`, prerender and verify-seo-build.mjs.
 *
 * Checks sitemap coverage, robots rules, unique metadata, canonicals, H1s,
 * Open Graph/Twitter tags, structured data, internal links and noindex pages.
 */
import fs from 'fs';
import path from 'path';

const root = process.cwd();
const dist = path.join(root, 'dist');
const BASE_URL = 'https://nova-tools-dun.vercel.app';
const failures = [];
const fail = (message) => failures.push(message);
const read = (relative) => fs.readFileSync(path.join(dist, relative), 'utf8');
const exists = (relative) => fs.existsSync(path.join(dist, relative));

function walkHtml(directory, files = []) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) walkHtml(full, files);
    else if (entry.isFile() && entry.name.toLowerCase().endsWith('.html')) files.push(full);
  }
  return files;
}

const decode = (value = '') => value
  .replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"')
  .replace(/&#39;|&#x27;/g, "'")
  .replace(/&nbsp;/g, ' ');

const metaContent = (html, attr, key) => {
  const regex = new RegExp(`<meta\\s+${attr}="${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"\\s+content="([^"]*)"`, 'i');
  const match = html.match(regex);
  return match ? decode(match[1]) : '';
};

const rootContent = (html) => {
  const match = html.match(/<div id="root"[^>]*>([\s\S]*?)<\/div>\s*<script/);
  return match ? match[1] : '';
};

const visibleText = (html) => decode(rootContent(html).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

const jsonLdObjects = (html) => {
  const objects = [];
  for (const match of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    let parsed;
    try { parsed = JSON.parse(match[1]); } catch { fail(`Invalid JSON-LD JSON found near ${match[1].slice(0, 80)}`); continue; }
    for (const item of Array.isArray(parsed) ? parsed : [parsed]) {
      if (item && typeof item === 'object') {
        objects.push(item);
        if (Array.isArray(item['@graph'])) objects.push(...item['@graph']);
      }
    }
  }
  return objects;
};

const redirectSources = new Set((JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8')).redirects || []).map((rule) => rule.source));
const SUITE_PATHS = new Set([
  '/image-tools', '/pdf-tools', '/text-typography-tools', '/developer-tools', '/student-tools',
  '/calculators', '/web-network-tools', '/design-css-tools', '/security-crypto-tools',
  '/data-table-tools', '/writing-markdown-tools', '/workshop-tools', '/everyday-utility-tools',
]);
const CATEGORY_PATHS = new Set(['/converters', '/generators', '/text-tools']);
const NOINDEX_PATHS = new Set(['/dashboard', '/workspace', '/clipboard-vault', '/settings', '/favorites', '/recent']);

const sitemap = read('sitemap.xml');
const robots = read('robots.txt');
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
const locSet = new Set(locs);

if (!sitemap.includes('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"')) fail('Sitemap namespace missing.');
if (locSet.size !== locs.length) fail('Sitemap has duplicate URLs.');
for (const bad of [' ', '?', '#', '&']) {
  if (locs.some((url) => url.includes(bad))) fail(`Sitemap contains a URL with "${bad}".`);
}
if (locs.some((url) => url !== `${BASE_URL}/` && url.endsWith('/'))) fail('Sitemap URLs must not use trailing slashes.');
if (locs.some((url) => !url.startsWith(`${BASE_URL}/`))) fail('Sitemap contains a URL outside the production origin.');
for (const source of redirectSources) {
  if (source.startsWith('/') && locSet.has(BASE_URL + source)) fail(`Redirect source is in the sitemap: ${source}`);
}
for (const privatePath of NOINDEX_PATHS) {
  if (locSet.has(BASE_URL + privatePath)) fail(`Noindex route is in the sitemap: ${privatePath}`);
}

if (!/^User-agent:\s*\*/mi.test(robots)) fail('robots.txt has no User-agent: * group.');
if (!/^Allow:\s*\/\s*$/mi.test(robots)) fail('robots.txt does not allow the site root.');
if (!/^Disallow:\s*\/api\/\s*$/mi.test(robots)) fail('robots.txt should disallow /api/ endpoints.');
if (/^Disallow:\s*\/(assets|js|tools|guides)/mi.test(robots)) fail('robots.txt blocks crawlable assets or content routes.');
if (!robots.includes(`Sitemap: ${BASE_URL}/sitemap.xml`)) fail('robots.txt sitemap URL is missing or incorrect.');

const titles = new Map();
const descriptions = new Map();
const h1s = new Map();
const linkedToolCounts = { home: 0, directory: 0 };
let shortest = { words: Infinity, path: '' };
let eligiblePages = 0;
const allHtml = walkHtml(dist).filter((file) => {
  const relative = path.relative(dist, file).replace(/\\/g, '/');
  return relative.endsWith('index.html') || relative === '404.html' || relative === 'playground-frame.html';
});

for (const file of allHtml) {
  const relative = path.relative(dist, file).replace(/\\/g, '/');
  const html = fs.readFileSync(file, 'utf8');
  if (!/<html[^>]*\blang="en"/i.test(html)) fail(`Missing lang="en" on ${relative}`);
  if (relative === '404.html' || relative === 'playground-frame.html') {
    if (!/name="robots"\s+content="noindex/i.test(html)) fail(`${relative} must be marked noindex.`);
    continue;
  }
  if (relative === 'privacy/index.html' || relative === 'whats-new/index.html') {
    fail(`Redirected legacy route must not be prerendered as an indexable page: ${relative}`);
    continue;
  }

  const isHome = relative === 'index.html';
  const isTool = /^tools\/[^/]+\/index\.html$/.test(relative);
  const isGuide = /^guides\/[^/]+\/index\.html$/.test(relative);
  const routePath = isHome ? '/' : '/' + relative.replace(/\/index\.html$/, '');
  const expectedUrl = `${BASE_URL}${routePath}`;
  const noindex = /name="robots"\s+content="noindex/i.test(html);
  const canonical = decode((html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i) || [])[1] || '');
  const title = decode((html.match(/<title>([^<]+)<\/title>/i) || [])[1]?.trim() || '');
  const description = metaContent(html, 'name', 'description');
  const content = rootContent(html);
  const text = visibleText(html);
  const h1List = [...content.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((match) => decode(match[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim());
  const objects = jsonLdObjects(html);

  if (!/<meta\s+name="viewport"/i.test(html)) fail(`Missing viewport meta on ${routePath}`);
  if (!/<meta\s+charset=/i.test(html)) fail(`Missing charset on ${routePath}`);
  if (!title) fail(`Missing title on ${routePath}`);
  if (title.length > 65) fail(`Overly long title (${title.length} chars) on ${routePath}: ${title}`);
  if (/- Free Online Tool$/i.test(title)) fail(`Generic legacy title on ${routePath}: ${title}`);
  if (description.length < 50 || description.length > 160) fail(`Description length ${description.length} outside 50-160 on ${routePath}`);
  if (canonical !== expectedUrl) fail(`Canonical mismatch on ${routePath}: ${canonical || 'missing'} != ${expectedUrl}`);
  if (!/<html[^>]*\blang="en"/i.test(html)) fail(`Page language missing on ${routePath}`);
  if (h1List.length !== 1) fail(`Expected exactly one H1 on ${routePath}, found ${h1List.length}: ${h1List.join(' | ')}`);
  if (objects.some((item) => item.aggregateRating || item.review)) fail(`Invented rating/review structured data on ${routePath}`);
  if (!/<main\b/i.test(content)) fail(`Missing main landmark in prerendered HTML on ${routePath}`);
  for (const image of content.matchAll(/<img\b[^>]*>/gi)) {
    if (!/\balt\s*=/i.test(image[0])) fail(`Image without alt attribute on ${routePath}: ${image[0].slice(0, 100)}`);
  }

  const ogTitle = metaContent(html, 'property', 'og:title');
  const ogDescription = metaContent(html, 'property', 'og:description');
  const ogUrl = metaContent(html, 'property', 'og:url');
  const ogImage = metaContent(html, 'property', 'og:image');
  const twitterTitle = metaContent(html, 'name', 'twitter:title');
  const twitterDescription = metaContent(html, 'name', 'twitter:description');
  const twitterUrl = metaContent(html, 'name', 'twitter:url');
  const twitterImage = metaContent(html, 'name', 'twitter:image');
  if (ogTitle !== title) fail(`og:title does not match title on ${routePath}`);
  if (ogDescription !== description) fail(`og:description does not match description on ${routePath}`);
  if (ogUrl !== canonical) fail(`og:url does not match canonical on ${routePath}`);
  if (!ogImage || !ogImage.includes('/og-image.png')) fail(`og:image missing on ${routePath}`);
  if (twitterTitle !== title) fail(`twitter:title does not match title on ${routePath}`);
  if (twitterDescription !== description) fail(`twitter:description does not match description on ${routePath}`);
  if (twitterUrl !== canonical) fail(`twitter:url does not match canonical on ${routePath}`);
  if (!twitterImage || !twitterImage.includes('/og-image.png')) fail(`twitter:image missing on ${routePath}`);
  if (!/<meta\s+property="og:image:width"\s+content="1200"/i.test(html) || !/<meta\s+property="og:image:height"\s+content="630"/i.test(html)) {
    fail(`og:image dimensions missing on ${routePath}`);
  }

  const isSitemapPage = locSet.has(expectedUrl);
  if (isSitemapPage) {
    eligiblePages += 1;
    if (noindex) fail(`Sitemap URL is marked noindex: ${routePath}`);
    if (!/name="robots"\s+content="index, follow"/i.test(html)) fail(`Sitemap URL is missing index, follow robots directive: ${routePath}`);
    if (titles.has(title)) fail(`Duplicate title "${title}" on ${routePath} and ${titles.get(title)}`);
    titles.set(title, routePath);
    if (descriptions.has(description)) fail(`Duplicate description on ${routePath} and ${descriptions.get(description)}`);
    descriptions.set(description, routePath);
    if (h1List.length === 1) {
      if (h1s.has(h1List[0])) fail(`Duplicate H1 "${h1List[0]}" on ${routePath} and ${h1s.get(h1List[0])}`);
      h1s.set(h1List[0], routePath);
    }
    const words = text ? text.split(' ').length : 0;
    if (words < shortest.words) shortest = { words, path: routePath };
    if (words < 120) fail(`Sitemap page has only ${words} visible words in initial HTML: ${routePath}`);

    // Route-level structured data expectations.
    const routeObjects = objects.filter((item) => item['@type'] !== 'Organization' && item['@type'] !== 'WebSite');
    const types = routeObjects.map((item) => item['@type']);
    if (objects.filter((item) => item['@type'] === 'Organization').length !== 1) fail(`Expected one Organization schema on ${routePath}`);
    if (objects.filter((item) => item['@type'] === 'WebSite').length !== 1) fail(`Expected one WebSite schema on ${routePath}`);
    for (const item of routeObjects) {
      if (typeof item.url === 'string' && item.url.startsWith(BASE_URL) && item.url !== canonical) {
        fail(`Schema URL mismatch on ${routePath}: ${item['@type']} -> ${item.url}`);
      }
    }
    if (isHome) {
      for (const required of ['WebApplication', 'Organization', 'WebSite']) {
        if (!objects.some((item) => item['@type'] === required)) fail(`Homepage missing ${required} schema.`);
      }
    } else if (isTool) {
      for (const required of ['WebApplication', 'BreadcrumbList', 'FAQPage']) {
        if (!types.includes(required)) fail(`Tool ${routePath} missing ${required} schema.`);
      }
      const breadcrumb = routeObjects.find((item) => item['@type'] === 'BreadcrumbList');
      if (!breadcrumb || breadcrumb.itemListElement?.length !== 4) fail(`Tool breadcrumb must have 4 levels on ${routePath}`);
      if (breadcrumb?.itemListElement?.[1]?.item !== `${BASE_URL}/tools`) fail(`Tool breadcrumb must include the Tools directory on ${routePath}`);
      const faq = routeObjects.find((item) => item['@type'] === 'FAQPage');
      if (!faq || (faq.mainEntity || []).length < 3) fail(`Tool FAQPage must contain at least 3 visible FAQs on ${routePath}`);
      if (/Open the tool interface\./.test(html)) fail(`Legacy placeholder instructions remain on ${routePath}`);
      if (/Key features<\/h2><ul><li>Works in a modern web browser/.test(html)) fail(`Repeated key-features boilerplate remains on ${routePath}`);
    } else if (SUITE_PATHS.has(routePath) || CATEGORY_PATHS.has(routePath)) {
      for (const required of ['CollectionPage', 'BreadcrumbList', 'FAQPage']) {
        if (!types.includes(required)) fail(`Collection ${routePath} missing ${required} schema.`);
      }
      const collection = routeObjects.find((item) => item['@type'] === 'CollectionPage');
      if (!collection?.mainEntity || collection.mainEntity['@type'] !== 'ItemList') fail(`Collection ${routePath} missing ItemList.`);
      if ((collection?.mainEntity?.itemListElement || []).length < 2) fail(`Collection ${routePath} ItemList has too few tools.`);
      if (routePath === '/categories' || routePath === '/tools' || routePath === '/guides') fail(`Unexpected collection classification for ${routePath}`);
    } else if (isGuide) {
      for (const required of ['Article', 'BreadcrumbList']) {
        if (!types.includes(required)) fail(`Guide ${routePath} missing ${required} schema.`);
      }
      const article = routeObjects.find((item) => item['@type'] === 'Article');
      if (!article || decode(article.headline || '') !== h1List[0]) fail(`Guide Article headline must match the H1 on ${routePath}`);
      if (!/href="\/tools\//.test(content)) fail(`Guide has no contextual tool link on ${routePath}`);
    } else {
      const expectedType = routePath === '/tools' || routePath === '/categories' || routePath === '/guides'
        ? 'CollectionPage'
        : routePath === '/visual-finder'
          ? 'WebApplication'
          : routePath === '/about' || routePath === '/creator'
            ? 'AboutPage'
            : routePath === '/contact'
              ? 'ContactPage'
              : 'WebPage';
      if (!types.includes(expectedType)) fail(`Static page ${routePath} missing ${expectedType} schema (found ${types.join(', ')}).`);
      if (routePath === '/tools' && !routeObjects.find((item) => item['@type'] === 'CollectionPage')?.mainEntity?.itemListElement?.length) {
        fail('/tools CollectionPage must include an ItemList of registered tools.');
      }
      if (routePath === '/categories' || routePath === '/guides') {
        if (!routeObjects.find((item) => item['@type'] === 'CollectionPage')?.mainEntity?.itemListElement?.length) {
          fail(`${routePath} CollectionPage must include an ItemList.`);
        }
      }
    }
    if (!isHome && routeObjects.some((item) => item['@type'] === 'WebApplication' && item.url === `${BASE_URL}/`)) {
      fail(`Homepage WebApplication schema leaked onto ${routePath}`);
    }
    if (!isHome && routeObjects.some((item) => item['@type'] === 'Organization' || item['@type'] === 'WebSite')) {
      fail(`Route schema block should not duplicate sitewide entity blocks on ${routePath}`);
    }
  } else {
    if (!noindex) fail(`Non-sitemap page is missing noindex directive: ${routePath}`);
    if (!/name="robots"\s+content="noindex, follow"/i.test(html)) fail(`Private page should use noindex, follow: ${routePath}`);
  }

  // Internal link check: every /href must resolve to a built HTML page, asset or redirect source.
  for (const match of html.matchAll(/href="([^"]+)"/g)) {
    const href = match[1];
    const clean = href.split(/[?#]/, 1)[0];
    if (!clean.startsWith('/') || clean.startsWith('//')) continue;
    if (clean.startsWith('/api/')) continue;
    if (/\.[a-z0-9]+$/i.test(clean)) {
      if (!exists(clean.replace(/^\//, ''))) fail(`Broken asset link on ${routePath}: ${href}`);
      continue;
    }
    const relativeLink = clean === '/' ? 'index.html' : path.join(clean.replace(/^\/+/, ''), 'index.html');
    if (!exists(relativeLink) && !redirectSources.has(clean.replace(/\/$/, ''))) {
      fail(`Broken internal link on ${routePath}: ${href}`);
    }
  }

  if (isHome || routePath === '/tools') {
    const linkedTools = new Set([...content.matchAll(/href="\/tools\/([a-z0-9-]+)"/g)].map((match) => match[1]));
    if (isHome) linkedToolCounts.home = linkedTools.size;
    else linkedToolCounts.directory = linkedTools.size;
  }
}

// Every sitemap URL must have a prerendered page.
for (const url of locs) {
  const route = new URL(url).pathname;
  const relative = route === '/' ? 'index.html' : path.join(route.replace(/^\/+/, ''), 'index.html');
  if (!exists(relative)) fail(`Sitemap URL has no prerendered page: ${url}`);
}
if (eligiblePages !== locs.length) {
  fail(`Sitemap coverage mismatch: ${eligiblePages} indexable prerendered pages vs ${locs.length} sitemap URLs.`);
}
if (linkedToolCounts.home < 331) fail(`Homepage exposes only ${linkedToolCounts.home} crawlable tool links.`);
if (linkedToolCounts.directory < 331) fail(`/tools exposes only ${linkedToolCounts.directory} crawlable tool links.`);

if (failures.length > 0) {
  console.error(`[SEO AUDIT] FAIL (${failures.length}):`);
  failures.slice(0, 30).forEach((message) => console.error(' -', message));
  process.exit(1);
}

console.log(
  `[SEO AUDIT] PASS: ${locs.length} sitemap URLs, ${allHtml.length} HTML files, ${titles.size} unique titles, ${descriptions.size} unique descriptions, ${h1s.size} unique H1s; shortest page ${shortest.words} words (${shortest.path}); crawlable tool links: home ${linkedToolCounts.home}, directory ${linkedToolCounts.directory}.`
);
