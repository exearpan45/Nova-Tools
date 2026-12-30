/**
 * Worker construction is a Trusted Types sink under the production CSP.
 * `new Worker('/assets/worker.js')` with a plain string throws
 * "This document requires 'TrustedScriptURL' assignment" in enforcing browsers.
 * Use the site's existing policy (or an allowed 'nova' policy) to mint a
 * TrustedScriptURL. Browsers without Trusted Types get the plain URL string.
 */
interface NovaTrustedTypesPolicy {
  createScriptURL?: (input: string) => unknown;
}

interface TrustedTypesScope {
  trustedTypes?: {
    createPolicy?: (name: string, rules: { createScriptURL: (input: string) => string }) => NovaTrustedTypesPolicy;
  };
  __novaTrustedTypes?: NovaTrustedTypesPolicy;
}

export function toTrustedScriptUrl(url: URL | string): string {
  const href = typeof url === 'string' ? url : url.href;
  const scope = globalThis as unknown as TrustedTypesScope;
  if (!scope.trustedTypes) return href;

  const existing = scope.__novaTrustedTypes;
  if (existing && typeof existing.createScriptURL === 'function') {
    try {
      // The runtime object is a TrustedScriptURL; the declared string type keeps
      // the Worker constructor signature valid in TypeScript.
      return existing.createScriptURL(href) as string;
    } catch {
      // Fall through and try an allowed policy below.
    }
  }

  try {
    const policy = scope.trustedTypes.createPolicy?.('nova', { createScriptURL: (input: string) => input });
    if (policy && typeof policy.createScriptURL === 'function') {
      return policy.createScriptURL(href) as string;
    }
  } catch {
    // Fall through to the plain URL; the caller reports a constructor failure.
  }

  return href;
}
