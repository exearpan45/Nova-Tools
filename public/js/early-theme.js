(function () {
  // NOVA is pure light. Apply the light canvas before first paint regardless of
  // any stored appearance preference from earlier dark/AMOLED releases.
  var background = '#F5F7FB';
  try {
    var stored = localStorage.getItem('nova_v2_settings');
    var settings = stored ? JSON.parse(stored) : null;
    var doc = document.documentElement;
    var fontSize = settings && settings.fontSize;
    doc.classList.add('no-transitions');
    doc.classList.remove('dark', 'amoled');
    doc.classList.add('light');
    doc.dataset.fontSize = fontSize === 'sm' || fontSize === 'lg' ? fontSize : 'md';
    doc.style.setProperty('background-color', background, 'important');
    doc.style.setProperty('color-scheme', 'light', 'important');
    var accent = settings && /^#[0-9a-f]{6}$/i.test(settings.accentColor || '') ? settings.accentColor : '#5b5fef';
    doc.style.setProperty('--nova-accent', accent);
    doc.style.setProperty('--nova-accent-soft', accent + '24');
    var themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute('content', background);
  } catch (error) {}
  var releaseTransitions = function () {
    window.setTimeout(function () {
      if (document.documentElement) document.documentElement.classList.remove('no-transitions');
    }, 80);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', releaseTransitions, { once: true });
  else releaseTransitions();
})();
