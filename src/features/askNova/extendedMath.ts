/**
 * Extended local maths engines for Ask NOVA: coordinate geometry, complex
 * numbers, sequences, combinatorics, matrices, linear systems and numeric
 * limits. Pure functions; no eval and no external service.
 */
import { evaluateExpression } from './math';

const round = (value: number, digits = 6): number => {
  const factor = 10 ** digits;
  return Math.round((value + Math.sign(value) * Number.EPSILON) * factor) / factor;
};
const cleanZero = (value: number): number => (Object.is(value, -0) || Math.abs(value) < 1e-12 ? 0 : value);
export const fmt = (value: number, digits = 6): string => String(cleanZero(round(value, digits)));

/* ----------------------------- coordinate geometry ------------------------- */

export interface Point { x: number; y: number }

export function distanceBetween(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function midpointBetween(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function slopeBetween(a: Point, b: Point): number | null {
  if (a.x === b.x) return null;
  return (b.y - a.y) / (b.x - a.x);
}

export function lineThrough(a: Point, b: Point): { equation: string; vertical: boolean; slope: number | null; intercept: number | null; steps: string[] } {
  if (a.x === b.x && a.y === b.y) throw new Error('Two different points are needed to define a line.');
  if (a.x === b.x) {
    return {
      equation: `x = ${fmt(a.x)}`, vertical: true, slope: null, intercept: null,
      steps: ['Both points have the same x-value, so the line is vertical.', `Every point on the line has x = ${fmt(a.x)}.`],
    };
  }
  const m = round((b.y - a.y) / (b.x - a.x), 6);
  const c = round(a.y - m * a.x, 6);
  const slopeText = m === 0 ? '' : m === 1 ? 'x' : m === -1 ? '-x' : `${fmt(m)}x`;
  let equation: string;
  if (m === 0) equation = `y = ${fmt(c)}`;
  else if (c === 0) equation = `y = ${slopeText}`;
  else equation = `y = ${slopeText} ${c > 0 ? '+' : '−'} ${fmt(Math.abs(c))}`;
  return {
    equation, vertical: false, slope: m, intercept: c,
    steps: [
      `Slope m = (y₂ − y₁) ÷ (x₂ − x₁) = (${fmt(b.y)} − ${fmt(a.y)}) ÷ (${fmt(b.x)} − ${fmt(a.x)}) = ${fmt(m)}`,
      `Use y = mx + c with point (${fmt(a.x)}, ${fmt(a.y)}): c = y − mx = ${fmt(a.y)} − ${fmt(m)} × ${fmt(a.x)} = ${fmt(c)}`,
      `Equation: ${equation}`,
    ],
  };
}

/* -------------------------------- complex ---------------------------------- */

export interface Complex { re: number; im: number }

export function parseComplexNumber(source: string): Complex {
  const cleaned = source.trim().replace(/\s+/g, '').replace(/[−–—]/g, '-').replace(/j/g, 'i');
  let text = cleaned;
  while (text.startsWith('(') && text.endsWith(')')) {
    if (!isWrapped(text)) break;
    text = text.slice(1, -1);
  }
  if (!text) throw new Error('Enter a complex number, for example: 3 + 4i.');
  const readImaginary = (value: string): number => {
    if (value === '' || value === '+') return 1;
    if (value === '-') return -1;
    const numberValue = Number(value);
    if (!Number.isFinite(numberValue)) throw new Error('Could not read the complex number “' + source + '”. Use a form like 3 + 4i.');
    return numberValue;
  };
  const mixed = /^([+-]?(?:\d+\.?\d*|\.\d+))([+-](?:\d+\.?\d*|\.\d+)?)i$/.exec(text);
  if (mixed) return { re: Number(mixed[1]), im: readImaginary(mixed[2]) };
  const imaginary = /^([+-]?(?:\d+\.?\d*|\.\d+)?)i$/.exec(text);
  if (imaginary) return { re: 0, im: readImaginary(imaginary[1]) };
  const real = /^([+-]?(?:\d+\.?\d*|\.\d+))$/.exec(text);
  if (real) return { re: Number(real[1]), im: 0 };
  throw new Error('Could not read the complex number “' + source + '”. Use a form like 3 + 4i.');
}

function isWrapped(text: string): boolean {
  let depth = 0;
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] === '(') depth += 1;
    else if (text[index] === ')') {
      depth -= 1;
      if (depth === 0 && index < text.length - 1) return false;
      if (depth < 0) return false;
    }
  }
  return depth === 0;
}

