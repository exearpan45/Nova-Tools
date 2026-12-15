/**
 * Safe arithmetic parser for Ask NOVA.
 * Recursive descent, no eval, no Function constructor.
 */

type Token =
  | { type: 'number'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: string }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'comma' }
  | { type: 'end' };

export class MathError extends Error {}

const CONSTANTS: Record<string, number> = {
  pi: Math.PI, e: Math.E, tau: Math.PI * 2,
};

const FUNCTIONS: Record<string, { arity: number | [number, number]; fn: (...args: number[]) => number }> = {
  sin: { arity: 1, fn: Math.sin }, cos: { arity: 1, fn: Math.cos }, tan: { arity: 1, fn: Math.tan },
  asin: { arity: 1, fn: Math.asin }, acos: { arity: 1, fn: Math.acos }, atan: { arity: 1, fn: Math.atan },
  sinh: { arity: 1, fn: Math.sinh }, cosh: { arity: 1, fn: Math.cosh }, tanh: { arity: 1, fn: Math.tanh },
  sqrt: { arity: 1, fn: Math.sqrt }, cbrt: { arity: 1, fn: Math.cbrt }, abs: { arity: 1, fn: Math.abs },
  round: { arity: 1, fn: Math.round }, floor: { arity: 1, fn: Math.floor }, ceil: { arity: 1, fn: Math.ceil },
  exp: { arity: 1, fn: Math.exp }, ln: { arity: 1, fn: Math.log }, log: { arity: 1, fn: Math.log10 },
  log2: { arity: 1, fn: Math.log2 }, pow: { arity: 2, fn: Math.pow }, atan2: { arity: 2, fn: Math.atan2 },
  min: { arity: [1, 8], fn: Math.min }, max: { arity: [1, 8], fn: Math.max },
  fact: { arity: 1, fn: (n) => factorial(n) },
};

export function factorial(n: number): number {
  if (!Number.isInteger(n) || n < 0) throw new MathError('Factorial needs a whole number of 0 or more.');
  if (n > 170) throw new MathError('Factorial is too large to show as a normal number.');
  let total = 1;
  for (let i = 2; i <= n; i += 1) total *= i;
  return total;
}

function tokenize(source: string): Token[] {
  const input = source
    .replace(/[×✕]/g, '*')
    .replace(/[÷]/g, '/')
    .replace(/[−–—]/g, '-')
    .replace(/π/g, 'pi')
    .replace(/\bmod\b/gi, '%')
    .replace(/\bplus\b/gi, '+')
    .replace(/\bminus\b/gi, '-')
    .replace(/\btimes\b/gi, '*')
    .replace(/\bdivided by\b/gi, '/')
    .replace(/\bto the power of\b/gi, '^');
  const tokens: Token[] = [];
  let index = 0;
  while (index < input.length) {
    const char = input[index];
    if (/\s/.test(char)) { index += 1; continue; }
    if (/[0-9.]/.test(char)) {
      let raw = '';
      let seenDot = false;
      while (index < input.length) {
        const next = input[index];
        if (/[0-9]/.test(next)) { raw += next; index += 1; continue; }
        if (next === ',' && /[0-9]/.test(input[index + 1] || '')) { index += 1; continue; }
        if (next === '.' && !seenDot) { seenDot = true; raw += next; index += 1; continue; }
        if ((next === 'e' || next === 'E') && /[0-9+-]/.test(input[index + 1] || '')) {
          raw += next; index += 1;
          if (/[+-]/.test(input[index])) { raw += input[index]; index += 1; }
          continue;
        }
        break;
      }
      const value = Number(raw);
      if (!Number.isFinite(value)) throw new MathError(`“${raw}” is not a number.`);
      tokens.push({ type: 'number', value });
      continue;
    }
    if (/[a-zA-Z_]/.test(char)) {
      let name = '';
      while (index < input.length && /[a-zA-Z0-9_]/.test(input[index])) { name += input[index]; index += 1; }
      tokens.push({ type: 'ident', value: name.toLowerCase() });
      continue;
    }
    if ('+-*/^%!'.includes(char)) { tokens.push({ type: 'op', value: char }); index += 1; continue; }
    if (char === '(') { tokens.push({ type: 'lparen' }); index += 1; continue; }
    if (char === ')') { tokens.push({ type: 'rparen' }); index += 1; continue; }
    if (char === ',') { tokens.push({ type: 'comma' }); index += 1; continue; }
    throw new MathError(`Unexpected character “${char}”.`);
  }
  tokens.push({ type: 'end' });
  return tokens;
}

