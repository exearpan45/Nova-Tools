import assert from 'node:assert/strict';
import { evaluateExpression, evaluateExpressionWithSteps, tryEvaluateExpression } from '../src/features/askNova/math';
import { runNovaAssistant, runFlow } from '../src/features/askNova/assistant';
import {
  summarizeDocument, answerFromDocument, extractDocumentDetails, findInDocument, parseCsv, parsePdfPageSelection, matchPdfPageSpec,
  extractDocument, parseDocxXml, parseXlsxSharedStrings, parseXlsxWorksheet, summarizePageRange, countInDocument, extractZipEntry,
  analyzeTable, buildCsv, columnStat, findColumnIndex, formatTableAnalysis, tableRowsFromDocument,
} from '../src/features/askNova/documents';
import { normalizeRichText } from '../src/features/askNova/RichText';
import { analyzeNumbers, antiderivativeOfPolynomial, definiteIntegral, derivativeOfPolynomial, parseNumberList } from '../src/features/askNova/advancedMath';
import {
  arithmeticSequence, binomialProbability, combinations, complexConjugate, complexModulus, complexOperation,
  distanceBetween, fibonacci, formatComplex, geometricSequence, lineThrough, matricesClose, matrixDeterminant,
  matrixInverse, matrixMultiply, midpointBetween, numericLimit, parseComplexNumber, parseMatrix, permutations, slopeBetween, solveLinearSystem,
} from '../src/features/askNova/extendedMath';
import { detectLanguage, documentCode, explainCode, reviewCode } from '../src/features/askNova/programming';
import { detectIntent } from '../src/features/askNova/assistant';
import { conversationToMarkdown, conversationsToBackup, mergeConversations, parseConversationsBackup } from '../src/features/askNova/conversations';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { ASK_NOVA_MAX_CHARS, ASK_NOVA_PDF_MAX_PAGES, PdfReadError, extractPdf, documentScopeNote } from '../src/features/askNova/documents';
import { ENCRYPTED_PDF_BASE64 } from './fixtures/askNovaPdfFixtures';

/** Build a real text-based PDF with pdf-lib. Each string becomes one page. */
async function makeTextPdf(pageTexts: string[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const text of pageTexts) {
    const page = doc.addPage([612, 792]);
    const lines = text.match(/.{1,92}(\s|$)/g) || [];
    lines.forEach((line, index) => {
      page.drawText(line.trim(), { x: 36, y: 756 - index * 11, size: 8, font });
    });
  }
  return doc.save();
}
const pdfFile = (bytes: Uint8Array, name = 'report.pdf') => new File([bytes as unknown as BlobPart], name, { type: 'application/pdf' });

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
ok('indefinite integral returns an antiderivative with a check', intNoLimits.text.includes('Antiderivative: (1/3)x^3 + C') && intNoLimits.text.includes('Check passed'));
const intBad = await ask('integrate sin(x)');
ok('non-polynomial antiderivative gives a clear error with a definite-integral hint', intBad.error === true && /polynomials in x only|polynomial/i.test(intBad.text) && /from 0 to 3/.test(intBad.text));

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

// Highest-value gap batch: symbolic integration, extended maths, dataset actions and code intelligence
const anti = antiderivativeOfPolynomial('3x^2 + 2x - 5');
ok('polynomial antiderivative integrates term by term with + C', anti.antiderivative === 'x^3 + x^2 - 5x + C' && anti.verified === true && anti.terms.length >= 4);
const antiFrac = antiderivativeOfPolynomial('x^2');
ok('antiderivative keeps exact fraction coefficients', antiFrac.antiderivative === '(1/3)x^3 + C' && antiFrac.verified);
const antiRound = antiderivativeOfPolynomial('2x + 4');
ok('antiderivative agrees with polynomial differentiation', antiRound.antiderivative === 'x^2 + 4x + C' && derivativeOfPolynomial('x^2 + 4x').derivative === '2x + 4');
assert.throws(() => antiderivativeOfPolynomial('sin(x)'), /Polynomials in x only/i);
ok('coordinate geometry distance and midpoint', distanceBetween({ x: 0, y: 0 }, { x: 3, y: 4 }) === 5
  && midpointBetween({ x: 0, y: 0 }, { x: 4, y: 6 }).x === 2 && midpointBetween({ x: 0, y: 0 }, { x: 4, y: 6 }).y === 3);
