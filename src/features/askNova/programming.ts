/**
 * Local static helpers for Ask NOVA developer mode: language detection,
 * pattern-based code review, code explanation and a documentation outline.
 * Nothing here executes user code.
 */

export type IssueSeverity = 'high' | 'medium' | 'low';

export interface CodeIssue {
  severity: IssueSeverity;
  line: number;
  title: string;
  detail: string;
  fix: string;
}

export interface CodeReview {
  language: string;
  lines: number;
  issues: CodeIssue[];
  summary: string;
}

const JS_FAMILY = ['JavaScript', 'JavaScript (Node.js)', 'TypeScript', 'React (JSX)'];

/** Detect the likely language from code text only. This is a heuristic, not a compiler. */
export function detectLanguage(code: string): string {
  const trimmed = code.trim();
  if (!trimmed) return 'Plain text';
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try { JSON.parse(trimmed); return 'JSON'; }
    catch { if (/^\{[\s\S]*"[\w-]+"\s*:/.test(trimmed)) return 'JSON'; }
  }
  if (/<!doctype\s+html|<html[\s>]|<body[\s>]|<head[\s>]/i.test(trimmed)) return 'HTML';
  if (/(?:import\s+React|from\s+['"]react['"]|useState\s*\(|useEffect\s*\(|className=)/.test(trimmed) && /return\s*\(|<\w+[\s>]/.test(trimmed)) return 'React (JSX)';
  if (/^\s*(?:SELECT|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM|CREATE\s+TABLE|ALTER\s+TABLE|WITH\s+\w+\s+AS)\b/im.test(trimmed)) return 'SQL';
  if (/(?:^|\n)\s*(?:def\s+\w+\s*\(|from\s+\w+\s+import\s+|import\s+\w+\s*$|if\s+__name__\s*==)/m.test(trimmed)
    || (/:\s*\n\s{2,}\S/.test(trimmed) && /\b(?:def|elif|print\s*\(|None|True|False)\b/.test(trimmed))) return 'Python';
  if (/\bpublic\s+(?:final\s+)?class\b|\bSystem\.out\.print|\bpublic\s+static\s+void\s+main\b|\bpackage\s+[\w.]+\s*;/i.test(trimmed)) return 'Java';
  if (/#include\s*</.test(trimmed)) {
    if (/std::|\bcout\b|\bcin\b|\bvector\s*<|\bstring\s*>|using\s+namespace\s+std/.test(trimmed)) return 'C++';
    return 'C';
  }
  if (/\b(?:interface|type)\s+\w+\s*(?:=|\{)|\b(?:const|let|function)\s+\w+[^;\n]*:\s*(?:string|number|boolean|void|Promise)/.test(trimmed)) return 'TypeScript';
  if (/^\s*(?:[.#]?[\w-]+[^{}]*\{[^{}]*:[^{}]*;?\s*\}|@media\b|[a-z-]+\s*:\s*[^;]+;\s*\})/m.test(trimmed) && !/\b(?:function|const|let|var|=>|return)\b/.test(trimmed)) return 'CSS';
  if (/require\s*\(\s*['"]|module\.exports|process\.env|\bhttp\.createServer\b/.test(trimmed)) return 'JavaScript (Node.js)';
  if (/\b(?:document|window|console|localStorage)\.|\b(?:innerHTML|querySelector|getElementById|addEventListener|JSON\.(?:parse|stringify))\b/.test(trimmed)) return 'JavaScript';
  if (/\b(?:gets|strcpy|strcat|sprintf|scanf|printf|malloc|free|sizeof)\s*\(/.test(trimmed) && !/\b(?:function|const|let|var|console\.|document\.)\b/.test(trimmed)) return 'C';
  if (/\b(?:const|let|var|function|=>|class|import|export)\b/.test(trimmed)) return 'JavaScript';
  return 'Plain text';
}

const OPEN = '([{';
const CLOSE = ')]}';
const PAIRS: Record<string, string> = { ')': '(', ']': '[', '}': '{' };

function bracketIssues(code: string, language: string): CodeIssue[] {
  const lines = code.split('\n');
  const stack: { char: string; line: number }[] = [];
  const issues: CodeIssue[] = [];
  let quote: string | null = null;
  let triple: string | null = null;
  let inBlockComment = false;
  let escape = false;
  const hashComments = language === 'Python';
  const dashComments = language === 'SQL';
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const line = lines[lineIndex];
    let inLineComment = false;
    let index = 0;
    while (index < line.length) {
      const char = line[index];
      const next = line[index + 1] || '';
      if (inLineComment) break;
      if (inBlockComment) {
        if (char === '*' && next === '/') { inBlockComment = false; index += 2; } else index += 1;
        continue;
      }
      if (triple) {
        if (line.startsWith(triple, index)) { triple = null; index += 3; } else index += 1;
        continue;
      }
      if (quote) {
        if (escape) { escape = false; index += 1; continue; }
        if (char === '\\') { escape = true; index += 1; continue; }
        if (char === quote) quote = null;
        index += 1;
        continue;
      }
      if (hashComments && char === '#') { inLineComment = true; break; }
      if (dashComments && char === '-' && next === '-') { inLineComment = true; break; }
      if (char === '/' && next === '/') { inLineComment = true; break; }
      if (char === '/' && next === '*') { inBlockComment = true; index += 2; continue; }
      if (hashComments && (line.startsWith('"""', index) || line.startsWith("'''", index))) {
        triple = line.slice(index, index + 3);
        index += 3;
        continue;
      }
      if (char === '"' || char === "'" || char === '`') { quote = char; index += 1; continue; }
      if (OPEN.includes(char)) { stack.push({ char, line: lineIndex + 1 }); index += 1; continue; }
      if (CLOSE.includes(char)) {
        const top = stack.pop();
        if (!top || top.char !== PAIRS[char]) {
          issues.push({
            severity: 'high', line: lineIndex + 1, title: `Unexpected closing “${char}”`,
            detail: `Line ${lineIndex + 1} closes “${char}” without a matching opening bracket.`,
            fix: 'Check the brackets before this line.',
          });
          if (issues.length >= 3) return issues;
        }
        index += 1;
        continue;
      }
      index += 1;
    }
  }
  if (stack.length) {
    const last = stack[stack.length - 1];
    issues.push({
      severity: 'high', line: last.line, title: `Unclosed “${last.char}”`,
      detail: `Line ${last.line} opens “${last.char}” but it is not closed before the end of the code.`,
      fix: 'Close the bracket or remove the extra opening bracket.',
    });
  }
  return issues;
}

/** Pattern-based static review. Reports common risks with line numbers; does not execute code. */
export function reviewCode(code: string): CodeReview {
  if (!code.trim()) throw new Error('Paste the code after a colon or on a new line.');
  const language = detectLanguage(code);
  const lines = code.split('\n');
  const issues: CodeIssue[] = [];
  const seen = new Set<string>();
  const add = (issue: CodeIssue) => {
    const key = `${issue.line}|${issue.title}`;
    if (!seen.has(key)) { seen.add(key); issues.push(issue); }
  };
  const eachLine = (pattern: RegExp, create: (line: number, text: string) => CodeIssue) => {
    lines.forEach((text, index) => { if (pattern.test(text)) add(create(index + 1, text)); });
  };
  const lineOf = (pattern: RegExp): number => {
    const index = lines.findIndex((line) => pattern.test(line));
    return index >= 0 ? index + 1 : 1;
  };

  if (language === 'JSON') {
    try { JSON.parse(code); } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown JSON error';
      const position = /position\s+(\d+)/i.exec(message);
      let line = 1;
      if (position) {
        const offset = Number(position[1]);
        line = code.slice(0, offset).split('\n').length;
      }
      add({
        severity: 'high', line, title: 'Invalid JSON',
        detail: `JSON parsing failed near line ${line}: ${message}`,
        fix: 'Check commas, quotes, brackets and trailing commas near that position.',
      });
    }
    const summary = issues.length ? `1 static risk: 1 high, 0 medium, 0 low.` : 'No common static risks were found.';
    return { language, lines: lines.length, issues, summary };
  }

  if (!['HTML', 'React (JSX)'].includes(language)) {
    for (const issue of bracketIssues(code, language)) add(issue);
  }

  const isScript = JS_FAMILY.includes(language);
  const isJavaScript = ['JavaScript', 'JavaScript (Node.js)', 'TypeScript', 'React (JSX)'].includes(language);
  const isPython = language === 'Python';
  const isJava = language === 'Java';
  const isCLike = ['C', 'C++'].includes(language);

  const secretPattern = /(?:password|passwd|pwd|api[_-]?key|secret|access[_-]?token|auth[_-]?token)['"]?\s*[:=]\s*['"][^'"]{4,}['"]/i;
  eachLine(secretPattern, (line) => ({
    severity: 'high', line, title: 'Possible hard-coded secret',
    detail: 'A secret-like value is written directly in the source code.',
    fix: 'Move secrets to environment variables or a secret store. Replace the value if it was ever real.',
  }));

  if (isJavaScript || isPython || isJava || isCLike) {
    eachLine(/(?:SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM)[^\n]*['"]\s*\+/i, (line) => ({
      severity: 'high', line, title: 'SQL built by string concatenation',
      detail: 'Joining input into a SQL string can allow SQL injection.',
      fix: 'Use parameterised queries with placeholders instead of string concatenation.',
    }));
  }

  if (isScript) {
    eachLine(/\bvar\s+[A-Za-z_$]/, (line) => ({
      severity: 'medium', line, title: 'Uses var',
      detail: 'var is function-scoped and can be redeclared in the same scope.',
      fix: 'Use let for values that change and const for values that do not.',
    }));
    eachLine(/(^|[^=!<>])[=!]=([^=]|$)/, (line) => ({
      severity: 'medium', line, title: 'Loose equality comparison',
      detail: '== and != convert types before comparing, which can hide bugs.',
      fix: 'Use === and !== for predictable comparisons.',
    }));
    eachLine(/\beval\s*\(/, (line) => ({
      severity: 'high', line, title: 'Dynamic code execution',
      detail: 'eval runs text as code and is a security risk with untrusted input.',
      fix: 'Use JSON.parse for data, or write explicit logic instead of eval.',
    }));
    eachLine(/\.innerHTML\s*=/, (line) => ({
      severity: 'high', line, title: 'HTML injection risk',
      detail: 'Assigning innerHTML can run injected markup.',
      fix: 'Use textContent for plain text, or clean the HTML with a trusted sanitiser first.',
    }));
    eachLine(/document\.write\s*\(/, (line) => ({
      severity: 'medium', line, title: 'document.write call',
      detail: 'document.write rewrites the page and is easy to misuse.',
      fix: 'Use DOM methods such as append or textContent.',
    }));
    eachLine(/catch\s*\([^)]*\)\s*\{\s*\}/, (line) => ({
      severity: 'medium', line, title: 'Empty catch block',
      detail: 'Errors are swallowed silently, so failures are hard to find.',
      fix: 'Log or handle the error inside the catch block.',
    }));
    eachLine(/console\.log\s*\(/, (line) => ({
      severity: 'low', line, title: 'Debug output',
      detail: 'Console output is left in the code.',
      fix: 'Remove debug logs, or use a logger that you can switch off.',
    }));
    if (language === 'React (JSX)') {
      eachLine(/dangerouslySetInnerHTML/, (line) => ({
        severity: 'high', line, title: 'Raw HTML injection risk',
        detail: 'dangerouslySetInnerHTML renders untrusted HTML directly.',
        fix: 'Clean the HTML first, or render the text as children.',
      }));
      if (/\.map\s*\(/.test(code) && !/\bkey\s*=/.test(code)) {
        add({
          severity: 'low', line: lineOf(/\.map\s*\(/), title: 'List render may need keys',
          detail: 'A .map() render was found without a key prop.',
          fix: 'Add a stable key such as key={item.id} to each list item.',
        });
      }
    }
    if (language === 'TypeScript') {
      eachLine(/:\s*any\b/, (line) => ({
        severity: 'low', line, title: 'Explicit any type',
        detail: 'any turns off type checking for that value.',
        fix: 'Use a specific type, a union, or unknown with a narrowing check.',
      }));
    }
  }

  if (isPython) {
    eachLine(/^\s*except\s*:/, (line) => ({
      severity: 'medium', line, title: 'Bare except clause',
      detail: 'A bare except catches every error, including exit signals and keyboard interrupts.',
      fix: 'Catch a specific error, for example: except ValueError:',
    }));
    eachLine(/==\s*None|!=\s*None/, (line) => ({
      severity: 'medium', line, title: 'Compares to None with equality',
      detail: 'None should be checked by identity, not equality.',
      fix: 'Use is None or is not None.',
    }));
    eachLine(/\b(?:eval|exec)\s*\(/, (line) => ({
      severity: 'high', line, title: 'Dynamic code execution',
      detail: 'eval and exec run text as code and are risky with outside input.',
      fix: 'Use ast.literal_eval for simple data, or explicit code paths.',
    }));
    eachLine(/def\s+\w+\s*\([^)]*=\s*(?:\[\]|\{\})/, (line) => ({
      severity: 'medium', line, title: 'Mutable default argument',
      detail: 'A list or dict default is shared between calls, so changes leak.',
      fix: 'Use None as the default and create the list or dict inside the function.',
    }));
    eachLine(/\bprint\s*\(/, (line) => ({
      severity: 'low', line, title: 'Debug output',
      detail: 'Print output is left in the code.',
      fix: 'Remove debug prints, or use the logging module.',
    }));
  }

  if (language === 'SQL') {
    eachLine(/SELECT\s+\*/i, (line) => ({
      severity: 'low', line, title: 'Selects every column',
      detail: 'SELECT * can move extra data and breaks when columns change.',
      fix: 'List only the columns you need.',
    }));
    if (/\bUPDATE\b/i.test(code) && !/\bWHERE\b/i.test(code)) {
      add({
        severity: 'high', line: lineOf(/\bUPDATE\b/i), title: 'UPDATE without WHERE',
        detail: 'This statement updates every row in the table.',
        fix: 'Add a WHERE clause that limits the affected rows, and test it on a copy first.',
      });
    }
    if (/\bDELETE\b/i.test(code) && !/\bWHERE\b/i.test(code)) {
      add({
        severity: 'high', line: lineOf(/\bDELETE\b/i), title: 'DELETE without WHERE',
        detail: 'This statement deletes every row in the table.',
        fix: 'Add a WHERE clause that limits the deleted rows, and test it on a copy first.',
      });
    }
    eachLine(/DROP\s+(?:TABLE|DATABASE|SCHEMA)/i, (line) => ({
      severity: 'medium', line, title: 'Destructive DDL statement',
      detail: 'DROP removes data permanently.',
      fix: 'Confirm the target, take a backup and restrict who can run this statement.',
    }));
    eachLine(/OR\s+1\s*=\s*1/i, (line) => ({
      severity: 'high', line, title: 'Possible SQL injection condition',
      detail: 'A condition that is always true is a common injection pattern.',
      fix: 'Use parameterised queries and never paste user input into SQL conditions.',
    }));
  }

  if (language === 'HTML') {
    if (/<html\b/i.test(code) && !/<!doctype\s+html/i.test(code)) {
      add({
        severity: 'low', line: lineOf(/<html\b/i), title: 'Missing HTML doctype',
        detail: 'The page does not start with a HTML5 doctype.',
        fix: 'Start the file with <!DOCTYPE html>.',
      });
    }
    eachLine(/<img\b(?![^>]*\balt\s*=)[^>]*>/i, (line) => ({
      severity: 'medium', line, title: 'Image without alt text',
      detail: 'Screen readers need alt text for images.',
      fix: 'Add alt="" for decorative images, or a short description for meaningful images.',
    }));
    eachLine(/\son(?:click|load|error|mouseover|change|submit|input|focus|blur)\s*=/i, (line) => ({
      severity: 'medium', line, title: 'Inline event handler',
      detail: 'Inline handlers make a Content Security Policy harder to apply.',
      fix: 'Attach the event with addEventListener in a script file.',
    }));
    if (/<head\b/i.test(code) && !/<title\b/i.test(code)) {
      add({
        severity: 'low', line: lineOf(/<head\b/i), title: 'Missing page title',
        detail: 'The head section has no title element.',
        fix: 'Add a short descriptive <title> inside <head>.',
      });
    }
  }

  if (isJava) {
    eachLine(/System\.out\.print(?:ln)?\s*\(/, (line) => ({
      severity: 'low', line, title: 'Debug output',
      detail: 'Console output is left in the code.',
      fix: 'Remove debug prints, or use a logger.',
    }));
    eachLine(/==\s*"|"\s*==/, (line) => ({
      severity: 'medium', line, title: 'Compares strings with ==',
      detail: '== compares object identity in Java, not text content.',
      fix: 'Use value.equals(text) or Objects.equals(a, b).',
    }));
  }

  if (isCLike) {
    eachLine(/\bgets\s*\(/, (line) => ({
      severity: 'high', line, title: 'Unsafe gets call',
      detail: 'gets cannot check the buffer size and can overwrite memory.',
      fix: 'Use fgets with the buffer size instead.',
    }));
    eachLine(/\b(?:strcpy|strcat|sprintf)\s*\(/, (line) => ({
      severity: 'medium', line, title: 'Unbounded string function',
      detail: 'These functions can write past the end of the buffer.',
      fix: 'Use size-limited versions such as snprintf, strncpy or strncat.',
    }));
    eachLine(/\bscanf\s*\(\s*"[^"]*%s/, (line) => ({
      severity: 'medium', line, title: 'Unbounded scanf string input',
      detail: 'The %s conversion has no width limit, so long input can overflow the buffer.',
      fix: 'Limit the width, for example %31s, or read a line with fgets.',
    }));
    eachLine(/\bmalloc\s*\(/, (line) => ({
      severity: 'low', line, title: 'Manual memory allocation',
      detail: 'Allocated memory needs a NULL check and must be freed on every path.',
      fix: 'Check the returned pointer and pair malloc with free.',
    }));
  }

  if (language === 'CSS') {
    eachLine(/!important/i, (line) => ({
      severity: 'low', line, title: '!important override',
      detail: '!important makes later style changes harder.',
      fix: 'Use a more specific selector or fix the order of the rules.',
    }));
  }

  eachLine(/\b(?:TODO|FIXME)\b/, (line) => ({
    severity: 'low', line, title: 'Unfinished work marker',
    detail: 'A TODO or FIXME marker is left in the code.',
    fix: 'Resolve it, or link it to a tracked task.',
  }));

  const severityRank: Record<IssueSeverity, number> = { high: 0, medium: 1, low: 2 };
  issues.sort((a, b) => severityRank[a.severity] - severityRank[b.severity] || a.line - b.line);
  const limited = issues.slice(0, 40);
  const high = limited.filter((issue) => issue.severity === 'high').length;
  const medium = limited.filter((issue) => issue.severity === 'medium').length;
  const low = limited.filter((issue) => issue.severity === 'low').length;
  const summary = limited.length ? `${limited.length} static risk(s): ${high} high, ${medium} medium, ${low} low.` : 'No common static risks were found.';
  return { language, lines: lines.length, issues: limited, summary };
}

export interface FunctionInfo { name: string; params: string; line: number }

export interface CodeExplanation {
  language: string;
  lines: number;
  functions: FunctionInfo[];
  classes: { name: string; line: number }[];
  imports: number;
  loops: number;
  conditions: number;
  comments: number;
  async: boolean;
  notes: string[];
  reviewSummary: string;
  mainRisks: string[];
}

const KEYWORDS = new Set(['if', 'for', 'while', 'switch', 'catch', 'function', 'return', 'else', 'do', 'new', 'delete', 'throw', 'try', 'foreach', 'using']);

function findFunctions(code: string, language: string, lines: string[]): FunctionInfo[] {
  const found: FunctionInfo[] = [];
  const seen = new Set<string>();
  const add = (name: string, params: string, line: number) => {
    if (!name || KEYWORDS.has(name.toLowerCase())) return;
    const key = `${name}@${line}`;
    if (seen.has(key)) return;
    seen.add(key);
    found.push({ name, params: params.trim().replace(/\s+/g, ' '), line });
  };
  const isScript = JS_FAMILY.includes(language);
  if (isScript) {
    for (const match of code.matchAll(/\bfunction\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)/g)) {
      add(match[1], match[2], code.slice(0, match.index).split('\n').length);
    }
    for (const match of code.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\(([^)]*)\)\s*=>/g)) {
      add(match[1], match[2], code.slice(0, match.index).split('\n').length);
    }
    lines.forEach((text, index) => {
      const match = /^\s*(?:(?:public|private|protected|static|async|get|set)\s+)*([A-Za-z_$][\w$]*)\s*\(([^)]*)\)\s*\{/.exec(text);
      if (match) add(match[1], match[2], index + 1);
    });
  } else if (language === 'Python') {
    for (const match of code.matchAll(/\bdef\s+([A-Za-z_]\w*)\s*\(([^)]*)\)/g)) {
      add(match[1], match[2], code.slice(0, match.index).split('\n').length);
    }
  } else if (language === 'Java' || language === 'C' || language === 'C++') {
    lines.forEach((text, index) => {
      if (/^\s*(?:if|for|while|switch|catch|else|do|try)\b/.test(text)) return;
      const match = /^\s*(?:[\w<>:\s*&[\]]+?)\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*(?:const\s*)?\{/.exec(text);
      if (match) add(match[1], match[2], index + 1);
    });
  }
  return found;
}

/** Build a structured static explanation of code. It never runs the code. */
export function explainCode(code: string): CodeExplanation {
  const language = detectLanguage(code);
  const lines = code.split('\n');
  const functions = findFunctions(code, language, lines);
  const classes: { name: string; line: number }[] = [];
  for (const match of code.matchAll(/\bclass\s+([A-Za-z_$][\w$]*)/g)) {
    classes.push({ name: match[1], line: code.slice(0, match.index).split('\n').length });
  }
  const imports = (code.match(/^\s*(?:import\b|from\s+\w+\s+import\b|require\s*\(|#include\b)/gm) || []).length;
  const loops = (code.match(/\b(?:for|while)\b/g) || []).length;
  const conditions = (code.match(/\b(?:if|elif|switch|case)\b/g) || []).length;
  const async = /\b(?:async|await|Promise|\.then\s*\()\b/.test(code);
  const comments = lines.filter((line) => /^\s*(?:\/\/|#|\/\*|\*|--|<!--)/.test(line)).length;
  const notes: string[] = [];
  if (language === 'JSON') {
    try {
      const parsed: unknown = JSON.parse(code);
      if (Array.isArray(parsed)) notes.push(`Top-level JSON array with ${parsed.length} item(s).`);
      else if (parsed && typeof parsed === 'object') {
        const entries = Object.entries(parsed as Record<string, unknown>);
        notes.push(`Top-level JSON object with ${entries.length} key(s): ${entries.map(([key, value]) => `${key} (${Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value})`).join(', ')}.`);
      } else notes.push('Top-level JSON value is a primitive.');
    } catch {
      notes.push('The text is not valid JSON.');
    }
  }
  if (language === 'HTML') {
    const images = (code.match(/<img\b/gi) || []).length;
    const links = (code.match(/<a\b/gi) || []).length;
    const scripts = (code.match(/<script\b/gi) || []).length;
    const forms = (code.match(/<form\b/gi) || []).length;
    notes.push(`HTML document with ${images} image(s), ${links} link(s), ${forms} form(s) and ${scripts} script block(s).`);
  }
  if (language === 'CSS') {
    notes.push(`CSS with ${(code.match(/\{/g) || []).length} rule block(s) and ${(code.match(/!important/g) || []).length} !important declaration(s).`);
  }
  if (language === 'SQL') {
    const statements = ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'ALTER', 'DROP'].filter((word) => new RegExp(`\\b${word}\\b`, 'i').test(code));
    notes.push(statements.length ? `SQL statements found: ${statements.join(', ')}.` : 'No common SQL statement keyword was found.');
  }
  if (language === 'React (JSX)') {
    const hooks = [...new Set(code.match(/\buse[A-Z]\w+/g) || [])];
    if (hooks.length) notes.push(`React hooks used: ${hooks.join(', ')}.`);
  }
  if (language === 'JavaScript (Node.js)') notes.push('Node.js globals or module calls were detected (require, process or http).');
  if (functions.length) notes.push(`Functions or methods: ${functions.slice(0, 8).map((item) => `${item.name}(${item.params})`).join(', ')}.`);
  if (classes.length) notes.push(`Classes: ${classes.map((item) => item.name).join(', ')}.`);
  notes.push(`${loops} loop(s), ${conditions} conditional(s), ${comments} comment line(s), ${imports} import/include line(s).`);
  notes.push(async ? 'Asynchronous work is present. Check error handling around awaited calls.' : 'No asynchronous calls were detected.');
  const review = reviewCode(code);
  const mainRisks = review.issues.filter((issue) => issue.severity !== 'low').slice(0, 4).map((issue) => `${issue.title} (line ${issue.line})`);
  if (mainRisks.length) notes.push(`Static review found: ${mainRisks.join('; ')}.`);
  return {
    language, lines: lines.length, functions, classes, imports, loops, conditions, comments, async,
    notes, reviewSummary: review.summary, mainRisks,
  };
}

/** Create a Markdown documentation outline from code structure. */
export function documentCode(code: string): string {
  const info = explainCode(code);
  const review = reviewCode(code);
  const sections: string[] = [
    `### Code documentation — ${info.language}`,
    '',
    `**Overview:** ${info.lines} line(s), ${info.functions.length} function(s)/method(s)${info.classes.length ? `, ${info.classes.length} class(es)` : ''}, ${info.imports} import(s), ${info.loops} loop(s), ${info.conditions} conditional(s).`,
    '',
  ];
  if (info.functions.length) {
    sections.push('#### Functions and methods', ...info.functions.map((item) => `- \`${item.name}(${item.params})\` — line ${item.line}`), '');
  }
  if (info.classes.length) {
    sections.push('#### Classes', ...info.classes.map((item) => `- \`${item.name}\` — line ${item.line}`), '');
  }
  sections.push('#### Structure notes', ...info.notes.map((note) => `- ${note}`), '');
  sections.push('#### Static review', `- ${review.summary}`);
  for (const issue of review.issues.slice(0, 6)) sections.push(`- **${issue.severity.toUpperCase()} · line ${issue.line} — ${issue.title}:** ${issue.fix}`);
  sections.push('', '#### Limits', 'This is a static outline from the code text. It does not run the code or prove that it is correct.');
  return sections.join('\n');
}
