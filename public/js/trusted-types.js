(function () {
  if (!window.trustedTypes || typeof window.trustedTypes.createPolicy !== 'function') return;
  try {
    window.__novaTrustedTypes = window.trustedTypes.createPolicy('nova', {
      createHTML: function (value) {
        return value;
      },
      createScript: function (value) {
        return value;
      },
      createScriptURL: function (value) {
        var parsed = new URL(value, window.location.href);
        var external = [
          'https://www.googletagmanager.com',
          'https://pagead2.googlesyndication.com'
        ];
        if (parsed.origin === window.location.origin && parsed.pathname.charAt(0) === '/') {
          return parsed.href;
        }
        var allowed = external.some(function (origin) { return parsed.origin === origin; });
        if (allowed) return parsed.href;
        throw new TypeError('Blocked unexpected script URL');
      }
    });
  } catch (error) {
    // A policy with this name may already exist; keep the page working.
  }
})();

// Firebase Google sign-in sets a script URL as a plain string. Allow only Google's loader;
// returning null keeps every other plain string blocked, as before.
(function () {
  if (!window.trustedTypes || typeof window.trustedTypes.createPolicy !== 'function') return;
  try {
    window.trustedTypes.createPolicy('default', {
      createScriptURL: function (value) {
        return String(value).indexOf('https://apis.google.com/') === 0 ? value : null;
      }
    });
  } catch (error) {
    // Keep the page working if a default policy already exists.
  }
})();
