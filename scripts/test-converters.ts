/** Unit checks for the converter helpers. Run with: npm run test:converters */
import {
  csvColumnPicker, csvToFixedWidth, csvToHtmlTable, csvToJson, csvToMarkdownTable, csvToSql, csvToXml,
  fixedWidthToCsv, htmlTableToCsv, jsonSchemaGenerator, jsonToCsv, jsonToJsonl, jsonToMarkdownTable, jsonToSql,
  jsonToTsv, jsonToTypescript, jsonToXml, jsonToYaml, jsonlToJson, parseCsv, parseYaml, tsvToCsv, tsvToJson,
  xmlToCsv, xmlToJson, yamlToJson,
} from '../src/utils/converters';

let failed = 0;
const check = (name: string, test: () => void) => {
  try { test(); console.log(`PASS: ${name}`); }
  catch (error) { failed += 1; console.log(`FAIL: ${name} — ${error instanceof Error ? error.message : String(error)}`); }
};
const eq = (actual: unknown, expected: unknown, hint = '') => {
  if (actual !== expected) throw new Error(`${hint}\n  expected: ${JSON.stringify(expected)}\n  actual:   ${JSON.stringify(actual)}`);
};
const throws = (fn: () => unknown, part: string) => {
  try { fn(); } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!message.includes(part)) throw new Error(`message "${message}" does not include "${part}"`);
    return;
  }
  throw new Error(`no error thrown, expected "${part}"`);
};

/* JSON <-> CSV */
check('CSV to JSON reads quoted commas, newlines and numbers', () => {
  const out = JSON.parse(csvToJson('name,qty,note\nPen,2,"red, blue"\nBook,007,"line 1\nline 2"'));
  eq(out[0].name, 'Pen');
  eq(out[0].qty, 2);
  eq(out[0].note, 'red, blue');
  eq(out[1].qty, '007', 'a leading-zero value stays text');
  eq(out[1].note, 'line 1\nline 2');
});
check('CSV to JSON rejects an empty header name', () => {
  throws(() => csvToJson('name,,qty\nPen,2,3'), 'CSV header column 2 is empty');
});
check('CSV to JSON rejects duplicate header names', () => {
  throws(() => csvToJson('name,qty,name\nPen,2,3'), 'appears more than once');
});
check('CSV to JSON rejects a row with too many columns', () => {
  throws(() => csvToJson('name,qty\nPen,2,extra'), 'Data row 1 has 3 columns, but the header has 2');
});
check('CSV parser rejects an unclosed quote with the line number', () => {
  throws(() => parseCsv('name,note\nPen,"never closed'), 'Line 2: this quoted field is never closed');
});
check('CSV parser rejects text after a closing quote', () => {
  throws(() => parseCsv('name,qty\n"Pen"x,2'), 'found "x" after a closing quote');
});
check('JSON to CSV flattens objects and keeps all keys', () => {
  eq(
    jsonToCsv('[{"name":"Pen","qty":2},{"name":"Book, red","note":"a|b","tags":["x"]}]'),
    'name,qty,note,tags\nPen,2,,\n"Book, red",,a|b,"[""x""]"',
  );
});
check('JSON to CSV rejects invalid JSON with a line and column', () => {
  throws(() => jsonToCsv('[\n  {"a": 1,}\n]'), 'Invalid JSON at line 2');
});
check('JSON to CSV rejects non-object items', () => {
  throws(() => jsonToCsv('[{"a":1}, 5]'), 'Item 2 is a number, not an object');
});
check('JSON to CSV rejects an empty array', () => {
  throws(() => jsonToCsv('[]'), 'The JSON array is empty');
});

