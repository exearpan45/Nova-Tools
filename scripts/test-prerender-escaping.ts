/**
 * Prerender escaping regression checks.
 *
 * Tool and guide copy is data. Dollar patterns such as $&, $', $`, $$ and $1
 * must stay literal when copy is inserted into HTML or JSON-LD, instead of
 * acting as String.replace substitutions.
 * Run: npx tsx scripts/test-prerender-escaping.ts
 */
import { injectSeoMetadata, withSeoFallback } from './prerender';
import { TOOLS_DATA } from '../src/data/toolsData';

let failures = 0;
const check = (label: string, run: () => void) => {
  try {
    run();
    console.log('ok   ' + label);
  } catch (error) {
    failures += 1;
    console.error('FAIL ' + label + ': ' + (error as Error).message);
  }
};

const equal = (actual: unknown, expected: unknown) => {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) throw new Error(`expected ${e}, got ${a}`);
};

const DOLLAR_PATTERNS = "$& | $' | $` | $$ | $1 | $<name>";

const template = [
  '<!doctype html><html><head>',
  '<title>Old title</title>',
  '<meta name="description" content="Old description" />',
  '<link rel="canonical" href="https://example.test/old" />',
  '<meta property="og:url" content="https://example.test/old" />',
  '<meta property="og:type" content="website" />',
  '<meta property="og:title" content="Old title" />',
  '<meta property="og:description" content="Old description" />',
  '<meta name="twitter:title" content="Old title" />',
  '<meta name="twitter:description" content="Old description" />',
  '<meta name="twitter:url" content="https://example.test/old" />',
  '<script type="application/ld+json">{"old":true}</script>',
  '</head><body><div id="root"></div><script type="module" src="/assets/app.js"></script></body></html>',
].join('\n');

const count = (source: string, needle: string) => source.split(needle).length - 1;

function extractJsonLd(html: string): unknown {
  const open = '<script type="application/ld+json">';
  const start = html.indexOf(open);
  const end = html.indexOf('</script>', start);
  if (start < 0 || end < 0) throw new Error('JSON-LD script was not found');
  return JSON.parse(html.slice(start + open.length, end));
}

check('withSeoFallback keeps dollar patterns in tool and guide HTML', () => {
  const content = '<main><article><h2>Copy</h2><p>' + DOLLAR_PATTERNS + '</p></article></main>';
  const marker = '<div id="root"></div>';
  const markerAt = template.indexOf(marker);
  const expected = template.slice(0, markerAt) +
    '<div id="root" data-prerendered="true" aria-busy="true">' + content + '</div>' +
    template.slice(markerAt + marker.length);

  const actual = withSeoFallback(template, content);

  equal(actual, expected);
  if (!actual.includes(content)) throw new Error('content was altered');
  if (count(actual, 'id="root"') !== 1) throw new Error('root placeholder was duplicated');
  if (count(actual, 'id="root" data-prerendered="true"') !== 1) throw new Error('prerender wrapper count is wrong');
  if (count(actual, '/assets/app.js') !== 1) throw new Error('body script was duplicated or lost');
});

check('withSeoFallback keeps dollar patterns in guide copy exactly once', () => {
  const content = '<main><p>Guide example: replace a literal $& and $1.</p></main>';
  const actual = withSeoFallback(template, content);
  if (!actual.includes(content)) throw new Error('guide content was altered');
  if (count(actual, 'id="root"') !== 1) throw new Error('root placeholder was duplicated');
});

check('injectSeoMetadata keeps dollar patterns in meta tags and FAQ JSON-LD', () => {
  const base = TOOLS_DATA.find((tool) => tool.slug === 'discount-calculator');
  if (!base) throw new Error('discount-calculator fixture is missing');

  const title = "Dollar $& title with 'quote'";
  const description = "Dollar $& description $1 $$ with <tag> & 'quote'";
  const faqAnswer = 'Copy keeps ' + DOLLAR_PATTERNS;
  const tool = {
    ...base,
    // Use a slug without an authored FAQ override so this fixture's FAQ copy is the visible source.
    slug: 'dollar-test-tool',
    name: 'Dollar Test Tool',
    description,
    seoTitle: title,
    seoDescription: description,
    whatItDoes: ['Copy ' + DOLLAR_PATTERNS],
    faqs: [{ question: 'Why $& and $1?', answer: faqAnswer }],
  };
  const canonicalUrl = `https://nova-tools-dun.vercel.app/tools/${tool.slug}`;

  const html = injectSeoMetadata(template, title, description, canonicalUrl, tool);
  const escapedTitle = 'Dollar $&amp; title with &#39;quote&#39;';
  const escapedDescription = 'Dollar $&amp; description $1 $$ with &lt;tag&gt; &amp; &#39;quote&#39;';

  if (!html.includes(`<title>${escapedTitle}</title>`)) throw new Error('title was not escaped literally');
  if (!html.includes(`<meta name="description" content="${escapedDescription}" />`)) throw new Error('description meta tag was altered');
  if (!html.includes(`<meta property="og:title" content="${escapedTitle}" />`)) throw new Error('og:title was altered');
  if (!html.includes(`<meta name="twitter:description" content="${escapedDescription}" />`)) throw new Error('twitter:description was altered');
  if (count(html, '<title>') !== 1) throw new Error('title element was duplicated or broken');
  if (count(html, 'rel="canonical"') !== 1) throw new Error('canonical link was duplicated or broken');
  if (count(html, '<script type="application/ld+json">') !== 1) throw new Error('JSON-LD script was duplicated or broken');
  if (count(html, 'id="root"') !== 1) throw new Error('root placeholder was touched');

  const schemas = extractJsonLd(html) as Record<string, any>[];
  const list = Array.isArray(schemas) ? schemas : [schemas];
  const webApp = list.find((schema) => schema['@type'] === 'WebApplication');
  const faqPage = list.find((schema) => schema['@type'] === 'FAQPage');
  if (!webApp) throw new Error('WebApplication schema is missing');
  if (webApp.description !== description) throw new Error('WebApplication description was altered');
  if (!faqPage) throw new Error('FAQPage schema is missing');
  const authoredFaq = faqPage.mainEntity.find((entry: any) => entry.name === 'Why $& and $1?');
  if (!authoredFaq) throw new Error('authored FAQ question was altered');
  if (authoredFaq.acceptedAnswer?.text !== faqAnswer) throw new Error('authored FAQ answer was altered');
  if (!String(faqPage.mainEntity[0]?.acceptedAnswer?.text || '').includes('$&')) throw new Error('dollar pattern missing from FAQ JSON-LD');
});

check('injectSeoMetadata keeps dollar patterns in static and guide metadata', () => {
  const title = 'Guide $& metadata $1';
  const description = "Guide $' description $$ with $&";
  const canonicalUrl = 'https://nova-tools-dun.vercel.app/guides/use-regular-expressions-safely';
  const html = injectSeoMetadata(
    template,
    title,
    description,
    canonicalUrl,
    undefined,
    undefined,
    'use-regular-expressions-safely'
  );

  if (!html.includes('<title>Guide $&amp; metadata $1</title>')) throw new Error('guide title was altered');
  if (!html.includes(`<meta name="description" content="Guide $&#39; description $$ with $&amp;" />`)) throw new Error('guide description was altered');
  if (count(html, 'rel="canonical"') !== 1) throw new Error('guide canonical was duplicated or broken');
  extractJsonLd(html);
});

if (failures > 0) {
  console.error(`\n${failures} prerender escaping check(s) failed.`);
  process.exit(1);
}
console.log('\nPASS: prerender escaping keeps dollar replacement patterns literal in HTML and JSON-LD.');
