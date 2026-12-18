/**
 * Pure helpers for the security tools: password and passphrase generation,
 * password strength, checksums, AES-GCM text encryption, and card, IBAN and
 * email checks. Each helper is unit tested in scripts/test-security.ts.
 */

export type RandomSource = (array: Uint32Array) => Uint32Array;

const browserRandom: RandomSource = (array) => crypto.getRandomValues(array as Uint32Array<ArrayBuffer>) as Uint32Array;

/** Pick a whole number from 0 to max-1 with no modulo bias. */
export function randomInt(max: number, random: RandomSource = browserRandom): number {
  if (!Number.isSafeInteger(max) || max < 1 || max > 0x100000000) throw new Error('The random range is not valid.');
  const range = 0x100000000;
  const limit = Math.floor(range / max) * max;
  const value = new Uint32Array(1);
  do { random(value); } while (value[0] >= limit);
  return value[0] % max;
}

/* ------------------------------- Passwords -------------------------------- */

export const PASSWORD_POOLS = {
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lower: 'abcdefghijklmnopqrstuvwxyz',
  numbers: '0123456789',
  symbols: '!@#$%^&*()_+-=[]{}|;:,.<>?',
};

export interface PasswordOptions { length: number; upper: boolean; lower: boolean; numbers: boolean; symbols: boolean; }

export function generatePassword(options: PasswordOptions, random: RandomSource = browserRandom): string {
  const { length } = options;
  if (!Number.isInteger(length) || length < 1 || length > 256) throw new Error('Password length must be a whole number from 1 to 256.');
  const pools = [
    options.upper ? PASSWORD_POOLS.upper : '',
    options.lower ? PASSWORD_POOLS.lower : '',
    options.numbers ? PASSWORD_POOLS.numbers : '',
    options.symbols ? PASSWORD_POOLS.symbols : '',
  ].filter(Boolean);
  if (!pools.length) throw new Error('Select at least one character type.');
  const charset = pools.join('');
  const characters = pools.slice(0, length).map((pool) => pool[randomInt(pool.length, random)]);
  while (characters.length < length) characters.push(charset[randomInt(charset.length, random)]);
  for (let index = characters.length - 1; index > 0; index -= 1) {
    const swap = randomInt(index + 1, random);
    [characters[index], characters[swap]] = [characters[swap], characters[index]];
  }
  return characters.join('');
}

export const PASSPHRASE_WORDS = [
  'orbit', 'lantern', 'cedar', 'rapid', 'mint', 'harbor', 'velvet', 'canyon', 'ember', 'willow',
  'frost', 'tiger', 'maple', 'comet', 'silver', 'meadow', 'rocket', 'breeze', 'copper', 'island',
  'jasmine', 'kepler', 'lemon', 'meteor', 'nectar', 'onyx', 'pepper', 'quartz', 'river', 'saffron',
  'timber', 'umbra', 'violet', 'wagon', 'xenon', 'yonder', 'zephyr', 'anchor', 'bamboo', 'cobalt',
  'dune', 'falcon', 'glacier', 'hazel', 'ivory', 'jungle', 'kite', 'lotus', 'marble', 'nimbus',
  'oasis', 'pixel', 'quiver', 'raven', 'stone', 'tundra', 'urban', 'valor', 'whale', 'yarn',
  'zinc', 'amber', 'bronze', 'coral',
];

export const PASSPHRASE_SEPARATORS = ['-', '.', '_', ' '];

export interface PassphraseResult { phrase: string; words: string[]; entropyBits: number; }

