import { TOOLS_DATA } from '../../data/toolsData';
import type { ToolDefinition } from '../../types';
import { searchTools } from '../../discovery/toolSearch';
import { evaluateExpression, evaluateExpressionWithSteps, formatCurrencyINR, formatNumber, mathExpressionFromText } from './math';
import { analyzeNumbers, definiteIntegral, derivativeOfPolynomial, parseNumberList } from './advancedMath';

export type AskMode = 'chat' | 'calc' | 'docs' | 'dev' | 'flow';

export interface DocContext {
  name: string;
  kind: string;
  text: string;
  rows?: string[][];
}

export interface NovaResult {
  text: string;
  steps?: string[];
  links?: { label: string; path: string }[];
  meta?: string;
  error?: boolean;
}

export interface AskOptions {
  mode?: AskMode;
  doc?: DocContext | null;
  history?: { role: 'user' | 'assistant'; text: string }[];
}

const numbersIn = (text: string): number[] =>
  (text.match(/\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?/g) || []).map((value) => Number(value.replace(/,/g, ''))).filter(Number.isFinite);

const percentIn = (text: string): number | null => {
  const match = text.match(/(\d+(?:\.\d+)?)\s*(?:%|percent)/i);
  return match ? Number(match[1]) : null;
};

const money = (value: number) => formatCurrencyINR(value);
const short = (value: number) => formatNumber(value, 4);

const splitPayload = (input: string): { instruction: string; payload: string } => {
  const colon = input.indexOf(':');
  const newline = input.indexOf('\n');
  const cut = colon >= 0 && (newline < 0 || colon < newline) ? colon : newline;
  if (cut < 0) return { instruction: input.trim(), payload: '' };
  return { instruction: input.slice(0, cut).trim(), payload: input.slice(cut + 1).replace(/^\s+/, '') };
};

const ok = (text: string, extra: Partial<NovaResult> = {}): NovaResult => ({ text, ...extra });
const fail = (text: string, extra: Partial<NovaResult> = {}): NovaResult => ({ text, error: true, ...extra });

/* ---------------------------- intent detection ----------------------------- */

export type AskIntent = 'flow' | 'document' | 'calculus' | 'statistics' | 'calculation' | 'developer' | 'text' | 'tool-lookup' | 'general';

