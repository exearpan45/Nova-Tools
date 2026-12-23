/**
 * Boot failsafe: if JavaScript modules fail to arrive, show the prerendered
 * page instead of leaving the hidden SEO snapshot on screen forever.
 * Runs as a tiny external file so it complies with the strict script-src CSP.
 */
(function () {
  function revealPrerendered() {
    var root = document.getElementById('root');
    if (!root) return;
    if (root.getAttribute('data-prerendered') === 'true') {
      root.removeAttribute('data-prerendered');
      root.removeAttribute('aria-busy');
    }
  }
  window.setTimeout(revealPrerendered, 4000);
  window.addEventListener('error', function (event) {
    var target = event && event.target;
    if (target && target.tagName === 'SCRIPT' && target.type === 'module') {
      window.setTimeout(revealPrerendered, 300);
    }
  }, true);
})();
