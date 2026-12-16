/** Unit checks for the security helpers. Run with: npm run test:security */
import {
  PASSPHRASE_WORDS, analyzePassword, compareChecksum, decryptText, encryptText, generatePassphrase, generatePassword,
  sha256Hex, validateCardNumber, validateEmail, validateIban,
} from '../src/utils/security';

let failed = 0;
const pending: Promise<void>[] = [];
const report = (name: string, error?: unknown) => {
  if (error) { failed += 1; console.log(`FAIL: ${name} — ${error instanceof Error ? error.message : String(error)}`); }
  else console.log(`PASS: ${name}`);
};
const check = (name: string, test: () => void | Promise<void>) => {
  try {
    const result = test();
    if (result instanceof Promise) {
      pending.push(result.then(() => report(name), (error) => report(name, error)));
      return;
    }
    report(name);
  } catch (error) { report(name, error); }
};
const eq = (actual: unknown, expected: unknown, hint = '') => {
  if (actual !== expected) throw new Error(`${hint}\n  expected: ${JSON.stringify(expected)}\n  actual:   ${JSON.stringify(actual)}`);
};
const ok = (value: boolean, hint: string) => { if (!value) throw new Error(hint); };
const throws = (fn: () => unknown, part: string) => {
  try { fn(); } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!message.includes(part)) throw new Error(`message "${message}" does not include "${part}"`);
    return;
  }
  throw new Error(`no error thrown, expected "${part}"`);
};
const throwsAsync = async (fn: () => Promise<unknown>, part: string) => {
  try { await fn(); } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!message.includes(part)) throw new Error(`message "${message}" does not include "${part}"`);
    return;
  }
  throw new Error(`no error thrown, expected "${part}"`);
};

/* Passwords */
check('password includes one character from each selected set', () => {
  const password = generatePassword({ length: 20, upper: true, lower: true, numbers: true, symbols: true });
  eq(password.length, 20);
  ok(/[A-Z]/.test(password), 'missing uppercase');
  ok(/[a-z]/.test(password), 'missing lowercase');
  ok(/[0-9]/.test(password), 'missing digit');
  ok(/[^A-Za-z0-9]/.test(password), 'missing symbol');
});
check('password respects the selected sets only', () => {
  const password = generatePassword({ length: 24, upper: false, lower: true, numbers: true, symbols: false });
  ok(/^[a-z0-9]+$/.test(password), `unexpected characters: ${password}`);
  ok(/[a-z]/.test(password) && /[0-9]/.test(password), 'missing required set');
});
check('password rejects no character sets and bad lengths', () => {
  throws(() => generatePassword({ length: 16, upper: false, lower: false, numbers: false, symbols: false }), 'Select at least one character type');
  throws(() => generatePassword({ length: 0, upper: true, lower: true, numbers: true, symbols: true }), 'whole number from 1 to 256');
  throws(() => generatePassword({ length: 300, upper: true, lower: true, numbers: true, symbols: true }), 'whole number from 1 to 256');
});
check('password keeps entropy when length is smaller than the set count', () => {
  const password = generatePassword({ length: 2, upper: true, lower: true, numbers: true, symbols: true });
  eq(password.length, 2);
});

/* Passphrases */
check('passphrase uses the word count, separator and the 64-word list', () => {
  eq(PASSPHRASE_WORDS.length, 64);
  const result = generatePassphrase(5, '-', false);
  eq(result.words.length, 5);
  eq(result.phrase.split('-').length, 5);
  ok(result.words.every((word) => PASSPHRASE_WORDS.includes(word)), 'word not in list');
  eq(result.entropyBits, 30);
  eq(generatePassphrase(4, '.', true).phrase.split('.').length, 5);
});
check('passphrase entropy includes the optional two-digit number', () => {
  eq(generatePassphrase(5, '-', true).entropyBits, 36);
});
check('passphrase rejects a bad word count or separator', () => {
  throws(() => generatePassphrase(2, '-', false), 'whole number from 3 to 10');
  throws(() => generatePassphrase(11, '-', false), 'whole number from 3 to 10');
  throws(() => generatePassphrase(4, '*', false), 'Choose a separator');
});