export function formatComplex(value: Complex): string {
  const re = cleanZero(round(value.re, 6));
  const im = cleanZero(round(value.im, 6));
  if (im === 0) return fmt(re);
  const abs = Math.abs(im);
  const imagText = abs === 1 ? 'i' : `${fmt(abs)}i`;
  if (re === 0) return im < 0 ? '-' + imagText : imagText;
  return `${fmt(re)} ${im > 0 ? '+' : '−'} ${imagText}`;
}

function topLevelOperator(expression: string): { index: number; operator: string } | null {
  let depth = 0;
  let plusMinus: { index: number; operator: string } | null = null;
  let multiplyDivide: { index: number; operator: string } | null = null;
  for (let index = 0; index < expression.length; index += 1) {
    const char = expression[index];
    if (char === '(') depth += 1;
    else if (char === ')') depth -= 1;
    else if (depth === 0 && (char === '+' || char === '-')) {
      const previous = index > 0 ? expression[index - 1] : '';
      if (index > 0 && !['+', '-', '*', '/', '('].includes(previous)) plusMinus = { index, operator: char };
    } else if (depth === 0 && (char === '*' || char === '/')) {
      multiplyDivide = { index, operator: char };
    }
  }
  return plusMinus || multiplyDivide;
}

function evaluateComplexExpression(expression: string): Complex {
  let text = expression.trim().replace(/\s+/g, '').replace(/[−–—]/g, '-').replace(/j/g, 'i');
  while (text.startsWith('(') && text.endsWith(')') && isWrapped(text)) text = text.slice(1, -1);
  if (!text) throw new Error('Enter a complex expression, for example: (3 + 4i) * (1 − 2i).');
  const split = topLevelOperator(text);
  if (!split) return parseComplexNumber(text);
  const leftText = text.slice(0, split.index);
  const rightText = text.slice(split.index + 1);
  if (!leftText || !rightText) throw new Error('The complex expression is incomplete. Check the operators and brackets.');
  const left = evaluateComplexExpression(leftText);
  const right = evaluateComplexExpression(rightText);
  switch (split.operator) {
    case '+': return { re: left.re + right.re, im: left.im + right.im };
    case '-': return { re: left.re - right.re, im: left.im - right.im };
    case '*': return { re: left.re * right.re - left.im * right.im, im: left.re * right.im + left.im * right.re };
    default: {
      const denominator = right.re * right.re + right.im * right.im;
      if (Math.abs(denominator) < 1e-15) throw new Error('Division by zero is not allowed. The divisor is 0 + 0i.');
      return {
        re: (left.re * right.re + left.im * right.im) / denominator,
        im: (left.im * right.re - left.re * right.im) / denominator,
      };
    }
  }
}

export function complexOperation(expression: string): { result: Complex; formatted: string; steps: string[] } {
  const result = evaluateComplexExpression(expression);
  const formatted = formatComplex(result);
  const text = expression.trim().replace(/\s+/g, ' ').replace(/[−–—]/g, '-');
  const steps = [`Expression: ${text}`, 'Use i² = −1. Add or subtract real and imaginary parts separately.'];
  if (text.includes('/')) steps.push('For division, multiply the numerator and denominator by the conjugate of the denominator.');
  steps.push(`Result in the form a + bi: ${formatted}`);
  return { result, formatted, steps };
}

export function complexModulus(value: Complex): number {
  return cleanZero(round(Math.hypot(value.re, value.im), 6));
}

export function complexConjugate(value: Complex): Complex {
  return { re: value.re, im: -value.im };
}

/* ------------------------- sequences and series ---------------------------- */

const positiveInteger = (value: number, label: string): number => {
  if (!Number.isInteger(value) || value < 1) throw new Error(`${label} must be a whole number of 1 or more.`);
  return value;
};

export function arithmeticSequence(first: number, difference: number, n: number): { nth: number; sum: number } {
  if (![first, difference].every(Number.isFinite)) throw new Error('The first term and common difference must be numbers.');
  positiveInteger(n, 'The term number');
  if (n > 100000) throw new Error('Use a term number of 100,000 or less.');
  const nth = round(first + (n - 1) * difference, 6);
  const sum = round((n / 2) * (2 * first + (n - 1) * difference), 6);
  if (!Number.isFinite(nth) || !Number.isFinite(sum)) throw new Error('The result is too large to show as a finite number.');
  return { nth, sum };
}