/* TSV / JSONL */
check('TSV to JSON and JSON to TSV round-trip', () => {
  const json = JSON.parse(tsvToJson('name\tqty\nPen\t2\nBook\t1'));
  eq(json.length, 2);
  eq(json[1].name, 'Book');
  eq(jsonToTsv('[{"name":"Pen","qty":2}]'), 'name\tqty\nPen\t2');
  eq(tsvToCsv('a\tb\n1\t"x,y"'), 'a,b\n1,"x,y"');
});
check('TSV to CSV rejects an unclosed quote', () => {
  throws(() => tsvToCsv('a\tb\n1\t"oops'), 'never closed');
});
check('JSON Lines reads each line and names the bad line', () => {
  eq(jsonlToJson('{"a":1}\n\n{"b":2}'), '[\n  {\n    "a": 1\n  },\n  {\n    "b": 2\n  }\n]');
  throws(() => jsonlToJson('{"a":1}\nnot json'), 'Line 2 is not valid JSON');
  eq(jsonToJsonl('[{"a":1},{"b":2}]'), '{"a":1}\n{"b":2}');
  throws(() => jsonToJsonl('{"a":1}'), 'Use a JSON array');
});

/* YAML */
check('YAML to JSON reads maps, lists, nested objects and scalars', () => {
  const out = JSON.parse(yamlToJson('name: NOVA\ntags:\n  - free\n  - fast\nactive: true\ncount: 3\nempty:\nport: 80'));
  eq(out.name, 'NOVA');
  eq(out.tags[1], 'fast');
  eq(out.active, true);
  eq(out.count, 3);
  eq(out.empty, null);
  eq(out.port, 80);
});
check('YAML reads a list of objects and quoted text', () => {
  const out = JSON.parse(yamlToJson('servers:\n  - name: web\n    port: 80\n  - name: "db: main"\n    port: 5432\nnote: \'it\'\'s fine\' # comment'));
  eq(out.servers[0].port, 80);
  eq(out.servers[1].name, 'db: main');
  eq(out.note, "it's fine");
});
check('YAML reads flow lists and maps', () => {
  const out = JSON.parse(yamlToJson('tags: [free, fast]\nmeta: {tools: 224, ok: true}'));
  eq(out.tags.join(','), 'free,fast');
  eq(out.meta.tools, 224);
  eq(out.meta.ok, true);
});
check('YAML rejects tabs for indentation', () => {
  throws(() => yamlToJson('server:\n\tport: 80'), 'Line 2 uses a tab');
});
check('YAML rejects a line that is not key: value', () => {
  throws(() => yamlToJson('name: NOVA\nthis line has no colon'), 'Line 2 is not valid YAML');
});
check('YAML rejects a missing space after the colon', () => {
  throws(() => yamlToJson('name:NOVA'), 'Add a space after the colon');
});
check('YAML rejects duplicate keys', () => {
  throws(() => yamlToJson('a: 1\na: 2'), 'repeats the key "a"');
});
check('YAML rejects deeper indentation after a value', () => {
  throws(() => yamlToJson('a: 1\n  b: 2'), 'but "a" already has a value');
});
check('YAML rejects an unclosed quote', () => {
  throws(() => yamlToJson('name: "NOVA'), 'has no closing quote');
});
check('YAML rejects a misaligned line', () => {
  throws(() => yamlToJson('a:\n    b: 1\n  c: 2'), 'does not line up');
});
check('JSON to YAML quotes risky strings and keeps structure', () => {
  const yaml = jsonToYaml('{"name":"NOVA","active":true,"note":"a: b","tags":["free","true"],"meta":{"tools":224},"list":[]}');
  eq(yaml, 'name: NOVA\nactive: true\nnote: "a: b"\ntags:\n  - free\n  - "true"\nmeta:\n  tools: 224\nlist: []');
  const back = JSON.parse(yamlToJson(yaml));
  eq(back.note, 'a: b');
  eq(back.tags[1], 'true');
  eq(back.meta.tools, 224);
});
check('JSON to YAML reports invalid JSON', () => {
  throws(() => jsonToYaml('{"a": }'), 'Invalid JSON at line 1');
});

