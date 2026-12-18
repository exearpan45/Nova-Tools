/**
 * Automated checks for the existing-tool fixes.
 * Run: npx tsx scripts/test-existing-tools.ts
 */
import {
  buildRobotsTxt,
  calculateAge,
  calculateBmi,
  calculateDateDifference,
  contrastRatio,
  convertRomanInput,
  escapeHtmlAttribute,
  fromRoman,
  normalizeHexColor,
  parseEpochInput,
  parseIsoDate,
  parseUserAgent,
  toRoman,
} from '../src/utils/toolValidation';
import { cleanText } from '../src/utils/textTransforms';
import { analyzePassword } from '../src/utils/security';
import { buildPlaygroundDocument, PLAYGROUND_BRIDGE_SCRIPT } from '../src/utils/playground';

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

const includes = (actual: string, part: string) => {
  if (!actual.includes(part)) throw new Error(`expected "${actual}" to include "${part}"`);
};

/* Colour */
check('hex colour accepts 3, 6 digit and missing hash', () => {
  equal(normalizeHexColor('#ABC'), '#aabbcc');
  equal(normalizeHexColor('fff'), '#ffffff');
  equal(normalizeHexColor(' #0F172A '), '#0f172a');
  equal(normalizeHexColor('#12'), null);
  equal(normalizeHexColor('not-a-colour'), null);
});

check('contrast ratio handles 3-digit hex and rejects bad input', () => {
  equal(contrastRatio('#fff', '#000'), 21);
  equal(contrastRatio('#ffffff', '#0f172a'), 17.85);
  equal(contrastRatio('#12', '#000'), null);
});

/* Markup */
check('HTML attributes escape quotes, angle brackets and ampersands', () => {
  equal(escapeHtmlAttribute('NOVA "Quoted" & <Tools>'), 'NOVA &quot;Quoted&quot; &amp; &lt;Tools&gt;');
});

check('robots.txt builder handles paths, missing slash and empty sitemap', () => {
  equal(
    buildRobotsTxt('*', 'admin\n/api/', 'https://example.com/sitemap.xml'),
    'User-agent: *\nDisallow: /admin\nDisallow: /api/\n\nSitemap: https://example.com/sitemap.xml\n',
  );
  equal(buildRobotsTxt('', '', ''), 'User-agent: *\nDisallow:\n');
});

/* Dates */
check('ISO dates parse as local midnight and reject impossible days', () => {
  const date = parseIsoDate('2026-03-29');
  if (!date) throw new Error('expected a date');
  equal([date.getFullYear(), date.getMonth(), date.getDate()], [2026, 2, 29]);
  equal(parseIsoDate('2026-02-30'), null);
  equal(parseIsoDate('not a date'), null);
});

check('age calculator handles exact and day-before birthdays', () => {
  const exact = calculateAge('2000-01-15', '2026-01-15');
  if (!exact) throw new Error('expected an age');
  equal([exact.years, exact.months, exact.days, exact.daysUntilBirthday], [26, 0, 0, 0]);

  const before = calculateAge('2000-01-15', '2026-01-14');
  if (!before) throw new Error('expected an age');
  equal([before.years, before.months, before.days, before.daysUntilBirthday], [25, 11, 30, 1]);

  equal(calculateAge('2026-01-01', '2025-01-01'), null);
  equal(calculateAge('', '2026-01-01'), null);
});

check('date difference counts business days from local dates', () => {
  const diff = calculateDateDifference('2026-01-01', '2026-01-08');
  if (!diff) throw new Error('expected a difference');
  equal([diff.totalDays, diff.weeks, diff.remainingDays, diff.businessDays, diff.weekendDays], [7, 1, 0, 5, 2]);
  equal(calculateDateDifference('2026-01-08', '2026-01-01')?.businessDays, 5);
});

/* Timestamps */
check('epoch parser accepts seconds and milliseconds and rejects bad values', () => {
  const seconds = parseEpochInput('0');
  if ('error' in seconds) throw new Error(seconds.error);
  equal([seconds.unit, seconds.seconds, seconds.date.toISOString()], ['seconds', 0, '1970-01-01T00:00:00.000Z']);

  const millis = parseEpochInput('1767225600000');
  if ('error' in millis) throw new Error(millis.error);
  equal([millis.unit, millis.seconds, millis.milliseconds], ['milliseconds', 1767225600, 1767225600000]);

  if (!('error' in parseEpochInput('abc'))) throw new Error('expected text to be rejected');
  if (!('error' in parseEpochInput(''))) throw new Error('expected empty input to be rejected');
  if (!('error' in parseEpochInput('9000000000000000'))) throw new Error('expected out-of-range seconds to be rejected');
});