export function generatePassphrase(wordCount: number, separator = '-', addDigits = false, random: RandomSource = browserRandom): PassphraseResult {
  if (!Number.isInteger(wordCount) || wordCount < 3 || wordCount > 10) throw new Error('Word count must be a whole number from 3 to 10.');
  if (!PASSPHRASE_SEPARATORS.includes(separator)) throw new Error('Choose a separator: dash, dot, underscore or space.');
  const words = Array.from({ length: wordCount }, () => PASSPHRASE_WORDS[randomInt(PASSPHRASE_WORDS.length, random)]);
  let phrase = words.join(separator);
  let bits = wordCount * Math.log2(PASSPHRASE_WORDS.length);
  if (addDigits) {
    const digits = String(10 + randomInt(90, random));
    phrase += separator + digits;
    bits += Math.log2(90);
  }
  return { phrase, words, entropyBits: Math.round(bits) };
}

/* ------------------------------ Strength check ------------------------------ */

export interface StrengthCheck { label: string; pass: boolean; }
export interface StrengthResult {
  empty: boolean;
  status: string;
  entropyBits: number;
  poolSize: number;
  guessEstimate: string;
  checks: StrengthCheck[];
  warnings: string[];
}

const COMMON_PASSWORDS = new Set([
  'password', 'password1', 'password123', '123456', '12345678', '123456789', '1234567890', 'qwerty',
  'qwerty123', 'abc123', 'letmein', 'welcome', 'admin', 'administrator', 'iloveyou', 'monkey',
  'dragon', 'football', 'baseball', 'sunshine', 'princess', 'master', 'login', 'passw0rd', '111111',
  '000000', '654321', '666666', '888888', 'qwertyuiop', 'asdfghjkl', 'trustno1', 'changeme', 'secret',
]);

const hasSequence = (value: string): boolean => {
  const lower = value.toLowerCase();
  const runs = ['0123456789', 'abcdefghijklmnopqrstuvwxyz', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  for (const run of runs) {
    for (let i = 0; i + 4 <= run.length; i += 1) {
      const part = run.slice(i, i + 4);
      const reverse = part.split('').reverse().join('');
      if (lower.includes(part) || lower.includes(reverse)) return true;
    }
  }
  return false;
};

export function analyzePassword(password: string): StrengthResult {
  const checks: StrengthCheck[] = [
    { label: 'At least 12 characters', pass: password.length >= 12 },
    { label: 'Uses lowercase letters', pass: /[a-z]/.test(password) },
    { label: 'Uses uppercase letters', pass: /[A-Z]/.test(password) },
    { label: 'Uses numbers', pass: /[0-9]/.test(password) },
    { label: 'Uses symbols', pass: /[^A-Za-z0-9\s]/.test(password) },
    { label: 'No spaces', pass: !/\s/.test(password) },
    { label: 'Is not a common password', pass: !COMMON_PASSWORDS.has(password.toLowerCase()) },
    { label: 'Has no run of the same character three times', pass: !/(.)\1{2,}/.test(password) },
    { label: 'Has no simple sequence such as 1234, abcd or qwerty', pass: !hasSequence(password) },
  ];
  const warnings: string[] = [];
  if (!password) {
    return { empty: true, status: 'Empty', entropyBits: 0, poolSize: 0, guessEstimate: '—', checks, warnings };
  }
  let poolSize = 0;
  if (/[a-z]/.test(password)) poolSize += 26;
  if (/[A-Z]/.test(password)) poolSize += 26;
  if (/[0-9]/.test(password)) poolSize += 10;
  if (/[^A-Za-z0-9]/.test(password)) poolSize += PASSWORD_POOLS.symbols.length;
  let entropyBits = poolSize > 0 ? Math.round(password.length * Math.log2(poolSize)) : 0;
  const unique = new Set(password).size;
  if (unique <= 4 && password.length >= 8) {
    warnings.push(`Only ${unique} different characters are used, so the real strength is much lower.`);
    entropyBits = Math.round(entropyBits / 2);
  }
  const common = COMMON_PASSWORDS.has(password.toLowerCase());
  if (common) {
    warnings.push('This password is on a common-password list. It is not safe to use.');
    entropyBits = Math.min(entropyBits, 10);
  }
  if (hasSequence(password)) warnings.push('It contains a simple sequence that attackers try first.');

  let status = 'Very Weak';
  if (password.length >= 8 && entropyBits >= 90 && checks.filter((item) => !item.pass).length <= 1) status = 'Very Strong';
  else if (password.length >= 8 && entropyBits >= 65) status = 'Strong';
  else if (password.length >= 8 && entropyBits >= 45) status = 'Moderate';
  else if (password.length >= 8 && entropyBits >= 28) status = 'Weak';
  if (common || hasSequence(password)) status = entropyBits < 28 ? 'Very Weak' : 'Weak';

  const guessEstimate = entropyBits < 28 ? 'Seconds or less'
    : entropyBits < 45 ? 'Hours to days'
    : entropyBits < 60 ? 'Months'
    : entropyBits < 80 ? 'Years'
    : 'Centuries';
  return { empty: false, status, entropyBits, poolSize, guessEstimate, checks, warnings };
}

/* -------------------------------- Checksum -------------------------------- */

async function subtle(): Promise<SubtleCrypto> {
  const value = globalThis.crypto?.subtle;
  if (!value) throw new Error('This browser does not support Web Crypto. Use a current browser.');
  return value;
}

const toHex = (bytes: Uint8Array): string => Array.from(bytes).map((byte) => byte.toString(16).padStart(2, '0')).join('');

export async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const digest = await (await subtle()).digest('SHA-256', data);
  return toHex(new Uint8Array(digest));
}