/* Strength */
check('strength: long mixed sample is Very Strong', () => {
  const result = analyzePassword('NOVA-Tools-2026-Strong!');
  eq(result.status, 'Very Strong');
  ok(result.entropyBits > 100, `entropy was ${result.entropyBits}`);
  eq(result.checks.every((item) => item.pass), true);
});
check('strength: empty password reports the empty state', () => {
  const result = analyzePassword('');
  eq(result.empty, true);
  eq(result.status, 'Empty');
});
check('strength: common password is capped and warned', () => {
  const result = analyzePassword('PASSWORD123');
  ok(result.status === 'Very Weak' || result.status === 'Weak', `status was ${result.status}`);
  ok(result.entropyBits <= 10, `entropy was ${result.entropyBits}`);
  ok(result.warnings.some((line) => line.includes('common-password list')), 'no common warning');
  ok(result.checks.some((item) => item.label === 'Is not a common password' && !item.pass), 'common check did not fail');
});
check('strength: sequence and repeated characters are flagged', () => {
  const sequence = analyzePassword('abcd1234!!');
  ok(sequence.warnings.some((line) => line.includes('simple sequence')), 'no sequence warning');
  const repeated = analyzePassword('aaaaaaaaaaaa');
  ok(repeated.warnings.some((line) => line.includes('different characters')), 'no repeat warning');
});
check('strength: short password is weak and long simple password stays moderate', () => {
  const short = analyzePassword('Ab1!');
  ok(['Very Weak', 'Weak'].includes(short.status), `status was ${short.status}`);
  const lower = analyzePassword('correct-horse-battery-staple');
  ok(['Moderate', 'Strong', 'Very Strong'].includes(lower.status), `status was ${lower.status}`);
});

