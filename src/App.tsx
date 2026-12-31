import React from 'react';
import { NovaProvider, useNova } from './context/NovaContext';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './auth/AuthContext';
import { AuthModal } from './auth/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MobileSidebar } from './components/MobileDrawer';
import { Navbar } from './components/Navbar';
import { MobileNav } from './components/MobileNav';
import { Footer } from './components/Footer';
// Defer optional workspace overlays until the visitor opens them.
const GlobalSearchModal = React.lazy(() => import('./components/GlobalSearchModal').then((module) => ({ default: module.GlobalSearchModal })));
const MiniAppsManager = React.lazy(() => import('./components/MiniAppsManager').then((module) => ({ default: module.MiniAppsManager })));
const ExperienceModals = React.lazy(() => import('./components/ExperienceModals').then((module) => ({ default: module.ExperienceModals })));
import { SmartDropZone } from './components/SmartDropZone';
import { FeedbackProvider } from './feedback/FeedbackProvider';
// Ask NOVA carries the assistant engines and document parsers. It downloads
// after the first paint so tool pages start faster on slow devices.
const NovaHelpBot = React.lazy(() =>
  import('./components/NovaHelpBot').then((module) => ({ default: module.NovaHelpBot })),
);

// Route-level code splitting keeps the initial workspace small on slower devices.
const HomePage = React.lazy(() => import('./pages/HomePage').then((module) => ({ default: module.HomePage })));
const VisualFinderPage = React.lazy(() => import('./pages/VisualFinderPage').then((module) => ({ default: module.VisualFinderPage })));
const DashboardPage = React.lazy(() => import('./pages/DashboardPage').then((module) => ({ default: module.DashboardPage })));
const WorkspacePage = React.lazy(() => import('./pages/WorkspacePage').then((module) => ({ default: module.WorkspacePage })));
const CategoriesPage = React.lazy(() => import('./pages/CategoriesPage').then((module) => ({ default: module.CategoriesPage })));
const FileStudioPage = React.lazy(() => import('./pages/FileStudioPage').then((module) => ({ default: module.FileStudioPage })));
const DeveloperLabPage = React.lazy(() => import('./pages/DeveloperLabPage').then((module) => ({ default: module.DeveloperLabPage })));
const DesignStudioPage = React.lazy(() => import('./pages/DesignStudioPage').then((module) => ({ default: module.DesignStudioPage })));
const QrStudioPage = React.lazy(() => import('./pages/QrStudioPage').then((module) => ({ default: module.QrStudioPage })));
const FocusPage = React.lazy(() => import('./pages/FocusPage').then((module) => ({ default: module.FocusPage })));
const LearningHubPage = React.lazy(() => import('./pages/LearningHubPage').then((module) => ({ default: module.LearningHubPage })));
const BrowserUtilitiesPage = React.lazy(() => import('./pages/BrowserUtilitiesPage').then((module) => ({ default: module.BrowserUtilitiesPage })));
const ChangelogPage = React.lazy(() => import('./pages/ChangelogPage').then((module) => ({ default: module.ChangelogPage })));
const ToolsPage = React.lazy(() => import('./pages/ToolsPage').then((module) => ({ default: module.ToolsPage })));
const ToolDetailPage = React.lazy(() => import('./pages/ToolDetailPage').then((module) => ({ default: module.ToolDetailPage })));
const WorkflowsPage = React.lazy(() => import('./pages/WorkflowsPage').then((module) => ({ default: module.WorkflowsPage })));
const FavoritesPage = React.lazy(() => import('./pages/FavoritesPage').then((module) => ({ default: module.FavoritesPage })));
const RecentPage = React.lazy(() => import('./pages/RecentPage').then((module) => ({ default: module.RecentPage })));
const SettingsPage = React.lazy(() => import('./pages/SettingsPage').then((module) => ({ default: module.SettingsPage })));
const AboutPage = React.lazy(() => import('./pages/StaticPages').then((module) => ({ default: module.AboutPage })));
const ContactPage = React.lazy(() => import('./pages/StaticPages').then((module) => ({ default: module.ContactPage })));
const PrivacyPage = React.lazy(() => import('./pages/StaticPages').then((module) => ({ default: module.PrivacyPage })));
const TermsPage = React.lazy(() => import('./pages/StaticPages').then((module) => ({ default: module.TermsPage })));
const DisclaimerPage = React.lazy(() => import('./pages/StaticPages').then((module) => ({ default: module.DisclaimerPage })));
const CookiePolicyPage = React.lazy(() => import('./pages/StaticPages').then((module) => ({ default: module.CookiePolicyPage })));
const CreatorPage = React.lazy(() => import('./pages/CreatorPage').then((module) => ({ default: module.CreatorPage })));
const CategoryHubPage = React.lazy(() => import('./pages/CategoryHubPage').then((module) => ({ default: module.CategoryHubPage })));
const GuidesPage = React.lazy(() => import('./pages/GuidesPage').then((module) => ({ default: module.GuidesPage })));
const GuideDetailPage = React.lazy(() => import('./pages/GuideDetailPage').then((module) => ({ default: module.GuideDetailPage })));
import { OfflineIndicator } from './components/OfflineIndicator';
import { ConsentBanner } from './components/ConsentBanner';
import { SUITE_LANDING_PAGES } from './data/suiteLandingPages';
import { CATEGORY_LANDING_PAGES } from './data/categoryLandingPages';