/* Roman numerals */
check('Roman numerals convert and reject non-standard forms', () => {
  equal(toRoman(2026), 'MMXXVI');
  equal(toRoman(0), null);
  equal(toRoman(4000), null);
  equal(fromRoman('mcmxciv'), { value: 1994, error: null });
  equal(convertRomanInput('MMXXVI'), { text: '2026', valid: true });
  equal(convertRomanInput('2026'), { text: 'MMXXVI', valid: true });
  equal(convertRomanInput('').text, '');

  for (const bad of ['IIII', 'IC', 'VX', 'MMMM']) {
    const result = convertRomanInput(bad);
    if (result.valid) throw new Error(`${bad} should not be accepted`);
  }
  includes(convertRomanInput('IIII').text, 'IV');
  equal(convertRomanInput('ABC').valid, false);
  equal(convertRomanInput('4000').valid, false);
});

/* BMI */
check('BMI calculator rejects zero height and keeps adult categories', () => {
  const normal = calculateBmi(70, 175, 'metric');
  equal([normal.valid, normal.score, normal.category], [true, '22.9', 'Normal Weight']);

  const imperial = calculateBmi(150, 70, 'imperial');
  equal([imperial.valid, imperial.score, imperial.category], [true, '21.5', 'Normal Weight']);

  const invalid = calculateBmi(70, 0, 'metric');
  equal([invalid.valid, invalid.score], [false, '—']);
  equal(calculateBmi(-5, 175, 'metric').valid, false);
});

/* User agent */
check('user agent parser identifies common browsers and platforms', () => {
  const chrome = parseUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
  equal([chrome.browser, chrome.browserVersion, chrome.operatingSystem, chrome.deviceType, chrome.engine], ['Chrome', '120.0.0.0', 'Windows 10 or 11', 'Desktop', 'Blink']);

  const iphone = parseUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
  equal([iphone.browser, iphone.operatingSystem, iphone.deviceType, iphone.engine], ['Safari', 'iOS', 'Mobile', 'WebKit']);

  const firefox = parseUserAgent('Mozilla/5.0 (X11; Linux x86_64; rv:121.0) Gecko/20100101 Firefox/121.0');
  equal([firefox.browser, firefox.browserVersion, firefox.operatingSystem, firefox.engine], ['Firefox', '121.0', 'Linux', 'Gecko']);

  const edge = parseUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0');
  equal([edge.browser, edge.browserVersion], ['Microsoft Edge', '120.0.0.0']);
});

/* Related fixes */
check('clean text keeps invalid numeric entities without crashing', () => {
  equal(cleanText('A &#99999999; B &#x110000; C &#65;'), 'A &#99999999; B &#x110000; C A');
});

check('password entropy uses the real symbol pool size', () => {
  const result = analyzePassword('!aB3!aB3!aB3!aB3');
  equal(result.poolSize, 26 + 26 + 10 + 26);
});

/* Code playground document builder */
check('playground builds complete fragment documents with CSS, JS and bridge', () => {
  const preview = buildPlaygroundDocument({
    html: '<button id="go">Go</button>',
    css: 'button { color: red; }',
    js: 'document.getElementById("go").onclick = () => console.log("ok");',
    includeBridge: true,
  });
  includes(preview, '<!doctype html>');
  includes(preview, '<style>\nbutton { color: red; }\n</style>');
  includes(preview, '<button id="go">Go</button>');
  includes(preview, '<meta name="viewport" content="width=device-width, initial-scale=1">');
  includes(preview, '<script>' + PLAYGROUND_BRIDGE_SCRIPT + '</script>');
  includes(preview, 'document.getElementById("go").onclick');
});

check('playground preserves complete HTML documents and appends tab CSS/JS', () => {
  const doc = buildPlaygroundDocument({
    html: '<!doctype html>\n<html lang="en" class="theme-x">\n<head>\n<title>Site</title>\n<style>.inline-test { color: green; }</style>\n<script>window.headScript = true;</script>\n</head>\n<body class="site-body" data-mode="full">\n<main id="app">Hi</main>\n</body>\n</html>',
    css: '#app { font-size: 36px; }',
    js: 'console.log("app");',
    includeBridge: false,
  });
  includes(doc, '<html lang="en" class="theme-x">');
  includes(doc, '<body class="site-body" data-mode="full">');
  includes(doc, '<title>Site</title>');
  includes(doc, '<script>window.headScript = true;</script>');
  includes(doc, '<main id="app">Hi</main>');
  includes(doc, '#app { font-size: 36px; }');
  includes(doc, 'console.log("app");');
  if (doc.includes('<title>Site</title>\n</head>') || doc.includes('<main id="app">Hi</main>\n</head>')) {
    throw new Error('head and body content were not separated correctly');
  }
});

check('playground export omits the bridge and escapes closing script tags', () => {
  const exported = buildPlaygroundDocument({
    html: '<p>Hello</p>',
    css: '',
    js: 'const text = "</script><img src=x onerror=alert(1)>";',
    includeBridge: false,
  });
  if (exported.includes(PLAYGROUND_BRIDGE_SCRIPT)) throw new Error('export must not include the preview bridge');
  if (exported.includes('</script><img')) throw new Error('closing script tag was not escaped');
  includes(exported, '<\\/script><img');
});

if (failures > 0) {
  console.error(`\n${failures} existing-tool check(s) failed.`);
  process.exit(1);
}
console.log('\nPASS: existing tool fixes behave as expected.');
