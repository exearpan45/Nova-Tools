# NOVA Control Center — Standalone Build

This folder is an isolated admin-panel application prototype. It is intentionally separate from the NOVA Tools runtime.

## Safety boundary
- The dashboard is now gated by a server-validated owner session and TOTP MFA flow.
- Dashboard content and module data remain demonstration data; live ratings, inbox, analytics, CMS, SEO, and settings integrations are not connected.
- No Supabase tables, ratings records, RLS policies, grants, triggers, Resend settings, or production Vercel settings are changed.
- No production deployment is authorized or included.
- The shared Supabase project is production infrastructure; Preview-only environment variables do not make its Auth service a staging project.
- Do not use the demo UI as a production admin panel.

## Run local visual preview
From the repository root:

```bash
python3 -m http.server 4173 --directory admin-control-center
```

Open `http://localhost:4173/?demo=1` to inspect the sample dashboard. The demo bypass works only on `localhost` or `127.0.0.1`; it cannot bypass authentication on a deployed hostname. This serves the static shell only. The `/api/admin/v1/auth/*` endpoints require a Vercel Preview deployment; local Python preview cannot authenticate.

## Automated checks
- Run locally from this folder with Node.js 22 or later: `node --test tests/*.test.mjs`.
- The auth routes intentionally return 503 until the Preview environment variables and owner UUID allowlist are configured.
- The feature-branch GitHub Actions workflow refreshes `bun.lock` with Bun when dependency declarations change.
- The Vercel build copies the authenticated Control Center shell to `/control-center/` from `admin-control-center/`.
- The tests are source-level checks and do not replace Supabase integration, browser, accessibility, or security testing.

## Authentication foundation
See `AUTH-IMPLEMENTATION-PLAN.md` and `SHARED-SUPABASE-AUTH-SETUP.md`. Server routes support password sign-in, owner UUID allowlisting, verified TOTP challenge/verification, session checks, refresh, and sign-out using the supported Supabase SSR cookie adapter. Cookies are HttpOnly and never returned in JSON.

No owner Auth account is created by this code. Provisioning an Auth user, enrolling TOTP, adding redirect URLs, changing project-wide Auth settings, configuring Vercel Preview variables, or deploying requires a separately reviewed and explicitly approved action. Until Preview variables and the owner UUID allowlist are configured, auth APIs fail closed and the dashboard remains inaccessible.

## Included modules
Overview, Tools, Analytics, Ratings, Inbox, CMS, SEO, System Health, Settings, and Security/Audit.