export function geometricSequence(first: number, ratio: number, n: number): { nth: number; sum: number } {
  if (![first, ratio].every(Number.isFinite)) throw new Error('The first term and common ratio must be numbers.');
  positiveInteger(n, 'The term number');
  if (n > 10000) throw new Error('Use a term number of 10,000 or less.');
  const nth = round(first * ratio ** (n - 1), 6);
  const sum = ratio === 1 ? round(first * n, 6) : round((first * (1 - ratio ** n)) / (1 - ratio), 6);
  if (!Number.isFinite(nth) || !Number.isFinite(sum)) throw new Error('The result is too large to show as a finite number. Use a smaller term or ratio.');
  return { nth, sum };
}

export function fibonacci(n: number): number {
  positiveInteger(n, 'The Fibonacci position');
  if (n > 78) throw new Error('Use a Fibonacci position of 78 or less so the answer stays exact in this engine.');
  let previous = 0;
  let current = 1;
  for (let index = 1; index < n; index += 1) {
    const next = previous + current;
    previous = current;
    current = next;
  }
  return current;
}

/* ------------------------- combinatorics and probability ------------------- */

const countArgs = (n: number, r: number): void => {
  if (!Number.isInteger(n) || n < 0 || n > 1000) throw new Error('n must be a whole number between 0 and 1,000.');
  if (!Number.isInteger(r) || r < 0 || r > n) throw new Error('r must be a whole number between 0 and n.');
};

export function combinations(n: number, r: number): bigint {
  countArgs(n, r);
  const k = Math.min(r, n - r);
  let result = 1n;
  for (let index = 1; index <= k; index += 1) {
    result = (result * BigInt(n - k + index)) / BigInt(index);
  }
  return result;
}

export function permutations(n: number, r: number): bigint {
  countArgs(n, r);
  let result = 1n;
  for (let index = 0; index < r; index += 1) result *= BigInt(n - index);
  return result;
}

export function binomialProbability(n: number, k: number, p: number): number {
  if (!Number.isInteger(n) || n < 1 || n > 1000) throw new Error('The number of trials must be a whole number between 1 and 1,000.');
  if (!Number.isInteger(k) || k < 0 || k > n) throw new Error('The number of successes must be a whole number between 0 and the number of trials.');
  if (!Number.isFinite(p) || p < 0 || p > 1) throw new Error('The probability of one success must be between 0 and 1 (or 0% and 100%).');
  if (k > n) return 0;
  if (p === 0) return k === 0 ? 1 : 0;
  if (p === 1) return k === n ? 1 : 0;
  if (k === 0) return (1 - p) ** n;
  if (k === n) return p ** n;
  let logCombination = 0;
  const smaller = Math.min(k, n - k);
  for (let index = 1; index <= smaller; index += 1) {
    logCombination += Math.log(n - smaller + index) - Math.log(index);
  }
  return Math.exp(logCombination + k * Math.log(p) + (n - k) * Math.log(1 - p));
}

/* --------------------------------- matrices -------------------------------- */

export type Matrix = number[][];

function validateMatrix(matrix: Matrix, label = 'matrix'): void {
  if (!Array.isArray(matrix) || !matrix.length) throw new Error(`The ${label} has no rows.`);
  if (matrix.length > 4) throw new Error('Only matrices with up to 4 rows and 4 columns are supported.');
  const width = matrix[0]?.length || 0;
  if (!width || width > 4) throw new Error('Only matrices with up to 4 rows and 4 columns are supported.');
  for (const row of matrix) {
    if (!Array.isArray(row) || row.length !== width) throw new Error('Every matrix row must have the same number of columns.');
    if (row.some((value) => typeof value !== 'number' || !Number.isFinite(value))) throw new Error('Every matrix entry must be a finite number.');
  }
}

