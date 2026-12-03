import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { ClerkProvider } from '@clerk/react';
import App from './App.tsx';
import './index.css';
import './styles/nova-design-system.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('NOVA Tools root element is missing.');
}

const root = createRoot(rootElement);
const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

// Commit the interactive app before revealing the prerendered mount point.
// This prevents the SEO snapshot from flashing briefly before React replaces it.
flushSync(() => {
  root.render(
    <StrictMode>
      {clerkPublishableKey ? (
        <ClerkProvider publishableKey={clerkPublishableKey}>
          <App />
        </ClerkProvider>
      ) : (
        <App />
      )}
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