// Data
import { TOOL_CATALOG_BY_SLUG } from './data/toolCatalog.generated';
import { GUIDE_CATALOG_BY_SLUG } from './data/guideCatalog.generated';
import { loadToolDetail } from './data/toolDetails.generated';
import { normalizeRoutePath } from './utils/routing';
import { applyDocumentTitle } from './utils/documentTitle';
import { getRouteSeo } from './utils/seoMetadata';
import { installNOVAActivityMonitoring } from './utils/activityReporter';
import { initScrollReveal, refreshScrollReveal } from './utils/scrollReveal';

const prefetchedRoutes = new Set<string>();
function canPrefetch(): boolean {
  if (typeof navigator === 'undefined') return false;
  const capabilities = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
    deviceMemory?: number;
  };
  const connection = capabilities.connection;
  // Avoid speculative route and tool-suite downloads on entry-level devices.
  // The requested tool still loads normally after the visitor opens it.
  if (connection?.saveData || document.documentElement.dataset.perf === 'low') return false;
  if (typeof capabilities.deviceMemory === 'number' && capabilities.deviceMemory <= 4) return false;
  return !/2g/.test(connection?.effectiveType || '');
}

function prefetchRouteForLink(anchor: HTMLAnchorElement): void {
  if (!canPrefetch()) return;
  const rawHref = anchor.getAttribute('href') || '';
  if (!rawHref.startsWith('/tools') && !rawHref.startsWith('/guides')) return;
  const pathname = rawHref.split(/[?#]/, 1)[0];
  const cacheKey = pathname;
  if (prefetchedRoutes.has(cacheKey)) return;
  prefetchedRoutes.add(cacheKey);

  void import('./pages/ToolDetailPage').catch(() => undefined);
  if (pathname === '/tools') {
    void import('./pages/ToolsPage').catch(() => undefined);
    return;
  }
  if (pathname.startsWith('/tools/')) {
    const slug = pathname.slice('/tools/'.length);
    const tool = TOOL_CATALOG_BY_SLUG.get(slug);
    if (!tool) return;
    void import('./tools/ToolDispatcher').then(({ prefetchToolSuite }) => prefetchToolSuite(tool)).catch(() => undefined);
    void loadToolDetail(tool.slug, tool.suite).catch(() => undefined);
    return;
  }
  void import('./pages/GuideDetailPage').catch(() => undefined);
}

const RouteLoadingFallback: React.FC = () => (
  <section className="nova-page-skeleton mx-auto w-full max-w-7xl px-4 py-7 sm:px-6 lg:px-8" role="status" aria-live="polite" aria-label="Loading page" data-route-loading="true">
    <div className="nova-skeleton-block mb-6 h-4 w-32 rounded-full" />
    <div className="nova-skeleton-block mb-3 h-9 w-2/3 max-w-xl rounded-xl" />
    <div className="nova-skeleton-block mb-8 h-4 w-full max-w-2xl rounded-lg" />
    <div className="nova-skeleton-block mb-8 h-36 w-full rounded-3xl sm:h-44" />
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="rounded-2xl border border-slate-200/70 bg-white/70 p-4 dark:border-slate-800/80 dark:bg-slate-900/50">
          <div className="nova-skeleton-block mb-4 h-10 w-10 rounded-xl" />
          <div className="nova-skeleton-block mb-3 h-4 w-3/5 rounded-lg" />
          <div className="nova-skeleton-block mb-2 h-3 w-full rounded-md" />
          <div className="nova-skeleton-block h-3 w-4/5 rounded-md" />
        </div>
      ))}
    </div>
    <span className="sr-only">Loading NOVA page content…</span>
  </section>
);

