/**
 * Pure converter helpers for CSV, JSON, YAML, XML and Markdown tables.
 * Each helper throws an Error with a readable message when the input is bad.
 * All helpers are unit tested in scripts/test-converters.ts.
 */
import { validateJson } from './devCodecs';

const lineLabel = (n: number) => `Line ${n}`;

/* ---------------------------------- JSON ----------------------------------- */

export function parseJsonValue(source: string, label = 'JSON'): unknown {
  if (!source.trim()) throw new Error(`Paste some ${label} first.`);
  const summary = validateJson(source);
  if (!summary.valid) throw new Error(summary.error ?? 'Invalid JSON.');
  return JSON.parse(source);
}

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

function describeType(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'an array';
  return typeof value === 'object' ? 'an object' : `a ${typeof value}`;
}

/* ----------------------------------- CSV ----------------------------------- */

export function parseCsv(source: string, delimiter = ','): string[][] {
  const clean = source.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let afterQuote = false;
  let line = 1;
  let quoteLine = 1;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"' && clean[i + 1] === '"') { field += '"'; i += 1; }
      else if (ch === '"') { inQuotes = false; afterQuote = true; }
      else { if (ch === '\n') line += 1; field += ch; }
      continue;
    }
    if (ch === '"' && field === '' && !afterQuote) { inQuotes = true; quoteLine = line; }
    else if (ch === '"') throw new Error(`${lineLabel(line)}: a quote is not allowed inside an unquoted field. Put the whole field in quotes and write "" for a quote.`);
    else if (ch === delimiter) { row.push(field); field = ''; afterQuote = false; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i += 1;
      row.push(field); rows.push(row); row = []; field = ''; afterQuote = false; line += 1;
    } else if (afterQuote && ch !== ' ' && ch !== '\t') {
      throw new Error(`${lineLabel(line)}: found "${ch}" after a closing quote. Add a comma, or move the character inside the quotes.`);
    } else if (!afterQuote) field += ch;
  }
  if (inQuotes) throw new Error(`${lineLabel(quoteLine)}: this quoted field is never closed. Add the closing quote.`);
  if (field !== '' || row.length || afterQuote) { row.push(field); rows.push(row); }
  return rows.filter((item) => item.some((cell) => cell.trim() !== ''));
}

function quoteCsvCell(cell: string, delimiter: string): string {
  return cell.includes(delimiter) || /["\r\n]/.test(cell) || /^\s|\s$/.test(cell)
    ? `"${cell.replace(/"/g, '""')}"`
    : cell;
}

export function toCsv(rows: string[][], delimiter = ','): string {
  return rows.map((row) => row.map((cell) => quoteCsvCell(cell, delimiter)).join(delimiter)).join('\n');
}

function csvHeader(rows: string[][]): string[] {
  if (!rows.length) throw new Error('Enter CSV data with a header row.');
  const header = rows[0].map((cell) => cell.trim());
  header.forEach((name, index) => {
    if (!name) throw new Error(`CSV header column ${index + 1} is empty. Add a name.`);
  });
  const seen = new Map<string, number>();
  header.forEach((name, index) => {
    if (seen.has(name)) throw new Error(`CSV header name "${name}" appears more than once (columns ${seen.get(name)! + 1} and ${index + 1}). Make each column name unique.`);
    seen.set(name, index);
  });
  return header;
}

function checkRowWidths(rows: string[][], header: string[], label = 'Data'): void {
  rows.forEach((row, index) => {
    if (row.length > header.length) {
      throw new Error(`${label} row ${index + 1} has ${row.length} columns, but the header has ${header.length}. Add the missing header names or remove the extra commas.`);
    }
  });
}

const numericCell = (raw: string): string | number => {
  const value = raw.trim();
  if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(value) && Number.isFinite(Number(value))) return Number(value);
  return raw;
};

export function csvToJson(source: string): string {
  const rows = parseCsv(source);
  const header = csvHeader(rows);
  const data = rows.slice(1);
  checkRowWidths(data, header);
  const objects = data.map((row) => Object.fromEntries(header.map((name, index) => [name, numericCell(row[index] ?? '')])));
  return JSON.stringify(objects, null, 2);
}

export function jsonToCsv(source: string, delimiter = ','): string {
  const parsed = parseJsonValue(source);
  const items = Array.isArray(parsed) ? parsed : [parsed];
  if (!items.length) throw new Error('The JSON array is empty. Add at least one object.');
  items.forEach((item, index) => {
    if (!isPlainObject(item)) throw new Error(`Item ${index + 1} is ${describeType(item)}, not an object. JSON to CSV needs one object per row.`);
  });
  const keys: string[] = [];
  for (const item of items) for (const key of Object.keys(item)) if (!keys.includes(key)) keys.push(key);
  if (!keys.length) throw new Error('The objects have no keys. Add at least one field.');
  const cell = (value: unknown) => value === null || value === undefined ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  return toCsv([keys, ...items.map((item) => keys.map((key) => cell(item[key])))], delimiter);
}