export function parseMatrix(source: string): Matrix {
  const compact = source.trim().replace(/\s+/g, '');
  if (!compact) throw new Error('Enter a matrix, for example: [[2, 1], [5, 3]].');
  let rowTexts: string[][];
  if (/^\[\[[^\[\]]*\](?:,\[[^\[\]]*\])*\]$/.test(compact)) {
    const inner = compact.slice(2, -2);
    rowTexts = inner.split('],[').map((row) => row.split(','));
  } else if (/^\[[^\[\]]*\]$/.test(compact)) {
    const inner = compact.slice(1, -1);
    rowTexts = inner.split(';').map((row) => row.split(','));
  } else {
    throw new Error('Could not read the matrix. Use [[1, 2], [3, 4]] or [1, 2; 3, 4].');
  }
  const matrix = rowTexts.map((row) => row.map((cell) => {
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(cell)) throw new Error(`“${cell}” is not a valid number in the matrix.`);
    return Number(cell);
  }));
  validateMatrix(matrix);
  return matrix;
}

const determinantRaw = (matrix: Matrix): number => {
  if (matrix.length === 1) return matrix[0][0];
  if (matrix.length === 2) return matrix[0][0] * matrix[1][1] - matrix[0][1] * matrix[1][0];
  let total = 0;
  for (let column = 0; column < matrix.length; column += 1) {
    const minor = matrix.slice(1).map((row) => row.filter((_, index) => index !== column));
    total += (column % 2 === 0 ? 1 : -1) * matrix[0][column] * determinantRaw(minor);
  }
  return total;
};

export function matrixDeterminant(matrix: Matrix): number {
  validateMatrix(matrix);
  if (matrix.length !== matrix[0].length) throw new Error(`Only square matrices have a determinant. This matrix is ${matrix.length}×${matrix[0].length}.`);
  return cleanZero(round(determinantRaw(matrix), 9));
}

export function matrixMultiply(a: Matrix, b: Matrix): Matrix {
  validateMatrix(a, 'first matrix');
  validateMatrix(b, 'second matrix');
  if (a[0].length !== b.length) {
    throw new Error(`Cannot multiply a ${a.length}×${a[0].length} matrix by a ${b.length}×${b[0].length} matrix. The first matrix needs the same number of columns as the second matrix has rows.`);
  }
  const result: Matrix = Array.from({ length: a.length }, () => Array.from({ length: b[0].length }, () => 0));
  for (let row = 0; row < a.length; row += 1) {
    for (let column = 0; column < b[0].length; column += 1) {
      let total = 0;
      for (let index = 0; index < b.length; index += 1) total += a[row][index] * b[index][column];
      result[row][column] = cleanZero(round(total, 9));
    }
  }
  return result;
}

export function matrixInverse(matrix: Matrix): Matrix {
  validateMatrix(matrix);
  if (matrix.length !== matrix[0].length) throw new Error(`Only square matrices have an inverse. This matrix is ${matrix.length}×${matrix[0].length}.`);
  const size = matrix.length;
  const maxAbs = Math.max(...matrix.flat().map(Math.abs));
  const tolerance = 1e-9 * Math.max(1, maxAbs);
  const augmented = matrix.map((row, index) => [...row, ...Array.from({ length: size }, (_, column) => (index === column ? 1 : 0))]);
  for (let column = 0; column < size; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < size; row += 1) {
      if (Math.abs(augmented[row][column]) > Math.abs(augmented[pivot][column])) pivot = row;
    }
    if (Math.abs(augmented[pivot][column]) < tolerance) {
      throw new Error('This matrix has no inverse because its determinant is 0.');
    }
    if (pivot !== column) [augmented[pivot], augmented[column]] = [augmented[column], augmented[pivot]];
    const pivotValue = augmented[column][column];
    for (let index = 0; index < size * 2; index += 1) augmented[column][index] /= pivotValue;
    for (let row = 0; row < size; row += 1) {
      if (row === column) continue;
      const factor = augmented[row][column];
      if (factor === 0) continue;
      for (let index = 0; index < size * 2; index += 1) augmented[row][index] -= factor * augmented[column][index];
    }
  }
  return augmented.map((row) => row.slice(size).map((value) => cleanZero(round(value, 9))));
}

export function matricesClose(a: Matrix, b: Matrix, tolerance = 1e-6): boolean {
  if (a.length !== b.length) return false;
  return a.every((row, rowIndex) => row.length === b[rowIndex]?.length && row.every((value, columnIndex) => Math.abs(value - b[rowIndex][columnIndex]) <= tolerance));
}

export function formatMatrix(matrix: Matrix): string {
  return '[' + matrix.map((row) => '[' + row.map((value) => fmt(value, 6)).join(', ') + ']').join(', ') + ']';
}

