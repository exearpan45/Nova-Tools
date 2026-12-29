/**
 * Developer codec checks: JSON, Base64, URL, hashes and JWT.
 * Run: npx tsx scripts/test-dev-codecs.ts
 */
import { decodeBase64, decodeJwt, decodeUrl, encodeBase64, encodeUrl, formatJson, formatSql, hashText, validateJson } from '../src/utils/devCodecs';

let failures = 0;
const check = async (label: string, run: () => Promise<void> | void) => {
  try {
    await run();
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

await check('formats JSON with two-space indent', () => {
  equal(formatJson('{"b":1,"a":[2,3]}').text, '{\n  "b": 1,\n  "a": [\n    2,\n    3\n  ]\n}');
});

await check('minifies JSON', () => {
  equal(formatJson('{ "a" : 1 }', { minify: true }).text, '{"a":1}');
});

await check('sorts keys deeply', () => {
  equal(formatJson('{"b":{"z":1,"a":2},"a":3}', { sortKeys: true, minify: true }).text, '{"a":3,"b":{"a":2,"z":1}}');
});

await check('reports the line and column of a JSON error', () => {
  const result = formatJson('{\n  "a": 1,\n  "b": }\n}');
  if (!result.error) throw new Error('expected an error');
  if (!/line 3/.test(result.error)) throw new Error('expected line 3 in: ' + result.error);
});

await check('validates an object and describes it', () => {
  equal(validateJson('{"a":1,"b":2}'), { valid: true, error: null, kind: 'object', detail: '2 top-level keys' });
});

await check('validates an array and counts items', () => {
  equal(validateJson('[1,2,3]'), { valid: true, error: null, kind: 'array', detail: '3 items' });
});

await check('rejects empty JSON input', () => {
  equal(validateJson('   ').valid, false);
});

await check('Base64 round-trips Unicode text', () => {
  const encoded = encodeBase64('Café 😀');
  equal(decodeBase64(encoded).text, 'Café 😀');
});

await check('Base64 URL-safe output has no +, / or padding', () => {
  const encoded = encodeBase64('??>>', { urlSafe: true });
  if (/[+/=]/.test(encoded)) throw new Error('found unsafe characters in ' + encoded);
  equal(decodeBase64(encoded).text, '??>>');
});

await check('Base64 decoder accepts whitespace and missing padding', () => {
  equal(decodeBase64('aGVs\nbG8').text, 'hello');
});

await check('Base64 decoder rejects invalid characters', () => {
  const result = decodeBase64('not base64!');
  if (!result.error || !result.error.includes('not valid Base64')) throw new Error('expected a clear error');
});

await check('URL component encoding escapes slashes', () => {
  equal(encodeUrl('a/b c'), 'a%2Fb%20c');
});

await check('full URL encoding keeps the structure', () => {
  equal(encodeUrl('https://x.test/a b?q=1', { full: true }), 'https://x.test/a%20b?q=1');
});

await check('URL decoding handles plus as space', () => {
  equal(decodeUrl('a+b%20c', { plusAsSpace: true }).text, 'a b c');
});

await check('URL decoding reports a broken percent escape', () => {
  const result = decodeUrl('100%');
  if (!result.error || !result.error.includes('percent escape')) throw new Error('expected a percent escape error');
});

await check('SHA-256 matches the known digest of "abc"', async () => {
  equal(await hashText('abc', 'SHA-256'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

await check('SHA-1 matches the known digest of "abc"', async () => {
  equal(await hashText('abc', 'SHA-1'), 'a9993e364706816aba3e25717850c26c9cd0d89d');
});

await check('SHA-512 matches the known digest of "abc"', async () => {
  equal(
    await hashText('abc', 'SHA-512'),
    'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f'
  );
});

await check('JWT decoder reads header, payload and expiry warning', () => {
  const header = encodeBase64(JSON.stringify({ alg: 'HS256', typ: 'JWT' }), { urlSafe: true });
  const payload = encodeBase64(JSON.stringify({ sub: 'nova', exp: 1 }), { urlSafe: true });
  const result = decodeJwt(`${header}.${payload}.sig`);
  equal(result.header, { alg: 'HS256', typ: 'JWT' });
  equal(result.payload, { sub: 'nova', exp: 1 });
  if (!result.warnings.some((warning) => warning.includes('expired'))) throw new Error('expected an expiry warning');
});

await check('JWT decoder rejects a malformed token', () => {
  const result = decodeJwt('abc');
  if (!result.error) throw new Error('expected an error');
});

await check('SQL formatter puts clauses on new lines with single spaces', () => {
  equal(formatSql('select id from users where id=1'), 'SELECT id\nFROM users\nWHERE id=1');
});

await check('SQL formatter keeps words that contain "s" intact', () => {
  // Regression: the clause pattern once used "\s" in a template literal, which
  // became a literal "s" and ate the s in "users" / "status".
  equal(formatSql('select status from users where status = 1'), 'SELECT status\nFROM users\nWHERE status = 1');
});

await check('SQL formatter handles joins and leaves no trailing spaces', () => {
  const formatted = formatSql('select u.id, o.total from users u left join orders o on o.user_id = u.id order by o.total');
  equal(formatted, 'SELECT u.id, o.total\nFROM users u\nLEFT JOIN orders o\nON o.user_id = u.id\nORDER BY o.total');
  if (/[ \t]$/m.test(formatted)) throw new Error('expected no trailing spaces');
});

if (failures > 0) {
  console.error(`\n${failures} developer codec check(s) failed.`);
  process.exit(1);
}
console.log('\nPASS: developer codecs behave as expected.');
