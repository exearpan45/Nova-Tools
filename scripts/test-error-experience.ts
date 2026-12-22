import assert from 'node:assert/strict';
import { classifyError, describeErrorForUser } from '../src/utils/errorExperience';

assert.equal(classifyError(new Error('Failed to fetch dynamically imported module')), 'load');
const chunk = Object.assign(new Error('Loading chunk 42 failed'), { name: 'ChunkLoadError' });
assert.equal(classifyError(chunk), 'load');

const quota = Object.assign(new Error('The quota has been exceeded.'), { name: 'QuotaExceededError' });
assert.equal(classifyError(quota), 'memory');
assert.equal(classifyError(new TypeError('Array buffer allocation failed')), 'memory');

const denied = Object.assign(new Error('The request is not allowed.'), { name: 'NotAllowedError' });
assert.equal(classifyError(denied), 'permission');
const security = Object.assign(new Error('Blocked by browser policy'), { name: 'SecurityError' });
assert.equal(classifyError(security), 'permission');

assert.equal(classifyError(new SyntaxError('Unexpected token } in JSON')), 'parse');
const abort = Object.assign(new Error('The operation was aborted'), { name: 'AbortError' });
assert.equal(classifyError(abort), 'cancelled');

// Raw messages and any user data inside them must never reach the interface copy.
const sensitive = new TypeError('Cannot read secret-token-ABC123 in private-file.pdf');
const described = describeErrorForUser(sensitive);
assert.equal(described.category, 'internal');
assert.equal(described.canRetry, true);
assert.ok(described.title.length > 0 && described.message.length > 0);
assert.ok(!JSON.stringify(described).includes('secret-token-ABC123'));
assert.ok(!JSON.stringify(described).includes('private-file.pdf'));
assert.ok(!JSON.stringify(described).includes('Cannot read'));

// Unknown and empty values fall back to a safe generic message.
for (const value of [null, undefined, 'raw text', 42, {}]) {
  const fallback = describeErrorForUser(value);
  assert.equal(fallback.title, 'Something went wrong');
  assert.ok(fallback.message.includes('Reset the tool'));
  assert.ok(!JSON.stringify(fallback).includes('raw text'));
}
assert.ok(describeErrorForUser(chunk).message.includes('connection'));
assert.ok(describeErrorForUser(quota).message.includes('smaller file'));

console.log('Error experience tests passed: categories and safe messages verified.');
