import assert from 'node:assert/strict';
import { clean, deviceFromUserAgent, normaliseConfig, validSlug } from '../api/feedback.js';

let passed = 0;
function check(name: string, fn: () => void): void {
  fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}

check('tool slugs accept lowercase hyphen ids and reject unsafe values', () => {
  assert.equal(validSlug('json-formatter'), true);
  assert.equal(validSlug('pdf-merger-2'), true);
  assert.equal(validSlug('JSON-Formatter'), false);
  assert.equal(validSlug('../etc/passwd'), false);
  assert.equal(validSlug(''), false);
});

check('clean removes control characters and caps length', () => {
  assert.equal(clean('  hello\u0000world  ', 20), 'hello world');
  assert.equal(clean('abcdef', 3), 'abc');
  assert.equal(clean(42, 10), '');
});

check('device detection separates phones, tablets and desktops', () => {
  assert.equal(deviceFromUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'), 'mobile');
  assert.equal(deviceFromUserAgent('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)'), 'tablet');
  assert.equal(deviceFromUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), 'desktop');
  assert.equal(deviceFromUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit'), 'desktop');
});

check('feedback config keeps safe defaults and clamps bad numbers', () => {
  const defaults = normaliseConfig(null);
  assert.equal(defaults.toolFeedbackEnabled, true);
  assert.equal(defaults.websiteFeedbackEnabled, true);
  assert.equal(defaults.toolPromptDelayMs, 2500);

  const clamped = normaliseConfig({
    toolFeedbackEnabled: false,
    toolPromptDelayMs: 999999,
    toolPromptCooldownHours: -5,
    websiteCooldownDays: 9999,
  });
  assert.equal(clamped.toolFeedbackEnabled, false);
  assert.equal(clamped.toolPromptDelayMs, 30000);
  assert.equal(clamped.toolPromptCooldownHours, 1);
  assert.equal(clamped.websiteCooldownDays, 365);
});

console.log(`\n${passed} feedback checks passed.`);
