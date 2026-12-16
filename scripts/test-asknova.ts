import assert from 'node:assert/strict';
import { evaluateExpression, evaluateExpressionWithSteps, tryEvaluateExpression } from '../src/features/askNova/math';
import { runNovaAssistant, runFlow } from '../src/features/askNova/assistant';
import {
  summarizeDocument, answerFromDocument, extractDocumentDetails, findInDocument, parseCsv, parsePdfPageSelection, matchPdfPageSpec,
  extractDocument, parseDocxXml, parseXlsxSharedStrings, parseXlsxWorksheet, summarizePageRange, countInDocument, extractZipEntry,
} from '../src/features/askNova/documents';
import { normalizeRichText } from '../src/features/askNova/RichText';
import { analyzeNumbers, definiteIntegral, derivativeOfPolynomial, parseNumberList } from '../src/features/askNova/advancedMath';
import { detectIntent } from '../src/features/askNova/assistant';
import { conversationToMarkdown, conversationsToBackup, mergeConversations, parseConversationsBackup } from '../src/features/askNova/conversations';

let checks = 0;
const ok = (label: string, condition: boolean) => {
  checks += 1;
  assert.ok(condition, label);
  console.log('✔', label);
};

console.log('Ask NOVA 2.0 engine tests');
assert.equal(normalizeRichText('Answer' + String.fromCharCode(92) + 'n' + String.fromCharCode(92) + 'n### Steps' + String.fromCharCode(92) + 'n1. First'), 'Answer' + String.fromCharCode(10) + String.fromCharCode(10) + '### Steps' + String.fromCharCode(10) + '1. First');
ok('escaped newlines render as real paragraphs and headings', true);
assert.deepEqual(parsePdfPageSelection('1, 3-5, 8', 10), [1, 3, 4, 5, 8]);
assert.deepEqual(parsePdfPageSelection('pages 2 to 4', 6), [2, 3, 4]);
assert.throws(() => parsePdfPageSelection('12', 10), /outside this PDF/);
assert.throws(() => parsePdfPageSelection('2-12', 10), /outside this PDF/);
assert.deepEqual(parsePdfPageSelection('pages 2 through 4', 6), [2, 3, 4]);
assert.equal(matchPdfPageSpec('Please extract pages 2 through 4 from this PDF'), '2 through 4');
assert.equal(matchPdfPageSpec('extract pages 2, 4 and 5'), '2, 4 and 5');
assert.throws(() => parsePdfPageSelection('5-2', 10), /ascending/);
ok('PDF page selection handles individual pages, ranges and invalid input', true);

// Safe maths
assert.equal(evaluateExpression('2 + 3 * 4'), 14);
assert.equal(evaluateExpression('(2 + 3) ^ 2'), 25);
assert.equal(evaluateExpression('sqrt(81) + 3!'), 15);
assert.equal(evaluateExpression('sin(pi / 2)'), 1);
assert.equal(evaluateExpression('-2^2'), -4);
assert.equal(evaluateExpression('2(3 + 4)'), 14);
assert.equal(evaluateExpression('1,250 + 750'), 2000);
assert.equal(evaluateExpression('200 + 10%'), 220);
assert.equal(evaluateExpression('200 * 10%'), 20);
assert.equal(evaluateExpression('50%'), 0.5);
assert.equal(evaluateExpression('7 mod 3'), 1);
const traced = evaluateExpressionWithSteps('2 + 3 * (4 - 1)');
assert.equal(traced.value, 11);
assert.ok(traced.steps.some((step) => step.includes('4 - 1')));
assert.ok(traced.steps.some((step) => step.includes('3 × 3')));
ok('arithmetic, precedence, functions, percent, factorials and operation traces', true);
assert.throws(() => evaluateExpression('10 / 0'), /zero/);
assert.throws(() => evaluateExpression('2 +'), /incomplete|extra|Unexpected/i);
assert.equal(tryEvaluateExpression('abc + 2'), null);
ok('invalid expressions fail safely', true);

