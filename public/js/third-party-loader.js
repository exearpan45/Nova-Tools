(function () {
  function trustedScriptUrl(url) {
    var policy = window.__novaTrustedTypes;
    if (policy && typeof policy.createScriptURL === 'function') {
      return policy.createScriptURL(url);
    }
    return url;
  }

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', 'G-X5PB7K7H9N');

  // Keep analytics and advertising off the critical rendering path. Load on
  // genuine visitor intent, with a delayed fallback for visitors who only read.
  function afterUserIntentOrDelay(delay, callback) {
    var completed = false;
    var events = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    var timer = window.setTimeout(run, delay);

    function cleanup() {
      window.clearTimeout(timer);
      events.forEach(function (eventName) {
        window.removeEventListener(eventName, run, true);
      });
    }

    function run() {
      if (completed) return;
      completed = true;
      cleanup();
      var execute = function () {
        try { callback(); } catch (error) {}
      };
      if ('requestIdleCallback' in window) {
        window.requestIdleCallback(execute, { timeout: 1000 });
      } else {
        window.setTimeout(execute, 0);
      }
    }

    events.forEach(function (eventName) {
      window.addEventListener(eventName, run, { once: true, passive: true, capture: true });
    });
  }

  afterUserIntentOrDelay(30000, function () {
    if (document.querySelector('script[data-nova-ga]')) return;
    var script = document.createElement('script');
    script.async = true;
    script.src = trustedScriptUrl('https://www.googletagmanager.com/gtag/js?id=G-X5PB7K7H9N');
    script.setAttribute('data-nova-ga', 'true');
    document.head.appendChild(script);
  });

  afterUserIntentOrDelay(45000, function () {
    if (document.querySelector('script[data-nova-adsense]')) return;
    window.adsbygoogle = window.adsbygoogle || [];
    var script = document.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = trustedScriptUrl('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3171742470969015');
    script.setAttribute('data-nova-adsense', 'true');
    document.head.appendChild(script);
  });
})();