export interface ChecksumResult { hash: string; expected: string; matches: boolean | null; }

export async function compareChecksum(input: string, expectedRaw: string): Promise<ChecksumResult> {
  if (!input) throw new Error('Enter the text or data to check.');
  const expected = expectedRaw.trim().toLowerCase();
  if (expected && !/^[0-9a-f]{64}$/.test(expected)) {
    throw new Error('The expected hash must be 64 hex characters (SHA-256). Check for missing characters or spaces.');
  }
  const hash = await sha256Hex(input);
  return { hash, expected, matches: expected ? hash === expected : null };
}

/* ------------------------------- Encryption ------------------------------- */

const MAGIC = new Uint8Array([78, 79, 86, 65, 49]); // NOVA1
const LEGACY_SALT = new Uint8Array([110, 111, 118, 97, 95, 115, 101, 99, 117, 114, 101, 95, 115, 97, 108, 116]);
const ITERATIONS = 310000;
const LEGACY_ITERATIONS = 100000;

async function deriveKey(password: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const api = await subtle();
  const base = await api.importKey('raw', new TextEncoder().encode(password), { name: 'PBKDF2' }, false, ['deriveKey']);
  return api.deriveKey({ name: 'PBKDF2', salt: salt as unknown as BufferSource, iterations, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

const bytesToBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
};

export async function encryptText(text: string, password: string): Promise<string> {
  if (!text) throw new Error('Enter the text to encrypt.');
  if (!password) throw new Error('Enter a secret passphrase.');
  const api = await subtle();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, ITERATIONS);
  const encrypted = new Uint8Array(await api.encrypt({ name: 'AES-GCM', iv: iv as unknown as BufferSource }, key, new TextEncoder().encode(text)));
  const payload = new Uint8Array(MAGIC.length + salt.length + iv.length + encrypted.length);
  payload.set(MAGIC, 0);
  payload.set(salt, MAGIC.length);
  payload.set(iv, MAGIC.length + salt.length);
  payload.set(encrypted, MAGIC.length + salt.length + iv.length);
  return bytesToBase64(payload);
}

export async function decryptText(payloadText: string, password: string): Promise<string> {
  if (!payloadText.trim()) throw new Error('Paste the Base64 ciphertext to decrypt.');
  if (!password) throw new Error('Enter the secret passphrase.');
  const clean = payloadText.replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(clean)) {
    throw new Error('This is not valid Base64. Paste the full encrypted text from the Encrypt step.');
  }
  let combined: Uint8Array;
  try {
    const binary = atob(clean);
    combined = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  } catch {
    throw new Error('This is not valid Base64. Paste the full encrypted text from the Encrypt step.');
  }
  const api = await subtle();
  let salt: Uint8Array;
  let iv: Uint8Array;
  let encrypted: Uint8Array;
  let iterations = ITERATIONS;
  const versioned = combined.length >= MAGIC.length + 16 + 12 + 16 && MAGIC.every((byte, index) => combined[index] === byte);
  if (versioned) {
    salt = combined.slice(MAGIC.length, MAGIC.length + 16);
    iv = combined.slice(MAGIC.length + 16, MAGIC.length + 28);
    encrypted = combined.slice(MAGIC.length + 28);
  } else {
    if (combined.length < 12 + 16) throw new Error('The ciphertext is too short or incomplete. Paste the full encrypted text.');
    salt = LEGACY_SALT;
    iv = combined.slice(0, 12);
    encrypted = combined.slice(12);
    iterations = LEGACY_ITERATIONS;
  }
  try {
    const key = await deriveKey(password, salt, iterations);
    const decrypted = await api.decrypt({ name: 'AES-GCM', iv: iv as unknown as BufferSource }, key, encrypted as unknown as BufferSource);
    return new TextDecoder('utf-8', { fatal: true }).decode(decrypted);
  } catch {
    throw new Error('Decryption failed. The passphrase is wrong or the ciphertext was changed.');
  }
}

