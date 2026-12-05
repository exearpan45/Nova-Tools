# Standalone Control Center — Build & QA Tracker

## Current prototype
- [x] Isolated feature branch; no production branch changes
- [x] Standalone HTML/CSS/JS application in `admin-control-center/`
- [x] Ten navigation modules: Overview, Tools, Analytics, Ratings, Inbox, Content, SEO, System Health, Settings, Security & Audit
- [x] Responsive navigation and layout rules
- [x] Ambient NOVA glass visual refresh: layered midnight gradients, translucent blur panels, colourful accents, hover states, and Manrope/DM Sans typography
- [x] Reduced-motion CSS preference and responsive visual rules retained
- [x] Ambient background drift, staggered card entrance, page transitions, chart line drawing, progress-bar reveal, modal entrance, and restrained hover microinteractions
- [x] JavaScript syntax rechecked after animation changes
- [x] CSS brace-balance and animation/reduced-motion static checks passed
- [x] Demo-only warning and explicit disconnected-service indicators
- [x] Browser-side CSV export for sample overview, analytics, ratings, inbox and audit data
- [x] Demo-only tool status/category editing
- [x] Demo-only ticket status editing
- [x] Demo content draft creation
- [x] JavaScript syntax check passed after the latest changes
- [x] Static checks passed for module presence, responsive CSS, local asset references, and demo isolation

- [x] Owner authentication and security architecture documented (design only; no auth implemented)\n\n## Not yet verified
- [ ] Run in a real browser at desktop and mobile sizes (new motion layer not yet browser-verified; check GPU performance on lower-powered devices)
- [ ] Exercise every navigation item, filter, modal, form, export, and menu interaction
- [ ] Keyboard-only navigation and screen-reader review
- [ ] Contrast and accessibility audit
- [ ] Cross-browser testing
- [ ] Production-grade error boundaries and observability
- [ ] Real owner authentication with MFA and server-side authorization
- [ ] API contract and database/RLS review
- [ ] Security review, dependency review, rate limiting, audit log integrity
- [ ] Performance and bundle-size review

## Non-negotiable integration gates
1. Never treat the demo UI or its browser state as authentication or authorization.
2. Do not place Supabase service-role credentials, Resend API keys, or other secrets in frontend assets.
3. All privileged operations must be enforced by server-side APIs after validating the authenticated owner.
4. Keep production database writes, contact replies, publishing, and site-wide settings disabled until explicit integration approval.
5. Preserve existing public ratings and contact workflows; test backup and rollback before any migration.
6. Merge/deploy only after the integration gate checklist is complete and the owner explicitly approves the staged release.

## Current boundary
No production API, database, email provider, analytics account, or Vercel deployment has been connected by this standalone prototype.