export function tsvToCsv(source: string): string {
  return toCsv(parseCsv(source, '\t'));
}

export function tsvToJson(source: string): string {
  const rows = parseCsv(source, '\t');
  const header = csvHeader(rows);
  const data = rows.slice(1);
  checkRowWidths(data, header);
  if (!data.length) throw new Error('Add at least one data row under the TSV header.');
  return JSON.stringify(data.map((row) => Object.fromEntries(header.map((name, index) => [name, row[index] ?? '']))), null, 2);
}

export function jsonToTsv(source: string): string {
  return jsonToCsv(source, '\t');
}

/* ---------------------------------- YAML ----------------------------------- */

type YamlValue = string | number | boolean | null | YamlValue[] | { [key: string]: YamlValue };
interface YamlLine { no: number; indent: number; text: string; }

function yamlStripComment(text: string): string {
  let quote: string | null = null;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quote) {
      if (quote === '"' && ch === '\\') { i += 1; continue; }
      if (quote === "'" && ch === "'" && text[i + 1] === "'") { i += 1; continue; }
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '#' && (i === 0 || /\s/.test(text[i - 1]))) return text.slice(0, i).trimEnd();
  }
  return text;
}

function yamlFindColon(text: string): number {
  let quote: string | null = null;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quote) {
      if (quote === '"' && ch === '\\') { i += 1; continue; }
      if (quote === "'" && ch === "'" && text[i + 1] === "'") { i += 1; continue; }
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === ':' && (i === text.length - 1 || /\s/.test(text[i + 1]))) return i;
  }
  return -1;
}

function yamlSplitFlow(inner: string, separator: string, no: number): string[] {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  let quote: string | null = null;
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (quote) {
      current += ch;
      if (quote === '"' && ch === '\\' && i + 1 < inner.length) { current += inner[i + 1]; i += 1; continue; }
      if (quote === "'" && ch === "'" && inner[i + 1] === "'") { current += inner[i + 1]; i += 1; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; current += ch; continue; }
    if (ch === '[' || ch === '{') depth += 1;
    if (ch === ']' || ch === '}') depth -= 1;
    if (ch === separator && depth === 0) { parts.push(current.trim()); current = ''; continue; }
    current += ch;
  }
  if (quote) throw new Error(`${lineLabel(no)}: a quoted value is never closed.`);
  if (depth !== 0) throw new Error(`${lineLabel(no)}: a [ or { is never closed.`);
  parts.push(current.trim());
  return parts;
}

function yamlScalar(raw: string, no: number): YamlValue {
  const value = raw.trim();
  if (!value) return null;
  if (value.startsWith('"')) {
    if (value.length < 2 || !value.endsWith('"')) throw new Error(`${lineLabel(no)}: this double-quoted text has no closing quote.`);
    try { return JSON.parse(value) as string; }
    catch { throw new Error(`${lineLabel(no)}: this double-quoted text has an escape that is not valid.`); }
  }
  if (value.startsWith("'")) {
    if (value.length < 2 || !value.endsWith("'")) throw new Error(`${lineLabel(no)}: this single-quoted text has no closing quote.`);
    return value.slice(1, -1).replace(/''/g, "'");
  }
  if (value.startsWith('[')) {
    if (!value.endsWith(']')) throw new Error(`${lineLabel(no)}: this list has no closing "]" on the same line.`);
    const inner = value.slice(1, -1).trim();
    if (!inner) return [];
    return yamlSplitFlow(inner, ',', no).map((part) => yamlScalar(part, no));
  }
  if (value.startsWith('{')) {
    if (!value.endsWith('}')) throw new Error(`${lineLabel(no)}: this map has no closing "}" on the same line.`);
    const inner = value.slice(1, -1).trim();
    const result: { [key: string]: YamlValue } = {};
    if (!inner) return result;
    for (const part of yamlSplitFlow(inner, ',', no)) {
      const colon = yamlFindColon(part);
      if (colon < 0) throw new Error(`${lineLabel(no)}: "${part}" is not a key: value pair inside { }.`);
      const key = yamlKey(part.slice(0, colon), no);
      result[key] = yamlScalar(part.slice(colon + 1), no);
    }
    return result;
  }
  if (/^(true|false)$/i.test(value)) return value.toLowerCase() === 'true';
  if (/^(null|~)$/i.test(value)) return null;
  if (/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/.test(value)) return Number(value);
  if (/^[\]}]/.test(value)) throw new Error(`${lineLabel(no)}: "${value[0]}" has no matching opening bracket on this line.`);
  return value;
}

