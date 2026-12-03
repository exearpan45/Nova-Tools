import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { TOOLS_DATA } from '../src/data/toolsData';
import { SUITE_LANDING_PAGES } from '../src/data/suiteLandingPages';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BASE_URL = 'https://nova-tools-dun.vercel.app';

const STATIC_ROUTES = [
  '/', '/categories', '/calculators', '/converters', '/generators', '/text-tools', '/developer-tools',
  '/file-studio', '/developer-lab', '/design-studio', '/qr-studio', '/focus', '/learning-hub',
  '/browser-utilities', '/workflows', '/changelog', '/whats-new', '/tools', '/about', '/contact',
  '/privacy-policy', '/cookie-policy', '/terms', '/disclaimer'
];

export function generateSitemapXml(): string {
  const toolRoutes = TOOLS_DATA.map((tool) => '/tools/' + tool.slug);
  const allRoutes = [...new Set([...STATIC_ROUTES, ...SUITE_LANDING_PAGES.map((page) => page.path), ...toolRoutes])];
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
  console.log('[Sitemap Generator] Generated ' + new Set([...STATIC_ROUTES, ...SUITE_LANDING_PAGES.map((page) => page.path), ...TOOLS_DATA.map((tool) => '/tools/' + tool.slug)]).size + ' routes to: ' + outputPath);
}

run();
