import assert from 'node:assert/strict';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { PDFDocument } from 'pdf-lib';
import { NOVA_LAB_TOOLS } from '../src/data/novaLabToolsData';
import { TOOLS_DATA } from '../src/data/toolsData';
import { FILE_SLUGS, LAB_SPECS, NovaLabTools } from '../src/tools/novaLabTools';
import { LAB_PDF_SLUGS } from '../src/tools/novaLabPdfTools';
import { batesNumberPdf, numberPdfPages, reportPdfPageSizes } from '../src/utils/pdf/lab';

let checks = 0;
const ok = (label: string, condition: boolean) => {
  checks += 1;
  assert.ok(condition, label);
  console.log('✔', label);
};

console.log('NOVA Lab tool tests');

const registry = TOOLS_DATA.filter((tool) => NOVA_LAB_TOOLS.some((lab) => lab.slug === tool.slug));
ok(`registry has all ${NOVA_LAB_TOOLS.length} Lab tools`, registry.length === NOVA_LAB_TOOLS.length);
ok('every Lab tool has exactly one handler', registry.every((tool) => Boolean(LAB_SPECS[tool.slug]) || FILE_SLUGS.has(tool.slug) || (LAB_PDF_SLUGS as readonly string[]).includes(tool.slug)));
ok('no handler is orphaned', [...Object.keys(LAB_SPECS), ...FILE_SLUGS, ...LAB_PDF_SLUGS].every((slug) => registry.some((tool) => tool.slug === slug)));
ok('all ids and slugs are unique', new Set(registry.map((tool) => tool.id)).size === registry.length && new Set(registry.map((tool) => tool.slug)).size === registry.length);
ok('no Lab slug repeats an earlier tool', new Set(TOOLS_DATA.map((tool) => tool.slug)).size === TOOLS_DATA.length);
ok('every tool has usable guide metadata', registry.every((tool) => tool.description.length >= 18 && (tool.howToUse?.length ?? 0) >= 2 && Boolean(tool.example) && Boolean(tool.privacyInfo)));
ok('every tool keeps a real suite', registry.every((tool) => ['pdf', 'image', 'data', 'developer', 'student', 'calculators'].includes(tool.suite)));

for (const [slug, spec] of Object.entries(LAB_SPECS)) {
  assert.ok(spec.fields.length > 0, `${slug} needs at least one field.`);
  const keys = spec.fields.map((field) => field.key);
  assert.equal(new Set(keys).size, keys.length, `${slug} has duplicate field keys.`);
}

const run = (slug: string, overrides: Record<string, string> = {}): string => {
  const spec = LAB_SPECS[slug];
  assert.ok(spec, `Missing spec for ${slug}`);
  const values = Object.fromEntries(spec.fields.map((field) => [field.key, field.value ?? '']));
  const output = spec.compute({ ...values, ...overrides });
  const text = typeof output === 'string' ? output : output.value;
  if (typeof output !== 'string' && output.error) assert.fail(`${slug} returned an error: ${output.value}`);
  return text;
};