const ask = (text: string, mode: Parameters<typeof runNovaAssistant>[1] = { mode: 'chat' }) => runNovaAssistant(text, mode);

// Smart calculator
const gst = await ask('18% GST on ₹2,500');
ok('GST computes 450 and total 2,950', gst.text.includes('450') && gst.text.includes('2,950') && (gst.steps?.length || 0) >= 3);
const emi = await ask('EMI for ₹5,00,000 at 8.5% for 20 years');
ok('EMI reads Indian grouping and returns about 4,339 for 240 months', emi.text.includes('4,339') && emi.text.includes('240 months') && (emi.steps?.length || 0) >= 3);
const si = await ask('simple interest on ₹10,000 at 7.5% for 3 years');
ok('simple interest is 2,250', si.text.includes('2,250'));
const ci = await ask('compound interest on ₹10,000 at 10% for 2 years');
ok('compound interest is 2,100', ci.text.includes('2,100'));
const discount = await ask('20% discount on ₹4,999');
ok('discount gives 999.80 off and 3,999.20 final', discount.text.includes('999.80') && discount.text.includes('3,999.20'));
const change = await ask('percentage increase from 120 to 150');
ok('percentage change is 25%', change.text.includes('25'));
const equation = await ask('solve 2x + 5 = 13');
ok('linear equation returns x = 4', /x\s*=\s*\*\*4\*\*/.test(equation.text));
const quadratic = await ask('x^2 - 5x + 6 = 0');
ok('quadratic returns two roots and a worked derivation', quadratic.text.includes('3') && quadratic.text.includes('2') && (quadratic.steps || []).some((step) => /discriminant/i.test(step)) && (quadratic.steps || []).some((step) => /quadratic formula/i.test(step)));
const cubic = await ask('x^3 - 1 = 0');
ok('higher-degree equations are rejected instead of being mis-solved', cubic.error === true && /linear and quadratic/i.test(cubic.text));
const arithmetic = await ask('Calculate 2 + 3 * (4 - 1)');
ok('arithmetic answer includes actual operation-by-operation working', arithmetic.text.includes('11') && /Multiply before addition|order of operations/i.test(arithmetic.text) && (arithmetic.steps?.length || 0) >= 4);
const trig = await ask('What is sin(pi / 2)?');
ok('trigonometric calculation includes function evaluation steps', trig.text.includes('1') && /sin\(/i.test(trig.text));
const units = await ask('convert 10 km to miles');
ok('unit conversion works', units.text.includes('6.2137'));
const temperature = await ask('convert 100 C to F');
ok('temperature conversion works', temperature.text.includes('212'));
const dates = await ask('days between 2026-01-01 and 2026-01-31');
ok('date difference is 30 days', dates.text.includes('30 days'));
const context = await ask('Now add 50 to it', { mode: 'chat', history: [{ role: 'user', text: 'Calculate 15% of 800' }, { role: 'assistant', text: '120% of 800 is **120**.' }] });
ok('follow-up uses the previous result', context.text.includes('170'));

// Text and data
const words = await ask('Count the words in: NOVA makes small tasks fast');
ok('word count works', words.text.includes('5'));
const json = await ask('Format JSON: {"name":"NOVA","tools":158}', { mode: 'dev' });
ok('JSON formatting returns a code block', json.text.includes('```json') && json.text.includes('"name": "NOVA"'));
const jsonBad = await ask('Format JSON: {"broken":}', { mode: 'dev' });
ok('invalid JSON is reported', jsonBad.error === true);
const duplicate = await ask('Remove duplicate lines from: a\na\nb');
ok('duplicate lines are removed', duplicate.text === 'a\nb');
const upper = await ask('uppercase: nova tools');
ok('uppercase works', upper.text === 'NOVA TOOLS');
const base64 = await ask('base64 encode: NOVA');
ok('base64 encode works', base64.text === 'Tk9WQQ==');
const csv = parseCsv('name,score\nA,10\nB,20');
ok('CSV parser handles rows and columns', csv.length === 3 && csv[1][1] === '10');
const table = await ask('Extract the table', { mode: 'docs', doc: { name: 't.csv', kind: 'CSV', text: 'name,score\nA,10\nB,20', rows: csv } });
ok('table extraction returns a markdown table', table.text.includes('| name | score |'));

// Developer Copilot
const error = await ask('Explain error: TypeError: Cannot read properties of undefined (reading "map")', { mode: 'dev' });
ok('common JS error is explained', /undefined/i.test(error.text) && /optional chaining/i.test(error.text));
const regex = await ask('Regex for an email address', { mode: 'dev' });
ok('regex builder returns a pattern', regex.text.includes('```regex') && regex.text.includes('@'));
const review = await ask('Explain this code: function add(a, b) { return a + b; }', { mode: 'dev' });
ok('code review gives static notes', review.text.includes('function') && /do not execute/i.test(review.text));
const noExecution = error.text + review.text;
ok('no execution claim', !/I (ran|executed|tested) (the|your) code/i.test(noExecution));

// Document assistant
const documentText = 'NOVA Tools is a browser-based utility suite. It includes 158 tools for text, PDFs, images and code. All processing happens in the browser. Users can keep files private. The PDF tools merge and split files. The text tools count words and change case.';
const csvSummary = summarizeDocument('name,score\nAsha,91\nRavi,78');
ok('short CSV gets a row/column summary', csvSummary.includes('2 data row') && csvSummary.includes('name, score'));
const summary = summarizeDocument(documentText, 3);
ok('extractive summary returns real sentences', summary.length > 40 && documentText.includes(summary.split('. ')[0]));
const answer = answerFromDocument(documentText, 'How many tools are included?');
ok('document Q&A finds the relevant sentence', answer.includes('158 tools'));
const details = extractDocumentDetails('Prepared by Arpan Goswami on 2026-12-15. Contact arpan@example.com or visit https://nova.example.com.');
ok('document detail extraction finds likely names, dates, emails and links', /Arpan Goswami/.test(details) && /arpan@example.com/.test(details) && /2026-12-15/.test(details));
const located = findInDocument('Page 1\nNOVA Tools includes browser utilities.\n\nPage 2\nArpan Goswami created NOVA Tools.', 'Arpan Goswami');
ok('exact document search returns matching page references', located.includes('Page 2') && located.includes('Arpan Goswami'));
const docSearch = await ask('Find every occurrence of Arpan', { mode: 'docs', doc: { name: 'people.pdf', kind: 'PDF', text: 'Page 1\nArpan Goswami signed the form.\n\nPage 2\nArpan appears again.' } });
ok('Ask NOVA understands natural-language exact searches in documents', docSearch.text.includes('Arpan') && docSearch.text.includes('Page 1'));
const docDetails = await ask('Extract all names and contact details', { mode: 'docs', doc: { name: 'contacts.txt', kind: 'TXT', text: 'Prepared by Arpan Goswami. Contact arpan@example.com.' } });
ok('Ask NOVA routes detail extraction requests to the local extractor', docDetails.text.includes('Arpan Goswami') && docDetails.text.includes('arpan@example.com'));
const missing = answerFromDocument(documentText, 'What is the stock price?');
ok('document Q&A admits when the answer is absent', /did not find/i.test(missing));

// NOVA Flow
const flow = await runFlow('20% discount on ₹4,999 then add 18% GST to the discounted price');
ok('flow carries the discount into GST', flow.text.includes('4,719.06') && (flow.steps?.length || 0) === 2);
const failingFlow = await runFlow('20% discount on ₹4,999 then translate this to French');
ok('flow keeps a successful result when a later step fails', failingFlow.text.includes('3,999.20') && /failed/.test(failingFlow.text));
const textFlow = await runFlow('Clean this text: hello world then count the words');
ok('flow handles a text task', /Step 1/.test(textFlow.text));

// Tool routing uses the live registry
const tool = await ask('Find a tool to merge PDFs');
ok('tool routing uses real registry links', (tool.links || []).some((link) => link.path.startsWith('/tools/')));
const noTool = await ask('asdfghjkl qwertyuiop');
ok('unknown questions do not invent an answer', noTool.error === true || /language model|local capability/i.test(noTool.text));

// Unknown general knowledge is honest
const general = await ask('Who won the 1994 football World Cup?');
ok('general knowledge does not fake an answer', general.error === true && /language model/i.test(general.text));

// Ask NOVA 2.0 upgrades: calculus, statistics, context, documents and backups
const d3 = derivativeOfPolynomial('3x^3 - 2x + 5');
ok('polynomial derivative uses the power rule', d3.derivative === '9x^2 - 2' && d3.terms.length >= 3);
ok('polynomial derivative handles constants and negative terms', derivativeOfPolynomial('x^2 - 4x + 7').derivative === '2x - 4' && derivativeOfPolynomial('7').derivative === '0');
assert.throws(() => derivativeOfPolynomial('sin(x)'), /polynomials in x only/i);
const int1 = definiteIntegral('x^2', 0, 3);
const int2 = definiteIntegral('2x + 1', 0, 2);
ok('definite integral computes x^2 from 0 to 3 as 9 with two estimates', Math.abs(int1.value - 9) < 1e-6 && int1.difference < 0.01 && int1.steps.length >= 5);
ok('definite integral computes 2x + 1 from 0 to 2 as 6', Math.abs(int2.value - 6) < 1e-6);
assert.throws(() => definiteIntegral('1 / x', 0, 1), /finite|evaluated/i);
ok('number list parser reads comma and space separated values', parseNumberList('mean of 2, 4, 4, 5, 7, 9').join(',') === '2,4,4,5,7,9');
const stats = analyzeNumbers([2, 4, 4, 5, 7, 9]);
ok('statistics computes mean, median, mode, range and sample deviation', Math.abs(stats.mean - 31 / 6) < 1e-5 && stats.median === 4.5 && stats.modes.join(',') === '4' && stats.range === 7 && Math.abs(stats.sampleStdDev - 2.483277) < 1e-4);
const statAsk = await ask('Mean, median and mode of 2, 4, 4, 5, 7, 9');
ok('Ask NOVA answers statistics questions with real values', statAsk.text.includes('Mean (average): **5.1667**') && statAsk.text.includes('Median: **4.5**') && statAsk.text.includes('Mode: **4**'));
const derivAsk = await ask('What is the derivative of 3x^3 - 2x + 5?');
ok('Ask NOVA routes derivative questions to the calculus engine', derivAsk.text.includes('Derivative: 9x^2 - 2') && derivAsk.text.includes('Step-by-step'));
const intAsk = await ask('integrate x^2 from 0 to 3');
ok('Ask NOVA answers definite integrals with verification', intAsk.text.includes('Integral ≈ 9') && /Difference between the two estimates/.test(intAsk.text));
const intNoLimits = await ask('integrate x^2');
ok('integration without limits explains the limit requirement', intNoLimits.error === true && /from 0 to 3/.test(intNoLimits.text));

const calcHistory = [
  { role: 'user' as const, text: 'Calculate 15% of 800' },
  { role: 'assistant' as const, text: '15% of 800 is **120**.' },
];
ok('context: multiply the previous result', (await ask('multiply it by 3', { mode: 'chat', history: calcHistory })).text.includes('**360**'));
ok('context: percent of the previous result', (await ask('what is 10% of that', { mode: 'chat', history: calcHistory })).text.includes('**12**'));
ok('context: double and subtract the previous result', (await ask('double it', { mode: 'chat', history: calcHistory })).text.includes('**240**')
  && (await ask('subtract 20 from it', { mode: 'chat', history: calcHistory })).text.includes('**100**'));
ok('context: divide by zero is refused', (await ask('divide it by 0', { mode: 'chat', history: calcHistory })).error === true);
const textHistory = [
  { role: 'user' as const, text: 'Uppercase: nova tools' },
  { role: 'assistant' as const, text: '**NOVA TOOLS** is fast.' },
];
ok('context: transform the previous answer', (await ask('uppercase that', { mode: 'chat', history: textHistory })).text === 'NOVA TOOLS IS FAST.');
ok('context: count words in the previous answer', (await ask('count words in that', { mode: 'chat', history: textHistory })).text.includes('Words in the previous answer: **4**'));

const pagedText = 'Page 1\nNOVA Tools includes browser utilities. Users keep files private.\n\nPage 2\nArpan Goswami created NOVA Tools. The PDF tools merge and split files. Arpan wrote the docs.';
ok('page range summary names the range and text', summarizePageRange(pagedText, 1, 2).includes('**Pages 1–2**') && summarizePageRange(pagedText, 1, 2).includes('indexed'));
assert.throws(() => summarizePageRange(pagedText, 3, 4), /Pages 3-4 were not found/);
const rangeAsk = await ask('Summarize pages 1-2', { mode: 'docs', doc: { name: 'report.pdf', kind: 'PDF', text: pagedText } });
ok('document mode summarizes a page range', rangeAsk.text.includes('**Pages 1–2**'));
const compareAsk = await ask('Compare page 1 and page 2', { mode: 'docs', doc: { name: 'report.pdf', kind: 'PDF', text: pagedText } });
ok('document mode compares two pages', compareAsk.text.includes('### Page 1') && compareAsk.text.includes('### Page 2'));
ok('keyword count returns real counts and pages', countInDocument(pagedText, 'arpan').includes('**2** occurrence(s)') && countInDocument(pagedText, 'arpan').includes('page(s) 2'));
const countAsk = await ask('How many times does Arpan appear?', { mode: 'docs', doc: { name: 'report.pdf', kind: 'PDF', text: pagedText } });
ok('document mode counts a keyword', countAsk.text.includes('**2** occurrence(s)'));

ok('DOCX XML parser keeps paragraphs and entities', parseDocxXml('<w:p><w:r><w:t>NOVA Tools</w:t></w:r></w:p><w:p>Line &amp; two</w:p>').trim() === 'NOVA Tools\nLine & two');
ok('XLSX shared strings and cells parse correctly', parseXlsxSharedStrings('<sst><si><t>Name</t></si><si><r><t>Score</t></r></si></sst>').join(',') === 'Name,Score'
  && parseXlsxWorksheet('<sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>Note</t></is></c></row><row r="2"><c r="A2"><v>42</v></c><c r="B2" t="b"><v>1</v></c></row></sheetData>', ['Name']).map((row) => row.join('|')).join('/') === 'Name||Note/42|TRUE');

const crcTable = Array.from({ length: 256 }, (_, index) => { let c = index; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (data: Uint8Array): number => { let c = 0xffffffff; for (const byte of data) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const storedZip = (files: { name: string; content: string }[]): Uint8Array => {
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const file of files) {
    const name = encoder.encode(file.name);
    const data = encoder.encode(file.content);
    const crc = crc32(data);
    const local = new Uint8Array(30 + name.length + data.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0, true); lv.setUint16(8, 0, true);
    lv.setUint32(14, crc, true); lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true); lv.setUint16(26, name.length, true);
    local.set(name, 30); local.set(data, 30 + name.length);
    parts.push(local);
    const entry = new Uint8Array(46 + name.length);
    const cv = new DataView(entry.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(10, 0, true);
    cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true); cv.setUint16(28, name.length, true); cv.setUint32(42, offset, true);
    entry.set(name, 46); central.push(entry);
    offset += local.length;
  }
  const centralSize = central.reduce((total, part) => total + part.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true); ev.setUint32(12, centralSize, true); ev.setUint32(16, offset, true);
  const all = new Uint8Array(offset + centralSize + 22);
  let cursor = 0;
  for (const part of [...parts, ...central, eocd]) { all.set(part, cursor); cursor += part.length; }
  return all;
};
const docxZip = storedZip([{ name: 'word/document.xml', content: '<w:document><w:body><w:p><w:t>Quarterly report for NOVA.</w:t></w:p><w:p><w:t>Revenue is 42.</w:t></w:p></w:body></w:document>' }]);
ok('ZIP reader opens a stored DOCX entry', (await extractZipEntry(docxZip, 'word/document.xml'))?.text.includes('Quarterly report') === true);
const docxFile = await extractDocument(new File([docxZip as unknown as BlobPart], 'report.docx'));
ok('DOCX upload extracts real paragraph text', docxFile.error === null && docxFile.doc?.kind === 'DOCX' && docxFile.doc?.text.includes('Revenue is 42.'));
const xlsxZip = storedZip([
  { name: 'xl/sharedStrings.xml', content: '<sst><si><t>Name</t></si><si><t>Score</t></si></sst>' },
  { name: 'xl/worksheets/sheet1.xml', content: '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>Asha</t></is></c><c r="B2"><v>91</v></c></row></sheetData></worksheet>' },
]);
const xlsxFile = await extractDocument(new File([xlsxZip as unknown as BlobPart], 'scores.xlsx'));
ok('XLSX upload extracts rows and text from the first sheet', xlsxFile.error === null && xlsxFile.doc?.kind === 'XLSX' && xlsxFile.doc?.rows?.length === 2 && xlsxFile.doc.rows[1].join(',') === 'Asha,91');
const badFile = await extractDocument(new File(['x'], 'photo.raw'));
ok('unsupported upload gives a clear format error', badFile.doc === null && /Unsupported file type/.test(badFile.error || ''));

const backup = conversationsToBackup([{ id: 'c1', title: 'Maths', updated: 1000, messages: [{ id: 'm1', role: 'user', text: '2 + 2', time: 900 }, { id: 'm2', role: 'assistant', text: '**4**', time: 950, meta: 'Calculation', downloadUrl: 'blob:old' }] }]);
const restored = parseConversationsBackup(backup);
ok('conversation backup round-trips messages without blob URLs', restored.length === 1 && restored[0].messages.length === 2 && restored[0].messages[1].text === '**4**' && restored[0].messages[1].downloadUrl === undefined);
assert.throws(() => parseConversationsBackup('not json'), /not valid JSON/);
assert.throws(() => parseConversationsBackup('{"app":"Other"}'), /not exported by Ask NOVA/);
assert.throws(() => parseConversationsBackup(JSON.stringify({ app: 'NOVA Tools — Ask NOVA', version: 1, conversations: [] })), /no usable conversations|no conversations/);
ok('conversation merge keeps imported and existing items without duplicates', mergeConversations([{ id: 'a', title: 'A', updated: 1, messages: [] }], restored).length === 2);
ok('conversation Markdown export includes both speakers', conversationToMarkdown(restored[0]).includes('**You:**') && conversationToMarkdown(restored[0]).includes('**Ask NOVA:**'));

ok('intent detection routes requests to the right local engine', detectIntent('18% GST on ₹2,500') === 'calculation'
  && detectIntent('derivative of 3x^3 - 2x + 5') === 'calculus'
  && detectIntent('mean and median of 2, 4, 4, 5') === 'statistics'
  && detectIntent('Explain error: TypeError', 'dev') === 'developer'
  && detectIntent('Summarize this', 'docs') === 'document'
  && detectIntent('20% discount then add GST', 'flow') === 'flow'
  && detectIntent('Find a tool to merge PDFs') === 'tool-lookup'
  && detectIntent('Who won the 1994 football World Cup?') === 'general');

console.log(`\nAsk NOVA tests passed: ${checks} checks.`);