const line = lineThrough({ x: 1, y: 2 }, { x: 3, y: 6 });
ok('line through two points gives slope and equation', slopeBetween({ x: 1, y: 2 }, { x: 3, y: 6 }) === 2 && line.equation === 'y = 2x' && line.slope === 2);
ok('vertical line has an undefined slope', lineThrough({ x: 2, y: 1 }, { x: 2, y: 5 }).equation === 'x = 2' && slopeBetween({ x: 2, y: 1 }, { x: 2, y: 5 }) === null);
assert.throws(() => lineThrough({ x: 1, y: 1 }, { x: 1, y: 1 }), /Two different points/);
const product = complexOperation('(3 + 4i) * (1 - 2i)');
ok('complex multiplication uses i² = −1', product.formatted === '11 − 2i' && product.result.im === -2);
const quotient = complexOperation('(3 + 4i) / (1 - 2i)');
ok('complex division multiplies by the conjugate', quotient.formatted === '-1 + 2i' && Math.abs(quotient.result.re + 1) < 1e-9);
ok('complex modulus and conjugate', complexModulus(parseComplexNumber('3 + 4i')) === 5 && formatComplex(complexConjugate(parseComplexNumber('3 + 4i'))) === '3 − 4i');
assert.throws(() => complexOperation('(1 + i) / 0'), /Division by zero/);
assert.throws(() => parseComplexNumber('3 + x'), /Could not read/);
ok('arithmetic and geometric sequences', arithmeticSequence(2, 3, 10).nth === 29 && arithmeticSequence(2, 3, 10).sum === 155
  && geometricSequence(2, 3, 5).nth === 162 && geometricSequence(2, 3, 5).sum === 242);
ok('fibonacci returns exact terms', fibonacci(10) === 55 && fibonacci(1) === 1 && fibonacci(78) === 8944394323791464);
assert.throws(() => fibonacci(0), /whole number of 1 or more/);
assert.throws(() => geometricSequence(1, 1e10, 10000), /too large|10,000/);
ok('combinations and permutations', combinations(10, 3).toString() === '120' && permutations(10, 3).toString() === '720');
ok('binomial probability matches known cases', Math.abs(binomialProbability(3, 2, 0.5) - 0.375) < 1e-12 && Math.abs(binomialProbability(5, 3, 0.4) - 0.2304) < 1e-9);
assert.throws(() => combinations(5, 6), /between 0 and n/);
assert.throws(() => binomialProbability(3, 2, 1.5), /between 0 and 1/);
ok('matrix determinants for 2x2 and 3x3', matrixDeterminant([[2, 1], [5, 3]]) === 1 && matrixDeterminant([[6, 1, 1], [4, -2, 5], [2, 8, 7]]) === -306);
const inv = matrixInverse([[4, 7], [2, 6]]);
ok('matrix inverse is verified against the identity', matricesClose(matrixMultiply([[4, 7], [2, 6]], inv), [[1, 0], [0, 1]]) && Math.abs(inv[0][0] - 0.6) < 1e-9 && Math.abs(inv[1][0] + 0.2) < 1e-9);
assert.throws(() => matrixInverse([[1, 2], [2, 4]]), /determinant is 0/);
assert.throws(() => matrixDeterminant([[1, 2, 3], [4, 5, 6]]), /square matrices/);
assert.throws(() => matrixMultiply([[1, 2]], [[1, 2]]), /Cannot multiply/);
assert.throws(() => parseMatrix('[[1, x]]'), /not a valid number/);
const sys = solveLinearSystem(['2x + 3y = 7', 'x - y = 1']);
ok('2x2 linear system solves and verifies', Math.abs(sys.values.x - 2) < 1e-9 && Math.abs(sys.values.y - 1) < 1e-9);
const sys3 = solveLinearSystem(['x + y + z = 6', 'y + z = 5', 'z = 3']);
ok('3x3 linear system solves with Gaussian elimination', sys3.values.x === 1 && sys3.values.y === 2 && sys3.values.z === 3 && sys3.steps.some((step) => /Gaussian/.test(step)));
assert.throws(() => solveLinearSystem(['x + y = 2', '2x + 2y = 5']), /no unique solution/i);
assert.throws(() => solveLinearSystem(['x + y = 2', 'x^2 + y = 3']), /Only linear equations/i);
const lim = numericLimit('(x^2 - 1)/(x - 1)', 1);
ok('numeric limit from both sides gives 2', Math.abs(lim.value - 2) < 1e-6 && lim.difference < 1e-3);
assert.throws(() => numericLimit('1 / x', 0), /do not agree|not finite/i);
assert.throws(() => numericLimit('1 / (x^2)', 0), /not finite|grow/i);
assert.throws(() => numericLimit('sqrt(x)', 0), /left side is not defined/i);

