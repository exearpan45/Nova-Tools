# NOVA Tools 3.0 — Production Documentation

> **Simple tools. Done well.**  
> Free, fast tools for everyday tasks.

* **Domain:** [https://nova-tools-dun.vercel.app/](https://nova-tools-dun.vercel.app/)
* **Creator:** Arpan Goswami
* **Copyright:** © 2026 Copyright Arpan Goswami. All rights reserved.

---

## 1. Overview & Architecture

NOVA Tools is a clean, modern collection of browser-based utilities. All tools execute **100% client-side** in the user's browser:
* Tool calculations and transformations run locally in the browser; the site also loads third-party analytics/advertising services.
* NOVA tools remain usable without an account; optional Firebase sign-in enables account features.
* User preferences (System/Light/Dark theme, accent color, Favorites, Recent tools and ratings) are saved solely in the browser's `localStorage`.

### Technology Stack
* **Framework:** React 19 + TypeScript
* **Bundler & Dev Server:** Vite 8
* **Styling:** Tailwind CSS (modern `@import "tailwindcss";`)
* **Icons:** Lucide React
* **Web app:** Web App Manifest plus an active lightweight service worker (`public/sw.js`) for static-asset caching and network-first navigation fallback.

---

## 2. Project Setup & Local Development

### Prerequisites
* Node.js 22.x (see the engines field in package.json).
* npm 9+

### Installation
```bash
npm install
```

### Start Development Server
```bash
npm run dev
```
The server runs at `http://localhost:3000`.

### Type Checking & Linting
```bash
npm run lint
```

### Production Build
```bash
npm run build
```
This runs type checking, registry integrity, routing, math and theme tests, sitemap generation, Vite production build, prerendering and SEO verification. Output assets are placed in the `dist` directory.

### Local Production Preview
```bash
npm run preview
```

---

## 3. Deployment (Vercel)

NOVA Tools is currently deployed through **Vercel with Git integration**.

* **Production Domain:** `https://nova-tools-dun.vercel.app/`
* **Build Command:** `npm run build`
* **Build Output Directory:** `dist`
* **Hosting:** Vercel
* **Deployment:** Automatic deployment from the `main` branch

Vercel handles the public static deployment. The build creates prerendered route directories and a `404.html` fallback for direct navigation and refreshes on deep routes.

## 4. Centralized Tool Registry & Adding a Tool

NOVA Tools combines five authoritative source registries: the core entries in `src/data/toolsData.ts`, plus `src/data/everydayToolsData.ts`, `src/data/novaKitToolsData.ts`, `src/data/novaLabToolsData.ts`, and `src/data/nova3ToolsData.ts`. `toolsData.ts` imports and combines the four suite registries into the application-wide `TOOLS_DATA` and `TOOLS_BY_SLUG` indexes. Add a tool to the appropriate source registry, implement its suite handler, and add functional coverage.

### Step 1: Create the Tool Component
Create your tool component in `src/tools/` (e.g. `src/tools/DiscountCalculatorTool.tsx`). Ensure it uses clean state, clear user feedback, and safe evaluation (no `eval()` or `new Function()`).

### Step 2: Register in `src/data/toolsData.ts`
Add the tool's definition to the `TOOLS_DATA` array:
```ts
{
  id: 'discount-calculator',
  name: 'Discount Calculator',
  slug: 'discount-calculator',
  category: 'Calculators',
  description: 'Calculate sale prices, percentage discounts, and final savings instantly.',
  keywords: ['discount', 'sale', 'percentage off', 'price calculator'],
  icon: 'Percent',
  whatItDoes: 'Computes your exact final price, total money saved, and tax adjustments.',
  howToUse: [
    'Enter the original retail price.',
    'Enter the discount percentage or fixed amount off.',
    'View the discounted price and total savings immediately.'
  ],
  example: 'Original: $80, Discount: 25% → Final Price: $60 (You save $20).',
  howItWorks: 'Uses client-side proportional arithmetic: savings = (price * discount) / 100.',
  privacyNote: 'All price entries remain private in your browser.',
  relatedToolSlugs: ['calculator', 'percentage-calculator'],
  faq: [
    { question: 'Does this save my prices?', answer: 'No. Everything stays in your browser.' }
  ],
  popular: false,
  status: 'active'
}
```
And map it in `src/tools/index.ts`.

### Automatic Propagation
Once registered, the tool automatically appears in:
1. The global Command Search (`Ctrl+K` / `/`)
2. The `/tools` catalog with category filtering and sorting
3. Related tool recommendations on sister tools
4. Dynamic SEO metadata (canonical, title, meta description, schema JSON-LD)
5. XML Sitemap (`sitemap.xml`) generated during `npm run build`

---

## 4.1 Admin Control Center

`nova-tools-admin/` is a separate Express and React app. It keeps the existing email and password login, the Supabase owner table and the audit log. This build adds three real sections:

- **Suite Registry** — one server module (`server/suites.ts`) merges the published suite list with the admin overrides and computes live counts for each suite.
- **Suite management** — name, description, icon, accent colour, order and visibility, with a live tool count and a sample of the tools in each suite.
- **Tool management** — filter and edit each tool, and run bulk enable, disable, show, hide, feature or a queued suite move.

Suite overrides go to Supabase when Supabase is configured. The SQLite file is only the local preview store, because a Vercel function cannot write to its own filesystem. The public suite list stays in `src/data/suitesData.ts`; a change there needs a public deploy. See `nova-tools-admin/PROGRESS.md` for the checks that ran.

## 5. SEO & Search Console Readiness

* **Canonical URLs:** All routes have dynamic canonical tags pointing to `https://nova-tools-dun.vercel.app/` or `https://nova-tools-dun.vercel.app/tools/{slug}`.
* **Open Graph & Twitter Cards:** Complete `og:title`, `og:description`, `og:image` (1200x630 banner), and `twitter:card`.
* **Structured Data:** The homepage includes `WebApplication`, `Organization`, and `WebSite` JSON-LD. Each prerendered tool page receives its own `WebApplication`, `BreadcrumbList`, and (when FAQs exist) `FAQPage` JSON-LD.
* **Robots.txt:** Clean `public/robots.txt` allowing all legitimate crawlers and pointing to `https://nova-tools-dun.vercel.app/sitemap.xml`.
* **Sitemap:** Generated into `public/sitemap.xml` before Vite builds, then explicitly copied into `dist/sitemap.xml` by the prerender step. The build verifier checks every sitemap URL against its generated HTML and canonical URL.
* **Vercel routing:** `vercel.json` uses `cleanUrls: true` and `trailingSlash: false` with no catch-all rewrite, so Vercel serves prerendered route files directly.

### Google Search Console Verification
1. Add `nova-tools-dun.vercel.app` as a Domain or URL-prefix property in Google Search Console.
2. If using URL-prefix verification, follow Google's verification method shown for the property.
3. Submit sitemap URL: `https://nova-tools-dun.vercel.app/sitemap.xml`.

---

## 6. Installable Web App

* **Manifest:** `public/manifest.json` is configured with app name, theme color, icons, and standalone display.
* **Icons:** Includes SVG and raster icons for browser and installed-app surfaces.
* **Offline:** No active service worker is registered in the current deployment, so offline behavior should not be advertised as guaranteed.

## 7. Google AdSense Integration

* **Configuration:** Centralized in `src/config/features.ts` (`ADSENSE_CLIENT_ID = 'ca-pub-3171742470969015'`).
* **Non-Intrusive Layout:** Ads are managed via the `<AdSlot />` component (`src/components/AdSlot.tsx`).
* **Guidelines Enforced:**
  * Fixed reserved container heights to prevent Cumulative Layout Shift (CLS).
  * Placed strictly below the tool interface to ensure calculations and controls are never blocked.
  * Clearly labeled with subtle "Advertisement" tag.

---

## 8. Troubleshooting & FAQ

* **Q: Route returns 404 when refreshed on Vercel?**  
  *A:* Confirm the route has a generated `dist/<route>/index.html` file and that Vercel's output directory is `dist`. Do not add a catch-all rewrite: it would hide prerendered route files.
* **Q: A calculation produces weird decimals like 0.30000000000000004?**  
  *A:* Tools use `Math.round((val + Number.EPSILON) * 1e8) / 1e8` for standard float precision normalization.
* **Q: How to clear saved user data?**  
  *A:* Click "Clear history" in Recently Used, reset ratings via the star rating reset button, or clear browser storage for `nova-tools-dun.vercel.app`.

---

## 9. Copyright & License

© 2026 Copyright **Arpan Goswami**. All rights reserved.  
Official website: [https://nova-tools-dun.vercel.app/](https://nova-tools-dun.vercel.app/)


## 10. NOVA 2.0 Design System

The shared visual foundation lives in `src/styles/nova-design-system.css` and is loaded once from `src/main.tsx`. It provides consistent focus states, responsive input sizing, readable content wrapping, restrained motion, and shared design tokens across routes and tool suites.

### Appearance modes
- **System:** follows the operating system's light/dark preference and updates when that preference changes.
- **Light:** clean light surfaces.
- **Dark:** midnight surfaces with violet/cyan accents.

The selected preference is stored in `nova_v2_settings`; the resolved appearance is mirrored to `novatools_theme` for the early page bootstrap. All tool processing remains browser-side unless a tool's description explicitly says otherwise.

### NOVA Workshop

`src/data/novaKitToolsData.ts` holds tool metadata. `src/tools/novaKitTools.tsx` holds one compute function for each tool and a shared accessible panel with run, reset, copy and download.

`npm run test:kit` checks every slug has a handler, every handler has a registry entry, and 66 real input/output cases. The build runs it with the other tests.

Workshop tools run when you press **Run tool**. They do not recalculate on every keystroke, so heavy tools such as the cron helper stay cheap to type in. Changing an input clears the old result so nobody reads a stale answer.

`npm run test:kit:browser` opens every Workshop tool in Chromium and checks the page, the keystroke rule, the output, Copy, Download, Reset and the error message. It needs a browser once: `npx playwright install chromium`, then start the preview server with `npm run preview`.

### NOVA Lab

`src/data/novaLabToolsData.ts` holds the metadata for 96 tools and `src/tools/novaLabTools.tsx` holds their handlers. PDF page numbering, Bates numbering and page-size reports use pdf-lib on the file you choose. Image crop, DPI resample and format conversion use the browser canvas. The other tools are converters, education calculators and business calculators. Every tool keeps its real suite (PDF, Image, Data, Developer, Student or Calculators), so the suite counts stay correct.

`npm run test:lab` checks the registry, runs one real case for each of the 90 compute tools, stamps a three-page PDF and renders all 96 tools on the server. The build runs it after the Workshop tests.

### Release verification
Run `npm run build` before publishing. This includes TypeScript checking, the registry audit (which derives its total from the registry), route and math tests, sitemap generation, prerendering, and SEO output verification.


## 11. Release Version

The current product release is **NOVA Tools 3.0**. The public product and installable app name remains **NOVA Tools**. Release identity is shown in the Changelog, not appended to the application name.

### 3.0 summary

- **333 registered tools** across 13 implementation suites (331 have recorded browser QA passes; the two PDF Studio 2.0 additions currently have route/mobile smoke coverage and still need individual input/output functional QA). NOVA Workshop adds 66 text, developer, encoding, colour, time, money and security tools. NOVA Lab adds 96 PDF page-numbering and page-maths tools, image DPI and crop tools, file converters, education utilities and business utilities. The NOVA 3.0 expansion adds 11 tools: PDF metadata editing, PDF page comparison, PDF blank-page detection, SVG optimization, sprite sheets, responsive image sets, TOML formatting, Open Graph previews, HTTP header analysis, meeting notes formatting and text templates.
- **AMOLED is the default theme** (`amoled`, `dark`, `light`, `system`). Accent colour, text size and appearance defaults are stored in `nova_v2_settings`.
- **New logo:** `public/nova-brand.svg`. The build regenerates the favicon, Apple touch icon, PWA icons and social preview from it.
- **Adding an everyday tool:** add metadata to `src/data/everydayToolsData.ts` and a handler in `src/tools/everydayTools.tsx` (`src/tools/everydayMediaTools.tsx` for media/storage tools). The registry audit checks both files.
- Verification details and remaining work: `docs/nova-3.0-status.md`.


## Login and Sign up (Firebase Authentication)

1. Firebase console: Project settings > Your apps > Web app. Copy the config values.
2. Paste them into `src/auth/firebaseConfig.ts` (or set the `VITE_FIREBASE_*` variables from `.env.example` in Vercel).
3. Authentication > Sign-in method: enable Email/Password and Google.
4. Authentication > Settings > Authorized domains: add `nova-tools-dun.vercel.app`.
5. Run `npm install`, then `npm run dev`, and open http://localhost:3000.
