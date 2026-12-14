import React from 'react';
import { NovaProvider, useNova } from './context/NovaContext';
import { ToastProvider } from './context/ToastContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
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
import {
  AboutPage, ContactPage, PrivacyPage, TermsPage, DisclaimerPage, CookiePolicyPage
} from './pages/StaticPages';
import { CreatorPage } from './pages/CreatorPage';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ConsentBanner } from './components/ConsentBanner';
import { CategoryHubPage } from './pages/CategoryHubPage';
import { SUITE_LANDING_PAGES } from './data/suiteLandingPages';
import { GUIDES } from './data/guidesData';
import { GuidesPage } from './pages/GuidesPage';
import { GuideDetailPage } from './pages/GuideDetailPage';

// Data
import { TOOLS_BY_SLUG } from './data/toolsData';
import { normalizeRoutePath } from './utils/routing';
import { applyDocumentTitle } from './utils/documentTitle';
import { installNOVAActivityMonitoring } from './utils/activityReporter';

const RouteLoadingFallback: React.FC = () => (
  <div className="flex min-h-[42vh] items-center justify-center" role="status" aria-live="polite">
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200/70 bg-white/80 px-6 py-7 text-center shadow-sm dark:border-slate-800/80 dark:bg-slate-900/60">
      <span className="h-9 w-9 animate-spin rounded-full border-2 border-violet-500/20 border-t-violet-500" aria-hidden="true" />
      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Opening NOVA workspace…</span>
    </div>
  </div>
);

const AppContent: React.FC = () => {
  React.useEffect(() => installNOVAActivityMonitoring(), []);

  const {
    currentPath,
    navigate,
    sidebarCollapsed,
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
    if (siteConfig.siteDescription) {
      let description = document.querySelector('meta[name="description"]') as HTMLMetaElement | null;
      if (!description) { description = document.createElement('meta'); description.name = 'description'; document.head.appendChild(description); }
      description.content = siteConfig.siteDescription;
    }
    if (siteConfig.siteName) {
      let siteName = document.querySelector('meta[property="og:site_name"]') as HTMLMetaElement | null;
      if (!siteName) { siteName = document.createElement('meta'); siteName.setAttribute('property', 'og:site_name'); document.head.appendChild(siteName); }
      siteName.content = siteConfig.siteName;
    }
    const icon = document.querySelector('link[rel="icon"]') as HTMLLinkElement | null;
    if (icon && typeof (siteConfig as { logoUrl?: string }).logoUrl === 'string' && (siteConfig as { logoUrl?: string }).logoUrl) {
      icon.href = (siteConfig as { logoUrl: string }).logoUrl;
    }
  }, [siteConfig.siteDescription, siteConfig.siteName, siteConfig.logoUrl]);

  React.useEffect(() => {
    let active = true;
    fetch('/site-config.json?ts=' + Date.now(), { cache: 'no-store' })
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
    const enable = () => setAssistantReady(true);
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number })
      .requestIdleCallback;
    if (typeof idle === 'function') idle(enable, { timeout: 4000 });
    else window.setTimeout(enable, 2200);
  }, []);

  // Normalize pathname cleanly for static directory routes
  const normalizedPath = normalizeRoutePath(currentPath);

  // One owner for the browser tab title. It never changes the SEO title in the
  // prerendered HTML, meta description, canonical URL or structured data.
  React.useEffect(() => {
    applyDocumentTitle(normalizedPath);
  }, [normalizedPath]);
  const activeTool = normalizedPath.startsWith('/tools/')
    ? TOOLS_BY_SLUG.get(normalizedPath.slice('/tools/'.length))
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
      const tool = TOOLS_BY_SLUG.get(slug);
      if (tool) {
        return <ToolDetailPage tool={tool} />;
      }
      return <ToolsPage />;
    }

    if (normalizedPath === '/guides') {
      return <GuidesPage />;
    }
    if (normalizedPath.startsWith('/guides/')) {
      const guideSlug = normalizedPath.slice('/guides/'.length);
      const guide = GUIDES.find((item) => item.slug === guideSlug);
      return guide ? <GuideDetailPage guide={guide} /> : <GuidesPage />;
    }

    // Dedicated, crawlable landing pages for each of the 12 curated tool suites.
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
      case '/calculators':
        return <CategoryHubPage category="Calculators" title="Free Online Calculators" description="Free online calculators for percentages, dates, BMI, discounts, grades, scientific maths and everyday calculations." />;
      case '/converters':
        return <CategoryHubPage category="Converters" title="Free Online Converters" description="Free online unit, temperature, time, data and text converters with quick browser-based results." />;
      case '/generators':
        return <CategoryHubPage category="Generators" title="Free Online Generators" description="Free online generators for QR codes, passwords, UUIDs, random values, gradients and useful content." />;
      case '/text-tools':
        return <CategoryHubPage category="Text Tools" title="Free Online Text Tools" description="Free online text utilities to count, clean, compare, sort, transform and format text." />;
      case '/developer-tools':
        return <CategoryHubPage category="Developer Tools" title="Free Online Developer Tools" description="Free online developer utilities for JSON, Base64, URLs, JWTs, regex, hashes and web development." />;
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
    <div className="min-h-screen min-h-[100dvh] w-full flex flex-row bg-slate-50 dark:bg-[#080D1C] text-slate-900 dark:text-[#F5F7FF] transition-colors overflow-x-hidden selection:bg-[#7657FF]/30 selection:text-[#00D9FF]">
      {/* Desktop / Tablet Sidebar */}
      <Sidebar />

      {/* Main Content Column */}
      <div
        className={`flex-1 flex flex-col min-w-0 w-full transition-all duration-300 ${
          sidebarCollapsed ? 'md:pl-20' : 'md:pl-64'
        }`}
      >
        <Navbar />
        {siteConfig.announcementBanner.enabled && siteConfig.announcementBanner.text && (
          <div className="mx-3 mt-3 rounded-xl border border-indigo-500/20 bg-indigo-500/10 px-4 py-3 text-center text-xs font-medium text-indigo-700 dark:text-indigo-200 sm:mx-6 lg:mx-8">
            {siteConfig.announcementBanner.linkUrl ? <a href={siteConfig.announcementBanner.linkUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">{siteConfig.announcementBanner.text}</a> : siteConfig.announcementBanner.text}
          </div>
        )}

        <main
          className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-6 md:py-10"
          style={{ paddingBottom: 'calc(76px + env(safe-area-inset-bottom, 0px))' }}
        >
          <React.Suspense fallback={<RouteLoadingFallback />}>{renderCurrentView()}</React.Suspense>
        </main>

        <Footer />
      </div>

      {/* Phone Bottom Navigation */}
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
          <AppContent />
        </ToastProvider>
      </NovaProvider>
    </ErrorBoundary>
  );
}

export default App;