const limitAsk = await ask('limit of (x^2 - 1)/(x - 1) as x -> 1');
ok('Ask NOVA answers numeric limits with both-side steps', limitAsk.text.includes('Limit ≈ 2') && (limitAsk.steps?.length || 0) >= 5);
const systemAsk = await ask('Solve 2x + 3y = 7 and x - y = 1');
ok('Ask NOVA solves a 2x2 linear system', systemAsk.text.includes('x = **2**') && systemAsk.text.includes('y = **1**'));
const matrixAsk = await ask('determinant of [[2, 1], [5, 3]]');
ok('Ask NOVA answers matrix determinant questions', matrixAsk.text.includes('Determinant: 1'));
const inverseAsk = await ask('matrix inverse of [[4, 7], [2, 6]]');
ok('Ask NOVA answers matrix inverse questions', inverseAsk.text.includes('Inverse: [[0.6, -0.7], [-0.2, 0.4]]'));
const multiplyAsk = await ask('multiply matrices [[1, 2], [3, 4]] and [[5, 6], [7, 8]]');
ok('Ask NOVA multiplies matrices and rejects bad dimensions', multiplyAsk.text.includes('Product: [[19, 22], [43, 50]]')
  && (await ask('multiply matrices [[1, 2], [3, 4]] and [[1, 2, 3]]')).error === true);
const complexAsk = await ask('complex: (3 + 4i) * (1 - 2i)');
ok('Ask NOVA multiplies complex numbers', complexAsk.text.includes('11 − 2i'));
ok('Ask NOVA answers modulus and conjugate', (await ask('modulus of 3 + 4i')).text.includes('Modulus: 5') && (await ask('conjugate of 3 + 4i')).text.includes('Conjugate: 3 − 4i'));
const distanceAsk = await ask('distance between (0, 0) and (3, 4)');
ok('Ask NOVA answers coordinate geometry questions', distanceAsk.text.includes('**5**')
  && (await ask('midpoint of (0, 0) and (4, 6)')).text.includes('(2, 3)')
  && (await ask('slope between (1, 2) and (3, 6)')).text.includes('**2**')
  && (await ask('equation of the line through (1, 2) and (3, 6)')).text.includes('y = 2x'));
ok('Ask NOVA validates missing geometry points', (await ask('distance between two points')).error === true);
ok('Ask NOVA answers sequence questions', (await ask('10th term of an arithmetic sequence with first term 2 and common difference 3')).text.includes('Term 10: **29**')
  && (await ask('sum of first 5 terms of a geometric sequence with first term 2 and common ratio 3')).text.includes('**242**')
  && (await ask('10th Fibonacci number')).text.includes('55'));
ok('Ask NOVA answers combinatorics questions', (await ask('10 choose 3')).text.includes('10C3 = 120') && (await ask('permutations of 10 taken 3')).text.includes('10P3 = 720'));
ok('Ask NOVA answers probability questions', (await ask('probability of exactly 2 heads in 5 coin tosses')).text.includes('**Probability: 0.3125**')
  && (await ask('probability of 3 successes in 5 trials with probability 0.4')).text.includes('0.2304')
  && (await ask('probability of rolling a 4 on a die')).text.includes('1/6'));
const unsupportedProb = await ask('What is the probability that it rains tomorrow?');
ok('unsupported probability questions get an honest limit message', unsupportedProb.error === true && /simple probabilities/.test(unsupportedProb.text));

const datasetRows = [['Name', 'Score', 'Team'], ['Asha', '91', 'Red'], ['Ravi', '78', 'Blue'], ['Meera', '', 'Red'], ['Noah', '88', 'Blue']];
const tableInfo = analyzeTable(datasetRows);
ok('table analysis finds rows, types, fills and numeric statistics', tableInfo.rowCount === 4 && tableInfo.columnCount === 3
  && tableInfo.columns[1].type === 'number' && tableInfo.columns[1].mean === 85.666667 && tableInfo.columns[1].min === 78 && tableInfo.columns[1].max === 91
  && tableInfo.columns[1].empty === 1 && tableInfo.columns[2].type === 'text' && tableInfo.columns[2].distinct === 2);
const tableText = formatTableAnalysis(datasetRows);
ok('table analysis output is a readable markdown table', tableText.includes('**Dataset overview:** 4 data row(s) × 3 column(s).')
  && tableText.includes('| Score | number | 3 | 1 | 3 | 78 | 91 | 85.666667 |'));
ok('column statistic computes real values and explains skipped cells', columnStat(datasetRows, 'Score', 'mean').includes('85.666667')
  && columnStat(datasetRows, 'Score', 'mean').includes('1 cell(s)')
  && columnStat(datasetRows, 'Score', 'sum').includes('257')
  && columnStat(datasetRows, 'Team', 'distinct').includes('2 distinct'));
