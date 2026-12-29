import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import App from './App.tsx';
import { initPerformanceMode } from './perf/performanceMode';
import { refreshScrollReveal } from './utils/scrollReveal';
import './index.css';
import './styles/nova-design-system.css';
import './styles/nova-premium.css';
import './styles/nova-search.css';
import './styles/nova-foundation.css';
import './styles/nova-astra.css';
import './styles/performance-adaptive.css';
import './styles/nova-reveal.css';
import './styles/processing-progress.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('NOVA Tools root element is missing.');
}

// Pick the visual budget before the first paint so slow devices never start
// with the heaviest effects.
initPerformanceMode();

const root = createRoot(rootElement);

// Commit the interactive app before revealing the prerendered mount point.
// This prevents the SEO snapshot from flashing briefly before React replaces it.
flushSync(() => {
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});

rootElement.removeAttribute('data-prerendered');
rootElement.removeAttribute('aria-busy');

// Keep the footer hidden until the lazy route content has rendered. Showing it
// while the route fallback is visible would push it down when the real page
// replaces the fallback, which registers as a large layout shift.
const revealFooter = () => {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (rootElement.hasAttribute('data-layout-ready')) return;
      if (rootElement.querySelector('[data-route-loading="true"]')) return;
      rootElement.setAttribute('data-layout-ready', 'true');
      // The footer was display:none during the first scan; now it can reveal.
      refreshScrollReveal();
    });
  });
};

const routeObserver = new MutationObserver(() => {
  if (rootElement.hasAttribute('data-layout-ready')) {
    routeObserver.disconnect();
    return;
  }
  revealFooter();
});
routeObserver.observe(rootElement, { childList: true, subtree: true });
revealFooter();
// Safety net: never leave the footer hidden if a route chunk stalls.
window.setTimeout(() => {
  rootElement.setAttribute('data-layout-ready', 'true');
  routeObserver.disconnect();
  refreshScrollReveal();
}, 4000);