/* --------------------------------- Cards ---------------------------------- */

export interface CardResult {
  digits: string;
  brand: string;
  luhnValid: boolean;
  lengthValid: boolean | null;
  valid: boolean;
  message: string;
}

const CARD_BRANDS: { name: string; match: (digits: string) => boolean; lengths: number[] }[] = [
  { name: 'Visa', match: (d) => /^4/.test(d), lengths: [13, 16, 19] },
  { name: 'Mastercard', match: (d) => /^5[1-5]/.test(d) || (Number(d.slice(0, 4)) >= 2221 && Number(d.slice(0, 4)) <= 2720), lengths: [16] },
  { name: 'American Express', match: (d) => /^3[47]/.test(d), lengths: [15] },
  { name: 'Discover', match: (d) => /^6(?:011|5)/.test(d), lengths: [16, 19] },
  { name: 'Diners Club', match: (d) => /^3(?:0[0-5]|[68])/.test(d), lengths: [14, 16, 19] },
  { name: 'JCB', match: (d) => /^35/.test(d), lengths: [16, 19] },
  { name: 'UnionPay', match: (d) => /^62/.test(d), lengths: [16, 17, 18, 19] },
];

export function validateCardNumber(input: string): CardResult {
  if (!input.trim()) throw new Error('Enter a card number.');
  if (/[^0-9\s-]/.test(input)) throw new Error('Card numbers can contain only digits, spaces and hyphens. Remove other characters.');
  const digits = input.replace(/[\s-]/g, '');
  if (digits.length < 12 || digits.length > 19) throw new Error(`A card number has 12 to 19 digits. You entered ${digits.length}.`);
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let value = Number(digits[i]);
    if (double) { value *= 2; if (value > 9) value -= 9; }
    sum += value;
    double = !double;
  }
  const luhnValid = sum % 10 === 0;
  const brand = CARD_BRANDS.find((item) => item.match(digits));
  const expected = brand?.lengths ?? null;
  const lengthValid = expected ? expected.includes(digits.length) : null;
  const valid = luhnValid && lengthValid !== false;
  let message: string;
  if (!luhnValid) message = 'Not valid: the Luhn checksum failed. Check for a typing error.';
  else if (lengthValid === false) message = `Not valid: ${brand!.name} numbers have ${expected!.join(', ')} digits, but this has ${digits.length}.`;
  else if (!brand) message = 'Checksum is valid, but the card brand is not recognised.';
  else message = `Valid ${brand.name} number.`;
  return { digits, brand: brand?.name ?? 'Unknown brand', luhnValid, lengthValid, valid, message };
}

/* ---------------------------------- IBAN ---------------------------------- */