function yamlKey(raw: string, no: number): string {
  const value = raw.trim();
  if (!value) throw new Error(`${lineLabel(no)}: the key before ":" is empty.`);
  if (value.startsWith('"') || value.startsWith("'")) {
    const parsed = yamlScalar(value, no);
    if (typeof parsed !== 'string') throw new Error(`${lineLabel(no)}: this key is not valid.`);
    return parsed;
  }
  if (/^[\[{]/.test(value)) throw new Error(`${lineLabel(no)}: keys cannot start with "${value[0]}". Put quotes around the key.`);
  return value;
}

const yamlIsListItem = (text: string) => text === '-' || text.startsWith('- ');

export function parseYaml(source: string): YamlValue {
  const rawLines = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
  const lines: YamlLine[] = [];
  rawLines.forEach((raw, index) => {
    const no = index + 1;
    if (/^ *\t/.test(raw)) throw new Error(`${lineLabel(no)} uses a tab for indentation. Use spaces instead.`);
    const text = yamlStripComment(raw).trimEnd();
    if (!text.trim()) return;
    if (/^(---|\.\.\.)$/.test(text.trim())) return;
    lines.push({ no, indent: text.match(/^ */)![0].length, text: text.trim() });
  });
  if (!lines.length) throw new Error('Enter YAML data first.');
  if (lines[0].indent !== 0) throw new Error(`${lineLabel(lines[0].no)} is indented. Start the first line in the first column.`);
  let pos = 0;

  const applyEntry = (target: { [key: string]: YamlValue }, body: string, no: number, ownerIndent: number, checkDeeper = true): void => {
    const colon = yamlFindColon(body);
    if (colon < 0) throw new Error(`${lineLabel(no)} is not valid YAML. Expected "key: value". Add a space after the colon.`);
    const key = yamlKey(body.slice(0, colon), no);
    const rest = body.slice(colon + 1).trim();
    if (key in target) throw new Error(`${lineLabel(no)} repeats the key "${key}". Each key must be unique.`);
    if (rest) {
      target[key] = yamlScalar(rest, no);
      if (checkDeeper && pos < lines.length && lines[pos].indent > ownerIndent) {
        throw new Error(`${lineLabel(lines[pos].no)} is indented further than "${key}" above it, but "${key}" already has a value.`);
      }
    } else if (pos < lines.length && lines[pos].indent > ownerIndent) {
      target[key] = parseBlock(lines[pos].indent);
    } else target[key] = null;
  };

  const parseMap = (indent: number): { [key: string]: YamlValue } => {
    const object: { [key: string]: YamlValue } = {};
    while (pos < lines.length && lines[pos].indent === indent) {
      const line = lines[pos];
      if (yamlIsListItem(line.text)) throw new Error(`${lineLabel(line.no)}: a list item is at the same indentation as map keys. Indent it under a key, or write a list at the top level.`);
      pos += 1;
      applyEntry(object, line.text, line.no, indent);
    }
    return object;
  };

  const parseList = (indent: number): YamlValue[] => {
    const items: YamlValue[] = [];
    while (pos < lines.length && lines[pos].indent === indent && yamlIsListItem(lines[pos].text)) {
      const line = lines[pos];
      const rest = line.text === '-' ? '' : line.text.slice(2).trim();
      pos += 1;
      if (!rest) {
        items.push(pos < lines.length && lines[pos].indent > indent ? parseBlock(lines[pos].indent) : null);
      } else if (yamlFindColon(rest) >= 0) {
        const object: { [key: string]: YamlValue } = {};
        applyEntry(object, rest, line.no, indent, false);
        while (pos < lines.length && lines[pos].indent > indent) {
          const nextIndent = lines[pos].indent;
          const more = parseBlock(nextIndent);
          if (!isPlainObject(more)) throw new Error(`${lineLabel(lines[pos - 1]?.no ?? line.no)}: expected "key: value" pairs under the list item.`);
          for (const [key, value] of Object.entries(more)) {
            if (key in object) throw new Error(`${lineLabel(line.no)}: the list item repeats the key "${key}".`);
            object[key] = value;
          }
        }
        items.push(object);
      } else {
        items.push(yamlScalar(rest, line.no));
        if (pos < lines.length && lines[pos].indent > indent) {
          throw new Error(`${lineLabel(lines[pos].no)} is indented further than the list item above it, but that item already has a value.`);
        }
      }
    }
    return items;
  };

  const parseBlock = (indent: number): YamlValue => {
    const first = lines[pos];
    if (!first || first.indent < indent) return null;
    if (first.indent > indent) throw new Error(`${lineLabel(first.no)} is indented too far. Align it with the line above it.`);
    return yamlIsListItem(first.text) ? parseList(indent) : parseMap(indent);
  };

  const value = parseBlock(0);
  if (pos < lines.length) throw new Error(`${lineLabel(lines[pos].no)} does not line up with the YAML above it. Check the indentation and the dash.`);
  return value;
}

export function yamlToJson(source: string): string {
  return JSON.stringify(parseYaml(source), null, 2);
}

const yamlNeedsQuote = (value: string): boolean =>
  value === '' || /^\s|\s$/.test(value) || /^(true|false|null|~|-?\d+(\.\d+)?)$/i.test(value)
  || !/^[A-Za-z_][A-Za-z0-9_ ./@+-]*$/.test(value) || /: |:$| #/.test(value);

function yamlString(value: string): string {
  return yamlNeedsQuote(value) ? JSON.stringify(value) : value;
}

function yamlKeyText(key: string): string {
  return /^[A-Za-z_][A-Za-z0-9_-]*$/.test(key) && !/^(true|false|null)$/i.test(key) ? key : JSON.stringify(key);
}

function yamlScalarText(value: string | number | boolean | null): string {
  if (value === null) return 'null';
  if (typeof value === 'string') return yamlString(value);
  return String(value);
}

function toYamlText(value: YamlValue, indent: number): string {
  const pad = ' '.repeat(indent);
  if (Array.isArray(value)) {
    if (!value.length) return `${pad}[]`;
    return value.map((item) => {
      if (Array.isArray(item)) return item.length ? `${pad}-\n${toYamlText(item, indent + 2)}` : `${pad}- []`;
      if (item && typeof item === 'object') return Object.keys(item).length ? `${pad}-\n${toYamlText(item, indent + 2)}` : `${pad}- {}`;
      return `${pad}- ${yamlScalarText(item)}`;
    }).join('\n');
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value);
    if (!entries.length) return `${pad}{}`;
    return entries.map(([key, item]) => {
      const name = yamlKeyText(key);
      if (Array.isArray(item)) return item.length ? `${pad}${name}:\n${toYamlText(item, indent + 2)}` : `${pad}${name}: []`;
      if (item && typeof item === 'object') return Object.keys(item).length ? `${pad}${name}:\n${toYamlText(item, indent + 2)}` : `${pad}${name}: {}`;
      return `${pad}${name}: ${yamlScalarText(item)}`;
    }).join('\n');
  }
  return `${pad}${yamlScalarText(value)}`;
}

export function jsonToYaml(source: string): string {
  const parsed = parseJsonValue(source) as YamlValue;
  return toYamlText(parsed, 0);
}

/* ----------------------------------- XML ----------------------------------- */

interface XmlNode { name: string; attrs: Record<string, string>; children: XmlNode[]; text: string; line: number; }

const XML_NAME = /^[A-Za-z_:][A-Za-z0-9_.:-]*$/;

function xmlNameProblem(name: string): string | null {
  if (!name) return 'The name is empty.';
  if (!XML_NAME.test(name)) return `"${name}" is not a valid XML name. Start with a letter or _, then use only letters, digits, _, -, . and :.`;
  return null;
}

export function parseXml(source: string): XmlNode {
  const clean = source.replace(/^\uFEFF/, '');
  if (!clean.trim()) throw new Error('Enter XML data first.');
  const lineAt = (index: number) => clean.slice(0, index).split('\n').length;
  const fail = (index: number, message: string): never => { throw new Error(`${lineLabel(lineAt(index))}: ${message}`); };

  const decodeEntities = (text: string, index: number): string => text.replace(/&([^;\s<&]*);?/g, (whole, body: string, offset: number) => {
    const at = index + offset;
    if (!whole.endsWith(';')) fail(at, `"${whole}" is missing its ";". Write &amp; for an ampersand.`);
    if (body === 'amp') return '&';
    if (body === 'lt') return '<';
    if (body === 'gt') return '>';
    if (body === 'quot') return '"';
    if (body === 'apos') return "'";
    if (/^#\d+$/.test(body)) return String.fromCodePoint(Number(body.slice(1)));
    if (/^#x[0-9a-fA-F]+$/.test(body)) return String.fromCodePoint(parseInt(body.slice(2), 16));
    return fail(at, `"&${body};" is not a known XML entity. Use &amp; for an ampersand, &lt; for < and &gt; for >.`);
  });

  let root: XmlNode | null = null;
  const stack: XmlNode[] = [];
  const current = () => stack[stack.length - 1];
  let i = 0;

  while (i < clean.length) {
    if (clean[i] !== '<') {
      const next = clean.indexOf('<', i);
      const end = next < 0 ? clean.length : next;
      const chunk = clean.slice(i, end);
      if (!current()) {
        if (chunk.trim()) fail(i, 'text is not allowed outside the root element. Put all text inside a tag.');
      } else current()!.text += decodeEntities(chunk, i);
      i = end;
      continue;
    }
    if (clean.startsWith('<!--', i)) {
      const end = clean.indexOf('-->', i + 4);
      if (end < 0) fail(i, 'this XML comment is never closed. Add "-->".');
      i = (end as number) + 3;
      continue;
    }
    if (clean.startsWith('<![CDATA[', i)) {
      const end = clean.indexOf(']]>', i + 9);
      if (end < 0) fail(i, 'this CDATA section is never closed. Add "]]>".');
      if (!current()) fail(i, 'CDATA is only allowed inside the root element.');
      current()!.text += clean.slice(i + 9, end as number);
      i = (end as number) + 3;
      continue;
    }
    if (clean.startsWith('<?', i)) {
      const end = clean.indexOf('?>', i + 2);
      if (end < 0) fail(i, 'this XML declaration is never closed. Add "?>".');
      i = (end as number) + 2;
      continue;
    }
    if (clean.slice(i, i + 9).toUpperCase() === '<!DOCTYPE') {
      let depth = 0;
      let j = i + 9;
      for (; j < clean.length; j += 1) {
        if (clean[j] === '[') depth += 1;
        else if (clean[j] === ']') depth -= 1;
        else if (clean[j] === '>' && depth <= 0) break;
      }
      if (j >= clean.length) fail(i, 'this DOCTYPE line is never closed. Add ">".');
      i = j + 1;
      continue;
    }
    if (clean.startsWith('</', i)) {
      const end = clean.indexOf('>', i + 2);
      if (end < 0) fail(i, 'this closing tag is never closed. Add ">".');
      const name = clean.slice(i + 2, end as number).trim();
      if (xmlNameProblem(name)) fail(i, `closing tag </${name}> is not valid.`);
      if (!stack.length) fail(i, `closing tag </${name}> has no opening tag.`);
      const open = stack.pop()!;
      if (open.name !== name) fail(i, `closing tag </${name}> does not match <${open.name}> opened on ${lineLabel(open.line).toLowerCase()}.`);
      i = (end as number) + 1;
      continue;
    }
    // Opening tag
    let j = i + 1;
    const nameMatch = /^[A-Za-z_:][A-Za-z0-9_.:-]*/.exec(clean.slice(j));
    if (!nameMatch) fail(i, '"<" must start a tag name. Escape a literal less-than sign as &lt;.');
    const name = nameMatch![0];
    j += name.length;
    const attrs: Record<string, string> = {};
    let selfClose = false;
    for (;;) {
      while (j < clean.length && /\s/.test(clean[j])) j += 1;
      if (j >= clean.length) fail(i, `<${name}> is never closed. Add </${name}>.`);
      if (clean[j] === '>') { j += 1; break; }
      if (clean.startsWith('/>', j)) { selfClose = true; j += 2; break; }
      const attrMatch = /^[A-Za-z_:][A-Za-z0-9_.:-]*/.exec(clean.slice(j));
      if (!attrMatch) fail(j, `attribute in <${name}> is not valid. Expected name="value".`);
      const attrName = attrMatch![0];
      j += attrName.length;
      while (j < clean.length && /\s/.test(clean[j])) j += 1;
      if (clean[j] !== '=') fail(j, `attribute "${attrName}" has no "=" sign. Expected ${attrName}="value".`);
      j += 1;
      while (j < clean.length && /\s/.test(clean[j])) j += 1;
      const quote = clean[j];
      if (quote !== '"' && quote !== "'") fail(j, `attribute "${attrName}" needs a quote. Expected ${attrName}="value".`);
      const end = clean.indexOf(quote, j + 1);
      if (end < 0) fail(j, `attribute "${attrName}" has no closing quote.`);
      const rawValue = clean.slice(j + 1, end as number);
      if (rawValue.includes('<')) fail(j, `attribute "${attrName}" contains "<". Write &lt; instead.`);
      if (attrName in attrs) fail(j, `attribute "${attrName}" appears twice in <${name}>.`);
      attrs[attrName] = decodeEntities(rawValue, j + 1);
      j = (end as number) + 1;
    }
    if (!stack.length) {
      if (root) fail(i, 'only one root element is allowed. Remove the extra top-level tag.');
      const node: XmlNode = { name, attrs, children: [], text: '', line: lineAt(i) };
      root = node;
      if (!selfClose) stack.push(node);
    } else {
      const node: XmlNode = { name, attrs, children: [], text: '', line: lineAt(i) };
      current()!.children.push(node);
      if (!selfClose) stack.push(node);
    }
    i = j;
  }
  if (stack.length) {
    const open = stack[stack.length - 1];
    throw new Error(`${lineLabel(open.line)}: <${open.name}> is never closed. Add </${open.name}>.`);
  }
  if (!root) throw new Error('No XML root element was found. Add a tag such as <root></root>.');
  return root;
}

const xmlText = (node: XmlNode): string => (node.text + node.children.map(xmlText).join('')).trim();

function xmlNodeToValue(node: XmlNode): unknown {
  const object: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(node.attrs)) object[`@${key}`] = value;
  const own = node.text.trim();
  if (!node.children.length) {
    if (!Object.keys(object).length) return own;
    if (own) object['#text'] = own;
    return object;
  }
  for (const child of node.children) {
    const value = xmlNodeToValue(child);
    if (!(child.name in object)) object[child.name] = value;
    else if (Array.isArray(object[child.name])) (object[child.name] as unknown[]).push(value);
    else object[child.name] = [object[child.name], value];
  }
  if (own) object['#text'] = own;
  return object;
}

export function xmlToJson(source: string): string {
  const root = parseXml(source);
  return JSON.stringify({ [root.name]: xmlNodeToValue(root) }, null, 2);
}

const escapeXmlText = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escapeXmlAttr = (value: string) => escapeXmlText(value).replace(/"/g, '&quot;');

function xmlSafeName(key: string): string {
  const safe = key.replace(/[^A-Za-z0-9_.:-]/g, '_');
  return /^[A-Za-z_]/.test(safe) ? safe : `_${safe || 'item'}`;
}

export function jsonToXml(source: string, rootName = 'root'): string {
  const parsed = parseJsonValue(source);
  if (!isPlainObject(parsed)) throw new Error(`Use a JSON object at the top level, not ${describeType(parsed)}. To convert a list, wrap it in an object like {"items": [...]}.`);
  const root = rootName.trim();
  const problem = xmlNameProblem(root);
  if (problem) throw new Error(`Root element name: ${problem}`);
  const build = (key: string, value: unknown, indent: string): string => {
    const tag = xmlSafeName(key);
    if (Array.isArray(value)) {
      if (!value.length) return `${indent}<${tag} />`;
      return value.map((item) => build(key, item, indent)).join('\n');
    }
    if (isPlainObject(value)) {
      const attrs = Object.keys(value).filter((k) => k.startsWith('@'))
        .map((k) => ` ${xmlSafeName(k.slice(1))}="${escapeXmlAttr(String(value[k]))}"`).join('');
      const children = Object.keys(value).filter((k) => !k.startsWith('@'));
      if (!children.length) return `${indent}<${tag}${attrs} />`;
      return `${indent}<${tag}${attrs}>\n${children.map((child) => build(child, value[child], `${indent}  `)).join('\n')}\n${indent}</${tag}>`;
    }
    return `${indent}<${tag}>${escapeXmlText(value === null || value === undefined ? '' : String(value))}</${tag}>`;
  };
  const entries = Object.entries(parsed);
  const body = entries.length
    ? `\n${entries.map(([key, value]) => build(key, value, '  ')).join('\n')}\n`
    : '';
  return `<?xml version="1.0" encoding="UTF-8"?>\n<${root}>${body}</${root}>`;
}

export function csvToXml(source: string, rootName = 'rows', rowName = 'row'): string {
  const rows = parseCsv(source);
  const header = csvHeader(rows);
  const data = rows.slice(1);
  if (!data.length) throw new Error('Add at least one data row under the CSV header.');
  checkRowWidths(data, header);
  for (const [label, name] of [['Root', rootName.trim()], ['Row', rowName.trim()]] as const) {
    const problem = xmlNameProblem(name);
    if (problem) throw new Error(`${label} element name: ${problem}`);
  }
  const root = rootName.trim();
  const rowTag = rowName.trim();
  const used = new Map<string, number>();
  const columns = header.map((cell) => {
    const safe = xmlSafeName(cell);
    const count = (used.get(safe) ?? 0) + 1;
    used.set(safe, count);
    return count === 1 ? safe : `${safe}_${count}`;
  });
  const body = data.map((row) => `  <${rowTag}>\n${columns.map((tag, index) => `    <${tag}>${escapeXmlText(row[index] ?? '')}</${tag}>`).join('\n')}\n  </${rowTag}>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<${root}>\n${body}\n</${root}>`;
}

function xmlFindAll(node: XmlNode, name: string, out: XmlNode[]): void {
  if (node.name === name) out.push(node);
  for (const child of node.children) xmlFindAll(child, name, out);
}

export function xmlToCsv(source: string, recordName = 'row'): string {
  const record = recordName.trim();
  const problem = xmlNameProblem(record);
  if (problem) throw new Error(`Record element name: ${problem}`);
  const root = parseXml(source);
  const blocks: XmlNode[] = [];
  xmlFindAll(root, record, blocks);
  if (!blocks.length) throw new Error(`No <${record}> elements were found. Check the record element name.`);
  blocks.forEach((block, index) => {
    if (!block.children.length) throw new Error(`<${record}> number ${index + 1} contains no child elements, so it has no columns. Put each field in its own tag.`);
  });
  const header: string[] = [];
  for (const block of blocks) for (const child of block.children) if (!header.includes(child.name)) header.push(child.name);
  const rows = blocks.map((block) => header.map((name) => block.children.filter((child) => child.name === name).map(xmlText).join('; ')));
  return toCsv([header, ...rows]);
}

/* ----------------------------- Markdown tables ----------------------------- */

function markdownCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  return text.replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>');
}

export function jsonToMarkdownTable(source: string): string {
  const parsed = parseJsonValue(source);
  const items = Array.isArray(parsed) ? parsed : [parsed];
  if (!items.length) throw new Error('The JSON array is empty. Add at least one object.');
  items.forEach((item, index) => {
    if (!isPlainObject(item)) throw new Error(`Item ${index + 1} is ${describeType(item)}, not an object. A Markdown table needs one object per row.`);
  });
  const keys: string[] = [];
  for (const item of items) for (const key of Object.keys(item)) if (!keys.includes(key)) keys.push(key);
  if (!keys.length) throw new Error('The objects have no keys. Add at least one field.');
  return [
    `| ${keys.map(markdownCell).join(' | ')} |`,
    `| ${keys.map(() => '---').join(' | ')} |`,
    ...items.map((item) => `| ${keys.map((key) => markdownCell(item[key])).join(' | ')} |`),
  ].join('\n');
}

export function csvToMarkdownTable(source: string): string {
  const rows = parseCsv(source);
  if (!rows.length) throw new Error('Enter CSV data with a header row.');
  const width = Math.max(...rows.map((row) => row.length));
  const padded = rows.map((row) => [...row, ...new Array(width - row.length).fill('')]);
  const [header, ...body] = padded;
  return [
    `| ${header.map((cell) => markdownCell(cell.trim())).join(' | ')} |`,
    `| ${header.map(() => '---').join(' | ')} |`,
    ...body.map((row) => `| ${row.map((cell) => markdownCell(cell.trim())).join(' | ')} |`),
  ].join('\n');
}

/* -------------------------------- JSON Lines -------------------------------- */

export function jsonlToJson(source: string): string {
  const rows = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n')
    .map((line, index) => ({ line: line.trim(), no: index + 1 }))
    .filter((row) => row.line);
  if (!rows.length) throw new Error('Enter JSON Lines: one JSON value per line.');
  const values = rows.map(({ line, no }) => {
    try { return JSON.parse(line) as unknown; }
    catch { throw new Error(`Line ${no} is not valid JSON. Each line must be one complete JSON value.`); }
  });
  return JSON.stringify(values, null, 2);
}

export function jsonToJsonl(source: string): string {
  const parsed = parseJsonValue(source);
  if (!Array.isArray(parsed)) throw new Error(`Use a JSON array, not ${describeType(parsed)}.`);
  if (!parsed.length) throw new Error('The JSON array is empty. Add at least one item.');
  return parsed.map((item) => JSON.stringify(item)).join('\n');
}

/* ------------------------------ JSON Schema / TS ----------------------------- */

export function jsonSchemaGenerator(source: string): string {
  const parsed = parseJsonValue(source);
  const schemaOf = (value: unknown): Record<string, unknown> => {
    if (value === null) return { type: 'null' };
    if (Array.isArray(value)) return value.length ? { type: 'array', items: schemaOf(value[0]) } : { type: 'array' };
    if (isPlainObject(value)) {
      const properties = Object.fromEntries(Object.entries(value).map(([key, child]) => [key, schemaOf(child)]));
      return { type: 'object', properties, required: Object.keys(properties) };
    }
    return { type: typeof value === 'number' ? 'number' : typeof value === 'boolean' ? 'boolean' : 'string' };
  };
  return JSON.stringify({ $schema: 'http://json-schema.org/draft-07/schema#', ...schemaOf(parsed) }, null, 2);
}

export function jsonToTypescript(source: string, rootName = 'Root'): string {
  const parsed = parseJsonValue(source);
  const root = rootName.trim();
  if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(root)) throw new Error(`"${rootName.trim()}" is not a valid interface name. Start with a letter, _ or $, and use only letters, digits, _ or $.`);
  const interfaces: string[] = [];
  const propName = (key: string) => /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) ? key : JSON.stringify(key);
  const typeOf = (value: unknown, name: string): string => {
    if (value === null) return 'null';
    if (Array.isArray(value)) return value.length ? `${typeOf(value[0], `${name}Item`)}[]` : 'unknown[]';
    if (isPlainObject(value)) {
      const entries = Object.entries(value);
      if (!entries.length) return 'Record<string, unknown>';
      interfaces.push(`export interface ${name} {\n${entries.map(([key, child]) => `  ${propName(key)}: ${typeOf(child, `${name}${key.charAt(0).toUpperCase()}${key.slice(1)}`)};`).join('\n')}\n}`);
      return name;
    }
    return typeof value === 'number' ? 'number' : typeof value === 'boolean' ? 'boolean' : 'string';
  };
  const rootType = typeOf(parsed, root);
  return [...interfaces, ...(rootType === root ? [] : [`export type ${root} = ${rootType};`])].join('\n\n');
}

/* ----------------------------------- SQL ----------------------------------- */

function sqlIdentifier(raw: string, label: string): string {
  const value = raw.trim();
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(value)) {
    throw new Error(`${label} "${raw.trim()}" is not a valid SQL name. Start with a letter or _, and use only letters, digits and _.`);
  }
  return value;
}

