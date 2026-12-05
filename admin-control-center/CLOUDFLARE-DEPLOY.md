# NOVA Control Center — Cloudflare Pages deployment

This is a separate deployment of the standalone owner console. It does not replace or modify the NOVA Tools Vercel project.

## Cloudflare Pages project settings

Connect GitHub repository `exearpan45/Nova-Tools` and select branch `cloudflare-admin-migration`.

- Project root directory: `admin-control-center`
- Build command: `npm install --omit=dev && npm run build`
- Build output directory: `dist`
- Production branch: `cloudflare-admin-migration`
- No custom domain is required; use the generated `*.pages.dev` hostname.

## Runtime variables

Add these in Pages → Settings → Variables and Secrets for the Production environment:

- `ADMIN_SUPABASE_URL`: existing NOVA shared Supabase project URL.
- `ADMIN_SUPABASE_PUBLISHABLE_KEY`: Supabase publishable key (or the project's legacy anon key).
- `ADMIN_OWNER_USER_IDS`: the exact approved owner Auth UUID allowlist. Store this as a secret, not a plain-text variable.

The owner UUID must be copied directly from the existing approved Vercel Preview variable or the owner's Supabase Auth user record. Never paste it into chat, source code, GitHub, or a frontend variable.

Do not configure a service-role key. Do not change Supabase global Auth settings, ratings tables, ratings RLS, or the public ratings API.

## Security and scope

- Owner UUID allowlist is checked server-side.
- Password sign-in and TOTP enrollment/challenge/verification run server-side through Supabase SSR.
- Cookies are HttpOnly, Secure, SameSite=Lax, and scoped to the auth API.
- Mutating requests require an exact same-origin Origin header.
- Auth responses are no-store.
- No public registration route exists.
- The Tool Management catalog and overview connection status read the public inventory.json from the NOVA Tools GitHub main branch through an owner-authenticated, TOTP/AAL2-protected, read-only Pages Function.
- The catalog endpoint exposes tool metadata and audit notes only; it cannot write to GitHub, Vercel, Supabase, ratings, or contact records.
- The Ratings Center fetches one selected tool at a time from the existing public NOVA ratings API and displays only the public average and vote count. The public API has request limits, so do not bulk-poll the full 107-tool catalog.
- The contact form currently sends messages through Resend email and does not persist a queryable ticket inbox. The admin Inbox must remain clearly marked disconnected until a dedicated, privacy-reviewed persistence path is implemented.
- Ratings, inbox, analytics, CMS, SEO and website settings remain disconnected and must not be presented as live data.
- No service-role key is used.
- This Pages deployment is separate from Vercel. Do not add a redirect or DNS record that changes NOVA Tools routing.

## Verification

After deployment:
1. Confirm the root page and assets load.
2. Confirm unauthenticated session checks return 401 and never expose the dashboard.
3. Confirm missing runtime variables fail closed with 503.
4. Test owner password sign-in and TOTP setup/verification.
5. Test a non-owner account, CSRF rejection, session refresh, sign-out and cookie flags.
6. Confirm the original NOVA Tools Vercel site and public ratings API remain unchanged.