const IBAN_LENGTHS: Record<string, number> = {
  AD: 24, AE: 23, AL: 28, AT: 20, BA: 20, BE: 16, BG: 22, BR: 29, CH: 21, CY: 28, CZ: 24, DE: 22,
  DK: 18, EE: 20, EG: 29, ES: 24, FI: 18, FR: 27, GB: 22, GE: 22, GR: 27, HR: 21, HU: 28, IE: 22,
  IL: 23, IS: 26, IT: 27, KW: 30, LI: 21, LT: 20, LU: 20, LV: 21, MA: 28, MC: 27, ME: 22, MK: 19,
  MT: 31, NL: 18, NO: 15, PK: 24, PL: 28, PT: 25, QA: 29, RO: 24, RS: 22, SA: 24, SE: 24, SI: 19,
  SK: 24, SM: 27, TN: 24, TR: 26, UA: 29,
};

export interface IbanResult {
  raw: string;
  country: string;
  formatted: string;
  expectedLength: number | null;
  checksumValid: boolean;
  lengthValid: boolean | null;
  valid: boolean;
}

export function validateIban(input: string): IbanResult {
  if (!input.trim()) throw new Error('Enter an IBAN.');
  if (/[^A-Za-z0-9\s]/.test(input)) throw new Error('An IBAN can contain only letters, digits and spaces.');
  const raw = input.replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(raw)) {
    throw new Error('An IBAN needs a two-letter country code, two check digits and the account part. Example: GB82 WEST 1234 5698 7654 32.');
  }
  const country = raw.slice(0, 2);
  const expected = IBAN_LENGTHS[country] ?? null;
  const numeric = (raw.slice(4) + raw.slice(0, 4)).replace(/[A-Z]/g, (letter) => String(letter.charCodeAt(0) - 55));
  let remainder = 0;
  for (const ch of numeric) remainder = (remainder * 10 + Number(ch)) % 97;
  const checksumValid = remainder === 1;
  const lengthValid = expected === null ? null : raw.length === expected;
  const valid = checksumValid && lengthValid !== false;
  return { raw, country, formatted: raw.replace(/(.{4})/g, '$1 ').trim(), expectedLength: expected, checksumValid, lengthValid, valid };
}

/* --------------------------------- Email ---------------------------------- */

export interface EmailResult { email: string; valid: boolean; checks: StrengthCheck[]; }

export function validateEmail(input: string): EmailResult {
  const email = input.trim();
  if (!email) throw new Error('Enter an email address.');
  const atCount = (email.match(/@/g) ?? []).length;
  const [local = '', domain = ''] = atCount === 1 ? email.split('@') : ['', ''];
  const labels = domain ? domain.split('.') : [];
  const checks: StrengthCheck[] = [
    { label: 'Total length is 254 characters or less', pass: email.length <= 254 },
    { label: 'Has exactly one @ sign', pass: atCount === 1 },
    { label: 'Local part is 1 to 64 characters', pass: local.length >= 1 && local.length <= 64 },
    { label: 'Local part uses only allowed characters', pass: local.length > 0 && /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local) },
    { label: 'Local part does not start or end with a dot', pass: local.length > 0 && !/^\.|\.$/.test(local) },
    { label: 'Local part has no two dots in a row', pass: !local.includes('..') },
    { label: 'Domain is 253 characters or less', pass: domain.length > 0 && domain.length <= 253 },
    { label: 'Domain has at least one dot and no empty labels', pass: labels.length >= 2 && labels.every((label) => label.length > 0) },
    { label: 'Each domain label is 63 characters or less', pass: labels.length > 0 && labels.every((label) => label.length <= 63) },
    { label: 'Domain labels use letters, digits and inner hyphens only', pass: labels.length > 0 && labels.every((label) => /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/.test(label)) },
    { label: 'Domain extension has at least two letters', pass: /\.[A-Za-z]{2,}$/.test(domain) },
  ];
  return { email, valid: checks.every((item) => item.pass), checks };
}