function sqlLiteral(raw: string): string {
  const cell = raw.trim();
  if (cell === '') return 'NULL';
  if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(cell)) return cell;
  return `'${cell.replace(/'/g, "''")}'`;
}

export function csvToSql(source: string, tableName = 'items'): string {
  const rows = parseCsv(source);
  const header = csvHeader(rows);
  const data = rows.slice(1);
  if (!data.length) throw new Error('Add at least one data row under the CSV header.');
  checkRowWidths(data, header);
  const table = sqlIdentifier(tableName, 'Table name');
  const columns = header.map((cell) => sqlIdentifier(cell, 'CSV column'));
  return data.map((row) => `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map((_, i) => sqlLiteral(row[i] ?? '')).join(', ')});`).join('\n');
}

export function jsonToSql(source: string, tableName = 'items'): string {
  const parsed = parseJsonValue(source);
  if (!Array.isArray(parsed) || !parsed.length) throw new Error('Use a JSON array with at least one object.');
  parsed.forEach((item, index) => {
    if (!isPlainObject(item)) throw new Error(`Item ${index + 1} is ${describeType(item)}, not an object. Each row must be an object.`);
  });
  const table = sqlIdentifier(tableName, 'Table name');
  const keys: string[] = [];
  for (const item of parsed) for (const key of Object.keys(item)) if (!keys.includes(key)) keys.push(key);
  if (!keys.length) throw new Error('The objects have no keys. Add at least one field.');
  const columns = keys.map((key) => sqlIdentifier(key, 'JSON key'));
  const lit = (value: unknown): string => {
    if (value === null || value === undefined) return 'NULL';
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
    if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
    return `'${String(typeof value === 'object' ? JSON.stringify(value) : value).replace(/'/g, "''")}'`;
  };
  return parsed.map((item) => `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${keys.map((key) => lit(item[key])).join(', ')});`).join('\n');
}

