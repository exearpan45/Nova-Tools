import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { TOOLS_DATA } from '../src/data/toolsData';
import { SUITE_LANDING_PAGES } from '../src/data/suiteLandingPages';
import { GUIDE_PATHS } from '../src/data/guidesData';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BASE_URL = 'https://nova-tools-dun.vercel.app';

const STATIC_ROUTES = [
  '/', '/categories', '/calculators', '/converters', '/generators', '/text-tools', '/developer-tools',
  '/file-studio', '/developer-lab', '/design-studio', '/qr-studio', '/focus', '/learning-hub',
  '/browser-utilities', '/workflows', '/changelog', '/tools', '/visual-finder', '/about', '/creator', '/contact',
  '/privacy-policy', '/cookie-policy', '/terms', '/disclaimer', '/guides'
];

export function generateSitemapXml(): string {
  const toolRoutes = TOOLS_DATA.map((tool) => '/tools/' + tool.slug);
  const allRoutes = [...new Set([...STATIC_ROUTES, ...SUITE_LANDING_PAGES.map((page) => page.path), ...GUIDE_PATHS, ...toolRoutes])];
  const urlEntries = allRoutes
    .map((route) => '  <url><loc>' + BASE_URL + route + '</loc></url>')
    .join('\n');

  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urlEntries + '\n</urlset>\n';
}

function run() {
  const outputPath = path.resolve(__dirname, '../public/sitemap.xml');
  fs.writeFileSync(outputPath, generateSitemapXml(), 'utf8');
  console.log('[Sitemap Generator] Generated ' + new Set([...STATIC_ROUTES, ...SUITE_LANDING_PAGES.map((page) => page.path), ...GUIDE_PATHS, ...TOOLS_DATA.map((tool) => '/tools/' + tool.slug)]).size + ' routes to: ' + outputPath);
}

run();