const AppContent: React.FC = () => {
  React.useEffect(() => installNOVAActivityMonitoring(), []);

  const {
    currentPath,
    navigate,
    searchOpen,
    openMiniApps,
    tourOpen,
    shortcutsOpen,
    notificationsOpen,
  } = useNova();

  const [siteConfig, setSiteConfig] = React.useState({
    siteName: 'NOVA Tools',
    siteDescription: '',
    logoUrl: '',
    announcementBanner: { enabled: false, text: '', linkUrl: '' },
    maintenanceMode: false,
    featureFlags: { guidesEnabled: true, ratingsEnabled: true, contactFormEnabled: true, pwaEnabled: true },
  });
  React.useEffect(() => {
    // Keep the per-route prerendered meta description intact; siteDescription is
    // a global tagline and must not replace page-specific search snippets.
    if (siteConfig.siteName) {
      let siteName = document.querySelector('meta[property="og:site_name"]') as HTMLMetaElement | null;
      if (!siteName) { siteName = document.createElement('meta'); siteName.setAttribute('property', 'og:site_name'); document.head.appendChild(siteName); }
      siteName.content = siteConfig.siteName;
    }
    const icon = document.querySelector('link[rel="icon"]') as HTMLLinkElement | null;
    if (icon && typeof (siteConfig as { logoUrl?: string }).logoUrl === 'string' && (siteConfig as { logoUrl?: string }).logoUrl) {
      icon.href = (siteConfig as { logoUrl: string }).logoUrl;
    }
  }, [siteConfig.siteName, siteConfig.logoUrl]);

  React.useEffect(() => {
    let active = true;
    fetch('/site-config.json', { cache: 'no-cache' })
      .then((response) => response.ok ? response.json() : null)
      .then((config) => { if (active && config && typeof config === 'object') setSiteConfig((current) => ({
        ...current, ...config,
        announcementBanner: { ...current.announcementBanner, ...(config.announcementBanner || {}) },
        featureFlags: { ...current.featureFlags, ...(config.featureFlags || {}) },
      })); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  const [assistantReady, setAssistantReady] = React.useState(false);
  React.useEffect(() => {
    let cancelled = false;
    let timer = 0;
    const enable = () => { if (!cancelled) setAssistantReady(true); };

    // On low-end devices and data-saving connections, wait for a clear signal
    // of intent (tap, key press or scroll) before downloading the help bot.
    if (document.documentElement.dataset.perf === 'low') {
      const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'touchstart', 'scroll'];
      const trigger = () => {
        enable();
        events.forEach((name) => window.removeEventListener(name, trigger));
        window.clearTimeout(timer);
      };
      events.forEach((name) => window.addEventListener(name, trigger, { passive: true, once: true }));
      timer = window.setTimeout(trigger, 7000);
      return () => {
        cancelled = true;
        window.clearTimeout(timer);
        events.forEach((name) => window.removeEventListener(name, trigger));
      };
    }

    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number })
      .requestIdleCallback;
    if (typeof idle === 'function') idle(enable, { timeout: 4000 });
    else timer = window.setTimeout(enable, 2200);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, []);

  // One shared scroll-reveal controller per document. It cleans itself up on
  // unmount and follows route content through a single mutation observer.
  React.useEffect(() => {
    const controller = initScrollReveal();
    return () => controller.destroy();
  }, []);

  // Normalize pathname cleanly for static directory routes
  const normalizedPath = normalizeRoutePath(currentPath);

  React.useEffect(() => {
    refreshScrollReveal();
  }, [normalizedPath]);

  // Prefetch likely tool/guide destinations when a visitor points at or taps a link.
  React.useEffect(() => {
    const onIntent = (event: Event) => {
      const target = event.target as Element | null;
      const anchor = target?.closest?.('a[href^="/tools"], a[href^="/guides"]') as HTMLAnchorElement | null;
      if (anchor) prefetchRouteForLink(anchor);
    };
    document.addEventListener('pointerover', onIntent, { passive: true });
    document.addEventListener('focusin', onIntent);
    document.addEventListener('touchstart', onIntent, { passive: true });
    return () => {
      document.removeEventListener('pointerover', onIntent);
      document.removeEventListener('focusin', onIntent);
      document.removeEventListener('touchstart', onIntent);
    };
  }, []);

  // Keep the tab title and the rest of the head metadata in sync on client
  // navigation, using the same route metadata as the prerendered HTML.
  React.useEffect(() => {
    applyDocumentTitle(normalizedPath);
    const routeSeo = getRouteSeo(normalizedPath);
    if (!routeSeo) return undefined;
    let cancelled = false;
    // The schema/meta helper is loaded after paint so it stays out of the
    // initial bundle; the prerendered head is already correct before then.
    void (async () => {
      let resolved = routeSeo;
      if (routeSeo.kind === 'tool' && routeSeo.tool) {
        const detail = await loadToolDetail(routeSeo.tool.slug, routeSeo.tool.suite).catch(() => undefined);
        if (cancelled) return;
        if (detail) resolved = { ...routeSeo, tool: { ...routeSeo.tool, ...detail } };
      }
      const { updatePageSeo } = await import('./utils/seo');
      if (cancelled) return;
      try {
        updatePageSeo(resolved);
      } catch {
        // Metadata refresh must never prevent the page from rendering.
      }
    })().catch(() => undefined);
    return () => { cancelled = true; };
  }, [normalizedPath]);
  const activeTool = normalizedPath.startsWith('/tools/')
    ? TOOL_CATALOG_BY_SLUG.get(normalizedPath.slice('/tools/'.length))
    : undefined;

  // Router resolver
  const renderCurrentView = () => {
    if (siteConfig.maintenanceMode) {
      return <section className="mx-auto flex min-h-[55vh] max-w-xl flex-col items-center justify-center text-center">
        <div className="rounded-2xl border border-indigo-500/20 bg-indigo-500/10 px-4 py-2 text-xs font-semibold text-indigo-500">NOVA maintenance</div>
        <h1 className="mt-5 text-3xl font-bold">We’ll be back shortly.</h1>
        <p className="mt-3 text-sm leading-6 text-slate-500">{siteConfig.siteName} is temporarily unavailable while an update is being applied. Please check again soon.</p>
      </section>;
    }
    if (!siteConfig.featureFlags.guidesEnabled && (normalizedPath === '/guides' || normalizedPath.startsWith('/guides/'))) return <HomePage />;
    if (!siteConfig.featureFlags.contactFormEnabled && normalizedPath === '/contact') {
      return <section className="mx-auto flex min-h-[45vh] max-w-xl flex-col items-center justify-center text-center"><h1 className="text-2xl font-bold">Contact is temporarily unavailable</h1><p className="mt-3 text-sm text-slate-500">Please check back later.</p></section>;
    }


    // 1. Tool detail page: /tools/:slug
    if (normalizedPath.startsWith('/tools/')) {
      const slug = normalizedPath.slice('/tools/'.length);
      const tool = TOOL_CATALOG_BY_SLUG.get(slug);
      if (tool) {
        return <ToolDetailPage key={tool.slug} tool={tool} />;
      }
      return <ToolsPage />;
    }

    if (normalizedPath === '/guides') {
      return <GuidesPage />;
    }
    if (normalizedPath.startsWith('/guides/')) {
      const guideSlug = normalizedPath.slice('/guides/'.length);
      return GUIDE_CATALOG_BY_SLUG.has(guideSlug) ? <GuideDetailPage slug={guideSlug} /> : <GuidesPage />;
    }

    // Dedicated, crawlable landing pages for each curated tool suite.
    const suiteLandingPage = SUITE_LANDING_PAGES.find((page) => page.path === normalizedPath);
    if (suiteLandingPage) {
      return (
        <CategoryHubPage
          suite={suiteLandingPage.suite}
          title={suiteLandingPage.name}
          description={suiteLandingPage.description}
          faqs={suiteLandingPage.faqs}
        />
      );
    }

    const categoryLandingPage = CATEGORY_LANDING_PAGES.find((page) => page.path === normalizedPath);
    if (categoryLandingPage) {
      return (
        <CategoryHubPage
          category={categoryLandingPage.category}
          title={categoryLandingPage.name}
          description={categoryLandingPage.description}
          overview={categoryLandingPage.overview}
          faqs={categoryLandingPage.faqs}
          relatedLinks={categoryLandingPage.relatedLinks}
        />
      );
    }

    // 2. Main & Studio routes
    switch (normalizedPath) {
      case '/':
        return <HomePage />;
      case '/dashboard':
        return <DashboardPage />;
      case '/workspace':
        return <WorkspacePage />;
      case '/clipboard-vault':
        return <WorkspacePage initialTab="vault" />;
      case '/categories':
        return <CategoriesPage />;
      case '/file-studio':
        return <FileStudioPage />;
      case '/developer-lab':
        return <DeveloperLabPage />;
      case '/design-studio':
        return <DesignStudioPage />;
      case '/qr-studio':
        return <QrStudioPage />;
      case '/focus':
        return <FocusPage />;
      case '/learning-hub':
        return <LearningHubPage />;
      case '/browser-utilities':
        return <BrowserUtilitiesPage />;
      case '/changelog':
      case '/whats-new':
        return <ChangelogPage />;
      case '/tools':
        return <ToolsPage />;
      case '/visual-finder':
        return <VisualFinderPage />;
      case '/workflows':
        return <WorkflowsPage />;
      case '/favorites':
        return <FavoritesPage />;
      case '/recent':
        return <RecentPage />;
      case '/settings':
        return <SettingsPage />;
      case '/about':
        return <AboutPage onNavigate={navigate} />;
      case '/creator':
        return <CreatorPage onNavigate={navigate} />;
      case '/contact':
        return <ContactPage onNavigate={navigate} />;
      case '/privacy':
      case '/privacy-policy':
        return <PrivacyPage onNavigate={navigate} />;
      case '/terms':
        return <TermsPage onNavigate={navigate} />;
      case '/disclaimer':
        return <DisclaimerPage onNavigate={navigate} />;
      case '/cookie-policy':
        return <CookiePolicyPage onNavigate={navigate} />;
      default:
        return <HomePage />;
    }
  };

  return (
    <div className="ws-app min-h-screen min-h-[100dvh] w-full bg-slate-50 dark:bg-[#080D1C] text-slate-900 dark:text-[#F5F7FF] transition-colors overflow-x-clip">
      {/* Compact top navigation replaces the permanent sidebar. */}
      <Navbar />

      <div className="flex min-h-[calc(100dvh-60px)] w-full flex-col">
        <div className="flex min-w-0 w-full flex-1 flex-col">
          {siteConfig.announcementBanner.enabled && siteConfig.announcementBanner.text && (
            <div className="ws-announcement">
              {siteConfig.announcementBanner.linkUrl ? <a href={siteConfig.announcementBanner.linkUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">{siteConfig.announcementBanner.text}</a> : siteConfig.announcementBanner.text}
            </div>
          )}

          <main className="ws-main flex-1 w-full">
            <React.Suspense fallback={<RouteLoadingFallback />}>{renderCurrentView()}</React.Suspense>
          </main>

          <Footer />
        </div>
      </div>

      {/* Phone Navigation Drawer + Bottom Dock */}
      <MobileSidebar />
      <MobileNav />

      {/* Optional overlays are downloaded only when the visitor opens them. */}
      <React.Suspense fallback={null}>
        {searchOpen && <GlobalSearchModal />}
        {openMiniApps.length > 0 && <MiniAppsManager />}
        {(tourOpen || shortcutsOpen || notificationsOpen) && <ExperienceModals />}
      </React.Suspense>

      {/* Global Drag & Drop File Detection */}
      <SmartDropZone />

      {/* Offline Status Badge for PWA */}
      <OfflineIndicator />

      {/* Optional analytics and ads wait for an explicit choice */}
      <ConsentBanner />

      {/* Lightweight, site-data-grounded floating help assistant */}
      <React.Suspense fallback={null}>{assistantReady && <NovaHelpBot />}</React.Suspense>

      {/* Centralised tool feedback and website exit-intent feedback */}
      {siteConfig.featureFlags.ratingsEnabled !== false && <FeedbackProvider path={normalizedPath} toolName={activeTool?.name} />}
    </div>
  );
};

export function App() {
  return (
    <ErrorBoundary>
      <NovaProvider>
        <ToastProvider>
          <AuthProvider>
            <AppContent />
            <AuthModal />
          </AuthProvider>
        </ToastProvider>
      </NovaProvider>
    </ErrorBoundary>
  );
}

export default App;
