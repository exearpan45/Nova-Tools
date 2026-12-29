(function () {
  if (!window.trustedTypes || typeof window.trustedTypes.createPolicy !== 'function') return;

  function safeScriptUrl(value) {
    var parsed = new URL(value, window.location.href);
    var external = [
      'https://www.googletagmanager.com',
      'https://www.google-analytics.com',
      'https://pagead2.googlesyndication.com'
    ];
    if (parsed.origin === window.location.origin && parsed.pathname.charAt(0) === '/') {
      return parsed.href;
    }
    if (external.some(function (origin) { return parsed.origin === origin; })) {
      return parsed.href;
    }
    throw new TypeError('Blocked unexpected script URL');
  }

  // The default policy is intentionally limited to script URLs. It covers
  // browser APIs and libraries (including PDF.js) that pass a string to a
  // Trusted Types protected Worker()/script URL sink instead of preserving
  // a TrustedScriptURL object themselves.
  try {
    window.trustedTypes.createPolicy('default', {
      createScriptURL: safeScriptUrl
    });
  } catch (error) {
    // A default policy may already be installed by the hosting environment.
  }

  try {
    window.__novaTrustedTypes = window.trustedTypes.createPolicy('nova', {
      createHTML: function (value) {
        return value;
      },
      createScript: function (value) {
        return value;
      },
      createScriptURL: safeScriptUrl
    });
  } catch (error) {
    // A policy with this name may already exist; keep the page working.
  }
})();
