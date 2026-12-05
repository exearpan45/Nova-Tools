# NOVA Control Center — Owner Authentication Implementation Plan

## Status
Implementation plan only. Fail-closed route scaffolding and Node regression tests have been added on the isolated feature branch only. No auth dependency, environment variable, Supabase setting, database migration, production deployment, or production route behavior has been changed.

## Repository facts verified
- The main NOVA Tools project is a Vite + React application.
- The repository already uses Vercel-style serverless API handlers under `/api` (for example, `api/ratings.js`).
- `api/ratings.js` accesses Supabase through server-side environment variables and direct HTTP requests; it does not import a Supabase JavaScript SDK.
- The standalone Control Center is a plain HTML/CSS/JavaScript app under `admin-control-center/`.
- The standalone Control Center has no existing auth package, API connection, or server session.
- Root `package.json` currently does not declare `@supabase/supabase-js` or `@supabase/ssr`.
- The existing production Vercel configuration has site-wide security headers and CSP. Any future admin/API deployment must be checked against these rules rather than weakening the whole site.

## Vercel project metadata review (read-only)

The linked Vercel project was identified from the repository integration:
- Project: `nova-tools`
- Framework: Vite
- Team plan: Hobby
- Production domains include `nova-tools-dun.vercel.app`.

Environment-variable metadata was listed with decryption disabled. The project has production-target entries named `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, plus `RESEND_API_KEY`. Their values were not retrieved or exposed. The metadata did not show a Supabase anon/publishable key or a dedicated preview Supabase configuration. Preview-target Clerk development publishable-key entries exist on other branches; they are not part of this Supabase plan and will not be reused.

This metadata review does not establish the Supabase project reference, Auth provider settings, owner user ID, MFA enrollment, or whether the production Auth configuration is suitable for an admin surface. No Supabase dashboard or database configuration was changed.

### Integration implications
- Do not implement or test sign-in against the production project until a separate staging/test environment and its public client key are available and verified.
- Do not use the service-role key as a browser key, publishable key, or substitute for an Auth client key.
- Do not decrypt, copy, or print production secrets as part of this workflow.
- Do not create production users, alter Auth settings, or change production environment variables in this phase.
- Keep all auth code behind the isolated branch and use test-only credentials for any future preview.

## Target architecture

### Browser
- Keep the Control Center as a static client.
- Add a dedicated sign-in view only after server endpoints are ready.
- The browser must never decide whether a user is an owner.
- Do not persist access tokens, refresh tokens, service keys, or session credentials in localStorage or sessionStorage.
- On startup, call a server session endpoint and render the dashboard only after the server confirms an authenticated owner session with MFA completed.
- All admin data and actions go through same-origin `/api/admin/v1/*` endpoints.

### Server
- Use Vercel Node serverless API handlers in a separate `api/admin/v1/` namespace.
- Use Supabase Auth as the identity provider only after confirming the exact existing project and its current Auth/MFA settings.
- Choose the server package only after a minimal Vercel Node proof-of-concept. Supabase's current package guidance recommends `@supabase/server` for Vercel/API handlers when identity arrives in an Authorization header, while `@supabase/ssr` is the cookie-session option and is currently documented as beta. Because this design prefers secure HTTP-only cookies, validate the cookie adapter, refresh rotation, response headers, and concurrent-request behavior before selecting `@supabase/ssr`. Do not hand-roll token parsing, refresh rotation, or JWT verification. See the official package decision guide: https://supabase.com/docs/guides/auth/choosing-a-server-package
- Use the publishable/anon key only where required by the supported Auth client. Keep service-role credentials server-only and do not use them for ordinary owner identity verification.
- Verify the authenticated user with Supabase server-side on every request.
- Verify the user ID against a server-controlled owner allowlist. Do not authorize by email text or a browser-supplied role.
- Require MFA assurance level AAL2 for admin routes and explicitly test the MFA challenge/verification flow.
- Use CSRF protection on cookie-authenticated state-changing requests, strict same-origin checks, no-store responses, rate limits, and generic auth errors.
- Return a minimal session response (authenticated, owner, MFA-complete, display label); never return tokens to the UI.

## Proposed route map

| Route | Method | Purpose |
|---|---|---|
| `/api/admin/v1/auth/session` | GET | Check server session, owner allowlist, and MFA assurance |
| `/api/admin/v1/auth/sign-in` | POST | Start owner sign-in; generic failure responses |
| `/api/admin/v1/auth/mfa/challenge` | POST | Start the configured MFA challenge |
| `/api/admin/v1/auth/mfa/verify` | POST | Verify the challenge and establish AAL2 session |
| `/api/admin/v1/auth/refresh` | POST | Refresh session using the supported server-side auth integration |
| `/api/admin/v1/auth/sign-out` | POST | Revoke/sign out session and clear cookies |
| `/api/admin/v1/auth/sessions` | GET | List current user's sessions only if supported safely by the chosen provider/API |

No route should reveal whether an arbitrary email address has an account. Sign-in and recovery responses must be generic.

## Proposed isolated file layout

```text
api/
  admin/
    v1/
      auth/
        session.js
        sign-in.js
        mfa/
          challenge.js
          verify.js
        refresh.js
        sign-out.js
admin-control-center/
  auth/
    client.js
    view.js
  tests/
    auth-contract.test.mjs
```

The first fail-closed route foundation now exists at these paths. Every endpoint intentionally returns HTTP 503 with a generic `ADMIN_AUTH_NOT_CONFIGURED` response, even if environment variables happen to exist. This prevents production credentials from accidentally activating incomplete auth. The shared helper sets no-store/security headers and request IDs. No Supabase SDK, session parsing, cookies, login, MFA, or owner authorization has been implemented yet.

## Owner provisioning and provider configuration
1. Confirm which Supabase project currently backs NOVA Tools ratings. Do not infer from a local URL or old environment file.
2. Review current Auth providers, redirect URL allowlist, session settings, MFA support, and existing users without exposing secrets.
3. Confirm the owner identity through a controlled account-provisioning process.
4. Disable public sign-up for the admin identity surface; do not add a public registration route.
5. Enroll owner TOTP MFA and verify recovery procedure.
6. Add the owner user UUID to a server-only allowlist environment variable or an approved server-side configuration store.
7. Configure exact same-origin callback URLs and production/staging hostnames.
8. Never commit secrets or put service-role credentials in frontend variables prefixed for Vite.

## Environment variables (names only; values must be configured privately)
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY` or the provider's current publishable key name
- `ADMIN_OWNER_USER_IDS` (server-only allowlist; exact format selected during implementation)
- Any cookie/session encryption secret required by the chosen supported integration

Existing `SUPABASE_SERVICE_ROLE_KEY` must remain server-only and should not be needed for normal auth/session verification. No secret values belong in Git.

## Test gates before dashboard access
- Anonymous session check returns unauthenticated.
- Wrong password and unknown account return indistinguishable public errors.
- Authenticated non-owner is denied.
- Owner without MFA/AAL2 is denied.
- Owner with verified MFA gets an authenticated session.
- Tampering with client-side role, email, or user ID does not grant access.
- Expired, revoked, malformed, and replayed sessions are denied.
- Sign-out invalidates the session and clears cookies.
- CSRF and cross-origin state-changing requests are rejected.
- Cookies are Secure, HttpOnly, and SameSite as appropriate in HTTPS environments.
- No tokens or secrets appear in local/session storage, HTML, built assets, logs, or responses.
- Rate limiting and generic error behavior are tested.
- All admin APIs deny access by default.
- Existing public ratings and contact flows pass their unchanged regression tests.

## Release sequencing
1. Confirm project identity and Auth/MFA configuration (read-only review).
2. Add the minimum supported auth integration dependency, after reporting approximate download and installed sizes.
3. Implement server session and sign-in/MFA routes on the isolated branch.
4. Add the owner-only allowlist and session tests.
5. Implement the sign-in UI and dashboard session gate.
6. Add read-only `/overview` API only after auth tests pass.
7. Run browser, accessibility, and security checks.
8. Stage on a non-production preview with separate test credentials.
9. Obtain explicit approval before any production settings, migration, deployment, or integration.

## Current blockers before implementation
- The Vercel project is identified, but the Supabase project reference has not been established without inspecting secret values or the Supabase dashboard.
- Vercel metadata shows production Supabase URL and service-role entries, but no Supabase anon/publishable key or dedicated preview Supabase configuration.
- Auth provider configuration, redirect allowlist, MFA enrollment state, and owner user UUID are not visible in the repository or non-secret Vercel metadata.
- No staging Supabase project or test owner identity has been created yet; see `STAGING-SUPABASE-SETUP.md`.
- Dependency choice must be validated against current Supabase SSR guidance and Vercel Node runtime before installation.

## Explicit safety boundary
This plan does not authorize changing the live NOVA Tools project, public ratings/contact workflows, production Auth settings, production database policies, environment secrets, or Vercel deployment. No login UI may be represented as secure until server-side authentication, owner authorization, MFA, session lifecycle, and negative tests are implemented and passing.