assert.throws(() => columnStat(datasetRows, 'Team', 'mean'), /no numeric values/i);
assert.throws(() => findColumnIndex(datasetRows, 'Salary'), /Available columns: Name, Score, Team/);
ok('column lookup is case-insensitive and reports exact errors', findColumnIndex(datasetRows, 'score') === 1 && findColumnIndex(datasetRows, 'Team') === 2);
const builtCsv = buildCsv([['name', 'note'], ['Asha', 'says "hi", ok'], ['Ravi', 'line1\nline2']]);
ok('CSV export quotes commas, quotes and newlines correctly', builtCsv === 'name,note\nAsha,"says ""hi"", ok"\nRavi,"line1\nline2"\n');
ok('pipe and tab text tables become rows', tableRowsFromDocument({ text: '| A | B |\n|---|---|\n| 1 | 2 |\n| 3 | 4 |' })?.length === 3
  && tableRowsFromDocument({ text: 'Item\tQty\nPen\t3\nInk\t2' })?.[1].join(',') === 'Pen,3');
const datasetCsvText = 'Name,Score,Team\nAsha,91,Red\nRavi,78,Blue\nMeera,,Red\nNoah,88,Blue';
const datasetDoc = { name: 'scores.csv', kind: 'CSV', text: datasetCsvText, rows: parseCsv(datasetCsvText) };
const analyzeRoute = await ask('Analyze this dataset', { mode: 'docs', doc: datasetDoc });
ok('document mode analyzes a dataset', analyzeRoute.text.includes('**Dataset overview:** 4 data row(s) × 3 column(s).') && analyzeRoute.text.includes('85.666667'));
ok('document mode answers column statistic questions', (await ask('average of column Score', { mode: 'docs', doc: datasetDoc })).text.includes('85.666667')
  && (await ask('sum of column Score', { mode: 'docs', doc: datasetDoc })).text.includes('**Sum of “Score”:** 257')
  && (await ask('how many distinct values in column Team?', { mode: 'docs', doc: datasetDoc })).text.includes('2 distinct')
  && (await ask('count of column Score', { mode: 'docs', doc: datasetDoc })).text.includes('3 filled value(s) out of 4')
  && (await ask('average Score column', { mode: 'docs', doc: datasetDoc })).text.includes('85.666667'));
const badColumn = await ask('average of column Salary', { mode: 'docs', doc: datasetDoc });
ok('missing column explains itself with available columns', badColumn.error === true && /not found/.test(badColumn.text) && /Available columns: Name, Score, Team/.test(badColumn.text));
ok('document shape and column list questions work', (await ask('how many rows and columns?', { mode: 'docs', doc: datasetDoc })).text.includes('Rows: **4**')
  && (await ask('list columns', { mode: 'docs', doc: datasetDoc })).text.includes('**Columns (3)**')
  && (await ask('list columns', { mode: 'docs', doc: datasetDoc })).text.includes('Score** — number'));
const exportAsk = await ask('Export table as CSV', { mode: 'docs', doc: datasetDoc });
ok('document mode creates a real CSV download', exportAsk.download?.name === 'scores.csv' && exportAsk.download?.content.startsWith('Name,Score,Team\nAsha,91,Red')
  && exportAsk.text.includes('CSV is ready for **scores.csv**'));
const noTableDoc = await ask('Analyze this dataset', { mode: 'docs', doc: { name: 'plain.txt', kind: 'TXT', text: 'Just a sentence with no table rows.' } });
ok('dataset action without table rows gives a clear error', noTableDoc.error === true && /no table rows/.test(noTableDoc.text));
ok('context GST follow-up uses the previous result correctly', (await ask('Add 18% GST to that', { mode: 'chat', history: [{ role: 'user', text: '20% discount on ₹4,999' }, { role: 'assistant', text: 'Discount: **999.80**. Final price: **3,999.20**.' }] })).text.includes('4,719.06'));

ok('language detection covers requested languages', detectLanguage('<html><body><h1>Hi</h1></body></html>') === 'HTML'
  && detectLanguage('body { color: red; }') === 'CSS'
  && detectLanguage('SELECT * FROM users;') === 'SQL'
  && detectLanguage('def add(a, b):\n    return a + b') === 'Python'
  && detectLanguage('public class Main { public static void main(String[] args) { System.out.println("hi"); } }') === 'Java'
  && detectLanguage('#include <stdio.h>\nint main(void) { printf("hi"); return 0; }') === 'C'
  && detectLanguage('#include <iostream>\nint main() { std::cout << "hi"; }') === 'C++'
  && detectLanguage('function add(a, b) { return a + b; }') === 'JavaScript'
  && detectLanguage("import React from 'react';\nexport default function App() { return <div className='x'>Hi</div>; }") === 'React (JSX)'
  && detectLanguage("const http = require('http');\nconst port = process.env.PORT;") === 'JavaScript (Node.js)'
  && detectLanguage('interface User { id: number; name: string; }') === 'TypeScript'
  && detectLanguage('{"name":"NOVA"}') === 'JSON');