/* ------------------------------ linear systems ------------------------------ */

interface ParsedSide { coefficients: Record<string, number>; constant: number; }

function parseLinearSide(side: string): ParsedSide {
  const normalized = side.toLowerCase().replace(/\s+/g, '').replace(/\*/g, '');
  if (!normalized) throw new Error('An equation side is empty.');
  if (!/^[0-9a-z+\-.]+$/.test(normalized)) {
    throw new Error('Only linear equations with numbers and single-letter variables are supported, such as 2x + 3y = 7. Powers, brackets and division are not supported.');
  }
  const coefficients: Record<string, number> = {};
  let constant = 0;
  const terms = normalized.replace(/-/g, '+-').split('+').filter(Boolean);
  if (!terms.length) throw new Error(`Could not read the equation part “${side}”.`);
  for (const term of terms) {
    const match = /^([+-]?(?:\d+\.?\d*|\.\d+)?)([a-z])?$/.exec(term);
    if (!match || (!match[1] && !match[2])) {
      throw new Error(`Could not read the term “${term}”. Use linear terms such as 2x, -3y or 5.`);
    }
    const raw = match[1] || '';
    const variable = match[2];
    const value = raw === '' || raw === '+' ? 1 : raw === '-' ? -1 : Number(raw);
    if (!Number.isFinite(value)) throw new Error(`The term “${term}” is not a valid number.`);
    if (variable) coefficients[variable] = (coefficients[variable] || 0) + value;
    else constant += value;
  }
  return { coefficients, constant };
}

export interface LinearSolution { variables: string[]; values: Record<string, number>; steps: string[]; }

export function solveLinearSystem(equations: string[]): LinearSolution {
  if (!Array.isArray(equations) || equations.length < 2) {
    throw new Error('Give at least two equations, for example: 2x + 3y = 7 and x - y = 1.');
  }
  if (equations.length > 3) throw new Error('Only systems with 2 or 3 equations and variables are supported.');
  const parsed = equations.map((equation) => {
    const text = equation.trim().replace(/[?.!]+$/, '');
    const parts = text.split('=');
    if (parts.length !== 2) throw new Error(`Each equation must contain exactly one = sign. Check “${equation}”.`);
    const left = parseLinearSide(parts[0]);
    const right = parseLinearSide(parts[1]);
    const coefficients: Record<string, number> = { ...left.coefficients };
    for (const [variable, value] of Object.entries(right.coefficients)) coefficients[variable] = (coefficients[variable] || 0) - value;
    for (const variable of Object.keys(coefficients)) {
      if (Math.abs(coefficients[variable]) < 1e-12) delete coefficients[variable];
    }
    return { coefficients, constant: left.constant - right.constant, source: text };
  });
  const variableSet = new Set<string>();
  for (const equation of parsed) for (const variable of Object.keys(equation.coefficients)) variableSet.add(variable);
  const variables = [...variableSet].sort();
  if (variables.length < 2) throw new Error('This is a single-variable equation. Use the normal equation solver for one variable.');
  if (variables.length > 3) throw new Error('Only systems with 2 or 3 variables are supported.');
  if (variables.length !== parsed.length) {
    throw new Error(`Give one equation for each variable. This system has ${parsed.length} equation(s) and ${variables.length} variable(s) (${variables.join(', ')}).`);
  }
  const size = variables.length;
  const augmented = parsed.map((equation) => [...variables.map((variable) => equation.coefficients[variable] || 0), -equation.constant]);
  const original = augmented.map((row) => [...row]);
  const tolerance = 1e-9;
  for (let column = 0; column < size; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < size; row += 1) {
      if (Math.abs(augmented[row][column]) > Math.abs(augmented[pivot][column])) pivot = row;
    }
    if (Math.abs(augmented[pivot][column]) < tolerance) {
      throw new Error('This system has no unique solution. The equations may be inconsistent or dependent (for example, parallel lines).');
    }
    if (pivot !== column) [augmented[pivot], augmented[column]] = [augmented[column], augmented[pivot]];
    const pivotValue = augmented[column][column];
    for (let index = 0; index <= size; index += 1) augmented[column][index] /= pivotValue;
    for (let row = 0; row < size; row += 1) {
      if (row === column) continue;
      const factor = augmented[row][column];
      if (factor === 0) continue;
      for (let index = 0; index <= size; index += 1) augmented[row][index] -= factor * augmented[column][index];
    }
  }
  const values: Record<string, number> = {};
  variables.forEach((variable, index) => {
    const value = augmented[index][size];
    if (!Number.isFinite(value)) throw new Error('The solution is not a finite number.');
    values[variable] = cleanZero(round(value, 9));
  });
  for (const row of original) {
    const residual = row.slice(0, size).reduce((total, coefficient, index) => total + coefficient * values[variables[index]], -row[size]);
    const scale = Math.max(1, ...row.map(Math.abs));
    if (Math.abs(residual) > 1e-5 * scale) throw new Error('The solution did not pass the substitution check. Check the equations.');
  }
  const formatRow = (row: number[]): string => '[ ' + row.slice(0, size).map((value) => fmt(value, 4)).join('  ') + ' | ' + fmt(row[size], 4) + ' ]';
  return {
    variables,
    values,
    steps: [
      `Write the equations with the variables ${variables.join(', ')} in the same order.`,
      `Augmented matrix: ${original.map(formatRow).join(' ')}`,
      'Use Gaussian elimination: pivot on the largest entry in each column, scale the pivot row and clear the column.',
      `Reduced matrix: ${augmented.map(formatRow).join(' ')}`,
      `Solution: ${variables.map((variable) => `${variable} = ${fmt(values[variable])}`).join(', ')}`,
      'Substitute the values back into every original equation; the left and right sides agree within rounding.',
    ],
  };
}