type Value = { value: number; percent: boolean };

class Parser {
  private tokens: Token[];
  private position = 0;
  private vars: Record<string, number>;
  private trace: string[];

  constructor(tokens: Token[], vars: Record<string, number>, trace: string[] = []) {
    this.tokens = tokens;
    this.vars = vars;
    this.trace = trace;
  }

  private peek(): Token { return this.tokens[this.position]; }
  private ahead(offset = 1): Token { return this.tokens[this.position + offset] || { type: 'end' }; }
  private next(): Token { return this.tokens[this.position++]; }
  private acceptOp(value: string): boolean {
    const token = this.peek();
    if (token.type === 'op' && token.value === value) { this.position += 1; return true; }
    return false;
  }

  parse(): number {
    const result = this.parseExpression();
    if (this.peek().type !== 'end') throw new MathError('The expression has extra characters.');
    if (!Number.isFinite(result.value)) throw new MathError('The result is not a finite number.');
    return result.value;
  }

  private parseExpression(): Value {
    let left = this.parseTerm();
    for (;;) {
      const token = this.peek();
      if (token.type !== 'op' || (token.value !== '+' && token.value !== '-')) break;
      this.next();
      const before = left.value;
      const right = this.parseTerm();
      const delta = right.percent ? left.value * right.value : right.value;
      const result = token.value === '+' ? left.value + delta : left.value - delta;
      this.trace.push(right.percent
        ? `Apply ${token.value === '+' ? 'percentage addition' : 'percentage subtraction'}: ${before} ${token.value} (${right.value * 100}%) = ${result}`
        : `Add/subtract: ${before} ${token.value} ${right.value} = ${result}`);
      left = { value: result, percent: false };
    }
    return left;
  }

  private startsPrimary(token: Token): boolean {
    return token.type === 'number' || token.type === 'ident' || token.type === 'lparen';
  }

  private parseTerm(): Value {
    let left = this.parseUnary();
    for (;;) {
      const token = this.peek();
      if (token.type === 'op' && (token.value === '*' || token.value === '/')) {
        this.next();
        const before = left.value;
        const right = this.parseUnary();
        if (token.value === '/' && right.value === 0) throw new MathError('Division by zero is not allowed.');
        const result = token.value === '*' ? before * right.value : before / right.value;
        this.trace.push(`${token.value === '*' ? 'Multiply' : 'Divide'} before addition/subtraction: ${before} ${token.value === '*' ? '×' : '÷'} ${right.value} = ${result}`);
        left = { value: result, percent: false };
        continue;
      }
      if (token.type === 'op' && token.value === '%' && this.startsPrimary(this.ahead())) {
        this.next();
        const before = left.value;
        const right = this.parseUnary();
        if (right.value === 0) throw new MathError('Modulo by zero is not allowed.');
        const result = before % right.value;
        this.trace.push(`Remainder: ${before} mod ${right.value} = ${result}`);
        left = { value: result, percent: false };
        continue;
      }
      if (token.type === 'op' && token.value === '%') {
        this.next();
        left = { value: left.value / 100, percent: true };
        continue;
      }
      if (this.startsPrimary(token)) {
        const right = this.parseUnary();
        left = { value: left.value * right.value, percent: false };
        continue;
      }
      break;
    }
    return left;
  }

  private parseUnary(): Value {
    if (this.acceptOp('-')) {
      const inner = this.parseUnary();
      return { value: -inner.value, percent: inner.percent };
    }
    if (this.acceptOp('+')) return this.parseUnary();
    return this.parsePower();
  }