// One real case for every compute tool. The expected text is a stable part of the answer.
const cases: [string, string, Record<string, string>?][] = [
  ['pdf-page-number-preview', 'Page 1 of 8'],
  ['pdf-print-margin-calculator', '190 × 277 mm'],
  ['pdf-booklet-page-order', 'Sheet 1: front 8 | 1, back 2 | 7'],
  ['pdf-page-scale-calculator', '94.1%'],
  ['pdf-pages-per-sheet-calculator', '4 pages per sheet'],
  ['pdf-print-bleed-calculator', '216 × 303 mm'],
  ['image-dpi-calculator', '300 DPI'],
  ['image-print-size-calculator', '8 × 10 inches'],
  ['image-megapixel-calculator', 'Megapixels: 24'],
  ['image-crop-ratio-calculator', 'Crop: 800 × 800 px'],
  ['image-pixel-density-calculator', '91.8 PPI'],
  ['image-fit-calculator', '600 × 400 px'],
  ['image-batch-size-planner', 'Total: 54 MB'],
  ['yaml-to-json', '"name": "NOVA"'],
  ['json-to-yaml', 'name: NOVA'],
  ['csv-to-xml', '<name>Pen</name>'],
  ['xml-to-csv', 'name,qty\nPen,2'],
  ['csv-to-sql', "INSERT INTO items (name, qty) VALUES ('Pen', 2);"],
  ['json-to-sql', "INSERT INTO items (name, qty) VALUES ('Pen', 2);"],
  ['markdown-to-html', '<h1>Title</h1>'],
  ['html-to-markdown', '# Title'],
  ['ini-to-json', '"port": "8080"'],
  ['json-to-ini', '[server]\nport=8080'],
  ['properties-to-json', '"server.port": "8080"'],
  ['json-to-properties', 'server.port=8080'],
  ['csv-to-html-table', '<th>name</th>'],
  ['html-table-to-csv', 'name,qty\nPen,2'],
  ['jsonl-to-json', '"a": 1'],
  ['json-to-jsonl', '{"a":1}'],
  ['json-schema-generator', '"type": "object"'],
  ['json-to-typescript', 'export interface Root'],
  ['fixed-width-to-csv', 'NOVA Tools,42'],
  ['csv-to-fixed-width', 'name      qty'],
  ['tsv-to-json', '"name": "Pen"'],
  ['json-to-tsv', 'name\tqty'],
  ['html-to-plain-text', 'Title\n\nHello world'],
  ['csv-column-picker', 'name,price\nPen,10'],
  ['gpa-from-credits', 'GPA: 8.43'],
  ['grade-scale-converter', 'Letter: B'],
  ['cgpa-to-percentage', '77.9%'],
  ['percentage-to-cgpa', 'CGPA: 8.2'],
  ['attendance-percentage', 'Attendance: 80%'],
  ['classes-to-reach-attendance', 'Attend 30 classes'],
  ['marks-needed-to-pass', 'You need 5 of 50'],
  ['final-score-needed', '92%'],
  ['exam-percentage', '85%'],
  ['percentile-calculator', '97.5'],
  ['z-score-calculator', 'Z-score: 1.5'],
  ['study-hours-planner', 'Maths: 6 hours'],
  ['reading-time-calculator', 'Words: 12'],
  ['semester-gpa-projection', '8.9'],
  ['quiz-average-calculator', 'Average: 8.5'],
  ['time-per-question-planner', '2 min 50 s'],
  ['grade-curve-calculator', '50, 70, 90'],
  ['weighted-average-marks', 'Weighted average: 72'],
  ['marks-improvement-needed', '4 more marks'],
  ['attendance-bunk-budget', 'You can miss 7'],
  ['exam-countdown-days', 'days left'],
  ['credits-to-graduation', '4 more semesters'],
  ['subject-grade-averager', '3.43'],
  ['test-score-calculator', 'Net marks: 42.5'],
  ['profit-margin-calculator', 'Margin: 20%'],
  ['markup-calculator', 'Price: 1,000.00'],
  ['target-selling-price', 'Selling price: 1,000.00'],
  ['sales-tax-calculator', 'Tax: 200.00'],
  ['reverse-tax-calculator', 'Net: 2,500.00'],
  ['discount-stack-calculator', 'Final price: 1,440.00'],
  ['invoice-total-calculator', 'Total: 1,377.50'],
  ['invoice-due-date-calculator', 'Due date: 2026-12-31'],
  ['late-fee-calculator', 'Late fee: 300.00'],
  ['commission-calculator', 'Commission: 7,500.00'],
  ['salary-hike-calculator', 'New salary: 672,000.00'],
  ['payroll-deduction-calculator', 'Take home: 47,520.00'],
  ['straight-line-depreciation', 'Yearly charge: 18,000.00'],
  ['declining-balance-depreciation', 'Year 3: charge 12,800.00'],
  ['loan-payment-summary', 'Monthly payment: 10,379.18'],
  ['npv-calculator', 'NPV: -210.37'],
  ['future-value-calculator', 'Future value: 215,892.50'],
  ['present-value-calculator', 'Present value: 92,638.70'],
  ['rental-yield-calculator', 'Gross yield: 6%'],
  ['cac-calculator', 'CAC: 400.00'],
  ['ltv-calculator', 'Revenue LTV: 14,400.00'],
  ['churn-rate-calculator', 'Churn rate: 4%'],
  ['conversion-rate-calculator', 'Conversion rate: 3%'],
  ['roas-calculator', 'ROAS: 4'],
  ['eoq-calculator', 'EOQ: 632.46'],
  ['reorder-point-calculator', 'Reorder point: 380'],
  ['inventory-turnover-calculator', 'Turnover: 6'],
  ['cash-runway-calculator', 'Runway: 8 months'],
  ['price-per-unit-comparator', 'Pack B is 11.1% cheaper'],
];

