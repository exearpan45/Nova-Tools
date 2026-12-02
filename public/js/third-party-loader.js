(function () {
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', 'G-X5PB7K7H9N');

  function afterDelayAndIdle(delay, callback) {
    var start = function () {
      var run = function () { try { callback(); } catch (error) {} };
      if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 3000 });
      else window.setTimeout(run, 1000);
    };
    if (document.readyState === 'complete') window.setTimeout(start, delay);
    else window.addEventListener('load', function () { window.setTimeout(start, delay); }, { once: true });
  }

  // Analytics is deliberately delayed so it does not compete with the first render.
  afterDelayAndIdle(10000, function () {
    if (document.querySelector('script[data-nova-ga]')) return;
    var script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=G-X5PB7K7H9N';
    script.setAttribute('data-nova-ga', 'true');
    document.head.appendChild(script);
  });

  // Ads are loaded after the initial experience, rather than during the first viewport.
  afterDelayAndIdle(16000, function () {
    if (document.querySelector('script[data-nova-adsense]')) return;
    window.adsbygoogle = window.adsbygoogle || [];
    var script = document.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3171742470969015';
    script.setAttribute('data-nova-adsense', 'true');
    document.head.appendChild(script);
  });
})();