const jsReview = reviewCode('function add(a, b) {\n  var sum = a == b;\n  console.log(sum);\n  return sum;\n}');
ok('JS review finds var, loose equality and debug output by line', jsReview.language === 'JavaScript'
  && jsReview.issues.some((issue) => issue.title === 'Uses var' && issue.line === 2)
  && jsReview.issues.some((issue) => issue.title === 'Loose equality comparison' && issue.line === 2)
  && jsReview.issues.some((issue) => issue.title === 'Debug output' && issue.line === 3 && issue.severity === 'low'));
const pyReview = reviewCode('def f(items=[]):\n    try:\n        return items[0]\n    except:\n        print("empty")');
ok('Python review finds mutable default and bare except', pyReview.language === 'Python'
  && pyReview.issues.some((issue) => issue.title === 'Mutable default argument')
  && pyReview.issues.some((issue) => issue.title === 'Bare except clause' && issue.line === 4));
ok('SQL review finds DELETE without WHERE and SELECT *', reviewCode('DELETE FROM users;').issues.some((issue) => issue.title === 'DELETE without WHERE' && issue.severity === 'high')
  && reviewCode('SELECT * FROM users;').issues.some((issue) => issue.title === 'Selects every column'));
const htmlReview = reviewCode('<!DOCTYPE html><html><head></head><body><img src="x.png"></body></html>');
ok('HTML review finds missing alt text and title', htmlReview.issues.some((issue) => issue.title === 'Image without alt text')
  && htmlReview.issues.some((issue) => issue.title === 'Missing page title'));
ok('review flags unbalanced brackets and invalid JSON', reviewCode('function f() {\n  if (true) {\n    return 1;\n  \n}').issues.some((issue) => issue.title === 'Unclosed “{”' && issue.line === 1)
  && reviewCode('{"a": }').language === 'JSON' && reviewCode('{"a": }').issues[0].title === 'Invalid JSON');
ok('review catches injection risks and security patterns', reviewCode('const q = "SELECT * FROM t WHERE id = " + id;\nel.innerHTML = x;\neval(x);').issues.some((issue) => issue.title === 'SQL built by string concatenation')
  && reviewCode('el.innerHTML = x;').issues.some((issue) => issue.title === 'HTML injection risk')
  && reviewCode('const password = "supersecret";').issues.some((issue) => issue.title === 'Possible hard-coded secret')
  && reviewCode('gets(buf);').issues.some((issue) => issue.title === 'Unsafe gets call'));
const explained = explainCode('class Cart {\n  add(item) {\n    for (const x of item) { if (x) console.log(x); }\n    return true;\n  }\n}');
ok('code explanation lists language, classes, methods and control flow', explained.language === 'JavaScript'
  && explained.classes.some((item) => item.name === 'Cart') && explained.functions.some((item) => item.name === 'add' && item.params === 'item')
  && explained.loops === 1 && explained.conditions === 1);
const docsOutline = documentCode('def add(a, b):\n    return a + b');
ok('documentation outline lists Python functions with parameters and lines', docsOutline.includes('Code documentation — Python') && docsOutline.includes('`add(a, b)` — line 1'));
const jsonOutline = documentCode('{"name":"NOVA","items":[1,2]}');
ok('documentation outline describes JSON keys and types', jsonOutline.includes('name (string)') && jsonOutline.includes('items (array)'));
const reviewAsk = await ask('Review this code: function add(a, b) { var sum = a == b; console.log(sum); return sum; }', { mode: 'dev' });
ok('Ask NOVA review returns line-based findings and no execution claim', reviewAsk.text.includes('Code review — JavaScript') && reviewAsk.text.includes('line 1 — Uses var')
  && reviewAsk.text.includes('line 1 — Loose equality comparison') && /did not run/i.test(reviewAsk.text));