/* ------------------------------- Fixed width ------------------------------- */

export function fixedWidthToCsv(source: string, widthsText: string): string {
  const widths = widthsText.split(/[,\s]+/).map((item) => item.trim()).filter(Boolean);
  if (!widths.length) throw new Error('Enter column widths, separated by commas.');
  const numbers = widths.map((item) => {
    if (!/^\d+$/.test(item) || Number(item) < 1) throw new Error(`"${item}" is not a column width. Use whole numbers above zero, separated by commas.`);
    return Number(item);
  });
  const total = numbers.reduce((sum, value) => sum + value, 0);
  const rows = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n').filter((line) => line.length);
  if (!rows.length) throw new Error('Enter fixed-width text first.');
  return toCsv(rows.map((line, index) => {
    if (line.length > total) throw new Error(`Line ${index + 1} has ${line.length} characters, but the widths cover ${total}. Increase the widths or remove the extra text.`);
    let offset = 0;
    return numbers.map((width) => { const cell = line.slice(offset, offset + width).trim(); offset += width; return cell; });
  }));
}

export function csvToFixedWidth(source: string, align: 'left' | 'right' = 'left'): string {
  const rows = parseCsv(source);
  const header = csvHeader(rows);
  const data = rows.slice(1);
  checkRowWidths(data, header);
  if (!data.length) throw new Error('Add at least one data row under the CSV header.');
  const widths = header.map((_, i) => Math.max(...rows.map((row) => (row[i] ?? '').length)));
  return rows.map((row) => widths.map((width, i) => {
    const cell = row[i] ?? '';
    return align === 'right' ? cell.padStart(width) : cell.padEnd(width);
  }).join('  ').trimEnd()).join('\n');
}