/* -------------------------------- limits ----------------------------------- */

const limitValueAt = (expression: string, x: number): number | null => {
  try {
    const value = evaluateExpression(expression, { x });
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
};

export interface LimitResult { value: number; left: number; right: number; difference: number; steps: string[]; }

/** Numeric two-sided limit at a finite point. Honest about missing sides or divergence. */
export function numericLimit(expression: string, point: number): LimitResult {
  const cleaned = expression.trim().replace(/[?.!]+$/, '');
  if (!cleaned) throw new Error('Enter an expression for the limit, for example: limit of (x^2 - 1)/(x - 1) as x -> 1.');
  if (!Number.isFinite(point)) throw new Error('The limit point must be a finite number. Limits at infinity are not supported.');
  const steps = [1e-2, 1e-3, 1e-4, 1e-5, 1e-6, 1e-7];
  const leftValues = steps.map((step) => limitValueAt(cleaned, point - step));
  const rightValues = steps.map((step) => limitValueAt(cleaned, point + step));
  const leftRaw = [...leftValues].reverse().find((value) => value !== null);
  const rightRaw = [...rightValues].reverse().find((value) => value !== null);
  if (leftRaw === undefined && rightRaw === undefined) {
    throw new Error(`The expression could not be evaluated near x = ${point}. Use x as the variable, for example x^2 + 1.`);
  }
  if (leftRaw === undefined || rightRaw === undefined) {
    const side = leftRaw === undefined ? 'left' : 'right';
    throw new Error(`The ${side} side is not defined near x = ${point}, so a finite two-sided limit could not be checked. Check the domain of the expression.`);
  }
  if (Math.abs(leftRaw) > 1e9 || Math.abs(rightRaw) > 1e9) {
    throw new Error(`The function does not stay finite near x = ${point}; its values grow beyond 1e+9. The limit is not finite.`);
  }
  const difference = Math.abs(leftRaw - rightRaw);
  if (difference > 1e-3) {
    throw new Error(`The left and right estimates do not agree near x = ${point} (left ${fmt(leftRaw)}, right ${fmt(rightRaw)}). A finite two-sided limit was not found.`);
  }
  const value = round((leftRaw + rightRaw) / 2, 6);
  return {
    value,
    left: round(leftRaw, 6),
    right: round(rightRaw, 6),
    difference: round(difference, 6),
    steps: [
      `Expression: ${cleaned}`,
      `Approach x = ${fmt(point)} from both sides with steps from 0.01 down to 0.0000001.`,
      `Left estimate (x = ${fmt(point)} − h): ${fmt(leftRaw)}`,
      `Right estimate (x = ${fmt(point)} + h): ${fmt(rightRaw)}`,
      `Difference between the estimates: ${fmt(difference, 6)}`,
      `Estimated limit: ${fmt(value, 6)}. This is a numeric two-sided estimate, not a symbolic proof.`,
    ],
  };
}

export { fmt as formatNumberShort };