const docAsk = await ask('Document this code: def add(a, b):\n    return a + b', { mode: 'dev' });
ok('Ask NOVA creates a Python documentation outline', docAsk.text.includes('`add(a, b)` — line 1'));
const sqlReviewAsk = await ask('Review this code: DELETE FROM users;', { mode: 'dev' });
ok('Ask NOVA SQL review flags DELETE without WHERE', sqlReviewAsk.text.includes('Code review — SQL') && sqlReviewAsk.text.includes('DELETE without WHERE'));
const keyError = await ask('Explain error: KeyError: name', { mode: 'dev' });
ok('new Python error mappings explain cause and fix', /dictionary key/i.test(keyError.text) && /dict\.get/i.test(keyError.text));
const explainAsk = await ask('Explain this code: const x = [1, 2, 3];', { mode: 'dev' });
ok('Ask NOVA explains code with detected language and structure', explainAsk.text.includes('JavaScript — static explanation') && explainAsk.text.includes('line(s)'));


// ---------------------------------------------------------------------------
// PDF reading (Ask NOVA documents mode)
// ---------------------------------------------------------------------------
console.log('\nPDF reading');

// 1. Normal text-based PDF.
const simplePdf = await makeTextPdf(['Quarterly report for Nova Tools. Revenue grew by twelve percent this year.']);
const simple = await extractDocument(pdfFile(simplePdf, 'quarterly.pdf'));
ok('text PDF: single-page PDF is detected as a PDF with one indexed page',
  simple.error === null && simple.doc !== null && simple.doc.kind === 'PDF' && simple.doc.pages === 1 && simple.doc.indexedPages === 1 && simple.doc.truncated === false && simple.doc.notice === null);
ok('text PDF: extracted text contains the page text with a Page 1 marker',
  /^Page 1\n/.test(simple.doc!.text) && simple.doc!.text.includes('Revenue grew by twelve percent'));
ok('text PDF: a complete document is not marked as partial', documentScopeNote(simple.doc) === '');
const simpleSummary = await ask('Summarize this', { mode: 'docs', doc: simple.doc! });
ok('text PDF: a summary of a complete document answers from the text without a partial-extraction note',
  /Revenue grew|Quarterly report|Nova Tools/.test(simpleSummary.text) && !/Partial extraction/.test(simpleSummary.text));

// 2. Multi-page PDF.
const multiPdf = await makeTextPdf([
  'Alpha chapter one introduces the Nova Tools handbook.',
  'Beta chapter two explains how the merger pipeline works.',
  'Gamma chapter three lists the release checklist items.',
]);
const multi = await extractDocument(pdfFile(multiPdf, 'handbook.pdf'));
const multiPages = [...multi.doc!.text.matchAll(/^Page (\d+)$/gm)].map((match) => Number(match[1]));
ok('multi-page PDF: all three pages are indexed in page order',
  multi.error === null && multi.doc!.pages === 3 && multi.doc!.indexedPages === 3 && multi.doc!.truncated === false && multiPages.join(',') === '1,2,3');
ok('multi-page PDF: text from each page is present in the extracted text',
  ['Alpha chapter one', 'Beta chapter two', 'Gamma chapter three'].every((line) => multi.doc!.text.includes(line)));
const pageTwoAsk = await ask('What does the chapter about the merger pipeline say?', { mode: 'docs', doc: multi.doc! });
ok('multi-page PDF: a question is answered from the matching page with its page number',
  /Page 2/.test(pageTwoAsk.text) && /Beta chapter two/.test(pageTwoAsk.text) && !/Partial extraction/.test(pageTwoAsk.text));
const rangeAskPdf = await ask('Summarize pages 1-2', { mode: 'docs', doc: multi.doc! });
ok('multi-page PDF: range summaries work on extracted PDF pages', /Chapter one|Nova Tools|Alpha/i.test(rangeAskPdf.text) && !rangeAskPdf.error);

// 3. Long PDF — page limit and truncation notice.
const longPdf = await makeTextPdf(Array.from({ length: 55 }, (_, index) => `Filler page number ${index + 1} of the long document.`));
const long = await extractDocument(pdfFile(longPdf, 'long.pdf'));
ok('long PDF: page count is reported accurately (55 pages) and only the configured page budget is indexed',
  long.error === null && long.doc!.pages === 55 && long.doc!.indexedPages === ASK_NOVA_PDF_MAX_PAGES && ASK_NOVA_PDF_MAX_PAGES < 55);
ok('long PDF: the document is marked truncated with a notice naming how many pages were extracted',
  long.doc!.truncated === true && typeof long.doc!.notice === 'string' && /only the first 40 of 55 pages were extracted/.test(long.doc!.notice!) && /pages 41/.test(long.doc!.notice!));
ok('long PDF: pages beyond the limit are absent and the text carries a partial-extraction marker',
  long.doc!.text.includes('[Partial extraction: only the first 40 of 55 pages were extracted') && !/^Page 41$/m.test(long.doc!.text) && /^Page 40$/m.test(long.doc!.text));