  private parsePower(): Value {
    const base = this.parsePostfix();
    if (this.acceptOp('^')) {
      const exponent = this.parseUnary();
      const result = Math.pow(base.value, exponent.value);
      if (!Number.isFinite(result)) throw new MathError('That power cannot be calculated.');
      this.trace.push(`Evaluate the exponent: ${base.value}^${exponent.value} = ${result}`);
      return { value: result, percent: false };
    }
    return base;
  }

  private parsePostfix(): Value {
    let result = this.parsePrimary();
    for (;;) {
      if (this.acceptOp('!')) {
        const before = result.value;
        const value = factorial(before);
        this.trace.push(`Factorial: ${before}! = ${value} (multiply the positive integers down to 1)`);
        result = { value, percent: false };
        continue;
      }
      break;
    }
    return result;
  }

  private parsePrimary(): Value {
    const token = this.next();
    if (token.type === 'number') return { value: token.value, percent: false };
    if (token.type === 'lparen') {
      const inner = this.parseExpression();
      if (this.next().type !== 'rparen') throw new MathError('A closing bracket is missing.');
      return { value: inner.value, percent: false };
    }
    if (token.type === 'ident') {
      const name = token.value;
      if (this.peek().type === 'lparen') {
        this.next();
        const args: number[] = [];
        if (this.peek().type !== 'rparen') {
          for (;;) {
            args.push(this.parseExpression().value);
            if (this.peek().type === 'comma') { this.next(); continue; }
            break;
          }
        }
        if (this.next().type !== 'rparen') throw new MathError('A closing bracket is missing.');
        const fn = FUNCTIONS[name];
        if (!fn) throw new MathError(`Unknown function “${name}”.`);
        const [min, max] = Array.isArray(fn.arity) ? fn.arity : [fn.arity, fn.arity];
        if (args.length < min || args.length > max) throw new MathError(`${name}() needs ${min === max ? min : `${min}–${max}`} value(s).`);
        const value = fn.fn(...args);
        if (!Number.isFinite(value)) throw new MathError(`${name}() could not be calculated for those values.`);
        this.trace.push(`Evaluate the ${name} function: ${name}(${args.join(', ')}) = ${value}`);
        return { value, percent: false };
      }
      if (name in CONSTANTS) return { value: CONSTANTS[name], percent: false };
      if (name in this.vars) return { value: this.vars[name], percent: false };
      throw new MathError(`Unknown name “${name}”.`);
    }
    throw new MathError('The expression is incomplete.');
  }
}

export function evaluateExpression(expression: string, vars: Record<string, number> = {}): number {
  const cleaned = expression.trim();
  if (!cleaned) throw new MathError('Enter an expression.');
  return new Parser(tokenize(cleaned), vars).parse();
}

/** Evaluate safely while recording the actual operations in parser order. */
export function evaluateExpressionWithSteps(expression: string, vars: Record<string, number> = {}): { value: number; steps: string[] } {
  const cleaned = expression.trim();
  if (!cleaned) throw new MathError('Enter an expression.');
  const steps: string[] = [];
  const value = new Parser(tokenize(cleaned), vars, steps).parse();
  return { value, steps };
}

export function tryEvaluateExpression(expression: string, vars: Record<string, number> = {}): number | null {
  try { return evaluateExpression(expression, vars); } catch { return null; }
}

/** Remove words that turn a sentence into a calculation. */
export function mathExpressionFromText(text: string): string {
  return text
    .replace(/^(please\s+)?(calculate|compute|evaluate|work out|solve|what is|what's|how much is)\s+/i, '')
    .replace(/[?=]+\s*$/g, '')
    .replace(/\b(rupees?|rs\.?|inr|usd|dollars?)\b/gi, '')
    .replace(/₹|\$/g, '')
    .trim();
}

export function formatNumber(value: number, maxFractionDigits = 6): string {
  if (!Number.isFinite(value)) return '—';
  return value.toLocaleString('en-IN', { maximumFractionDigits: maxFractionDigits });
}

export function formatCurrencyINR(value: number): string {
  return '₹' + (Math.round(value * 100) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
