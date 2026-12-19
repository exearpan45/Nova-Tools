import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import App from './App.tsx';
import { initPerformanceMode } from './perf/performanceMode';
import './index.css';
import './styles/nova-design-system.css';
import './styles/performance-adaptive.css';
import './styles/nova-premium.css';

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

// Keep the footer hidden during the first committed layout. The root can change
// height as the interactive shell replaces the crawler snapshot; revealing the
// footer after two frames prevents that transition from registering as CLS.
requestAnimationFrame(() => {
  requestAnimationFrame(() => {
    rootElement.setAttribute('data-layout-ready', 'true');
  });
});