const longSummary = await ask('Summarize this document', { mode: 'docs', doc: long.doc! });
ok('long PDF: summaries say the answer covers only the partial extraction, not the whole document',
  /Partial extraction/.test(longSummary.text) && /only the first 40 of 55 pages were extracted/.test(longSummary.text) && /not the whole document/.test(longSummary.text));
const longFind = await ask('Summarize pages 50-52', { mode: 'docs', doc: long.doc! });
ok('long PDF: an answer about an unindexed page range fails clearly instead of pretending to know it',
  longFind.error === true && /Could not find|not found|indexed/i.test(longFind.text));
const completeSummary = await ask('Summarize this document', { mode: 'docs', doc: multi.doc! });
ok('complete PDF summaries do not carry a partial-extraction note', !/Partial extraction/.test(completeSummary.text));

// 4. Long PDF — character limit stops mid-document.
// Three columns of 60-character lines, 64 lines each: about 11,500 visible
// characters per page, so 18 pages comfortably exceed the 180,000 budget.
const denseDoc = await PDFDocument.create();
const denseFont = await denseDoc.embedFont(StandardFonts.Helvetica);
for (let pageNumber = 1; pageNumber <= 18; pageNumber += 1) {
  const page = denseDoc.addPage([612, 792]);
  for (let column = 0; column < 3; column += 1) {
    for (let row = 0; row < 64; row += 1) {
      const line = `p${pageNumber}c${column + 1}r${String(row + 1).padStart(2, '0')} `.padEnd(60, 'x');
      page.drawText(line, { x: 18 + column * 200, y: 780 - row * 12, size: 6, font: denseFont });
    }
  }
}
const densePdf = await denseDoc.save();
const dense = await extractDocument(pdfFile(densePdf, 'dense.pdf'));
const denseNotice = dense.doc?.notice || '';
ok('character limit: a PDF whose text exceeds 180,000 characters is cut at the character budget',
  dense.error === null && dense.doc!.pages === 18 && dense.doc!.truncated === true && /the text stopped at the 180,000-character limit/.test(denseNotice) && /only the first 1[0-8] of 18 pages were extracted/.test(denseNotice) && /remaining pages and text were not indexed/.test(denseNotice));
const denseBody = dense.doc!.text.split('\n\n[Partial extraction:')[0];
ok('character limit: indexed text stays within the budget and the notice is appended at the end',
  denseBody.length <= ASK_NOVA_MAX_CHARS && dense.doc!.text.endsWith(`[Partial extraction: ${denseNotice}]`) && dense.doc!.indexedPages! < 18);
const denseAsk = await ask('What is on the last pages?', { mode: 'docs', doc: dense.doc! });
ok('character limit: answers on a character-limited PDF carry the partial-extraction note',
  /Partial extraction/.test(denseAsk.text) && /character limit/.test(denseAsk.text));
const longText = await extractDocument(new File(['lorem ipsum '.repeat(20000)], 'notes.txt', { type: 'text/plain' }));
ok('character limit: a long plain-text upload is truncated with an explicit notice and marked partial',
  longText.doc!.truncated === true && /180,000 characters were extracted/.test(longText.doc!.notice || '') && longText.doc!.text.includes('[Partial extraction:') && longText.doc!.text.length < 180200);

// 5. Empty PDF (no pages) and zero-byte PDF.
const zeroPagePdf = await (await PDFDocument.create()).save();
const zeroPages = await extractDocument(pdfFile(zeroPagePdf, 'zero-pages.pdf'));
ok('empty PDF: a PDF saved with no content pages gives a clear error instead of text (pdf.js reports it as one blank page)',
  zeroPages.doc === null && /No selectable text was found in this 1-page PDF/.test(zeroPages.error || '') && /OCR is not available/.test(zeroPages.error || ''));
const zeroBytes = await extractDocument(pdfFile(new Uint8Array(0), 'blank.pdf'));
ok('empty PDF: a zero-byte .pdf file is reported as empty (0 bytes)', zeroBytes.doc === null && /empty \(0 bytes\)/i.test(zeroBytes.error || ''));

// 6. Scanned / image-only PDF (pages without a text layer).
const scannedDoc = await PDFDocument.create();
scannedDoc.addPage([612, 792]);
scannedDoc.addPage([612, 792]);
const scannedBytes = await scannedDoc.save();
const scanned = await extractDocument(pdfFile(scannedBytes, 'scan.pdf'));
ok('scanned PDF: a PDF with no text layer explains that it may be scanned and that OCR is unavailable',
  scanned.doc === null && /No selectable text was found in this 2-page PDF/.test(scanned.error || '') && /scanned or image-only/.test(scanned.error || '') && /OCR is not available/.test(scanned.error || ''));