/* XML */
check('XML to JSON keeps attributes, repeated tags and text', () => {
  const out = JSON.parse(xmlToJson('<user id="7"><name>NOVA</name><tag>tools</tag><tag>free</tag></user>'));
  eq(out.user['@id'], '7');
  eq(out.user.name, 'NOVA');
  eq(out.user.tag.join(','), 'tools,free');
});
check('XML parser decodes entities and CDATA', () => {
  const out = JSON.parse(xmlToJson('<note>a &amp; b &lt; c<![CDATA[ <raw> ]]></note>'));
  eq(out.note, 'a & b < c <raw>');
});
check('XML parser rejects a mismatched closing tag with both lines', () => {
  throws(() => xmlToJson('<root>\n  <name>NOVA</root>'), 'Line 2: closing tag </root> does not match <name> opened on line 2');
});
check('XML parser rejects an unclosed tag', () => {
  throws(() => xmlToJson('<root>\n  <name>NOVA'), 'Line 2: <name> is never closed');
  throws(() => xmlToJson('<root>\n  <name>NOVA\n</root>'), 'closing tag </root> does not match <name> opened on line 2');
});
check('XML parser rejects a bare ampersand and an unknown entity', () => {
  throws(() => xmlToJson('<a>Tom & Jerry</a>'), 'is missing its ";"');
  throws(() => xmlToJson('<a>Tom &nbsp; Jerry</a>'), '"&nbsp;" is not a known XML entity');
});
check('XML parser rejects two root elements and text outside the root', () => {
  throws(() => xmlToJson('<a>1</a><b>2</b>'), 'only one root element is allowed');
  throws(() => xmlToJson('hello <a>1</a>'), 'text is not allowed outside the root element');
});
check('JSON to XML wraps the keys in one root and keeps attributes and arrays', () => {
  const xml = jsonToXml('{"name":"NOVA","tags":["free","fast"],"item":{"@id":7,"text":"a & b"}}', 'data');
  eq(xml, '<?xml version="1.0" encoding="UTF-8"?>\n<data>\n  <name>NOVA</name>\n  <tags>free</tags>\n  <tags>fast</tags>\n  <item id="7">\n    <text>a &amp; b</text>\n  </item>\n</data>');
  const back = JSON.parse(xmlToJson(xml));
  eq(back.data.tags[1], 'fast');
  eq(back.data.item['@id'], '7');
});
check('JSON to XML rejects a bad root name and non-object JSON', () => {
  throws(() => jsonToXml('{"a":1}', '1data'), 'Root element name: "1data" is not a valid XML name');
  throws(() => jsonToXml('[1,2]'), 'Use a JSON object at the top level');
});
check('CSV to XML and XML to CSV round-trip', () => {
  const xml = csvToXml('name,qty\nPen & ink,2\nBook,1');
  eq(xml.includes('<name>Pen &amp; ink</name>'), true);
  eq(xmlToCsv(xml, 'row'), 'name,qty\nPen & ink,2\nBook,1');
});
check('CSV to XML rejects a bad element name and an empty data set', () => {
  throws(() => csvToXml('a,b\n1,2', '1rows'), 'Root element name');
  throws(() => csvToXml('a,b'), 'Add at least one data row');
});
check('XML to CSV names a missing record and a text-only record', () => {
  throws(() => xmlToCsv('<root><item>1</item></root>', 'row'), 'No <row> elements were found');
  throws(() => xmlToCsv('<root><row>only text</row></root>', 'row'), 'contains no child elements');
});

/* Markdown tables */
check('JSON to Markdown table escapes pipes and fills missing keys', () => {
  eq(
    jsonToMarkdownTable('[{"name":"a|b","n":1},{"name":"line\\nbreak","extra":true}]'),
    '| name | n | extra |\n| --- | --- | --- |\n| a\\|b | 1 |  |\n| line<br>break |  | true |',
  );
});
check('JSON to Markdown table rejects bad JSON and non-object items', () => {
  throws(() => jsonToMarkdownTable('[{"a":1},]'), 'Invalid JSON');
  throws(() => jsonToMarkdownTable('[1,2]'), 'Item 1 is a number');
  throws(() => jsonToMarkdownTable('[]'), 'The JSON array is empty');
});
check('CSV to Markdown table pads short rows and trims cells', () => {
  eq(
    csvToMarkdownTable(' name , quantity \nPen,2\n"Notebook, red"\n'),
    '| name | quantity |\n| --- | --- |\n| Pen | 2 |\n| Notebook, red |  |',
  );
});