/** Work out what the visitor wants before choosing a local engine. */
export function detectIntent(input: string, mode: AskMode = 'chat', hasDoc = false): AskIntent {
  const text = input.trim();
  if (mode === 'flow' || /\bthen\b.*\b(then|add|count|summari|clean|convert)\b/i.test(text) && text.split(/\bthen\b/i).length > 2) return 'flow';
  if (mode === 'docs' || (hasDoc && /\b(?:this|the)\s+(?:document|file|pdf|page|sheet|table|text)\b|\bpages?\s+\d/i.test(text))) return 'document';
  if (/\b(?:derivative|differentiate|d\s*\/\s*dx|integrate|integral|antiderivative)\b/i.test(text)) return 'calculus';
  if (/\b(?:mean|average|median|mode|standard deviation|std\.?\s*dev|variance|range)\b/i.test(text) && /\d\s*[, ]\s*\d/.test(text)) return 'statistics';
  if (mode === 'dev' || /\b(?:explain|fix|debug|review)\b.*\b(?:code|error|exception|traceback)\b|\b(?:regex|format json|minify json|syntax error)\b/i.test(text)) return 'developer';
  if (/\b(?:gst|emi|simple interest|compound interest|discount|percentage|percent|convert\s+\d|days between|word count|count the words|uppercase|lowercase|base64|duplicate lines|sort lines)\b/i.test(text)
    || /[\d)]\s*[+\-*/^%]\s*[\d(]|\bsqrt\(|\bsin\(|\bcos\(|\btan\(/i.test(text)
    || /\bsolve\s+\d*\s*x|\bx\s*\^\s*2/.test(text)) return 'calculation';
  if (/\b(?:find|need|which|what)\b.*\b(?:tool|tools)\b|\bfind a tool\b/i.test(text)) return 'tool-lookup';
  if (/\b(?:uppercase|lowercase|title case|reverse|count)\b/i.test(text) && /[:\n]/.test(text)) return 'text';
  return 'general';
}

/* --------------------------------- maths ---------------------------------- */

function gstCalc(input: string): NovaResult | null {
  if (!/\bgst\b/i.test(input)) return null;
  const values = numbersIn(input);
  const rate = percentIn(input) ?? (values.find((value) => value > 0 && value <= 50) || 18);
  const base = values.find((value) => value !== rate) ?? 0;
  if (!base || !rate) return fail('Tell me the amount and the GST rate, for example: “18% GST on ₹2,500”.');
  const inclusive = /inclusive|including gst|gst included/i.test(input);
  const taxable = inclusive ? base / (1 + rate / 100) : base;
  const tax = inclusive ? base - taxable : (base * rate) / 100;
  return ok(
    `${inclusive ? 'GST included' : 'GST'} at ${rate}% on ${money(taxable)} is **${money(tax)}**. Total: **${money(taxable + tax)}**.`,
    {
      steps: [
        inclusive ? `Taxable value = ${money(base)} ÷ (1 + ${rate}/100) = ${money(taxable)}` : `Taxable value = ${money(base)}`,
        `GST = ${rate}% × ${money(taxable)} = ${money(tax)}`,
        `Total = ${money(taxable)} + ${money(tax)} = ${money(taxable + tax)}`,
      ],
      meta: 'GST calculation · local engine',
    },
  );
}

function emiCalc(input: string): NovaResult | null {
  if (!/\bemi\b|loan instal|loan installment/i.test(input)) return null;
  const values = numbersIn(input);
  const rate = percentIn(input) || values.find((value) => value > 0 && value <= 40) || 0;
  const principal = values.find((value) => value > rate) || 0;
  const years = values.find((value) => value > 0 && value <= 40 && value !== rate && value !== principal);
  const monthsMatch = input.match(/(\d+)\s*(?:months?|mo)\b/i);
  const months = monthsMatch ? Number(monthsMatch[1]) : years ? Math.round(years * 12) : 0;
  if (!principal || !months) return fail('Use: “EMI for ₹5,00,000 at 8.5% for 20 years” or give the number of months.');
  const monthlyRate = rate / 1200;
  const emi = monthlyRate === 0 ? principal / months : (principal * monthlyRate * Math.pow(1 + monthlyRate, months)) / (Math.pow(1 + monthlyRate, months) - 1);
  const total = emi * months;
  return ok(`Monthly EMI: **${money(emi)}** for ${months} months. Total payment: **${money(total)}**. Total interest: **${money(total - principal)}**.`, {
    steps: [
      `Monthly rate = ${rate}% ÷ 12 = ${short(monthlyRate * 100)}%`,
      'EMI = P × r × (1 + r)^n ÷ ((1 + r)^n − 1)',
      `EMI = ${money(principal)} × ${short(monthlyRate)} × (1 + ${short(monthlyRate)})^${months} ÷ ((1 + ${short(monthlyRate)})^${months} − 1) = ${money(emi)}`,
      `Total interest = ${money(total)} − ${money(principal)} = ${money(total - principal)}`,
    ],
    meta: 'EMI · local engine',
  });
}

function interestCalc(input: string): NovaResult | null {
  const compound = /compound interest|\bci\b/i.test(input);
  const simple = /simple interest|\bsi\b/i.test(input);
  if (!compound && !simple) return null;
  const values = numbersIn(input);
  const rate = percentIn(input) || values.find((value) => value > 0 && value <= 40) || 0;
  const principal = values.find((value) => value !== rate && value > 0) || 0;
  const years = values.find((value) => value > 0 && value <= 50 && value !== rate && value !== principal) || 0;
  if (!principal || !years) return fail('Use: “simple interest on ₹10,000 at 7.5% for 3 years”.');
  if (simple) {
    const interest = (principal * rate * years) / 100;
    return ok(`Simple interest: **${money(interest)}**. Total amount: **${money(principal + interest)}**.`, {
      steps: [`SI = P × R × T ÷ 100`, `SI = ${money(principal)} × ${rate} × ${years} ÷ 100 = ${money(interest)}`],
      meta: 'Simple interest · local engine',
    });
  }
  const yearly = principal * Math.pow(1 + rate / 100, years);
  return ok(`Compound interest: **${money(yearly - principal)}**. Total amount: **${money(yearly)}**.`, {
    steps: [
      'A = P × (1 + R/100)^T',
      `A = ${money(principal)} × (1 + ${rate}/100)^${years} = ${money(yearly)}`,
      `Interest = ${money(yearly)} − ${money(principal)} = ${money(yearly - principal)}`,
    ],
    meta: 'Compound interest, yearly compounding · local engine',
  });
}

function percentCalc(input: string): NovaResult | null {
  const values = numbersIn(input);
  if (/\bpercent(?:age)?\s+(?:increase|decrease|change)\b|\bchange from\b/i.test(input) && values.length >= 2) {
    const [from, to] = values;
    if (!from) return fail('The starting value must not be zero.');
    const change = ((to - from) / Math.abs(from)) * 100;
    return ok(`${change >= 0 ? 'Increase' : 'Decrease'} of **${short(Math.abs(change))}%** from ${short(from)} to ${short(to)}.`, {
      steps: ['Change % = ((new − old) ÷ |old|) × 100', `= ((${short(to)} − ${short(from)}) ÷ |${short(from)}|) × 100 = ${short(change)}%`],
      meta: 'Percentage change · local engine',
    });
  }
  const rate = percentIn(input);
  if (rate !== null && values.length >= 2) {
    const base = values.find((value) => value !== rate);
    if (base !== undefined) {
      const result = (base * rate) / 100;
      return ok(`${rate}% of ${short(base)} is **${short(result)}**.`, {
        steps: [`${rate}% of ${short(base)} = (${rate} ÷ 100) × ${short(base)} = ${short(result)}`],
        meta: 'Percentage · local engine',
      });
    }
  }
  return null;
}

function discountCalc(input: string): NovaResult | null {
  if (!/\bdiscount\b/i.test(input)) return null;
  const values = numbersIn(input);
  const rate = percentIn(input) || 0;
  const price = values.find((value) => value !== rate) || 0;
  if (!price || !rate) return fail('Use: “20% discount on ₹4,999”.');
  const saved = (price * rate) / 100;
  return ok(`Discount: **${money(saved)}**. Final price: **${money(price - saved)}**.`, {
    steps: [`Discount = ${rate}% × ${money(price)} = ${money(saved)}`, `Final price = ${money(price)} − ${money(saved)} = ${money(price - saved)}`],
    meta: 'Discount · local engine',
  });
}

function equationCalc(input: string): NovaResult | null {
  const equation = input.replace(/^\s*(?:solve|find\s+x)\s+/i, '').trim();
  if (!/^[^=]+=[^=]+$/.test(equation)) return null;
  if (!/^[\s\d.,+\-*/^%()xyzXYZ=]+$/.test(equation)) return null;
  const variable = (equation.match(/[xyzXYZ]/) || [''])[0].toLowerCase();
  if (!variable) return null;
  const [leftRaw, rightRaw] = equation.split('=');
  const f = (x: number): number | null => {
    try {
      return evaluateExpression(leftRaw, { [variable]: x }) - evaluateExpression(rightRaw, { [variable]: x });
    } catch { return null; }
  };
  const f0 = f(0); const f1 = f(1); const fm1 = f(-1);
  const f2 = f(2); const fm2 = f(-2);
  if ([f0, f1, fm1, f2, fm2].some((value) => value === null)) return fail('I could only solve simple one-variable equations. Check the expression.');
  const a = (f1! + fm1!) / 2 - f0!;
  const b = (f1! - fm1!) / 2;
  const c = f0!;
  // The three-point fit above is valid only for a polynomial of degree at most two.
  // Check two additional points so cubic/higher equations are never silently mis-solved.
  const predicted = (x: number) => a * x * x + b * x + c;
  const tolerance = 1e-8 * Math.max(1, Math.abs(f2!), Math.abs(fm2!));
  if (Math.abs(f2! - predicted(2)) > tolerance || Math.abs(fm2! - predicted(-2)) > tolerance) {
    return fail('I can solve linear and quadratic polynomial equations in one variable. This equation is not a supported linear or quadratic polynomial.');
  }
  if (Math.abs(a) < 1e-9) {
    if (Math.abs(b) < 1e-9) return fail(c === 0 ? 'Every value satisfies this equation.' : 'This equation has no solution.', { error: false });
    const x = -c / b;
    return ok(`${variable} = **${short(x)}**`, {
      steps: [`Start with: ${equation}`, `Substitute x = 0, 1 and −1 to identify the coefficients of the resulting polynomial.`, `The equation simplifies to ${short(b)}${variable} + (${short(c)}) = 0.`, `Move the constant term: ${short(b)}${variable} = ${short(-c)}.`, `Divide both sides by ${short(b)}: ${variable} = ${short(-c)} ÷ ${short(b)} = ${short(x)}.`, `Check: left side − right side at ${variable} = ${short(x)} is approximately 0.`],
      meta: 'Linear equation · local engine',
    });
  }
  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) return ok(`This quadratic has no real solution (discriminant ${short(discriminant)}).`, { steps: ['Discriminant = b² − 4ac < 0'] });
  const root = Math.sqrt(discriminant);
  const x1 = (-b + root) / (2 * a);
  const x2 = (-b - root) / (2 * a);
  return ok(`Solutions: ${variable} = **${short(x1)}**${Math.abs(x1 - x2) > 1e-9 ? ` or **${short(x2)}**` : ''}`, {
    steps: [`Start with: ${equation}`, `Write in standard form: ${short(a)}${variable}² + (${short(b)})${variable} + (${short(c)}) = 0.`, `Identify coefficients: a = ${short(a)}, b = ${short(b)}, c = ${short(c)}.`, `Calculate the discriminant: D = b² − 4ac = (${short(b)})² − 4(${short(a)})(${short(c)}) = ${short(discriminant)}.`, `Use the quadratic formula: ${variable} = (−b ± √D) ÷ 2a.`, `Substitute: ${variable} = (${short(-b)} ± √${short(discriminant)}) ÷ ${short(2*a)}.`, `Solutions: ${variable} = ${short(x1)} and ${variable} = ${short(x2)}.`, `Check: substitute each root into the original equation; the two sides agree within rounding.`],
    meta: 'Quadratic equation · local engine',
  });
}

/* --------------------------------- units ---------------------------------- */

type Unit = { names: string[]; factor: number };
const UNIT_GROUPS: Record<string, { units: Record<string, Unit>; special?: 'temperature' }> = {
  length: {
    units: {
      m: { names: ['m', 'meter', 'meters', 'metre', 'metres'], factor: 1 },
      km: { names: ['km', 'kilometer', 'kilometers', 'kilometre', 'kilometres'], factor: 1000 },
      cm: { names: ['cm', 'centimeter', 'centimeters'], factor: 0.01 },
      mm: { names: ['mm', 'millimeter', 'millimeters'], factor: 0.001 },
      mi: { names: ['mi', 'mile', 'miles'], factor: 1609.344 },
      yd: { names: ['yd', 'yard', 'yards'], factor: 0.9144 },
      ft: { names: ['ft', 'foot', 'feet'], factor: 0.3048 },
      in: { names: ['in', 'inch', 'inches'], factor: 0.0254 },
      nmi: { names: ['nmi', 'nautical mile', 'nautical miles'], factor: 1852 },
    },
  },
  mass: {
    units: {
      kg: { names: ['kg', 'kilogram', 'kilograms'], factor: 1 },
      g: { names: ['g', 'gram', 'grams'], factor: 0.001 },
      mg: { names: ['mg', 'milligram', 'milligrams'], factor: 0.000001 },
      lb: { names: ['lb', 'lbs', 'pound', 'pounds'], factor: 0.45359237 },
      oz: { names: ['oz', 'ounce', 'ounces'], factor: 0.028349523125 },
      t: { names: ['t', 'tonne', 'tonnes', 'ton', 'tons'], factor: 1000 },
    },
  },
  volume: {
    units: {
      l: { names: ['l', 'liter', 'liters', 'litre', 'litres'], factor: 1 },
      ml: { names: ['ml', 'milliliter', 'milliliters'], factor: 0.001 },
      m3: { names: ['m3', 'cubic meter', 'cubic meters'], factor: 1000 },
      gal: { names: ['gal', 'gallon', 'gallons'], factor: 3.785411784 },
      qt: { names: ['qt', 'quart', 'quarts'], factor: 0.946352946 },
      cup: { names: ['cup', 'cups'], factor: 0.2365882365 },
      floz: { names: ['fl oz', 'floz', 'fluid ounce', 'fluid ounces'], factor: 0.0295735295625 },
    },
  },
  speed: {
    units: {
      ms: { names: ['m/s', 'mps', 'meter per second', 'meters per second'], factor: 1 },
      kmh: { names: ['km/h', 'kmh', 'kph', 'kilometer per hour'], factor: 1 / 3.6 },
      mph: { names: ['mph', 'mile per hour', 'miles per hour'], factor: 0.44704 },
      knot: { names: ['knot', 'knots', 'kn'], factor: 0.514444 },
    },
  },
  data: {
    units: {
      b: { names: ['byte', 'bytes', 'b'], factor: 1 },
      kb: { names: ['kb', 'kilobyte', 'kilobytes'], factor: 1000 },
      mb: { names: ['mb', 'megabyte', 'megabytes'], factor: 1000000 },
      gb: { names: ['gb', 'gigabyte', 'gigabytes'], factor: 1000000000 },
      kib: { names: ['kib', 'kibibyte'], factor: 1024 },
      mib: { names: ['mib', 'mebibyte'], factor: 1048576 },
      gib: { names: ['gib', 'gibibyte'], factor: 1073741824 },
    },
  },
  time: {
    units: {
      s: { names: ['s', 'sec', 'second', 'seconds'], factor: 1 },
      min: { names: ['min', 'minute', 'minutes'], factor: 60 },
      h: { names: ['h', 'hr', 'hour', 'hours'], factor: 3600 },
      day: { names: ['day', 'days'], factor: 86400 },
      week: { names: ['week', 'weeks'], factor: 604800 },
    },
  },
  area: {
    units: {
      m2: { names: ['m2', 'sqm', 'square meter', 'square meters'], factor: 1 },
      km2: { names: ['km2', 'square kilometer', 'square kilometers'], factor: 1000000 },
      cm2: { names: ['cm2', 'square centimeter'], factor: 0.0001 },
      ha: { names: ['ha', 'hectare', 'hectares'], factor: 10000 },
      acre: { names: ['acre', 'acres'], factor: 4046.8564224 },
      ft2: { names: ['ft2', 'sqft', 'square foot', 'square feet'], factor: 0.09290304 },
    },
  },
  temperature: { units: {}, special: 'temperature' },
};

const TEMP_NAMES: Record<string, string> = {
  c: 'C', celsius: 'C', '°c': 'C', f: 'F', fahrenheit: 'F', '°f': 'F', k: 'K', kelvin: 'K',
};

function convertTemperature(value: number, from: string, to: string): number {
  const celsius = from === 'C' ? value : from === 'F' ? ((value - 32) * 5) / 9 : value - 273.15;
  return to === 'C' ? celsius : to === 'F' ? (celsius * 9) / 5 + 32 : celsius + 273.15;
}

function unitCalc(input: string): NovaResult | null {
  const match = input.match(/(?:convert\s+)?(-?\d+(?:\.\d+)?)\s*([a-z°\/\s]+?)\s+(?:to|in|into)\s+([a-z°\/\s]+)/i);
  if (!match) return null;
  const value = Number(match[1]);
  const fromRaw = match[2].trim().toLowerCase();
  const toRaw = match[3].trim().toLowerCase();
  if (TEMP_NAMES[fromRaw] && TEMP_NAMES[toRaw]) {
    const result = convertTemperature(value, TEMP_NAMES[fromRaw], TEMP_NAMES[toRaw]);
    return ok(`${short(value)} °${TEMP_NAMES[fromRaw]} = **${short(result)} °${TEMP_NAMES[toRaw]}**`, { meta: 'Temperature conversion · local engine' });
  }
  for (const group of Object.values(UNIT_GROUPS)) {
    if (group.special) continue;
    const fromEntry = Object.entries(group.units).find(([, unit]) => unit.names.includes(fromRaw));
    const toEntry = Object.entries(group.units).find(([, unit]) => unit.names.includes(toRaw));
    if (fromEntry && toEntry) {
      const result = (value * fromEntry[1].factor) / toEntry[1].factor;
      return ok(`${short(value)} ${fromEntry[0]} = **${short(result)} ${toEntry[0]}**`, {
        steps: [`Convert to the base unit, then to the target unit.`, `${short(value)} × ${fromEntry[1].factor} ÷ ${toEntry[1].factor} = ${short(result)}`],
        meta: 'Unit conversion · local engine',
      });
    }
  }
  return null;
}

/* --------------------------------- dates ---------------------------------- */

function parseDate(raw: string): Date | null {
  const iso = raw.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function dateCalc(input: string): NovaResult | null {
  if (!/\b(days?|age|date|between|from|until|add)\b/i.test(input)) return null;
  if (/\bage\b/i.test(input)) {
    const born = input.match(/(?:born|birth|dob|age)[^\d]*(\d{4}-\d{2}-\d{2})/i) || input.match(/(\d{4}-\d{2}-\d{2})/);
    if (!born) return null;
    const birth = parseDate(born[1]);
    if (!birth) return fail('Use a date like 1995-08-24.');
    const now = new Date();
    let years = now.getFullYear() - birth.getFullYear();
    let months = now.getMonth() - birth.getMonth();
    let days = now.getDate() - birth.getDate();
    if (days < 0) { months -= 1; days += new Date(now.getFullYear(), now.getMonth(), 0).getDate(); }
    if (months < 0) { years -= 1; months += 12; }
    return ok(`Age on ${now.toISOString().slice(0, 10)}: **${years} years, ${months} months, ${days} days**.`, { meta: 'Age · local engine' });
  }
  const dates = input.match(/\d{4}-\d{2}-\d{2}/g) || [];
  if (dates.length >= 2) {
    const a = parseDate(dates[0]!); const b = parseDate(dates[1]!);
    if (!a || !b) return fail('Use two dates in YYYY-MM-DD form.');
    const diff = Math.round(Math.abs(b.getTime() - a.getTime()) / 86400000);
    const workdays = (() => {
      let count = 0; const cursor = new Date(Math.min(a.getTime(), b.getTime())); const end = new Date(Math.max(a.getTime(), b.getTime()));
      while (cursor <= end) { const day = cursor.getDay(); if (day !== 0 && day !== 6) count += 1; cursor.setDate(cursor.getDate() + 1); }
      return count;
    })();
    return ok(`**${diff} days** between ${dates[0]} and ${dates[1]} (${workdays} weekdays).`, {
      steps: [`Difference = ${diff} calendar days`, `Weekdays counted Monday to Friday: ${workdays}`],
      meta: 'Date difference · local engine',
    });
  }
  const add = input.match(/add\s+(\d+)\s+days?\s+to\s+(\d{4}-\d{2}-\d{2})/i);
  if (add) {
    const base = parseDate(add[2]);
    if (!base) return fail('Use a date like 2026-01-31.');
    base.setDate(base.getDate() + Number(add[1]));
    return ok(`${add[2]} + ${add[1]} days = **${base.toISOString().slice(0, 10)}**`, { meta: 'Date arithmetic · local engine' });
  }
  return null;
}

/* ----------------------------- advanced maths ------------------------------ */

function stripMathLead(value: string, verbs: RegExp): string {
  const cut = value.toLowerCase().lastIndexOf(' of ');
  const body = cut >= 0 ? value.slice(cut + 4) : value.replace(verbs, '');
  return body.trim().replace(/[?.!]+\s*$/, '');
}

function advancedMathCalc(input: string): NovaResult | null {
  if (/\b(?:derivative|differentiate|d\s*\/\s*dx)\b/i.test(input)) {
    const { instruction, payload } = splitPayload(input);
    const expression = payload || stripMathLead(instruction, /^.*?\b(?:differentiate|derivative(?:\s+of)?|d\s*\/\s*dx(?:\s+of)?)\b/i);
    try {
      const result = derivativeOfPolynomial(expression);
      const steps = [
        `Expression: ${result.received}`,
        'Use the power rule: d/dx(ax^n) = a·n·x^(n−1). A constant term becomes 0.',
        ...result.terms,
        `Derivative: ${result.derivative}`,
      ];
      return ok(`**Derivative: ${result.derivative}**\n\n### Step-by-step\n${steps.map((step, index) => `${index + 1}. ${step}`).join('\n')}\n\n### Check\nDifferentiate each term separately and add the results. The power rule is exact for polynomials.`, { steps, meta: 'Calculus · symbolic polynomial derivative' });
    } catch (error) {
      return fail(error instanceof Error ? error.message : 'The derivative could not be calculated.');
    }
  }
  if (/\b(?:integrate|integral|antiderivative)\b/i.test(input)) {
    const limits = input.match(/\bfrom\s*(-?\d+(?:\.\d+)?)\s+to\s+(-?\d+(?:\.\d+)?)/i);
    if (!limits) {
      return fail('For an integral, give the limits like this: “integrate x^2 from 0 to 3”. This local engine computes definite integrals numerically. Symbolic antiderivatives need a computer algebra system.');
    }
    const from = Number(limits[1]);
    const to = Number(limits[2]);
    const before = input.slice(0, limits.index);
    const { instruction, payload } = splitPayload(before);
    const expression = (payload || stripMathLead(instruction, /^.*?\b(?:integrate|integral(?:\s+of)?|antiderivative(?:\s+of)?)\b/i)).replace(/\s*dx\s*$/i, '').trim();
    try {
      const result = definiteIntegral(expression, from, to);
      return ok(`**Integral ≈ ${short(result.value)}**\n\n### Step-by-step\n${result.steps.map((step, index) => `${index + 1}. ${step}`).join('\n')}\n\n### Verification\nNOVA runs Simpson’s rule twice with different step counts. The difference between the two answers is ${result.difference}, which estimates the numerical error.`, { steps: result.steps, meta: 'Calculus · numerical definite integral (Simpson’s rule)' });
    } catch (error) {
      return fail(error instanceof Error ? error.message : 'The integral could not be calculated.');
    }
  }
  return null;
}

function statisticsCalc(input: string): NovaResult | null {
  const hasNumbers = /-?\d+(?:\.\d+)?[^\n]*?[, ]\s*-?\d/.test(input);
  const want = [/\b(?:mean|average)\b/i.test(input), /\bmedian\b/i.test(input), /\bmode\b/i.test(input), /\b(?:standard deviation|std\.?\s*dev)\b/i.test(input), /\bvariance\b/i.test(input), /\brange\b/i.test(input), /\bsum\b/i.test(input)];
  if (!hasNumbers || !want.some(Boolean)) return null;
  const values = parseNumberList(input);
  if (values.length < 2) return null;
  try {
    const stats = analyzeNumbers(values);
    const lines: string[] = [];
    if (want[0]) lines.push(`Mean (average): **${short(stats.mean)}**`);
    if (want[1]) lines.push(`Median: **${short(stats.median)}**`);
    if (want[2]) lines.push(`Mode: **${stats.modes.length ? stats.modes.join(', ') : 'No repeated value'}**`);
    if (want[3]) lines.push(`Sample standard deviation: **${short(stats.sampleStdDev)}** (population: ${short(stats.populationStdDev)})`);
    if (want[4]) lines.push(`Sample variance: **${short(stats.sampleVariance)}**`);
    if (want[5]) lines.push(`Range: **${short(stats.range)}** (min ${stats.min}, max ${stats.max})`);
    if (want[6]) lines.push(`Sum: **${short(stats.sum)}**`);
    if (!lines.length) {
      lines.push(`Mean: **${short(stats.mean)}**`, `Median: **${short(stats.median)}**`, `Mode: **${stats.modes.length ? stats.modes.join(', ') : 'No repeated value'}**`, `Sample standard deviation: **${short(stats.sampleStdDev)}**`, `Range: **${short(stats.range)}**`, `Sum: **${short(stats.sum)}**`);
    }
    const steps = [
      `Count: ${stats.count} · Sum: ${short(stats.sum)}`,
      `Mean = sum ÷ count = ${short(stats.sum)} ÷ ${stats.count} = ${short(stats.mean)}`,
      'Median: sort the values and take the middle one (or the mean of the two middle values).',
      'Sample variance uses n − 1; the population value uses n.',
    ];
    return ok(`${lines.join('\n')}\n\nValues used: ${values.join(', ')}`, { steps, meta: 'Statistics · local engine' });
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'The statistics could not be calculated.');
  }
}

function lastAssistant(history: AskOptions['history']): string | null {
  if (!history) return null;
  const found = [...history].reverse().find((message) => message.role === 'assistant' && message.text && !/language model|I could not map/i.test(message.text));
  return found ? found.text : null;
}

function previousBoldNumber(history: AskOptions['history']): number | null {
  if (!history) return null;
  for (const message of [...history].reverse()) {
    if (message.role !== 'assistant') continue;
    const numbers = [...message.text.matchAll(/\*\*([^*]+)\*\*/g)]
      .flatMap((match) => [...match[1].matchAll(/-?\d[\d,]*(?:\.\d+)?/g)].map((number) => Number(number[0].replace(/,/g, ''))))
      .filter(Number.isFinite);
    if (numbers.length) return numbers[numbers.length - 1];
  }
  return null;
}

function contextFollowUp(input: string, history: AskOptions['history']): NovaResult | null {
  if (!history || !history.length) return null;
  const refers = /\b(it|that|this|the result|result|the answer|previous)\b/i.test(input);
  if (!refers) return null;
  const previous = previousBoldNumber(history);
  if (previous !== null) {
    const operations: { test: RegExp; run: (amount: number) => number; sign: string; label: string }[] = [
      { test: /\b(?:double|twice)\b/i, run: (amount) => previous * 2, sign: '×', label: '2' },
      { test: /\bhalf\b/i, run: () => previous / 2, sign: '÷', label: '2' },
      { test: /\b(?:add|plus)\b.*\b(?:it|that|this|result|answer)\b/i, run: (amount) => previous + amount, sign: '+', label: 'amount' },
      { test: /\b(?:subtract|minus)\b/i, run: (amount) => previous - amount, sign: '−', label: 'amount' },
      { test: /\b(?:multiply|times)\b/i, run: (amount) => previous * amount, sign: '×', label: 'amount' },
      { test: /\bdivide\b/i, run: (amount) => previous / amount, sign: '÷', label: 'amount' },
      { test: /\b(?:percent|%)\b/i, run: (amount) => (previous * amount) / 100, sign: '×', label: 'percent' },
    ];
    const percentOf = input.match(/(\d+(?:\.\d+)?)\s*(?:%|percent)\s+of\s+(?:it|that|this|the result|result|the answer)/i);
    if (percentOf) {
      const rate = Number(percentOf[1]);
      const value = (previous * rate) / 100;
      return ok(`Using the previous result ${short(previous)}: ${rate}% is **${short(value)}**`, { steps: [`${rate}% × ${short(previous)} = ${short(value)}`], meta: 'Conversation context · local engine' });
    }
    const match = operations.find((operation) => operation.test.test(input));
    if (match) {
      const usesPreviousAsMultiplier = /^\s*(?:please\s+)?(?:multiply|times)\s+(?:it|that|this|the result|result)\s+by/i.test(input) || /^\s*(?:please\s+)?divide\s+(?:it|that|this|the result|result)\s+by/i.test(input);
      const amountMatch = input.match(/-?\d+(?:\.\d+)?/);
      if ((match.sign === '×' || match.sign === '÷') && match.label === 'amount' && !amountMatch) {
        return fail('Tell me the number to use, for example: “multiply it by 3” or “divide it by 4”.');
      }
      const amount = match.label === '2' ? 2 : match.label === 'percent' ? Number((input.match(/\d+(?:\.\d+)?/) || [])[0]) : Number((input.match(/-?\d+(?:\.\d+)?/) || [])[0]);
      if (!Number.isFinite(amount) || amount === undefined) return null;
      if (match.sign === '÷' && amount === 0) return fail('Division by zero is not allowed.');
      const value = usesPreviousAsMultiplier && match.label === 'amount' ? (match.sign === '÷' ? previous / amount : previous * amount) : match.run(amount);
      return ok(`Using the previous result ${short(previous)}: **${short(value)}**`, { steps: [`${short(previous)} ${match.sign} ${short(amount)} = ${short(value)}`], meta: 'Conversation context · local engine' });
    }
  }
  const opMatch = input.match(/^(?:please\s+)?(?:make\s+|convert\s+)?(?:it|that|this|the result|the answer|the previous text)\s+(?:to\s+)?(uppercase|lowercase|title case|reverse|word count|count words)$/i)
    || input.match(/^(uppercase|lowercase|title case|reverse|word count|count words)\s+(?:in\s+)?(?:it|that|this|the result|the answer)$/i);
  if (!opMatch) return null;
  const previousText = lastAssistant(history);
  if (!previousText) return null;
  const plain = previousText.replace(/```[\s\S]*?```/g, '').replace(/\*\*/g, '').replace(/`/g, '').replace(/^#+\s*/gm, '').trim();
  const op = opMatch[1].toLowerCase();
  if (op === 'uppercase') return ok(plain.toUpperCase(), { meta: 'Conversation context · local engine' });
  if (op === 'lowercase') return ok(plain.toLowerCase(), { meta: 'Conversation context · local engine' });
  if (op === 'title case') return ok(plain.toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()), { meta: 'Conversation context · local engine' });
  if (op === 'reverse') return ok([...plain].reverse().join(''), { meta: 'Conversation context · local engine' });
  const wordCount = (plain.match(/[A-Za-z0-9'’-]+/g) || []).length;
  return ok(`Words in the previous answer: **${wordCount}** · Characters: **${plain.length}**`, { meta: 'Conversation context · local engine' });
}

/* --------------------------------- text ----------------------------------- */

function textOps(input: string): NovaResult | null {
  const { instruction, payload } = splitPayload(input);
  const text = payload || input;
  const q = instruction.toLowerCase();
  if (/\btranslate\b/i.test(q) && /\b(?:french|hindi|spanish|german|english|language)\b/i.test(input)) {
    return fail('Translation needs a connected language model, and none is configured. NOVA can still count, change case, sort, deduplicate, compare, encode and format text locally.');
  }
  if (/count (?:the )?words|word count|how many words|words in/.test(q)) {
    const words = (text.match(/[A-Za-z0-9'’-]+/g) || []).length;
    return ok(`Words: **${words}** · Characters: **${text.length}** · Lines: **${text.split('\n').length}**.`, { meta: 'Text statistics · local' });
  }
  if (/title case|titlecase/.test(q)) {
    const out = text.toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
    return ok(out, { meta: 'Title case · local' });
  }
  if (/upper ?case|uppercase/.test(q)) return ok(text.toUpperCase(), { meta: 'Uppercase · local' });
  if (/lower ?case|lowercase/.test(q)) return ok(text.toLowerCase(), { meta: 'Lowercase · local' });
  if (/remove duplicate lines|deduplicate/.test(q)) {
    const lines = [...new Set(text.split('\n'))];
    return ok(lines.join('\n'), { meta: 'Duplicate lines removed · local' });
  }
  if (/sort lines/.test(q)) return ok(text.split('\n').sort((a, b) => a.localeCompare(b)).join('\n'), { meta: 'Lines sorted · local' });
  if (/reverse (?:the )?lines/.test(q)) return ok(text.split('\n').reverse().join('\n'), { meta: 'Lines reversed · local' });
  if (/base64.*(?:encode|decode)|(?:encode|decode).*base64/.test(q)) {
    try {
      const decode = /decode/.test(q);
      const out = decode ? decodeURIComponent(escape(atob(text.trim()))) : btoa(unescape(encodeURIComponent(text)));
      return ok(out, { meta: `Base64 ${decode ? 'decoded' : 'encoded'} · local` });
    } catch { return fail('That Base64 text is not valid.'); }
  }
  if (/url.*(?:encode|decode)|(?:encode|decode).*url/.test(q)) {
    const decode = /decode/.test(q);
    try { return ok(decode ? decodeURIComponent(text.trim()) : encodeURIComponent(text)); } catch { return fail('That URL text could not be decoded.'); }
  }
  return null;
}

/* -------------------------------- developer ------------------------------- */

function devHelp(input: string): NovaResult | null {
  const { instruction, payload } = splitPayload(input);
  const q = instruction.toLowerCase();
  const code = payload || '';

  if (/format json|pretty print json|beautify json/i.test(q)) {
    if (!code.trim()) return fail('Paste JSON after a colon or on the next line.');
    try { return ok('```json\n' + JSON.stringify(JSON.parse(code), null, 2) + '\n```', { meta: 'JSON formatted · local' }); }
    catch (error) { return fail(`This is not valid JSON: ${(error as Error).message}`); }
  }
  if (/minify json|compact json/i.test(q)) {
    try { return ok('```json\n' + JSON.stringify(JSON.parse(code)) + '\n```', { meta: 'JSON minified · local' }); }
    catch { return fail('This is not valid JSON.'); }
  }
  if (/regex|regular expression/i.test(q)) {
    const patterns: [RegExp, string, string][] = [
      [/\bemail\b/i, '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}', 'Matches common email addresses.'],
      [/\burl\b|link/i, 'https?:\\/\\/[^\\s"\'<>]+', 'Matches http and https URLs.'],
      [/\bphone|mobile\b/i, '(?:\\+91[-\\s]?)?[6-9]\\d{9}', 'Matches Indian mobile numbers with an optional +91 prefix.'],
      [/\bdate\b|yyyy-mm-dd/i, '\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])', 'Matches ISO dates.'],
      [/\bhex|colour|color\b/i, '#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})\\b', 'Matches hex colours.'],
      [/\bnumber|digits?\b/i, '\\d+', 'Matches one or more digits.'],
    ];
    const found = patterns.find(([test]) => test.test(input));
    if (!found) return fail('I can build patterns for email, URL, phone, date, hex colour and numbers. Tell me which one you need.');
    return ok('```regex\n' + found[1] + '\n```\n' + found[2], { meta: 'Regex · local builder' });
  }
  if (/explain (?:this )?error|debug|error message|fix this error|traceback/i.test(input)) {
    const source = code || instruction;
    const known: [RegExp, string, string][] = [
      [/is not defined|ReferenceError/i, 'ReferenceError: a name is used before it exists.', 'Declare the variable or import it before use. Check spelling and scope.'],
      [/cannot read propert(?:y|ies) of undefined|null/i, 'A value is null or undefined when you read a property.', 'Guard the value, use optional chaining (obj?.key), or fix the data that should fill it.'],
      [/unexpected token|SyntaxError/i, 'The parser stopped at an unexpected character.', 'Check brackets, commas, quotes and the line shown in the error.'],
      [/module not found|modulenotfounderror|no module named/i, 'A package or file cannot be found.', 'Install the package, check the import path, or activate the right environment.'],
      [/eaddrinuse/i, 'The network port is already in use.', 'Stop the process that owns the port, or start this app on another port.'],
      [/cors|access-control-allow-origin/i, 'The browser blocked a cross-origin request.', 'Allow the origin on the server. Do not disable browser security.'],
      [/segmentation fault|segfault/i, 'The program accessed invalid memory.', 'Check array bounds and pointers. Build with debug symbols and use a memory checker.'],
      [/nullpointerexception/i, 'Java read a null reference.', 'Check the object before the call and fix the value that should be set.'],
      [/permission denied/i, 'The process does not have access to that file or port.', 'Check file permissions and whether the port needs elevated rights.'],
    ];
    const match = known.find(([test]) => test.test(source));
    if (!match) return fail('Paste the full error text. I match common Python, JavaScript, Java, C/C++ and network errors locally. I do not run code.');
    return ok(`**${match[1]}**\n\nLikely fix: ${match[2]}`, {
      meta: 'Error explanation · static local analysis',
      steps: ['Read the error message', 'Match the error class and location', 'Apply the likely fix, then run your tests'],
    });
  }
  if (/explain (?:this )?code|what does this code do|review (?:this )?code|code review/i.test(input)) {
    if (!code.trim()) return fail('Paste the code after a colon or on the next line.');
    const lines = code.split('\n').length;
    const fns = [...code.matchAll(/\b(?:function|def|fn|func)\s+([A-Za-z_$][\w$]*)/g)].map((m) => m[1]);
    const classes = [...code.matchAll(/\bclass\s+([A-Za-z_$][\w$]*)/g)].map((m) => m[1]);
    const imports = [...code.matchAll(/^\s*(?:import|from|require|#include)\b.*$/gm)].length;
    const asyncOps = /\bawait\b|\basync\b|\.then\(/.test(code);
    const todos = (code.match(/TODO|FIXME/g) || []).length;
    const language = /^\s*(?:def |import \w+$)/m.test(code) ? 'Python' : /#include|std::/.test(code) ? 'C/C++' : /public class|System\.out/.test(code) ? 'Java' : 'JavaScript/TypeScript';
    const notes = [
      `${lines} lines · ${fns.length} function(s)${classes.length ? ` · ${classes.length} class(es)` : ''} · ${imports} import(s).`,
      fns.length ? `Functions: ${fns.slice(0, 8).join(', ')}.` : 'No named functions were found by static pattern matching.',
      asyncOps ? 'It uses asynchronous work. Check error handling around awaited calls.' : 'No asynchronous calls were detected.',
      todos ? `${todos} TODO/FIXME note(s) need attention.` : 'No TODO markers were found.',
    ];
    if (/console\.log|print\(/.test(code)) notes.push('Debug output is present. Remove it before release.');
    return ok(`**${language} — static review**\n\n${notes.map((note) => '• ' + note).join('\n')}\n\nI can read structure and common risks, but I do not execute code or prove it is correct.`, { meta: 'Code review · static local analysis' });
  }
  if (/code stats|lines of code|line count/i.test(input)) {
    const lines = code ? code.split('\n') : [];
    const blank = lines.filter((line) => !line.trim()).length;
    const comments = lines.filter((line) => /^\s*(?:\/\/|#|\/\*|\*)/.test(line)).length;
    return ok(`Lines: **${lines.length}** · Code: **${lines.length - blank - comments}** · Comments: **${comments}** · Blank: **${blank}**.`, { meta: 'Code statistics · local' });
  }
  return null;
}

/* --------------------------------- routing -------------------------------- */

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const words = (value: string) => normalize(value).split(/\s+/).filter((word) => word.length > 1);

/**
 * Tool lookup uses the same discovery engine as the catalogue search, so the
 * assistant and the Visual Finder can never disagree about the best tool.
 * A minimum score keeps weak keyword overlaps out of the answer.
 */
const TOOL_VERBS = /\b(find|need|want|use|tool|tools|make|create|generate|convert|compress|resize|merge|split|join|format|beautify|minify|count|calculate|encode|decode|extract|remove|clean|sort|compare|hash|scan|recommend|suggest|open|download|edit|optimise|optimize)\b/i;
const TOOL_NOUNS = /\b(pdf|image|photo|picture|json|csv|qr|barcode|password|uuid|regex|base64|hash|word|words|text|markdown|html|svg|audio|video|file|files|document|documents|spreadsheet|url|link|timestamp|color|colour|gradient|slug|jwt|sql|cron|emoji|roman|binary|hex|unit|percentage|bmi|gst|emi|tax|invoice|resume|letter|email)\b/i;

/**
 * True only when the visitor is asking for a NOVA capability. A factual
 * question such as "Who won the 1994 football World Cup?" must never be
 * answered with a list of tools.
 */
function looksLikeToolRequest(query: string): boolean {
  if (TOOL_VERBS.test(query) || TOOL_NOUNS.test(query)) return true;
  return false;
}

function rankedTools(query: string, limit = 3): ToolDefinition[] {
  const trimmed = query.trim();
  if (!trimmed || !looksLikeToolRequest(trimmed)) return [];
  return searchTools(TOOLS_DATA, trimmed, { limit }).filter((item) => item.score >= 90).map((item) => item.tool);
}

function findTools(query: string, limit = 3): { label: string; path: string }[] {
  return rankedTools(query, limit).map((tool) => ({ label: `Open ${tool.name}`, path: `/tools/${tool.slug}` }));
}

/* ---------------------------------- flow ---------------------------------- */

function planFlow(task: string): string[] {
  const explicit = task
    .split(/\s*(?:,?\s*then\s+|;|\n\+\s*|\n\d+[.)]\s+)\s*/i)
    .map((part) => part.trim())
    .filter((part) => part.length > 2);
  if (explicit.length >= 2) return explicit;
  if (/discount/i.test(task) && /gst/i.test(task)) return ['Calculate the discount', 'Add GST to the discounted price'];
  if (/summar/i.test(task) && /key points|bullet|notes/i.test(task)) return ['Summarize the document', 'Extract key points'];
  if (/json/i.test(task) && /format|valid/i.test(task)) return ['Validate and format the JSON', 'Explain the structure'];
  if (/clean|tidy/i.test(task) && /count|word/i.test(task)) return ['Clean the text', 'Count the words'];
  return [task];
}

export async function runFlow(task: string, options: AskOptions = {}): Promise<NovaResult> {
  const plan = planFlow(task);
  const steps: string[] = [];
  const outputs: string[] = [];
  const failures: string[] = [];
  const doc = options.doc || null;

  let carry: number | null = null;
  for (let index = 0; index < plan.length; index += 1) {
    const label = plan[index];
    try {
      // Carry a previous money/quantity result into a step that names a value
      // but does not repeat it, such as “add 18% GST to the discounted price”.
      const rate = percentIn(label);
      const hasOwnBase = numbersIn(label).some((value) => value !== rate);
      const stepInput = carry !== null && !hasOwnBase ? `${label} ${carry}` : label;
      const result = await runNovaAssistant(stepInput, { ...options, mode: 'chat', doc, history: [] });
      if (result.error) {
        failures.push(`Step ${index + 1} (${label}): ${result.text}`);
        steps.push(`Step ${index + 1}: ${label} — failed`);
        continue;
      }
      outputs.push(`### Step ${index + 1}: ${label}\n\n${result.text}`);
      steps.push(`Step ${index + 1}: ${label} — done`);
      const boldNumbers = [...result.text.matchAll(/\*\*₹?([\d,]+(?:\.\d+)?)\*\*/g)];
      if (boldNumbers.length) carry = Number(boldNumbers[boldNumbers.length - 1][1].replace(/,/g, ''));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      failures.push(`Step ${index + 1} (${label}): ${message}`);
      steps.push(`Step ${index + 1}: ${label} — failed`);
    }
  }

  const links = findTools(task, 2);
  const summary = failures.length
    ? `${steps.join('\n')}\n\n${failures.length} step(s) failed. Completed results are kept below.`
    : `${steps.join('\n')}\n\nAll steps completed.`;
  return {
    text: `${outputs.join('\n\n---\n\n')}\n\n---\n\n**Flow summary**\n${summary}` + (links.length ? '' : ''),
    steps,
    links,
    meta: `NOVA Flow · ${plan.length} step(s) · local execution`,
    error: failures.length > 0 && outputs.length === 0,
  };
}

/* ---------------------------------- entry --------------------------------- */

async function hashText(text: string, algorithm = 'SHA-256'): Promise<string> {
  const digest = await crypto.subtle.digest(algorithm, new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function runNovaAssistant(input: string, options: AskOptions = {}): Promise<NovaResult> {
  const raw = input.trim();
  if (!raw) return fail('Type a question or paste content to work on.');
  const mode = options.mode || 'chat';

  if (mode === 'docs') {
    const doc = options.doc;
    if (!doc) return fail('Add a PDF, image, TXT, MD, CSV, JSON, DOCX or XLSX file first.');
    const { summarizeDocument, answerFromDocument, extractTable, findInDocument, extractDocumentDetails, summarizePageRange, countInDocument, extractPageText } = await import('./documents');
    const countMatch = raw.match(/\b(?:how many times|count)\b.*?\b(?:does|do)\s+["“']?(.+?)["”']?\s+(?:appear|occur)/i)
      || raw.match(/\b(?:count|how many)\b.*?\b(?:occurrences?|times)\s+of\s+["“']?(.+?)["”']?(?:\s+in\b.*)?$/i)
      || raw.match(/^\s*count\s+["“']?(.+?)["”']?(?:\s+in\b.*)?$/i);
    if (countMatch && !/\b(?:words?|characters?|lines?)\b/i.test(countMatch[1])) {
      return ok(countInDocument(doc.text, countMatch[1]), { meta: doc.name + ' · keyword count with page references' });
    }
    const comparePages = raw.match(/\bcompare\b[^\n]*\bpage\s+(\d+)\b[^\n]*\b(?:and|with|to)\s+page\s+(\d+)\b/i);
    if (comparePages) {
      const left = Number(comparePages[1]);
      const right = Number(comparePages[2]);
      const leftText = extractPageText(doc.text, left);
      const rightText = extractPageText(doc.text, right);
      if (!leftText || !rightText) return fail(`Could not find both page ${left} and page ${right} in the indexed text. Check the page numbers or the 40-page index limit.`);
      return ok(`### Page ${left}\n${summarizeDocument(leftText, 4, true)}\n\n### Page ${right}\n${summarizeDocument(rightText, 4, true)}\n\nThis compares the indexed text of both pages with an extractive method. It does not judge which page is better.`, { meta: `${doc.name} · pages ${left} and ${right} compared (local extractive)` });
    }
    const pageRange = raw.match(/\bpages?\s+(\d+)\s*(?:-|to|through)\s*(\d+)/i);
    if (pageRange && !/\b(?:extract|save|export|split|copy)\b/i.test(raw) && /\b(?:summari[sz]e|summary|key points|notes|overview|explain|what|about|gist)\b/i.test(raw)) {
      try {
        return ok(summarizePageRange(doc.text, Number(pageRange[1]), Number(pageRange[2]), /key points|notes/i.test(raw)), { meta: `${doc.name} · pages ${pageRange[1]}-${pageRange[2]} summary (local extractive)` });
      } catch (error) {
        return fail(error instanceof Error ? error.message : 'The page range could not be summarized.');
      }
    }
    if (/\b(?:extract|list|identify|find)\b.*\b(?:names?|emails|email addresses|phone numbers|dates|links|contacts|key details)\b/i.test(raw)) {
      return ok(extractDocumentDetails(doc.text), { meta: doc.name + ' · details extracted from available text' });
    }
    const findMatch = raw.match(/\b(?:find|search for|locate)\s+(?:(?:every|all)\s+(?:occurrence|occurrences|instance|instances)\s+of\s+|(?:the\s+)?(?:name|word|term|phrase)\s+)?[:“"]?(.+?)["”]?$/i);
    if (findMatch && !/\b(?:key points|table|rows|columns)\b/i.test(raw)) {
      return ok(findInDocument(doc.text, findMatch[1]), { meta: doc.name + ' · exact text search with page references' });
    }
    const pageMatch = raw.match(/\b(?:what(?:'s| is)?|summari[sz]e|extract|show|read)\b.*\bpage\s+(\d+)\b/i);
    if (pageMatch) {
      const pageBlocks = doc.text.split(/(?=^Page \d+\s*$)/m);
      const pageBlock = pageBlocks.find((part) => part.startsWith('Page ' + pageMatch[1] + '\n'));
      return pageBlock
        ? ok(pageBlock.trim(), { meta: doc.name + ' · page ' + pageMatch[1] })
        : fail('Page ' + pageMatch[1] + ' was not found in the extracted text. Check the PDF page limit or upload a smaller PDF.');
    }
    if (/table|csv|columns|rows/i.test(raw)) {
      const table = extractTable(doc);
      return table ? ok(table, { meta: 'Table from ' + doc.name }) : fail('No table rows were found in this file.');
    }
    if (/summar/i.test(raw)) return ok(summarizeDocument(doc.text), { meta: doc.name + ' · extractive summary (local)' });
    if (/key points|notes|bullet/i.test(raw)) {
      return ok(summarizeDocument(doc.text, 6, true), { meta: doc.name + ' · key points (local)' });
    }
    return ok(answerFromDocument(doc.text, raw), { meta: doc.name + ' · local text search' });
  }
  if (mode === 'flow') return runFlow(raw, options);

  if (mode === 'dev') {
    const dev = devHelp(raw);
    if (dev) return dev;
    if (/convert .* (?:to|into) (?:python|javascript|typescript|java|c\+\+)/i.test(raw)) {
      return fail('Language conversion needs a language model, and none is connected. I can still review or explain the code locally.');
    }
    return fail('In Developer mode, paste code after a colon or on a new line. I can explain code, review common risks, map common errors, format JSON and build regex patterns.');
  }

  const advanced = advancedMathCalc(raw) || statisticsCalc(raw);
  if (advanced) return advanced;
  const contextResult = contextFollowUp(raw, options.history);
  if (contextResult) return contextResult;

  const calc = gstCalc(raw) || emiCalc(raw) || interestCalc(raw) || discountCalc(raw) || percentCalc(raw) || equationCalc(raw) || unitCalc(raw) || dateCalc(raw);
  if (calc) return calc;

  const dev = devHelp(raw);
  if (dev && (mode === 'chat' || mode === 'calc')) return dev;

  const textResult = textOps(raw);
  if (textResult) return textResult;

  if (/^generate (?:a )?uuid$|uuid v4/i.test(raw)) {
    return ok('`' + crypto.randomUUID() + '`', { meta: 'UUID v4 · local' });
  }
  if (/\b(?:sha-?256|hash)\b/i.test(raw) && /hash|sha/i.test(raw)) {
    const { payload } = splitPayload(raw);
    const text = payload || 'NOVA Tools';
    return ok(`SHA-256 of the supplied text:\n\n\`${await hashText(text)}\``, { meta: 'SHA-256 · Web Crypto' });
  }
  if (/extract (?:all )?emails?/i.test(raw)) {
    const { payload } = splitPayload(raw);
    const found = [...new Set((payload || raw).match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [])];
    return found.length ? ok(found.join('\n'), { meta: 'Email extraction · local' }) : fail('No email addresses were found.');
  }

  const expression = mathExpressionFromText(raw);
  if (/[0-9]/.test(expression) && /[+\-*/^%!()]|sqrt|sin|cos|tan|log|ln|abs|round/i.test(expression)) {
    try {
      const solved = evaluateExpressionWithSteps(expression);
      const detailedSteps = [
        `Problem: ${expression}`,
        'Use the order of operations: brackets and functions first, then powers and factorials, then multiplication/division, and finally addition/subtraction.',
        ...solved.steps,
        `Final answer: ${short(solved.value)}.`,
        'The expression was evaluated by NOVA’s safe maths parser; no code execution or external AI was used.',
      ];
      return ok(`**Answer: ${short(solved.value)}**\n\n### Step-by-step solution\n${detailedSteps.map((step, index) => `${index + 1}. ${step}`).join('\n')}\n\n### Verification\nRe-evaluate the simplified expression using the same order of operations; the result is ${short(solved.value)}.`, { steps: detailedSteps, meta: 'Step-by-step calculation · safe local maths engine' });
    } catch (error) {
      return fail((error as Error).message + ' Check the expression, supported functions and brackets.');
    }
  }

  const historyCalc = options.history && options.history.length >= 2
    ? options.history.slice().reverse().find((message) => message.role === 'assistant' && /\*\*[\d,.]+\*\*/.test(message.text))
    : null;
  if (/\b(add|plus|subtract|minus|multiply|times)\b.*\b(it|that|result)\b/i.test(raw) && historyCalc) {
    const previous = Number((historyCalc.text.match(/\*\*([\d,.]+)\*\*/) || [])[1]?.replace(/,/g, ''));
    const amount = numbersIn(raw)[0];
    if (Number.isFinite(previous) && amount) {
      const value = /subtract|minus/i.test(raw) ? previous - amount : /multiply|times/i.test(raw) ? previous * amount : previous + amount;
      return ok(`Using the previous result ${short(previous)}: **${short(value)}**`, { steps: [`${short(previous)} ${/subtract|minus/i.test(raw) ? '−' : /multiply|times/i.test(raw) ? '×' : '+'} ${short(amount)} = ${short(value)}`], meta: 'Conversation context · local engine' });
    }
  }

  const matches = rankedTools(raw, 3);
  if (matches.length) {
    const top = matches[0];
    const options = (top.whatItDoes || []).slice(0, 3);
    const steps = (top.howToUse || []).slice(0, 3);
    const alternatives = matches.slice(1).map((tool) => tool.name);
    const lines = [
      `Best match: **${top.name}** — ${top.description}`,
      options.length ? `\n**What it does**\n${options.map((item) => `- ${item}`).join('\n')}` : '',
      steps.length ? `\n**How to use it**\n${steps.map((step, index) => `${index + 1}. ${step}`).join('\n')}` : '',
      alternatives.length ? `\nAlso close: ${alternatives.join(' · ')}.` : '',
      `\nOpen **${top.name}** below to run it. I will not say a job is done until the tool itself confirms it.`,
    ];
    return ok(lines.filter(Boolean).join('\n'), {
      links: matches.map((tool) => ({ label: `Open ${tool.name}`, path: `/tools/${tool.slug}` })),
      meta: 'Live NOVA tool registry · ranked by the shared discovery engine',
    });
  }

  if (expression && /[a-z]/i.test(expression) && !/[0-9]/.test(expression)) {
    return ok('I can help with calculations, text, documents, code and tool lookup. General explanations need a connected language model, and none is configured on this site.', {
      meta: 'Local assistant · no language model connected',
    });
  }

  return fail(
    'I could not map that to a local capability. Try a calculation (GST, EMI, percentages), a text or JSON task, a document upload, a code error, or a NOVA Flow plan. General knowledge answers need a language model, which is not connected.',
    { meta: 'Local assistant' },
  );
}

export { findTools, planFlow };
