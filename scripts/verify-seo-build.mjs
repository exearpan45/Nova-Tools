import fs from 'fs';
import path from 'path';

const root = process.cwd();
const dist = path.join(root, 'dist');
const BASE_URL = 'https://nova-tools-dun.vercel.app';

function fail(message) {
  console.error('[SEO VERIFY] FAIL:', message);
  process.exit(1);
}
function read(file) {
  const p = path.join(dist, file);
  if (!fs.existsSync(p)) fail(`Missing dist/${file}`);
  return fs.readFileSync(p, 'utf8');
}
function walkHtml(directory, files = []) {
  if (!fs.existsSync(directory)) return files;
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) walkHtml(fullPath, files);
    else if (entry.isFile() && entry.name.toLowerCase().endsWith('.html')) files.push(fullPath);
  }
  return files;
}

const indexHtml = read('index.html');
const sitemap = read('sitemap.xml');
const robots = read('robots.txt');
const adsTxt = read('ads.txt');
const manifestText = read('manifest.json');
const favicon = read('favicon.svg');
const canonicalBrand = read('nova-brand.svg');
if (favicon !== canonicalBrand) fail('SVG favicon does not match the canonical NOVA brand artwork.');
const privacyHtml = read('privacy-policy/index.html');
const toolsDirectoryHtml = read('tools/index.html');
const ogImagePath = path.join(dist, 'og-image.png');
if (!fs.existsSync(ogImagePath)) fail('Open Graph image is missing from dist/og-image.png.');
const ogImage = fs.readFileSync(ogImagePath);
if (ogImage.length < 24 || ogImage.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') fail('Open Graph image is not a valid PNG.');
if (ogImage.readUInt32BE(16) !== 1200 || ogImage.readUInt32BE(20) !== 630) fail('Open Graph PNG must be exactly 1200x630 pixels.');
const serviceWorker = read('sw.js');
const notFoundHtml = read('404.html');
const vercelConfig = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
const projectMetadata = JSON.parse(fs.readFileSync(path.join(root, 'metadata.json'), 'utf8'));

if (!indexHtml.includes('name="google-site-verification"')) {
  fail('Google Search Console verification meta tag is missing.');
}
if (!indexHtml.includes('ca-pub-3171742470969015')) {
  fail('AdSense publisher ID is missing from the page head.');
}
const thirdPartyLoader = read('js/third-party-loader.js');
if (!indexHtml.includes('/js/third-party-loader.js') || !thirdPartyLoader.includes('requestIdleCallback') || !thirdPartyLoader.includes('data-nova-adsense') || !thirdPartyLoader.includes('data-nova-ga')) {
  fail('Analytics and AdSense must be scheduled after the initial page load by the deferred loader.');
}
if (indexHtml.includes('<script async src="https://www.googletagmanager.com/gtag/js') || indexHtml.includes('<script async src="https://pagead.googlesyndication.com/adsbygoogle.js')) {
  fail('Analytics or advertising is loading directly in the initial HTML head.');
}
if (!indexHtml.includes('data-prerendered="true"') || !/opacity\s*:\s*0/.test(indexHtml)) {
  fail('The prerendered HTML anti-flash marker or critical CSS is missing.');
}
if (!serviceWorker.includes('self.addEventListener')) fail('The registered service worker is missing or invalid.');
if (!notFoundHtml.includes('name="robots" content="noindex, follow"') || notFoundHtml.includes('location.replace(')) {
  fail('The Vercel 404 page must be a real noindex 404, not an SPA redirect.');
}
if (projectMetadata.majorCapabilities?.some((capability) => /GEMINI|AISTUDIO/i.test(capability))) {
  fail('Legacy Gemini/AI Studio template capability metadata remains.');
}
if (fs.existsSync(path.join(root, '.nojekyll')) || fs.existsSync(path.join(root, 'wrangler.json')) || fs.existsSync(path.join(root, 'public/_redirects'))) {
  fail('Unused non-Vercel hosting configuration remains in the repository.');
}
if (vercelConfig.cleanUrls !== true || vercelConfig.trailingSlash !== false || Array.isArray(vercelConfig.rewrites)) {
  fail('Vercel must serve prerendered route files directly with clean URLs and no catch-all rewrites.');
}
if (!adsTxt.includes('google.com, pub-3171742470969015, DIRECT, f08c47fec0942fa0')) {
  fail('ads.txt does not contain the configured AdSense publisher record.');
}
if (!favicon.includes('<svg')) fail('The SVG brand favicon is missing or invalid.');
if (!indexHtml.includes('nova-brand-20261210-v6')) fail('The homepage is not using the refreshed NOVA brand asset version.');
const imagePdfRedirect = (vercelConfig.redirects || []).find((rule) => rule.source === '/tools/image-to-pdf');
if (!imagePdfRedirect || imagePdfRedirect.destination !== '/tools/jpg-to-pdf' || imagePdfRedirect.permanent !== true) {
  fail('The public Image to PDF route must permanently redirect to the registered JPG-to-PDF tool page.');
}
for (const [source, destination] of [['/whats-new', '/changelog'], ['/privacy', '/privacy-policy']]) {
  const rule = (vercelConfig.redirects || []).find((item) => item.source === source);
  if (!rule || rule.destination !== destination || rule.permanent !== true) {
    fail(`${source} must permanently redirect to ${destination}.`);
  }
}
const globalHeaderRule = vercelConfig.headers?.find((rule) => rule.source === '/((?!playground-frame).*)');
if (!globalHeaderRule) fail('Global security headers must exclude the playground frame host page.');
const globalHeaders = globalHeaderRule?.headers || [];
const headerValue = (headers, key) => headers.find((header) => header.key.toLowerCase() === key.toLowerCase())?.value;
for (const route of ['/playground-frame', '/playground-frame.html']) {
  const frameRule = vercelConfig.headers?.find((item) => item.source === route);
  const frameCsp = headerValue(frameRule?.headers || [], 'Content-Security-Policy') || '';
  if (!frameCsp.includes("'unsafe-inline'") || !frameCsp.includes("'unsafe-eval'") || frameCsp.includes('require-trusted-types-for')) {
    fail('Playground frame host page is missing its own permissive CSP: ' + route);
  }
  if (globalHeaderRule?.source === '/(.*)') fail('Global headers must not also apply the strict CSP to the playground frame.');
}
for (const [key, value] of [
  ['X-Content-Type-Options', 'nosniff'],
  ['X-Frame-Options', 'SAMEORIGIN'],
  ['Referrer-Policy', 'strict-origin-when-cross-origin'],
  ['Permissions-Policy', 'camera=(self), microphone=(), geolocation=()']
]) {
  if (headerValue(globalHeaders, key) !== value) fail('Missing or incorrect global security header: ' + key);
}
const assetCache = vercelConfig.headers?.find((rule) => rule.source === '/assets/(.*)');
if (headerValue(assetCache?.headers || [], 'Cache-Control') !== 'public, max-age=31536000, immutable') fail('Hashed Vite assets must use a one-year immutable cache policy.');
for (const route of ['/', '/(.*).html', '/sitemap.xml', '/robots.txt']) {
  const rule = vercelConfig.headers?.find((item) => item.source === route);
  if (headerValue(rule?.headers || [], 'Cache-Control') !== 'public, max-age=0, must-revalidate') fail('Missing revalidation cache policy for ' + route);
}
if (!privacyHtml.includes('Google Analytics') || !privacyHtml.includes('Google AdSense') ||
    !privacyHtml.includes('adssettings.google.com') || !privacyHtml.includes('tools.google.com/dlpage/gaoptout')) {
  fail('Prerendered Privacy Policy must disclose Google Analytics/AdSense and link to opt-out controls.');
}
const writingToolsSource = fs.readFileSync(path.join(root, 'src/tools/writingTools.tsx'), 'utf8');
if (writingToolsSource.includes("'<h1 class=")) {
  fail('Markdown preview must not introduce a second page-level H1 heading.');
}

const seoSource = fs.readFileSync(path.join(root, 'src/utils/seo.ts'), 'utf8');
if (!seoSource.includes("querySelectorAll('link[rel=\"canonical\"]')") ||
    !seoSource.includes('querySelectorAll(selector)')) {
  fail('Client-side SEO must update existing head elements and remove duplicates.');
}
if (/document\.title\s*=/.test(seoSource)) {
  fail('SEO metadata helper must not set the browser tab title; documentTitle owns it.');
}
const titleSource = fs.readFileSync(path.join(root, 'src/utils/documentTitle.ts'), 'utf8');
if (!titleSource.includes('document.title = title') || !titleSource.includes("const ROUTE_TITLES") ||
    !titleSource.includes('getRouteSeo')) {
  fail('The central document title manager is missing or does not resolve routes from shared SEO metadata.');
}
if (!indexHtml.includes('<title>NOVA Tools: 300+ Free Online Tools for Images, PDFs &amp; More</title>')) {
  fail('The base HTML document title must use the homepage SEO title.');
}
if (!indexHtml.includes('<meta property="og:title" content="NOVA Tools: 300+ Free Online Tools for Images, PDFs &amp; More"')) {
  fail('Homepage Open Graph title must match the homepage title.');
}
if (!indexHtml.includes('<meta name="twitter:title" content="NOVA Tools: 300+ Free Online Tools for Images, PDFs &amp; More"')) {
  fail('Homepage Twitter title must match the homepage title.');
}

let manifest;
try { manifest = JSON.parse(manifestText); } catch { fail('manifest.json is not valid JSON.'); }
for (const icon of manifest.icons || []) {
  const iconPath = icon.src.replace(/^\//, '').split('?')[0];
  if (!fs.existsSync(path.join(dist, iconPath))) fail(`Manifest icon is missing: ${icon.src}`);
}
const jsonLdBlocks = [...indexHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
if (jsonLdBlocks.length < 2) fail('Expected WebApplication, Organization, and WebSite structured data.');
for (const [, json] of jsonLdBlocks) {
  try { JSON.parse(json); } catch { fail('A JSON-LD structured data block is invalid JSON.'); }
}


if (!indexHtml.includes(`<link rel="canonical" href="${BASE_URL}/"`)) {
  fail('dist/index.html does not have the expected production Vercel canonical.');
}
if (!sitemap.includes('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"')) {
  fail('Sitemap namespace is invalid or missing.');
}
if (!robots.includes(`Sitemap: ${BASE_URL}/sitemap.xml`)) {
  fail('robots.txt does not point to the production Vercel sitemap.');
}

const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const unique = new Set(locs);
if (locs.length === 0) fail('Sitemap contains no URLs.');
if (locs.length !== unique.size) fail('Sitemap contains duplicate URLs.');
if (locs.some((url) => !url.startsWith(`${BASE_URL}/`))) {
  fail('Sitemap contains a URL outside the production Vercel origin.');
}
for (const redirectSource of ['/whats-new', '/privacy', '/tools/image-to-pdf']) {
  if (locs.includes(BASE_URL + redirectSource)) fail(`${redirectSource} redirects and must not appear in the sitemap.`);
}

// Verify every sitemap URL has a matching prerendered page and canonical.
for (const url of locs) {
  const route = new URL(url).pathname;
  const relativePath = route === '/' ? 'index.html' : path.join(route.replace(/^\/+/, ''), 'index.html');
  const html = read(relativePath);
  const canonical = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i)?.[1];
  if (canonical !== url) {
    fail(`Canonical mismatch for ${url}: found ${canonical || 'no canonical'}.`);
  }
}


// Verify that the initial HTML contains useful, route-specific content rather than an empty SPA mount.
const homeHtml = read('index.html');
if (!homeHtml.includes('FAQPage')) {
  fail('Homepage is missing FAQPage structured data in the prerendered HTML.');
}
if (!homeHtml.includes('<h1>Find the tool that fits the job.</h1>') || !homeHtml.includes('/tools/calculator')) {
  fail('Homepage SEO fallback content is missing from the initial HTML.');
}
const calculatorHtml = read('tools/calculator/index.html');
if (!calculatorHtml.includes('<h1>Calculator</h1>') || !calculatorHtml.includes('How to use the Calculator')) {
  fail('Tool-page SEO fallback content is missing or not route-specific.');
}
for (const route of ['/about', '/creator', '/privacy-policy', '/contact', '/changelog']) {
  if (!locs.includes(BASE_URL + route)) fail('Trust/content route is missing from the sitemap: ' + route);
}
const creatorHtml = read('creator/index.html');
if (!creatorHtml.includes('<h1>Meet the Creator</h1>') || !creatorHtml.includes('Arpan Goswami')) {
  fail('Creator page is missing its heading, creator name, or prerendered content.');
}
if (!creatorHtml.includes('rel="canonical" href="' + BASE_URL + '/creator"')) {
  fail('Creator page canonical URL is missing or incorrect.');
}
if (/name="robots"\s+content="noindex/i.test(creatorHtml)) fail('Creator page must stay indexable.');

const suiteRoutes = [
  '/image-tools', '/pdf-tools', '/text-typography-tools', '/developer-tools',
  '/student-tools', '/calculators', '/web-network-tools', '/design-css-tools',
  '/security-crypto-tools', '/data-table-tools', '/writing-markdown-tools', '/everyday-utility-tools',
  '/workshop-tools'
];
for (const route of suiteRoutes) {
  if (!locs.includes(BASE_URL + route)) fail('Suite landing page is missing from the sitemap: ' + route);
  const suiteHtml = read(path.join(route.replace(/^\/+/, ''), 'index.html'));
  if (!suiteHtml.includes('CollectionPage') || !suiteHtml.includes('ItemList') || !suiteHtml.includes('FAQPage')) {
    fail('Suite landing page is missing CollectionPage, ItemList, or FAQPage structured data: ' + route);
  }
  if (!suiteHtml.includes('data-prerendered="true"') || !suiteHtml.includes('<h1>')) {
    fail('Suite landing page is missing its initial HTML content: ' + route);
  }
  if ((suiteHtml.match(/href="\/tools\//g) || []).length < 2) {
    fail('Suite landing page has too few crawlable tool links: ' + route);
  }
}

const guideRoutes = locs
  .filter((url) => url.startsWith(`${BASE_URL}/guides/`))
  .map((url) => new URL(url).pathname);
if (!locs.includes(BASE_URL + '/guides')) fail('Guides index is missing from the sitemap.');
const guidesIndexHtml = read(path.join('guides', 'index.html'));
if (!guidesIndexHtml.includes('data-prerendered="true"') || (guidesIndexHtml.split('href="/guides/').length - 1) < 20) {
  fail('Guides index is missing prerendered links to the complete guide library.');
}
for (const route of guideRoutes) {
  if (!locs.includes(BASE_URL + route)) fail('Guide article is missing from the sitemap: ' + route);
  const guideHtml = read(path.join(route.slice(1), 'index.html'));
  if (!guideHtml.includes('"@type":"Article"') || !guideHtml.includes('BreadcrumbList')) {
    fail('Guide article is missing Article or BreadcrumbList structured data: ' + route);
  }
  if (!guideHtml.includes('data-prerendered="true"') || !guideHtml.includes('<h1>') || !guideHtml.includes('Related NOVA Tools')) {
    fail('Guide article is missing prerendered content or related links: ' + route);
  }
}
if (guideRoutes.length < 26) fail('Expected at least 26 guide routes in the sitemap.');
if (!serviceWorker.includes('nova-tools-v3.0-brand-20261210-v7')) fail('Service worker cache version was not refreshed.');
const dashboardHtml = read('dashboard/index.html');
if (!/name="robots"\s+content="noindex, follow"/i.test(dashboardHtml)) {
  fail('Private dashboard route must be marked noindex, follow.');
}
for (const privateRoute of ['/dashboard', '/workspace', '/clipboard-vault', '/settings', '/favorites', '/recent']) {
  if (locs.includes(BASE_URL + privateRoute)) fail('Private route must not appear in sitemap: ' + privateRoute);
}

// Every tool page should expose at least four crawlable related-tool links.
for (const toolDir of fs.readdirSync(path.join(dist, 'tools'), { withFileTypes: true })) {
  if (!toolDir.isDirectory()) continue;
  const toolHtml = read(path.join('tools', toolDir.name, 'index.html'));
  const relatedCount = toolHtml.split('href="/tools/').length - 1;
  if (relatedCount < 4) fail(`Tool page /tools/${toolDir.name} has only ${relatedCount} crawlable tool links.`);
  if (!toolHtml.includes('data-prerendered="true"') || !toolHtml.includes('<h1>')) fail(`Tool page /tools/${toolDir.name} is missing its static SEO snapshot.`);
  const schemaStart = toolHtml.indexOf('<script type="application/ld+json">');
  const schemaEnd = toolHtml.indexOf('</script>', schemaStart);
  if (schemaStart < 0 || schemaEnd < 0) fail(`Tool page /tools/${toolDir.name} has no JSON-LD schema.`);
  const schemaText = toolHtml.slice(schemaStart + '<script type="application/ld+json">'.length, schemaEnd);
  let schemas;
  try { schemas = JSON.parse(schemaText); } catch { fail(`Tool page /tools/${toolDir.name} has invalid JSON-LD.`); }
  const schemaList = Array.isArray(schemas) ? schemas : [schemas];
  const schemaTypes = schemaList.map((schema) => schema['@type']);
  if (!schemaTypes.includes('WebApplication') || !schemaTypes.includes('BreadcrumbList')) fail(`Tool page /tools/${toolDir.name} is missing WebApplication or BreadcrumbList schema.`);
  if (!schemaTypes.includes('FAQPage')) fail(`Tool page /tools/${toolDir.name} is missing FAQPage schema.`);
  const breadcrumb = schemaList.find((schema) => schema['@type'] === 'BreadcrumbList');
  if (!Array.isArray(breadcrumb?.itemListElement) || breadcrumb.itemListElement.length !== 4) {
    fail(`Tool page /tools/${toolDir.name} breadcrumb must match the visible Home > Tools > Suite > Tool trail.`);
  }
  if (schemaList.some((schema) => schema.aggregateRating || schema.review)) {
    fail(`Tool page /tools/${toolDir.name} must not contain invented rating or review markup.`);
  }
  if (!/name="robots"\s+content="index, follow"/i.test(toolHtml)) fail(`Tool page /tools/${toolDir.name} must be indexable.`);
  if ((toolHtml.split('href="/tools/').length - 1) < 4) fail(`Tool page /tools/${toolDir.name} needs at least four related tool links.`);
}

// Sitemap pages must have unique titles, real descriptions, indexable robots
// directives, enough visible text, and no broken internal links.
const titlesSeen = new Map();
const descriptionsSeen = new Map();
const redirectSources = new Set((vercelConfig.redirects || []).map((rule) => rule.source));
const brokenLinks = new Set();
let shortestPage = { words: Infinity, url: '' };
for (const url of locs) {
  const route = new URL(url).pathname;
  const relativePath = route === '/' ? 'index.html' : path.join(route.replace(/^\/+/, ''), 'index.html');
  const html = read(relativePath);
  const title = (html.match(/<title>([^<]+)<\/title>/i) || [])[1]?.trim() || '';
  const description = (html.match(/<meta\s+name="description"\s+content="([^"]*)"/i) || [])[1]?.trim() || '';
  if (!title) fail(`Missing title for ${url}`);
  if (titlesSeen.has(title)) fail(`Duplicate page title "${title}" on ${url} and ${titlesSeen.get(title)}`);
  titlesSeen.set(title, url);
  if (description.length < 50) fail(`Description too short for ${url}: ${description.length} chars`);
  for (const metaMatch of html.matchAll(/<meta\s+(?:name|property)="(?:description|og:description|twitter:description)"[^>\n]*>/g)) {
    const tag = metaMatch[0];
    const content = (tag.match(/content="([^"]*)"/) || [])[1];
    if (content === undefined) fail(`Malformed meta description tag on ${url}: ${tag.slice(0, 80)}`);
    if (/[<>]/.test(content)) fail(`Unescaped angle bracket in meta description on ${url}`);
  }
  if (descriptionsSeen.has(description)) fail(`Duplicate meta description on ${url} and ${descriptionsSeen.get(description)}`);
  descriptionsSeen.set(description, url);
  if (!/name="robots"\s+content="index, follow"/i.test(html)) fail(`Sitemap URL is not indexable: ${url}`);
  const canonical = (html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i) || [])[1];
  if (canonical !== url) fail(`Canonical mismatch for ${url}: ${canonical || 'missing'}`);
  const rootMatch = html.match(/<div id="root"[^>]*>([\s\S]*?)<\/div>\s*<script/);
  if (rootMatch) {
    const visibleText = rootMatch[1].replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const words = visibleText ? visibleText.split(' ').length : 0;
    if (words < shortestPage.words) shortestPage = { words, url };
    if (words < 120) fail(`Sitemap page has too little visible text (${words} words): ${url}`);
  } else {
    fail(`Missing prerendered root content for ${url}`);
  }
  for (const script of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(script[1]); } catch { fail(`Invalid JSON-LD on ${url}`); }
  }
  for (const match of html.matchAll(/href="([^"]+)"/g)) {
    const href = match[1];
    const clean = href.split(/[?#]/, 1)[0];
    if (!clean.startsWith('/') || clean.startsWith('//')) continue;
    if (clean.startsWith('/assets/') || clean.startsWith('/api/') || clean.startsWith('/js/') || /\.[a-z0-9]+$/i.test(clean)) {
      if (!fs.existsSync(path.join(dist, clean.replace(/^\//, '')))) brokenLinks.add(`${url} -> ${href}`);
      continue;
    }
    const linkedRelative = clean === '/' ? 'index.html' : path.join(clean.replace(/^\/+/, ''), 'index.html');
    if (!fs.existsSync(path.join(dist, linkedRelative)) && !redirectSources.has(clean.replace(/\/$/, ''))) {
      brokenLinks.add(`${url} -> ${href}`);
    }
  }
}
if (brokenLinks.size > 0) fail(`Broken internal links in prerendered pages: ${[...brokenLinks].slice(0, 8).join('; ')}`);
console.log(`[SEO VERIFY] Unique titles: ${titlesSeen.size}; unique descriptions: ${descriptionsSeen.size}; shortest sitemap page: ${shortestPage.words} words (${shortestPage.url}).`);

// Catch stale custom-domain references anywhere in the generated HTML, not only the homepage.
const htmlFiles = walkHtml(dist);
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  if (/novatools\.2bd\.net|novatools\.net/i.test(html)) {
    fail(`Old domain found in generated HTML: ${path.relative(dist, file)}`);
  }
}

// Ensure every homepage quick action points to a real registered tool.
const homeSource = fs.readFileSync(path.join(root, 'src/pages/HomePage.tsx'), 'utf8');
const toolsSource = fs.readFileSync(path.join(root, 'src/data/toolsData.ts'), 'utf8');
const quickActionBlock = homeSource.match(/const quickActions = \[([\s\S]*?)\];/);
if (!quickActionBlock) fail('Could not locate the homepage quick actions list.');
const shortcutSlugs = [...quickActionBlock[1].matchAll(/slug:\s*'([^']+)'/g)].map((match) => match[1]);
const everydaySource = fs.readFileSync(path.join(root, 'src/data/everydayToolsData.ts'), 'utf8');
const kitSource = fs.readFileSync(path.join(root, 'src/data/novaKitToolsData.ts'), 'utf8');
const labSource = fs.readFileSync(path.join(root, 'src/data/novaLabToolsData.ts'), 'utf8');
const nova3Source = fs.readFileSync(path.join(root, 'src/data/nova3ToolsData.ts'), 'utf8');
const expectedSlugs = new Set([toolsSource, everydaySource, kitSource, labSource, nova3Source]
  .flatMap((text) => [...text.matchAll(/\bslug:\s*['"]([a-z0-9-]+)['"]/g)].map((match) => match[1])));
const registeredSlugs = new Set(fs.readdirSync(path.join(dist, 'tools'), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name));
const brokenShortcuts = shortcutSlugs.filter((slug) => !registeredSlugs.has(slug));
if (shortcutSlugs.length === 0) fail('Homepage quick actions list is empty.');
if (brokenShortcuts.length > 0) fail(`Homepage shortcuts point to missing tools: ${brokenShortcuts.join(', ')}`);
if (registeredSlugs.size !== expectedSlugs.size) fail('Expected ' + expectedSlugs.size + ' registered tools; found ' + registeredSlugs.size + '.');
const missingRoutes = [...expectedSlugs].filter((slug) => !registeredSlugs.has(slug));
if (missingRoutes.length) fail('Registered tools have no prerendered route: ' + missingRoutes.slice(0, 8).join(', '));
for (const [label, html] of [['homepage', homeHtml], ['tools directory', toolsDirectoryHtml]]) {
  const linkedSlugs = new Set([...html.matchAll(/href="([^"]+)"/g)]
    .map((match) => match[1])
    .filter((href) => href.startsWith('/tools/'))
    .map((href) => href.slice('/tools/'.length)));
  const missing = [...registeredSlugs].filter((slug) => !linkedSlugs.has(slug));
  if (missing.length) fail(label + ' is missing crawlable links to ' + missing.length + ' registered tools: ' + missing.slice(0, 8).join(', '));
  if (linkedSlugs.size < expectedSlugs.size - 1) fail(label + ' does not expose the registered tools as semantic anchors.');
}


console.log(`[SEO VERIFY] PASS: ${locs.length} sitemap URLs have matching prerendered pages and canonicals; robots, sitemap XML, origin, and all ${htmlFiles.length} .html files in dist/ verified (indexable pages plus the Google site-verification file; see docs/NOVA-3.0-TEST-REPORT.md).`);
