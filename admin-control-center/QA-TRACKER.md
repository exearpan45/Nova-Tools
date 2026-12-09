# Standalone Control Center — Build & QA Tracker

## Current prototype
- [x] Isolated feature branch; no production branch changes
- [x] Standalone HTML/CSS/JS application in `admin-control-center/`
- [x] Ten navigation modules: Overview, Tools, Analytics, Ratings, Inbox, Content, SEO, System Health, Settings, Security & Audit
- [x] Responsive navigation and layout rules
- [x] Demo-only warning and explicit disconnected-service indicators
- [x] Browser-side CSV export for sample overview, analytics, ratings, inbox and audit data
- [x] Demo-only tool status/category editing
- [x] Demo-only ticket status editing
- [x] Demo content draft creation
- [x] Reduced-motion preference and lightweight visual profile
- [x] Remote Google Fonts removed; system font fallbacks used
- [x] Owner authentication and security architecture documented
- [x] Proposed admin API contracts and permission matrix documented (design only)
- [x] Reviewed repository architecture for auth planning: Vite + React, Vercel serverless API handlers, standalone static admin app
- [x] Documented owner-auth implementation plan, API route map, MFA/session requirements, and integration blockers
- [x] Dynamic values in the demo rendering paths are HTML-escaped before insertion
- [x] Inline JavaScript handlers for modal actions replaced with delegated data-action handlers
- [x] Content draft title has a bounded input length
- [x] JavaScript syntax validation passed after the security-hardening changes
- [x] CSV export cells neutralize spreadsheet formula prefixes
- [x] Added dependency-free Node.js regression tests for syntax, modules, demo boundary, inline handlers, HTML escaping, secret identifiers, CSV formula injection, and API-contract status
- [x] Added GitHub Actions workflow to run regression tests on relevant branch pushes and pull requests, including auth API path changes
- [x] Hosted GitHub Actions run passed all 10 regression tests (run #7)
- [x] Confirm the GitHub Actions regression workflow completes successfully (10 passed, 0 failed)
- [ ] Run the standalone app in a real browser and exercise the changed modal actions

## Not yet verified
- [ ] Run in a real browser at desktop and mobile sizes; check GPU performance on lower-powered devices
- [ ] Exercise every navigation item, filter, modal, form, export, and menu interaction
- [ ] Keyboard-only navigation and screen-reader review
- [ ] Contrast and accessibility audit
- [ ] Cross-browser testing
- [x] Verify CSV formula-injection tests in the GitHub Actions runner
- [ ] Production-grade error boundaries and observability
- [x] Identify linked Vercel NOVA Tools project and inspect environment-variable names with decryption disabled
- [ ] Confirm exact existing ratings Supabase project, Auth settings, redirect allowlist, MFA configuration, and owner identity (read-only first)
- [x] Document shared production Supabase Auth approach and Preview-only environment-variable scope
- [x] Implement server-side Supabase SSR auth routes for session, sign-in, MFA challenge/verify, refresh, and sign-out
- [x] Add tests asserting auth routes fail closed without Preview configuration and owner UUID allowlist
- [x] GitHub Actions run #39 passed the dependency-free regression suite, including auth routes failing closed without owner configuration
- [ ] Confirm ratings Supabase project and inspect Auth configuration (owner action; read-only)
- [ ] Configure dedicated Preview-only admin Auth variables pointing to existing ratings project
- [ ] Real owner authentication with MFA and server-side authorization (requires owner provisioning, Preview config, and integration tests)
- [ ] Implemented API endpoints and database/RLS review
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
No production API, database, email provider, analytics account, or Vercel deployment has been connected by this standalone prototype. The owner selected the existing production ratings Supabase project for future Auth; no Supabase settings or data have been changed.

## Latest security-hardening note
A source review found that some dynamic demo values were interpolated into HTML and that several modal actions used inline JavaScript handlers. The current patch adds HTML escaping for the rendered dynamic values and moves modal actions to delegated data-action handlers. This is a source-level mitigation, not a completed security audit. Browser-based testing and independent review remain outstanding. The dependency-free regression suite includes fail-closed auth-route tests. The workflow now watches both the admin app and `api/admin/v1/auth/**`; the new workflow run still needs verification.


## Owner authentication implementation update
- [x] Confirmed shared Ratings Supabase project reference and read-only Auth settings
- [x] Added server-only owner UUID allowlist check
- [x] Added password sign-in with generic credential errors
- [x] Added verified TOTP factor challenge and verification with AAL2 confirmation
- [x] Added server-validated session, refresh, and sign-out handlers
- [x] Added same-origin checks, no-store response headers, bounded JSON bodies, and HttpOnly cookie writes
- [x] Declared `@supabase/ssr@^0.12.7` as a runtime dependency
- [ ] Regenerate `bun.lock` and verify dependency installation in a controlled checkout
- [ ] Run the auth regression suite in GitHub Actions; no run was found for the latest auth commits at last check
- [ ] Configure Preview-only Supabase variables and owner UUID allowlist
- [ ] Provision owner Auth identity and enroll TOTP (separate production Auth action; not performed)
- [ ] Connect the static demo UI to the authenticated session after integration tests
- [ ] Perform full security review before any Preview or Production release

- [ ] Run integration tests against a non-production Supabase test environment; current CI only verifies fail-closed behavior and does not exercise a live password/MFA session.

## Owner login UI milestone
- [x] Add sign-in gate before the dashboard shell renders
- [x] Connect email/password sign-in to the server endpoint
- [x] Add verified TOTP factor selection, challenge, and AAL2 verification
- [x] Add server session check on page load and server sign-out
- [x] Avoid browser localStorage/sessionStorage for auth tokens
- [x] Copy only static Control Center assets to `public/control-center/` during Vercel builds
- [x] Regenerate `bun.lock` for `@supabase/ssr` through branch CI
- [x] GitHub Actions run #49 passed after login UI and lockfile updates
- [ ] Deploy to Vercel Preview after required Preview-only environment variables are available
- [ ] Provision the owner Auth identity and enroll TOTP after separate explicit approval
- [ ] Run live Supabase sign-in/MFA/session/CSRF/cookie rotation integration tests
- [ ] Connect real admin data sources; all dashboard data remains illustrative

- [x] Add the known Supabase project URL as a Vercel Preview-only variable scoped to `feature/nova-control-center-standalone`
- [ ] Add the project's publishable key to Preview scope (not available to the agent; must be copied from Supabase Project Settings → API Keys)
- [ ] Provision owner Auth user and set the server-only owner UUID allowlist (separate explicit approval required)
- [ ] Complete Vercel Preview deployment; latest attempt was rejected by the free-plan daily API deployment quota (over 100 deployments in the daily window)


## Live NOVA Tool Management integration — first vertical slice
- [x] Preserve the existing owner login and authentication routes unchanged.
- [x] Connect the admin catalog to the existing Supabase `admin_tool_overrides` table.
- [x] Add server-side owner-session validation before reading or writing admin tool data.
- [x] Add validated tool override updates for active / disabled / archived, visibility, and featured state.
- [x] Store tool changes as admin overrides and pending patches; do not edit tool source code or publish a production build.
- [x] Write a safe audit event for each successful tool override update.
- [x] Add authenticated-role SELECT / INSERT / UPDATE grants for `admin_tool_overrides` and SELECT / INSERT grants for append-only `admin_audit_logs`; existing RLS policies remain enabled and enforce the owner-email check.
- [x] Add regression tests for the connected tool-management API and UI.
- [ ] Verify the Preview deployment and GitHub Actions regression run.
- [ ] Exercise a real authenticated tool update in the Preview dashboard and verify the saved row and audit event.
- [ ] Connect the saved visibility / featured / availability overrides to the public NOVA Tools runtime before describing them as live-site changes.
- [ ] Connect Feedback & Inbox to the existing public contact submission flow and verify message delivery / persistence.
- [ ] Connect remaining modules individually: ratings moderation, content drafts/publishing, analytics, SEO, settings, and audit views.