/* ------------------------------ Column picker ------------------------------- */

export function csvColumnPicker(source: string, mode: 'keep' | 'drop', columnsText: string): string {
  const rows = parseCsv(source);
  const header = csvHeader(rows);
  const data = rows.slice(1);
  checkRowWidths(data, header);
  const wanted = columnsText.split(/[\n,;]+/).map((item) => item.trim().toLowerCase()).filter(Boolean);
  if (!wanted.length) throw new Error('Enter at least one column name.');
  const unknown = wanted.filter((name) => !header.some((cell) => cell.toLowerCase() === name));
  if (unknown.length) throw new Error(`These columns are not in the CSV: ${unknown.join(', ')}. Available columns: ${header.join(', ')}.`);
  const keep = mode !== 'drop';
  const indexes = header.map((cell, i) => ({ cell, i })).filter(({ cell }) => wanted.includes(cell.toLowerCase()) === keep).map(({ i }) => i);
  if (!indexes.length) throw new Error('That choice would remove every column. Change the column names or the mode.');
  return toCsv(rows.map((row) => indexes.map((i) => row[i] ?? '')));
}

/* ------------------------------- HTML tables -------------------------------- */

const escapeHtml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function csvToHtmlTable(source: string): string {
  const rows = parseCsv(source);
  const header = csvHeader(rows);
  const data = rows.slice(1);
  if (!data.length) throw new Error('Add at least one data row under the CSV header.');
  checkRowWidths(data, header);
  const head = header.map((cell) => `<th>${escapeHtml(cell)}</th>`).join('');
  const body = data.map((row) => `    <tr>${header.map((_, i) => `<td>${escapeHtml((row[i] ?? '').trim())}</td>`).join('')}</tr>`).join('\n');
  return `<table>\n  <thead><tr>${head}</tr></thead>\n  <tbody>\n${body}\n  </tbody>\n</table>`;
}

export function htmlTableToCsv(source: string): string {
  if (!/<table[\s>]/i.test(source)) throw new Error('No <table> element was found. Paste HTML that contains a table.');
  const decode = (value: string) => value.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').trim();
  const rows = [...source.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((row) =>
    [...row[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((cell) => decode(cell[1])));
  const nonEmpty = rows.filter((row) => row.length);
  if (!nonEmpty.length) throw new Error('The table has no rows. Each <tr> element needs <td> or <th> cells.');
  const width = Math.max(...nonEmpty.map((row) => row.length));
  return toCsv(nonEmpty.map((row) => [...row, ...new Array(width - row.length).fill('')]));
}
