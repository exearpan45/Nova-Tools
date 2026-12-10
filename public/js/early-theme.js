(function () {
  try {
    var stored = localStorage.getItem('nova_v2_settings');
    var settings = stored ? JSON.parse(stored) : null;
    var preference = settings && settings.theme ? settings.theme : null;
    if (preference !== 'amoled' && preference !== 'dark' && preference !== 'light' && preference !== 'system') {
      preference = 'amoled';
    }
    var isDark = preference === 'system'
      ? !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)
      : preference !== 'light';
    var isAmoled = preference === 'amoled';
    var background = isAmoled ? '#000000' : isDark ? '#080D1C' : '#f8fafc';
    var doc = document.documentElement;
    var fontSize = settings && settings.fontSize;
    doc.classList.add('no-transitions');
    doc.classList.toggle('dark', isDark);
    doc.classList.toggle('light', !isDark);
    doc.classList.toggle('amoled', isAmoled);
    doc.dataset.fontSize = fontSize === 'sm' || fontSize === 'lg' ? fontSize : 'md';
    doc.style.setProperty('background-color', background, 'important');
    doc.style.setProperty('color-scheme', isDark ? 'dark' : 'light', 'important');
    var accent = settings && /^#[0-9a-f]{6}$/i.test(settings.accentColor || '') ? settings.accentColor : '#8b5cf6';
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
