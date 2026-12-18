/**
 * Pure validation and formatting helpers for existing NOVA tools.
 * Each helper returns null or an error field on bad input instead of throwing.
 * Unit tested in scripts/test-existing-tools.ts.
 */

/* ---------------------------------- Colour --------------------------------- */

const HEX_COLOR = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Accept #abc, abc, #aabbcc or aabbcc and return lower-case #rrggbb. */
export function normalizeHexColor(input: string): string | null {
  const match = HEX_COLOR.exec(input.trim());
  if (!match) return null;
  let hex = match[1].toLowerCase();
  if (hex.length === 3) hex = hex.split('').map((ch) => ch + ch).join('');
  return `#${hex}`;
}

function channelToLinear(value: number): number {
  const channel = value / 255;
  return channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(hexInput: string): number | null {
  const hex = normalizeHexColor(hexInput);
  if (!hex) return null;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return 0.2126 * channelToLinear(r) + 0.7152 * channelToLinear(g) + 0.0722 * channelToLinear(b);
}

/** WCAG 2.1 contrast ratio, or null when either colour is not a valid HEX value. */
export function contrastRatio(foreground: string, background: string): number | null {
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  if (a === null || b === null) return null;
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

/* ---------------------------------- Markup --------------------------------- */

export function escapeHtmlAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildRobotsTxt(agent: string, disallow: string, sitemap: string): string {
  const lines = [`User-agent: ${agent.trim() || '*'}`];
  const paths = disallow.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (paths.length) {
    for (const path of paths) lines.push(`Disallow: ${path.startsWith('/') ? path : `/${path}`}`);
  } else {
    lines.push('Disallow:');
  }
  const site = sitemap.trim();
  if (site) {
    lines.push('', `Sitemap: ${site}`);
  }
  return `${lines.join('\n')}\n`;
}

/* ----------------------------------- Dates --------------------------------- */

/** Parse a YYYY-MM-DD value as local midnight. Reject impossible dates. */
export function parseIsoDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date;
}

export interface AgeResult {
  years: number;
  months: number;
  days: number;
  totalDays: number;
  totalHours: number;
  totalMinutes: number;
  daysUntilBirthday: number;
  dayOfWeek: string;
}

export function calculateAge(dobValue: string, asOfValue: string): AgeResult | null {
  const birth = parseIsoDate(dobValue);
  const target = parseIsoDate(asOfValue);
  if (!birth || !target || target < birth) return null;

  let years = target.getFullYear() - birth.getFullYear();
  let months = target.getMonth() - birth.getMonth();
  let days = target.getDate() - birth.getDate();
  if (days < 0) {
    months -= 1;
    const prevMonth = new Date(target.getFullYear(), target.getMonth(), 0);
    days += prevMonth.getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const dayMs = 24 * 60 * 60 * 1000;
  const totalDays = Math.round((target.getTime() - birth.getTime()) / dayMs);
  const totalHours = totalDays * 24;
  const totalMinutes = totalHours * 60;

  const nextBirthday = new Date(target.getFullYear(), birth.getMonth(), birth.getDate());
  if (nextBirthday < target) nextBirthday.setFullYear(target.getFullYear() + 1);
  const daysUntilBirthday = Math.round((nextBirthday.getTime() - target.getTime()) / dayMs);

  return {
    years,
    months,
    days,
    totalDays,
    totalHours,
    totalMinutes,
    daysUntilBirthday,
    dayOfWeek: birth.toLocaleDateString('en-US', { weekday: 'long' }),
  };
}

export interface DateDifference {
  totalDays: number;
  weeks: number;
  remainingDays: number;
  businessDays: number;
  weekendDays: number;
  isSame: boolean;
}

export function calculateDateDifference(startValue: string, endValue: string): DateDifference | null {
  const first = parseIsoDate(startValue);
  const second = parseIsoDate(endValue);
  if (!first || !second) return null;
  const [early, late] = first <= second ? [first, second] : [second, first];
  const totalDays = Math.round((late.getTime() - early.getTime()) / (24 * 60 * 60 * 1000));
  const weeks = Math.floor(totalDays / 7);
  const remainingDays = totalDays % 7;

  let businessDays = 0;
  const cursor = new Date(early.getFullYear(), early.getMonth(), early.getDate());
  while (cursor < late) {
    const weekday = cursor.getDay();
    if (weekday !== 0 && weekday !== 6) businessDays += 1;
    cursor.setDate(cursor.getDate() + 1);
  }

  return {
    totalDays,
    weeks,
    remainingDays,
    businessDays,
    weekendDays: totalDays - businessDays,
    isSame: totalDays === 0,
  };
}

/* --------------------------------- Timestamps ------------------------------ */

export interface EpochParts {
  date: Date;
  seconds: number;
  milliseconds: number;
  unit: 'seconds' | 'milliseconds';
}

export function parseEpochInput(raw: string): EpochParts | { error: string } {
  const value = raw.trim();
  if (!value) return { error: 'Enter a Unix timestamp in seconds or milliseconds.' };
  if (!/^-?\d+$/.test(value)) return { error: 'Use a whole number, for example 1767225600.' };
  const number = Number(value);
  if (!Number.isSafeInteger(number)) return { error: 'This timestamp is too large to convert safely.' };
  const unit: EpochParts['unit'] = Math.abs(number) >= 1e12 ? 'milliseconds' : 'seconds';
  const milliseconds = unit === 'milliseconds' ? number : number * 1000;
  if (Math.abs(milliseconds) > 8.64e15) return { error: 'This timestamp is outside the range of valid dates.' };
  const date = new Date(milliseconds);
  if (Number.isNaN(date.getTime())) return { error: 'This timestamp is outside the range of valid dates.' };
  return { date, seconds: Math.floor(milliseconds / 1000), milliseconds, unit };
}

/* ---------------------------------- Roman ---------------------------------- */

const ROMAN_TABLE: [number, string][] = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'],
  [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
  [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
];

export function toRoman(value: number): string | null {
  if (!Number.isInteger(value) || value < 1 || value > 3999) return null;
  let remaining = value;
  let result = '';
  for (const [amount, numeral] of ROMAN_TABLE) {
    while (remaining >= amount) {
      result += numeral;
      remaining -= amount;
    }
  }
  return result;
}

export function fromRoman(input: string): { value: number | null; error: string | null } {
  const value = input.trim().toUpperCase();
  if (!value) return { value: null, error: null };
  if (!/^[IVXLCDM]+$/.test(value)) {
    return { value: null, error: 'Use Roman numeral letters only: I, V, X, L, C, D and M.' };
  }
  const map: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let total = 0;
  for (let index = 0; index < value.length; index += 1) {
    const current = map[value[index]];
    const next = map[value[index + 1]] ?? 0;
    total += current < next ? -current : current;
  }
  if (total < 1 || total > 3999) {
    return { value: null, error: 'Roman numerals must be between 1 and 3999.' };
  }
  if (toRoman(total) !== value) {
    return { value: null, error: `${value} is not a standard Roman numeral. Try ${toRoman(total)}.` };
  }
  return { value: total, error: null };
}

export function convertRomanInput(input: string): { text: string; valid: boolean } {
  const value = input.trim().toUpperCase();
  if (!value) return { text: '', valid: true };
  if (/^-?\d+$/.test(value)) {
    const roman = toRoman(Number(value));
    return roman ? { text: roman, valid: true } : { text: 'Enter a whole number from 1 to 3999.', valid: false };
  }
  const result = fromRoman(value);
  if (result.error) return { text: result.error, valid: false };
  return { text: result.value === null ? '' : String(result.value), valid: true };
}

/* ----------------------------------- BMI ----------------------------------- */

export interface BmiResult {
  valid: boolean;
  bmi: number;
  score: string;
  category: string;
  color: string;
  badgeColor: string;
}

export function calculateBmi(weight: number, height: number, unit: 'metric' | 'imperial'): BmiResult {
  const invalid: BmiResult = {
    valid: false,
    bmi: 0,
    score: '—',
    category: 'Enter a valid height and weight',
    color: 'text-slate-400',
    badgeColor: 'bg-slate-500/10 border-slate-500/20 text-slate-500 dark:text-slate-300',
  };
  if (!Number.isFinite(weight) || !Number.isFinite(height) || weight <= 0 || height <= 0) return invalid;
  const bmi = unit === 'metric'
    ? weight / ((height / 100) ** 2)
    : (weight / (height * height)) * 703;
  if (!Number.isFinite(bmi) || bmi <= 0) return invalid;

  let category = 'Normal Weight';
  let color = 'text-emerald-500';
  let badgeColor = 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400';
  if (bmi < 18.5) {
    category = 'Underweight';
    color = 'text-sky-400';
    badgeColor = 'bg-sky-500/10 border-sky-500/20 text-sky-400';
  } else if (bmi >= 25 && bmi < 30) {
    category = 'Overweight';
    color = 'text-amber-400';
    badgeColor = 'bg-amber-500/10 border-amber-500/20 text-amber-400';
  } else if (bmi >= 30) {
    category = 'Obese';
    color = 'text-rose-400';
    badgeColor = 'bg-rose-500/10 border-rose-500/20 text-rose-400';
  }
  return { valid: true, bmi: Number(bmi.toFixed(1)), score: bmi.toFixed(1), category, color, badgeColor };
}

/* ------------------------------- User agent -------------------------------- */

export interface UserAgentInfo {
  browser: string;
  browserVersion: string;
  operatingSystem: string;
  deviceType: string;
  engine: string;
  raw: string;
}

export function parseUserAgent(userAgent: string): UserAgentInfo {
  const raw = userAgent.trim();
  let browser = 'Unknown browser';
  let browserVersion = '';
  const pick = (name: string, pattern: RegExp) => {
    if (browser !== 'Unknown browser') return;
    const match = pattern.exec(raw);
    if (match) {
      browser = name;
      browserVersion = match[1] ?? '';
    }
  };
  pick('Microsoft Edge', /Edg(?:e|A|iOS)?\/([\d.]+)/);
  pick('Opera', /(?:OPR|Opera)\/([\d.]+)/);
  pick('Firefox', /(?:Firefox|FxiOS)\/([\d.]+)/);
  pick('Chrome', /(?:Chrome|CriOS)\/([\d.]+)/);
  pick('Safari', /Version\/([\d.]+).*Safari/);
  pick('Internet Explorer', /(?:MSIE |rv:)([\d.]+)/);

  let operatingSystem = 'Unknown platform';
  if (/Windows NT 10/.test(raw)) operatingSystem = 'Windows 10 or 11';
  else if (/Windows NT 6\.3/.test(raw)) operatingSystem = 'Windows 8.1';
  else if (/Windows NT 6\.1/.test(raw)) operatingSystem = 'Windows 7';
  else if (/Windows/.test(raw)) operatingSystem = 'Windows';
  else if (/Android/.test(raw)) operatingSystem = 'Android';
  else if (/iPhone|iPad|iPod/.test(raw)) operatingSystem = 'iOS';
  else if (/CrOS/.test(raw)) operatingSystem = 'ChromeOS';
  else if (/Mac OS X/.test(raw)) operatingSystem = 'macOS';
  else if (/Linux/.test(raw)) operatingSystem = 'Linux';

  let deviceType = 'Desktop';
  if (/iPad|Tablet/.test(raw)) deviceType = 'Tablet';
  else if (/Mobi|iPhone|Android/.test(raw)) deviceType = 'Mobile';
  else if (/bot|crawler|spider/i.test(raw)) deviceType = 'Bot';

  let engine = 'Unknown engine';
  if (/AppleWebKit/.test(raw)) engine = /Chrome|Chromium|Edg|OPR/.test(raw) ? 'Blink' : 'WebKit';
  else if (/Gecko\//.test(raw) && !/like Gecko/.test(raw)) engine = 'Gecko';
  else if (/Trident/.test(raw)) engine = 'Trident';
  else if (/Gecko/.test(raw)) engine = 'Gecko';

  return { browser, browserVersion, operatingSystem, deviceType, engine, raw };
}
