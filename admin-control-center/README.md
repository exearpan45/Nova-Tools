# NOVA Control Center — Standalone Build

This folder is an isolated admin-panel application prototype. It is intentionally separate from the NOVA Tools runtime.

## Safety boundary
- Uses demonstration data stored only in the browser.
- Does not connect to Supabase, Resend, Vercel, Google Analytics, or NOVA production APIs.
- Does not read or write NOVA Tools production data.
- Demo access is not real authentication. Dedicated owner authentication and server-side authorization are integration-phase work.
- No production deployment or route wiring is included.

## Run locally
From the repository root:

```bash
python3 -m http.server 4173 --directory admin-control-center
```

Open `http://localhost:4173`.

## Automated checks
- Run locally from this folder with Node.js 22 or later: `node --test tests/*.test.mjs`.
- No npm packages or third-party test dependencies are required.
- `.github/workflows/nova-control-center-checks.yml` runs the regression suite for relevant pushes and pull requests.
- The suite checks source-level safeguards; it does not replace real-browser, accessibility, penetration, or integration testing.

## Included modules
Overview, Tools, Analytics, Ratings, Inbox, CMS, SEO, System Health, Settings, and Security/Audit.

## Security and API design notes
- `AUTH-SECURITY-ARCHITECTURE.md` describes the proposed owner-only authentication and security model; it is design documentation, not implemented authentication.
- `AUTH-IMPLEMENTATION-PLAN.md` maps the proposed auth flow to the verified Vite/Vercel API repository structure and lists the prerequisites and test gates.
- `SHARED-SUPABASE-AUTH-SETUP.md` explains the owner-approved shared production project approach and its safety boundaries. `STAGING-SUPABASE-SETUP.md` is superseded; do not follow it.
- `ADMIN-API-CONTRACTS.md` defines proposed admin endpoints, permissions, validation rules, and integration gates; no API endpoints are implemented.
- `QA-TRACKER.md` records verified prototype work and outstanding browser/security testing.

## Integration gate
Before connection to NOVA Tools: complete functional, accessibility, responsive, security, data-contract, and regression testing; then implement real owner authentication and server-side APIs. Never expose service-role credentials in browser code.


### Authentication foundation status

The owner-auth API paths now exist as fail-closed stubs. They return `503 ADMIN_AUTH_NOT_CONFIGURED` until the staging project, server adapter, owner allowlist, and security tests are ready. These stubs do not perform sign-in or establish sessions. Run all dependency-free checks with:

```bash
node --test tests/*.test.mjs
```
