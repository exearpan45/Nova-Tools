/**
 * Extra maths helpers for Ask NOVA: polynomial derivatives, definite
 * integrals by Simpson's rule and list statistics. Pure and unit tested.
 */
import { evaluateExpression } from './math';

export interface DerivativeResult { derivative: string; terms: string[]; received: string; }

const formatCoefficient = (value: number): string => {
  const rounded = Math.round(value * 1e10) / 1e10;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
};

export interface PolynomialTerm { coefficient: number; power: number }
export interface ParsedPolynomial { received: string; terms: PolynomialTerm[] }

/** Read a polynomial in x with whole-number powers. Throws readable errors. */
export function parsePolynomial(source: string): ParsedPolynomial {
  const received = source.trim();
  if (!received) throw new Error('Enter a polynomial in x, for example: 3x^3 - 2x + 5.');
  let cleaned = received
    .toLowerCase()
    .replace(/[−–—]/g, '-')
    .replace(/[×·]/g, '*')
    .replace(/\*\*/g, '^')
    .replace(/\s+/g, '')
    .replace(/^y=/, '')
    .replace(/^f\(x\)=/, '');
  if (!cleaned) throw new Error('Enter a polynomial in x, for example: 3x^3 - 2x + 5.');
  if (/[^0-9x+\-.*^]/.test(cleaned)) {
    throw new Error('Polynomials in x only are supported, such as 3x^2 - 2x + 5. Functions like sin(x) or 1/x are not supported yet.');
  }
  if (cleaned.startsWith('+')) cleaned = cleaned.slice(1);
  const parts = cleaned.split(/(?=[+-])/).filter(Boolean);
  if (!parts.length) throw new Error('Enter a polynomial in x, for example: 3x^3 - 2x + 5.');
  const terms: PolynomialTerm[] = [];
  for (const part of parts) {
    let sign = 1;
    let body = part;
    if (body.startsWith('+')) body = body.slice(1);
    else if (body.startsWith('-')) { sign = -1; body = body.slice(1); }
    if (!body) throw new Error(`The term “${part}” is not complete.`);
    if (body.includes('/')) throw new Error('Division by x is not supported. Only polynomial terms such as 3x^2 and -2x are supported.');
    if (body.includes('(') || body.includes(')')) throw new Error('Brackets are not supported yet. Expand the polynomial first.');
    const coefficientMatch = /^(\d*\.?\d+)?(?:\*)?(?:x(?:\^(\d+))?)?$/.exec(body);
    if (!coefficientMatch || !/[\dx]/.test(body)) throw new Error(`Could not read the term “${part}”. Use forms like 3x^2, -2x or 5.`);
    const hasX = body.includes('x');
    let coefficient = coefficientMatch[1] === undefined || coefficientMatch[1] === '' ? 1 : Number(coefficientMatch[1]);
    let power = 0;
    if (hasX) power = coefficientMatch[2] === undefined ? 1 : Number(coefficientMatch[2]);
    if (!Number.isFinite(coefficient) || !Number.isFinite(power) || power < 0) throw new Error(`The term “${part}” is not valid.`);
    terms.push({ coefficient: coefficient * sign, power });
  }
  return { received, terms };
}

/** Differentiate a polynomial in x with whole-number powers. */
export function derivativeOfPolynomial(source: string): DerivativeResult {
  const { received, terms } = parsePolynomial(source);
  const derived: PolynomialTerm[] = [];
  const steps: string[] = [];
  for (const { coefficient, power } of terms) {
    if (power === 0) {
      steps.push(`d/dx(${formatCoefficient(coefficient)}) = 0`);
      continue;
    }
    const nextCoefficient = coefficient * power;
    const nextPower = power - 1;
    derived.push({ coefficient: nextCoefficient, power: nextPower });
    const originalTerm = `${coefficient < 0 ? '-' : ''}${Math.abs(coefficient) === 1 ? '' : formatCoefficient(Math.abs(coefficient))}x${power === 1 ? '' : `^${power}`}`;
    const nextTerm = nextPower === 0
      ? formatCoefficient(nextCoefficient)
      : `${formatCoefficient(nextCoefficient).replace(/^-/, '')}x${nextPower === 1 ? '' : `^${nextPower}`}`;
    steps.push(`d/dx(${originalTerm}) = ${nextTerm}${nextCoefficient < 0 && nextPower !== 0 ? ' (negative)' : ''} — multiply by the power ${power} and reduce it by 1.`);
  }
  if (!derived.length) return { derivative: '0', terms: steps, received };
  const derivative = derived
    .map(({ coefficient, power }) => {
      const value = formatCoefficient(coefficient);
      const abs = Math.abs(coefficient);
      const lead = coefficient < 0 ? ' - ' : ' + ';
      if (power === 0) return lead + formatCoefficient(abs);
      if (power === 1) return lead + (abs === 1 ? 'x' : `${formatCoefficient(abs)}x`);
      return lead + (abs === 1 ? `x^${power}` : `${formatCoefficient(abs)}x^${power}`);
    })
    .join('')
    .replace(/^ \+ /, '')
    .replace(/^ - /, '-');
  return { derivative: derivative || '0', terms: steps, received };
}