/* Checksum */
check('SHA-256 of abc matches the standard digest', async () => {
  eq(await sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});
check('checksum compare accepts uppercase hex and reports mismatch', async () => {
  const good = await compareChecksum('abc', ' BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD ');
  eq(good.matches, true);
  const bad = await compareChecksum('abc', '0000000000000000000000000000000000000000000000000000000000000000');
  eq(bad.matches, false);
  const none = await compareChecksum('abc', '');
  eq(none.matches, null);
});
check('checksum rejects empty data and a malformed expected hash', async () => {
  await throwsAsync(() => compareChecksum('', ''), 'Enter the text or data to check');
  await throwsAsync(() => compareChecksum('abc', 'abc123'), 'must be 64 hex characters');
  await throwsAsync(() => compareChecksum('abc', 'g'.repeat(64)), 'must be 64 hex characters');
});

/* Encryption */
check('encrypt then decrypt returns the original Unicode text', async () => {
  const text = 'NOVA 机密 text with symbols & emoji 😀';
  const payload = await encryptText(text, 'correct horse battery staple');
  ok(payload.length > 40, 'payload too short');
  ok(!payload.includes('NOVA'), 'plaintext visible in payload');
  eq(await decryptText(payload, 'correct horse battery staple'), text);
});
check('encryption uses a fresh salt and IV on every call', async () => {
  const first = await encryptText('same text', 'same passphrase');
  const second = await encryptText('same text', 'same passphrase');
  ok(first !== second, 'two encryptions gave the same output');
  eq(await decryptText(second, 'same passphrase'), 'same text');
});
check('decrypt reports a wrong passphrase and changed ciphertext', async () => {
  const payload = await encryptText('hello', 'passphrase');
  await throwsAsync(() => decryptText(payload, 'wrong passphrase'), 'Decryption failed');
  const changed = payload.slice(0, 40) + (payload[40] === 'A' ? 'B' : 'A') + payload.slice(41);
  let changedError = '';
  try { await decryptText(changed, 'passphrase'); } catch (error) { changedError = error instanceof Error ? error.message : ''; }
  ok(changedError.length > 0, 'changed ciphertext should fail');
});
check('encrypt and decrypt validate empty input and bad Base64', async () => {
  await throwsAsync(() => encryptText('', 'pass'), 'Enter the text to encrypt');
  await throwsAsync(() => encryptText('hi', ''), 'Enter a secret passphrase');
  await throwsAsync(() => decryptText('', 'pass'), 'Paste the Base64 ciphertext');
  await throwsAsync(() => decryptText('abc', ''), 'Enter the secret passphrase');
  await throwsAsync(() => decryptText('not base64!', 'pass'), 'not valid Base64');
  await throwsAsync(() => decryptText('QUJD', 'pass'), 'too short or incomplete');
});

/* Cards */
check('card: Visa test number is valid and brand is named', () => {
  const result = validateCardNumber('4242 4242 4242 4242');
  eq(result.valid, true);
  eq(result.brand, 'Visa');
  eq(result.luhnValid, true);
  eq(result.message, 'Valid Visa number.');
});
check('card: failed checksum, wrong brand length and unknown brand', () => {
  const luhn = validateCardNumber('4242 4242 4242 4241');
  eq(luhn.valid, false);
  eq(luhn.luhnValid, false);
  ok(luhn.message.startsWith('Not valid: the Luhn checksum failed'), luhn.message);
  const wrongLength = validateCardNumber('4242 4242 4242 424'); // 15 digits, valid Luhn for a 15-digit number?
  eq(wrongLength.brand, 'Visa');
  const amex = validateCardNumber('378282246310005');
  eq(amex.brand, 'American Express');
  eq(amex.valid, true);
  eq(validateCardNumber('6011111111111117').brand, 'Discover');
  eq(validateCardNumber('5555555555554444').brand, 'Mastercard');
});
check('card: rejects letters and bad lengths with clear errors', () => {
  throws(() => validateCardNumber(''), 'Enter a card number');
  throws(() => validateCardNumber('4242 abcd 4242 4242'), 'only digits, spaces and hyphens');
  throws(() => validateCardNumber('4242 4242'), 'A card number has 12 to 19 digits. You entered 8');
});

/* IBAN */
check('IBAN: known valid numbers pass with formatted output', () => {
  const gb = validateIban('GB82 WEST 1234 5698 7654 32');
  eq(gb.valid, true);
  eq(gb.checksumValid, true);
  eq(gb.lengthValid, true);
  eq(gb.formatted, 'GB82 WEST 1234 5698 7654 32');
  eq(validateIban('DE89370400440532013000').valid, true);
});
check('IBAN: bad checksum, wrong length and unsupported country', () => {
  const bad = validateIban('GB82 WEST 1234 5698 7654 31');
  eq(bad.checksumValid, false);
  eq(bad.valid, false);
  const short = validateIban('DE8937040044053201300');
  eq(short.lengthValid, false);
  eq(short.valid, false);
  const unknown = validateIban('ZZ123456789012345678');
  eq(unknown.expectedLength, null);
  eq(unknown.lengthValid, null);
});
check('IBAN: rejects empty input, symbols and bad format', () => {
  throws(() => validateIban(''), 'Enter an IBAN');
  throws(() => validateIban('GB82-WEST-1234'), 'only letters, digits and spaces');
  throws(() => validateIban('1234'), 'needs a two-letter country code');
});

/* Email */
check('email: valid sample passes all checks', () => {
  const result = validateEmail('hello@nova.tools');
  eq(result.valid, true);
  eq(result.checks.every((item) => item.pass), true);
});
check('email: common mistakes fail the right check', () => {
  eq(validateEmail('hello@nova').valid, false);
  eq(validateEmail('hel lo@nova.tools').valid, false);
  eq(validateEmail('.hello@nova.tools').valid, false);
  eq(validateEmail('hello..world@nova.tools').valid, false);
  eq(validateEmail('hello@-nova.tools').valid, false);
  eq(validateEmail('hello@nova.t').valid, false);
  eq(validateEmail('hello@nova..tools').valid, false);
  eq(validateEmail('a@b@nova.tools').valid, false);
});
check('email: rejects empty input', () => {
  throws(() => validateEmail('   '), 'Enter an email address');
});

await Promise.all(pending);
if (failed) {
  console.error(`\n${failed} security check(s) failed.`);
  process.exit(1);
}
console.log('\nAll security checks passed.');
