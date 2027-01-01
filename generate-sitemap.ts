import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { absoluteRouteUrl, getIndexableRoutes } from './src/utils/seoRouteRegistry';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Build the XML sitemap from the public route registry.
 *
 * Only <loc> values are emitted. The project has no reliable per-page content
 * modification timestamp, and artificial lastmod dates are worse than none.
 */
export function generateSitemapXml(): string {
  const routes = getIndexableRoutes();
  const urlEntries = routes
    .map((route) => `  <url><loc>${absoluteRouteUrl(route)}</loc></url>`)
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlEntries}
</urlset>
`;
}

export function runGenerator() {
  const routes = getIndexableRoutes();
  const sitemapContent = generateSitemapXml();
  const outputPath = path.resolve(__dirname, 'public/sitemap.xml');
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, sitemapContent, 'utf8');
  console.log(`[Sitemap Generator] Generated ${routes.length} routes into: ${outputPath}`);
}

runGenerator();