/* Schema / TypeScript / SQL / fixed width / picker / HTML */
check('JSON Schema and TypeScript include nested fields', () => {
  const schema = JSON.parse(jsonSchemaGenerator('{"name":"NOVA","tags":["a"],"meta":{"n":1}}'));
  eq(schema.type, 'object');
  eq(schema.properties.meta.type, 'object');
  eq(schema.properties.tags.items.type, 'string');
  const ts = jsonToTypescript('{"first-name":"A","items":[{"id":1}]}', 'Order');
  eq(ts.includes('"first-name": string;'), true);
  eq(ts.includes('export interface OrderItemsItem {'), true);
  throws(() => jsonToTypescript('{"a":1}', '1Order'), 'not a valid interface name');
});
check('CSV and JSON to SQL quote text and keep numbers', () => {
  eq(csvToSql("name,qty\nPen's,2\n,3", 'items'), "INSERT INTO items (name, qty) VALUES ('Pen''s', 2);\nINSERT INTO items (name, qty) VALUES (NULL, 3);");
  eq(jsonToSql('[{"name":"Pen","qty":2,"ok":true}]', 'items'), "INSERT INTO items (name, qty, ok) VALUES ('Pen', 2, TRUE);");
  throws(() => csvToSql('name,qty\nPen,2', '1items'), 'Table name "1items" is not a valid SQL name');
  throws(() => jsonToSql('[]', 'items'), 'Use a JSON array with at least one object');
});
check('Fixed width converts both ways', () => {
  eq(fixedWidthToCsv('NOVA Tools 42\nPen        2 ', '11,3'), 'NOVA Tools,42\nPen,2');
  throws(() => fixedWidthToCsv('abc', '1,x'), '"x" is not a column width');
  throws(() => fixedWidthToCsv('toolongtext', '4'), 'Line 1 has 11 characters, but the widths cover 4');
  eq(csvToFixedWidth('name,qty\nPen,2\nNotebook,10', 'left'), 'name      qty\nPen       2\nNotebook  10');
});
check('CSV column picker keeps, drops and names unknown columns', () => {
  eq(csvColumnPicker('name,qty,price\nPen,2,10', 'keep', 'name,price'), 'name,price\nPen,10');
  eq(csvColumnPicker('name,qty,price\nPen,2,10', 'drop', 'qty'), 'name,price\nPen,10');
  throws(() => csvColumnPicker('name,qty\nPen,2', 'keep', 'cost'), 'These columns are not in the CSV: cost');
  throws(() => csvColumnPicker('name,qty\nPen,2', 'drop', 'name,qty'), 'would remove every column');
});
check('HTML table converts both ways and escapes values', () => {
  eq(
    csvToHtmlTable('name,qty\nPen <b>,2'),
    '<table>\n  <thead><tr><th>name</th><th>qty</th></tr></thead>\n  <tbody>\n    <tr><td>Pen &lt;b&gt;</td><td>2</td></tr>\n  </tbody>\n</table>',
  );
  eq(htmlTableToCsv('<table><tr><th>name</th><th>qty</th></tr><tr><td>Pen &amp; ink</td><td>2</td></tr></table>'), 'name,qty\nPen & ink,2');
  throws(() => htmlTableToCsv('<div>no table</div>'), 'No <table> element was found');
});

if (failed) {
  console.error(`\n${failed} converter check(s) failed.`);
  process.exit(1);
}
console.log('\nAll converter checks passed.');
