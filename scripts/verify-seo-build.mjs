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
if (!indexHtml.includes('requestIdleCallback') || !indexHtml.includes('data-nova-adsense') || !indexHtml.includes('data-nova-ga')) {
  fail('Analytics and AdSense must be scheduled after the initial page load.');
}
if (indexHtml.includes('<script async src="https://www.googletagmanager.com/gtag/js') || indexHtml.includes('<script async src="https://pagead.googlesyndication.com/adsbygoogle.js')) {
  fail('Analytics or advertising is loading directly in the initial HTML head.');
}
if (!indexHtml.includes('#root[data-prerendered="true"]') || !indexHtml.includes('data-prerendered="true"')) {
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
let manifest;
try { manifest = JSON.parse(manifestText); } catch { fail('manifest.json is not valid JSON.'); }
for (const icon of manifest.icons || []) {
  const iconPath = icon.src.replace(/^\//, '');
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
if (!homeHtml.includes('<h1>NOVA Tools') || !homeHtml.includes('/tools/calculator')) {
  fail('Homepage SEO fallback content is missing from the initial HTML.');
}
const calculatorHtml = read('tools/calculator/index.html');
if (!calculatorHtml.includes('<h1>Calculator</h1>') || !calculatorHtml.includes('How to use the Calculator')) {
  fail('Tool-page SEO fallback content is missing or not route-specific.');
}
for (const route of ['/about', '/privacy-policy', '/contact', '/changelog']) {
  if (!locs.includes(BASE_URL + route)) fail('Trust/content route is missing from the sitemap: ' + route);
}
if (!serviceWorker.includes('nova-tools-v2.2')) fail('Service worker cache version was not refreshed.');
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
  const schemaTypes = (Array.isArray(schemas) ? schemas : [schemas]).map((schema) => schema['@type']);
  if (!schemaTypes.includes('WebApplication') || !schemaTypes.includes('BreadcrumbList')) fail(`Tool page /tools/${toolDir.name} is missing WebApplication or BreadcrumbList schema.`);
  if (toolHtml.includes('Frequently asked questions') && !schemaTypes.includes('FAQPage')) fail(`Tool page /tools/${toolDir.name} has FAQs but no FAQPage schema.`);
}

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
const registeredSlugs = new Set([...toolsSource.matchAll(/slug:\s*'([^']+)'/g)].map((match) => match[1]));
const brokenShortcuts = shortcutSlugs.filter((slug) => !registeredSlugs.has(slug));
if (shortcutSlugs.length === 0) fail('Homepage quick actions list is empty.');
if (brokenShortcuts.length > 0) fail(`Homepage shortcuts point to missing tools: ${brokenShortcuts.join(', ')}`);

console.log(`[SEO VERIFY] PASS: ${locs.length} sitemap URLs have matching prerendered pages and canonicals; robots, sitemap XML, origin, and ${htmlFiles.length} HTML files verified.`);