const mismatches: string[] = [];
for (const [slug, expected, overrides] of cases) {
  const output = run(slug, overrides);
  if (!output.includes(expected)) mismatches.push(`${slug} wanted "${expected}" got "${output.slice(0, 90).replace(/\n/g, ' | ')}"`);
}
if (mismatches.length) console.log('MISMATCHES:\n' + mismatches.join('\n'));
ok(`all ${cases.length} compute tools return the expected answer`, mismatches.length === 0 && cases.length === Object.keys(LAB_SPECS).length);

// A few extra behaviours that matter.
assert.ok(run('pdf-page-number-preview', { pattern: 'Page {n}' }).includes('Page 3'));
assert.ok(run('csv-to-sql', { text: "name\nO'Brien" }).includes("'O''Brien'"));
assert.ok(run('discount-stack-calculator', { discounts: '50' }).includes('Final price: 1,000'));
assert.ok(run('grade-scale-converter', { text: 'B', direction: 'to-percent' }).includes('80%'));
assert.ok(run('attendance-percentage', { attended: '60', total: '90' }).includes('Below the 75%'));
ok('edge cases behave as described', true);

for (const slug of ['pdf-print-margin-calculator', 'cagr-like', 'gpa-from-credits', 'invoice-total-calculator', 'loan-payment-summary']) {
  const spec = LAB_SPECS[slug];
  if (!spec) continue;
  const values = Object.fromEntries(spec.fields.map((field) => [field.key, '']));
  assert.throws(() => spec.compute(values), `${slug} should reject empty input.`);
}
ok('empty input is rejected before a result is shown', true);

// The PDF page numbering really writes into the file (engine operations).
const source = await PDFDocument.create();
source.addPage([595, 842]);
source.addPage([595, 842]);
source.addPage([595, 842]);
const original = await source.save();
const asBuffer = (bytes: Uint8Array): ArrayBuffer => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
const numbered = await numberPdfPages({
  bytes: asBuffer(original), pattern: 'Page {n} of {total}', start: 1, position: 'bottom-center', marginPt: 24, fontSize: 11,
});
ok('page numbering keeps every page', numbered.pages === 3 && numbered.stampedPages === 3 && numbered.verifiedStamps === 3);
const reloaded = await PDFDocument.load(new Uint8Array(numbered.bytes));
ok('the numbered PDF opens again', reloaded.getPageCount() === 3);
ok('the numbered PDF is larger than the source', numbered.outputBytes > original.length);

const bates = await batesNumberPdf({
  bytes: asBuffer(original), prefix: 'CASE-', suffix: '', start: 7, digits: 6, position: 'bottom-right', marginPt: 24, fontSize: 10,
});
ok('Bates numbering writes a new file', bates.outputBytes > original.length && bates.pages === 3 && bates.firstLabel === 'CASE-000007' && bates.lastLabel === 'CASE-000009');

const sizes = await reportPdfPageSizes({ bytes: asBuffer(original) });
ok('page size report reads A4', sizes.pages === 3 && Math.round(sizes.perPage[0].widthPt) === 595 && Math.round(sizes.perPage[0].heightPt) === 842 && sizes.perPage[0].paper === 'A4');

// Render every tool on the server; results run only in the browser.
let rendered = 0;
for (const tool of registry) {
  const html = renderToString(React.createElement(NovaLabTools, { toolSlug: tool.slug }));
  assert.ok(html.length > 200, `Tool ${tool.slug} rendered no usable markup.`);
  assert.ok(!html.includes('has no handler'), `Tool ${tool.slug} has no handler.`);
  rendered += 1;
}
ok(`all ${rendered} Lab tools render`, true);

console.log(`NOVA Lab tests passed: ${checks} checks, ${registry.length} tools.`);
