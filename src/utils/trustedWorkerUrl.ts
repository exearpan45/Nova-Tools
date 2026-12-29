/**
 * Convert a same-origin worker URL into a TrustedScriptURL when the page
 * enforces Trusted Types. The main window reuses the policy installed before
 * the app bundle; worker realms create the same narrowly-scoped policy once.
 */
type TrustedScriptUrlPolicy = {
  createScriptURL(value: string): unknown;
};

type TrustedTypesHost = typeof globalThis & {
  trustedTypes?: {
    createPolicy(
      name: string,
      rules: { createScriptURL(value: string): string },
    ): TrustedScriptUrlPolicy;
  };
  __novaTrustedTypes?: TrustedScriptUrlPolicy;
  location?: { href: string; origin: string };
};

export function toTrustedScriptURL(url: string | URL): string {
  const host = globalThis as TrustedTypesHost;
  const value = String(url);
  if (!host.trustedTypes) return value;

  let policy = host.__novaTrustedTypes;
  if (!policy) {
    policy = host.trustedTypes.createPolicy('nova', {
      createScriptURL(input: string) {
        const parsed = new URL(input, host.location?.href);
        if (!host.location || parsed.origin !== host.location.origin) {
          throw new TypeError('Blocked unexpected worker script URL');
        }
        return parsed.href;
      },
    });
    host.__novaTrustedTypes = policy;
  }

  // Keep the TrustedScriptURL object intact at runtime. The string cast is
  // only for TypeScript APIs whose DOM declarations predate Trusted Types.
  return policy.createScriptURL(value) as string;
}
