(function () {
  function trustedScriptUrl(url) {
    var policy = window.__novaTrustedTypes;
    if (policy && typeof policy.createScriptURL === 'function') {
      return policy.createScriptURL(url);
    }
    return url;
  }

  // Optional analytics and advertising wait for an explicit choice.
  function savedChoice() {
    try {
      var value = window.localStorage.getItem('nova_consent_v1');
      return value === 'all' || value === 'essential' ? value : null;
    } catch (error) {
      return null;
    }
  }

  var choice = savedChoice();

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  window.gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied'
  });

  function grantConsent() {
    window.gtag('consent', 'update', {
      ad_storage: 'granted',
      ad_user_data: 'granted',
      ad_personalization: 'granted',
      analytics_storage: 'granted'
    });
    window.gtag('js', new Date());
    window.gtag('config', 'G-X5PB7K7H9N');
  }

  // Keep these scripts off the critical rendering path.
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

  function loadAnalytics() {
    if (document.querySelector('script[data-nova-ga]')) return;
    var script = document.createElement('script');
    script.async = true;
    script.src = trustedScriptUrl('https://www.googletagmanager.com/gtag/js?id=G-X5PB7K7H9N');
    script.setAttribute('data-nova-ga', 'true');
    document.head.appendChild(script);
  }

  function loadAds() {
    if (document.querySelector('script[data-nova-adsense]')) return;
    window.adsbygoogle = window.adsbygoogle || [];
    var script = document.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = trustedScriptUrl('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3171742470969015');
    script.setAttribute('data-nova-adsense', 'true');
    document.head.appendChild(script);
  }

  function start() {
    grantConsent();
    afterUserIntentOrDelay(30000, loadAnalytics);
    afterUserIntentOrDelay(45000, loadAds);
  }

  if (choice === 'all') {
    start();
  } else if (choice === null) {
    // Wait for the visitor's choice in the consent bar.
    window.addEventListener('nova:consent', function (event) {
      var detail = event && event.detail;
      if (detail && detail.choice === 'all') start();
    }, { once: true });
  }
})();
