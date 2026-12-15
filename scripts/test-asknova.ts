import assert from 'node:assert/strict';
import { evaluateExpression, evaluateExpressionWithSteps, tryEvaluateExpression } from '../src/features/askNova/math';
import { runNovaAssistant, runFlow } from '../src/features/askNova/assistant';
import { summarizeDocument, answerFromDocument, extractDocumentDetails, findInDocument, parseCsv, parsePdfPageSelection, matchPdfPageSpec } from '../src/features/askNova/documents';
import { normalizeRichText } from '../src/features/askNova/RichText';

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
const docSearch = await ask('Find every occurrence of Arpan', { mode: 'docs', doc: { name: 'people.pdf', kind: 'PDF', text: 'Page 1\\nArpan Goswami signed the form.\\n\\nPage 2\\nArpan appears again.' } });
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

console.log(`\nAsk NOVA tests passed: ${checks} checks.`);
