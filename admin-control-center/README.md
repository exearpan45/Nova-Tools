# NOVA Control Center — Standalone Build

This folder is an isolated admin-panel application prototype. It is intentionally separate from the NOVA Tools runtime.

## Safety boundary
- The visual dashboard still uses demonstration data stored only in the browser.
- The new server auth endpoints are a separate foundation; the static dashboard is not yet connected to them.
- No Supabase tables, ratings records, RLS policies, grants, triggers, Resend settings, or production Vercel settings are changed.
- No production deployment is authorized or included.
- The shared Supabase project is production infrastructure; Preview-only environment variables do not make its Auth service a staging project.
- Do not use the demo UI as a production admin panel.

## Run local visual preview
From the repository root:

```bash
python3 -m http.server 4173 --directory admin-control-center
```

Open `http://localhost:4173`. This serves only the static demo and does not run the Vercel API routes.

## Automated checks
- Run locally from this folder with Node.js 22 or later: `node --test tests/*.test.mjs`.
- The auth routes intentionally return 503 until the Preview environment variables and owner UUID allowlist are configured.
- Regenerate `bun.lock` after installing the declared auth package before attempting any Vercel Preview deployment.
- The tests are source-level checks and do not replace Supabase integration, browser, accessibility, or security testing.

## Authentication foundation
See `AUTH-IMPLEMENTATION-PLAN.md` and `SHARED-SUPABASE-AUTH-SETUP.md`. Server routes support password sign-in, owner UUID allowlisting, verified TOTP challenge/verification, session checks, refresh, and sign-out using the supported Supabase SSR cookie adapter. Cookies are HttpOnly and never returned in JSON.

No owner Auth account is created by this code. Provisioning an Auth user, enrolling TOTP, adding redirect URLs, changing project-wide Auth settings, configuring Vercel variables, or deploying requires a separately reviewed and explicitly approved action.

## Included modules
Overview, Tools, Analytics, Ratings, Inbox, CMS, SEO, System Health, Settings, and Security/Audit.