export interface AntiderivativeResult { antiderivative: string; terms: string[]; received: string; check: string; verified: boolean; }

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

const fractionOf = (value: number): { numerator: number; denominator: number } => {
  if (Number.isInteger(value)) return { numerator: value, denominator: 1 };
  const text = Math.abs(value).toString();
  if (/e/i.test(text)) {
    const denominator = 1_000_000;
    const numerator = Math.round(value * denominator);
    const divisor = gcd(Math.abs(numerator), denominator) || 1;
    return { numerator: numerator / divisor, denominator: denominator / divisor };
  }
  const decimals = (text.split('.')[1] || '').length;
  const denominator = 10 ** Math.min(decimals, 6);
  const signedNumerator = Math.round(value * denominator);
  const divisor = gcd(Math.abs(signedNumerator), denominator) || 1;
  return { numerator: signedNumerator / divisor, denominator: denominator / divisor };
};

/** Symbolic antiderivative of a polynomial in x, with an independent term-by-term check. */
export function antiderivativeOfPolynomial(source: string): AntiderivativeResult {
  const { received, terms } = parsePolynomial(source);
  const steps: string[] = [];
  const checks: string[] = [];
  let body = '';
  let verified = true;
  for (const { coefficient, power } of terms) {
    if (coefficient === 0) continue;
    const newPower = power + 1;
    const base = fractionOf(coefficient);
    let numerator = base.numerator;
    let denominator = base.denominator * newPower;
    const divisor = gcd(Math.abs(numerator), denominator) || 1;
    numerator /= divisor;
    denominator /= divisor;
    const absNumerator = Math.abs(numerator);
    const coefficientText = denominator === 1 ? (absNumerator === 1 && newPower > 0 ? '' : String(absNumerator)) : `(${absNumerator}/${denominator})`;
    const variableText = newPower === 1 ? 'x' : `x^${newPower}`;
    const termText = coefficientText + variableText;
    const sign = body ? (numerator < 0 ? ' - ' : ' + ') : (numerator < 0 ? '-' : '');
    body += sign + termText;
    const originalTerm = power === 0
      ? formatCoefficient(coefficient)
      : `${coefficient < 0 ? '-' : ''}${Math.abs(coefficient) === 1 ? '' : formatCoefficient(Math.abs(coefficient))}x${power === 1 ? '' : `^${power}`}`;
    if (power === 0) {
      steps.push(`∫ ${formatCoefficient(coefficient)} dx = ${termText} — add x and keep the constant.`);
      checks.push(`d/dx(${termText}) = ${formatCoefficient(coefficient)}`);
    } else {
      steps.push(`∫ ${originalTerm} dx = ${termText} — increase the power from ${power} to ${newPower} and divide by ${newPower}.`);
      const checkedCoefficient = (numerator / denominator) * newPower;
      if (Math.abs(checkedCoefficient - coefficient) > 1e-8) verified = false;
      checks.push(`d/dx(${termText}) = ${originalTerm}`);
    }
  }
  const antiderivative = `${body || '0'} + C`;
  steps.push(`Add the constant of integration C: ${antiderivative}`);
  const check = (verified ? 'Check passed: differentiating each term gives the original polynomial. ' : 'Check failed: the terms need review. ') + checks.join('; ');
  return { antiderivative, terms: steps, received, check, verified };
}

export interface IntegralResult { value: number; estimate: number; difference: number; steps: string[]; }

