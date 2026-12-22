export type ErrorCategory = 'load' | 'memory' | 'permission' | 'parse' | 'cancelled' | 'internal' | 'unknown';

export interface UserFacingError {
  category: ErrorCategory;
  title: string;
  message: string;
  canRetry: boolean;
}

/**
 * Categorise an unexpected error without returning its raw message, stack or
 * any user input. This keeps technical details out of the interface while the
 * activity reporter keeps only the error name.
 */
export function classifyError(error: unknown): ErrorCategory {
  if (!error) return 'unknown';
  const name = typeof error === 'object' && 'name' in error ? String((error as { name?: unknown }).name || '') : '';
  const message = typeof error === 'object' && 'message' in error
    ? String((error as { message?: unknown }).message || '')
    : '';
  const code = typeof error === 'object' && 'code' in error ? String((error as { code?: unknown }).code || '') : '';
  const haystack = `${name} ${message} ${code}`;

  if (name === 'AbortError' || /aborted|cancelled|canceled/i.test(message)) return 'cancelled';
  if (
    name === 'ChunkLoadError'
    || /dynamically imported module|importing a module script|loading chunk|failed to fetch|networkerror|load failed/i.test(haystack)
  ) return 'load';
  if (
    name === 'QuotaExceededError'
    || /out of memory|allocation failed|array buffer|quota|storage is full|heap/i.test(haystack)
  ) return 'memory';
  if (
    name === 'SecurityError'
    || name === 'NotAllowedError'
    || /permission|not allowed|denied|blocked by/i.test(haystack)
  ) return 'permission';
  if (name === 'SyntaxError' || /unexpected token|invalid json|could not parse|parse error/i.test(message)) return 'parse';
  if (error instanceof TypeError || error instanceof ReferenceError || error instanceof RangeError || name === 'TypeError' || name === 'ReferenceError') {
    return 'internal';
  }
  return 'unknown';
}

const MESSAGES: Record<ErrorCategory, Omit<UserFacingError, 'category'>> = {
  load: {
    title: 'This part could not be loaded',
    message: 'The page could not fetch the code it needs. Check your connection and try again.',
    canRetry: true,
  },
  memory: {
    title: 'Not enough browser memory',
    message: 'The input or file is too large for the available browser memory. Try a smaller file or close some other tabs.',
    canRetry: true,
  },
  permission: {
    title: 'The browser blocked this action',
    message: 'This feature needs permission from your browser. Allow it for this site, then try again.',
    canRetry: true,
  },
  parse: {
    title: 'The input could not be read',
    message: 'The input format was not recognised. Check the text or file and try again.',
    canRetry: true,
  },
  cancelled: {
    title: 'The operation was stopped',
    message: 'The task stopped before it finished. You can start it again when ready.',
    canRetry: true,
  },
  internal: {
    title: 'This tool hit an unexpected error',
    message: 'The tool could not complete that action. Reset the tool and try again.',
    canRetry: true,
  },
  unknown: {
    title: 'Something went wrong',
    message: 'An unexpected issue occurred in this view. Reset the tool and try again.',
    canRetry: true,
  },
};

/** Friendly title and message for any thrown value. Never includes raw error text. */
export function describeErrorForUser(error: unknown): UserFacingError {
  const category = classifyError(error);
  return { category, ...MESSAGES[category] };
}
