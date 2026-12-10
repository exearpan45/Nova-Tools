if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
  window.addEventListener('load', function () {
    var serviceWorkerUrl = '/sw.js';
    var policy = window.__novaTrustedTypes;
    if (policy && typeof policy.createScriptURL === 'function') {
      try {
        serviceWorkerUrl = policy.createScriptURL(serviceWorkerUrl);
      } catch (error) {
        return;
      }
    } else if (window.trustedTypes && typeof window.trustedTypes.createPolicy === 'function') {
      try {
        policy = window.trustedTypes.createPolicy('nova', {
          createScriptURL: function (value) {
            var parsed = new URL(value, window.location.href);
            if (parsed.origin !== window.location.origin || parsed.pathname !== '/sw.js') {
              throw new TypeError('Unexpected service worker URL');
            }
            return parsed.href;
          }
        });
        serviceWorkerUrl = policy.createScriptURL(serviceWorkerUrl);
      } catch (error) {
        return;
      }
    }
    navigator.serviceWorker.register(serviceWorkerUrl).catch(function () {});
  });
}