// 7. Encrypted / password-protected PDF (real AES-256 fixture).
const encryptedBytes = Uint8Array.from(Buffer.from(ENCRYPTED_PDF_BASE64, 'base64'));
const encrypted = await extractDocument(pdfFile(encryptedBytes, 'locked.pdf'));
ok('encrypted PDF: a password-protected PDF is refused with a clear password message',
  encrypted.doc === null && /password-protected \(encrypted\)/.test(encrypted.error || '') && /export an unlocked copy/.test(encrypted.error || ''));
let encryptedCode = '';
try { await extractPdf(pdfFile(encryptedBytes, 'locked.pdf')); } catch (error) { encryptedCode = error instanceof PdfReadError ? error.code : 'other'; }
ok('encrypted PDF: extraction reports the dedicated "encrypted" error code', encryptedCode === 'encrypted');

// 8. Damaged / invalid PDFs and misleading extensions.
const damaged = await extractDocument(pdfFile(new TextEncoder().encode('%PDF-1.4\nthis is not a valid pdf body'), 'broken.pdf'));
ok('damaged PDF: a file with a PDF header but a broken body reports that it is damaged', damaged.doc === null && /damaged, incomplete or has no pages/i.test(damaged.error || ''));
const notPdf = await extractDocument(pdfFile(new TextEncoder().encode('just some plain text, not a pdf'), 'fake.pdf'));
ok('not a PDF: a .pdf upload without the %PDF- header is flagged as damaged or not really a PDF', notPdf.doc === null && /does not start with a PDF header \(%PDF-\)/.test(notPdf.error || ''));

// 9. Extraction failure (I/O error while reading the file).
const failingFile = { name: 'unreadable.pdf', size: 128, type: 'application/pdf', arrayBuffer: async () => { throw new Error('disk failure'); } } as unknown as File;
const failed = await extractDocument(failingFile);
ok('extraction failure: a read error surfaces a meaningful message instead of crashing or returning empty text',
  failed.doc === null && /could not be read: disk failure/.test(failed.error || ''));

// 10. Repeated uploads (sequential, concurrent and different documents).
const firstRun = await extractDocument(pdfFile(multiPdf, 'handbook.pdf'));
const secondRun = await extractDocument(pdfFile(multiPdf, 'handbook.pdf'));
const [parallelA, parallelB, parallelC] = await Promise.all([
  extractDocument(pdfFile(multiPdf, 'handbook.pdf')),
  extractDocument(pdfFile(simplePdf, 'quarterly.pdf')),
  extractDocument(pdfFile(longPdf, 'long.pdf')),
]);
ok('repeated uploads: the same PDF gives identical results on repeated extraction',
  firstRun.doc!.text === secondRun.doc!.text && firstRun.doc!.pages === secondRun.doc!.pages && secondRun.doc!.indexedPages === 3);
ok('repeated uploads: concurrent extractions keep their own pages and truncation state',
  parallelA.doc!.pages === 3 && parallelA.doc!.text.includes('Beta chapter two') && !parallelA.doc!.text.includes('Quarterly report')
  && parallelB.doc!.pages === 1 && parallelB.doc!.text.includes('Quarterly report') && !parallelB.doc!.text.includes('Beta chapter two')
  && parallelC.doc!.pages === 55 && parallelC.doc!.truncated === true && parallelC.doc!.indexedPages === 40);
const failAfterPdf = await extractDocument(pdfFile(scannedBytes, 'scan.pdf'));
const okAfterFail = await extractDocument(pdfFile(simplePdf, 'again.pdf'));
ok('repeated uploads: an error on one file does not affect the next upload',
  failAfterPdf.doc === null && okAfterFail.error === null && okAfterFail.doc!.pages === 1 && okAfterFail.doc!.text.includes('Revenue grew'));

// 11. Existing conversation behaviour is unchanged by the PDF work.
const chatStillWorks = await runNovaAssistant('What is 12 * 8?', { mode: 'calc' });
ok('regression: calculator mode still answers after document extractions', chatStillWorks.text.includes('96') && !chatStillWorks.error);
const partialAnswer = await ask('What does the long document say about filler pages?', { mode: 'docs', doc: long.doc! });
ok('regression: document Q&A marks partial answers and keeps its normal format',
  /Partial extraction/.test(partialAnswer.text) && /local text match|From \*\*the document\*\*|did not find/i.test(partialAnswer.text));
const noDocAsk = await ask('Summarize this', { mode: 'docs', doc: null });
ok('regression: docs mode without a document still asks for a file', noDocAsk.error === true && /Add a PDF, image/.test(noDocAsk.text));

console.log(`\nAsk NOVA tests passed: ${checks} checks.`);