function simpson(expression: string, a: number, b: number, n: number): number {
  const h = (b - a) / n;
  let total = evaluateExpression(expression, { x: a }) + evaluateExpression(expression, { x: b });
  for (let i = 1; i < n; i += 1) {
    const value = evaluateExpression(expression, { x: a + i * h });
    total += value * (i % 2 === 0 ? 2 : 4);
  }
  return (h / 3) * total;
}

/** Definite integral from a to b by Simpson's rule, with a second estimate to show convergence. */
export function definiteIntegral(expression: string, a: number, b: number): IntegralResult {
  const cleaned = expression.trim();
  if (!cleaned) throw new Error('Enter the expression to integrate, for example: integrate x^2 from 0 to 3.');
  if (!Number.isFinite(a) || !Number.isFinite(b)) throw new Error('The integration limits must be numbers, for example: from 0 to 3.');
  if (a === b) return { value: 0, estimate: 0, difference: 0, steps: ['The lower and upper limits are equal, so the area is zero.'] };
  let value: number;
  try { value = simpson(cleaned, a, b, 2000); }
  catch (error) { throw new Error(`The expression could not be evaluated between ${a} and ${b}. Use x as the variable, for example x^2 + 1. ${(error as Error).message}`); }
  if (!Number.isFinite(value)) throw new Error('The integral is not finite over that range. Check for division by zero or a break in the interval.');
  const estimate = simpson(cleaned, a, b, 1000);
  const difference = Math.abs(value - estimate);
  const rounded = Math.round(value * 1e6) / 1e6;
  const roundedEstimate = Math.round(estimate * 1e6) / 1e6;

  return {
    value: rounded,
    estimate: roundedEstimate,
    difference: Math.round(difference * 1e6) / 1e6,
    steps: [
      `Integral: ∫ from ${a} to ${b} of (${cleaned}) dx`,
      'Simpson’s rule on 1,000 equal parts gives the first estimate.',
      `First estimate: ${roundedEstimate}`,
      'Simpson’s rule on 2,000 equal parts gives the refined value.',
      `Refined value: ${rounded}`,
      `Difference between the two estimates: ${Math.round(difference * 1e6) / 1e6}`,
    ],
  };
}

export interface ListStats {
  count: number;
  sum: number;
  mean: number;
  median: number;
  modes: number[];
  min: number;
  max: number;
  range: number;
  sampleVariance: number;
  sampleStdDev: number;
  populationStdDev: number;
}

const round6 = (value: number): number => Math.round((value + Number.EPSILON) * 1e6) / 1e6;

export function parseNumberList(text: string): number[] {
  const payload = text.includes(':') ? text.slice(text.indexOf(':') + 1) : text.replace(/^.*?\b(?:of|for|from)\b/i, '');
  const matches = payload.match(/-?\d+(?:\.\d+)?/g) || [];
  return matches.map(Number).filter(Number.isFinite);
}

export function analyzeNumbers(values: number[]): ListStats {
  if (!values.length) throw new Error('Give a list of numbers, for example: mean, median and mode of 2, 4, 4, 5, 7.');
  if (values.length === 1) throw new Error('Add at least two numbers to get statistics.');
  if (values.some((value) => !Number.isFinite(value))) throw new Error('Every value in the list must be a number.');
  const sorted = [...values].sort((a, b) => a - b);
  const count = values.length;
  const sum = values.reduce((total, value) => total + value, 0);
  const mean = sum / count;
  const middle = Math.floor(count / 2);
  const median = count % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  const counts = new Map<number, number>();
  for (const value of values) counts.set(value, (counts.get(value) || 0) + 1);
  const highest = Math.max(...counts.values());
  const modes = highest > 1 ? [...counts.entries()].filter(([, times]) => times === highest).map(([value]) => value).sort((a, b) => a - b) : [];
  const varianceSum = values.reduce((total, value) => total + (value - mean) ** 2, 0);
  const sampleVariance = varianceSum / (count - 1);
  return {
    count,
    sum: round6(sum),
    mean: round6(mean),
    median: round6(median),
    modes,
    min: sorted[0],
    max: sorted[count - 1],
    range: round6(sorted[count - 1] - sorted[0]),
    sampleVariance: round6(sampleVariance),
    sampleStdDev: round6(Math.sqrt(sampleVariance)),
    populationStdDev: round6(Math.sqrt(varianceSum / count)),
  };
}
