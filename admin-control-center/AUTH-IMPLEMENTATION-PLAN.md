# NOVA Control Center — Owner Authentication Implementation Plan

## Status
Fail-closed auth route scaffolding and dependency-free tests exist on the isolated feature branch. The owner has chosen to reuse the existing NOVA Tools Supabase project that stores public ratings because the free plan cannot create another project. This is a shared production Supabase project, not an isolated staging environment.

No Supabase settings, users, tables, RLS policies, production environment variables, production deployment, or ratings data have been changed by this branch work.

## Verified repository and Vercel facts
- NOVA Tools is a Vite + React app with Vercel serverless API handlers under `/api`.
- The standalone Control Center is plain HTML/CSS/JS under `admin-control-center/`.
- Existing production Vercel metadata includes `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`; values were not decrypted or exposed.
- No publishable/anon key or exact Supabase project reference was established from the read-only metadata.
- Existing production Supabase project identity and Auth configuration still need owner-side confirmation in the Supabase dashboard.

## Shared-project safety model

Using the ratings project means Auth is shared with production. This removes the need to create another Supabase project, but it does not make the environment isolated.

Hard boundaries:
- Do not modify, migrate, truncate, or seed the ratings tables.
- Do not change ratings RLS policies, grants, triggers, or existing public ratings API behavior.
- Do not change global Auth settings (including disabling signups, changing password policy, providers, SMTP, or session lifetime) without first checking the impact on existing production users and obtaining separate explicit approval.
- Do not create or invite an owner Auth user, enroll MFA, add redirect URLs, or change project settings without a specific reviewed setup step and explicit approval.
- Do not use the service-role key in browser code or as the ordinary owner-authentication key.
- Do not add production credentials to the feature branch or GitHub Actions.
- Keep all Control Center privileged operations disabled until server-side owner authorization and MFA tests pass.
- Do not deploy this feature branch to Production.

The admin surface must have no public registration UI. Server-side owner UUID allowlisting is the authorization boundary; a browser role, email string, or hidden URL is never sufficient.

## Preview configuration

Use a dedicated set of Preview-only variables, scoped to `feature/nova-control-center-standalone`, pointing to the already-existing ratings project:
- `ADMIN_SUPABASE_URL`
- `ADMIN_SUPABASE_PUBLISHABLE_KEY`

Keep `ADMIN_OWNER_USER_IDS` server-only and add it only after the intended owner Auth user UUID is confirmed. Never use a Vite-prefixed variable for a secret. Do not copy `SUPABASE_SERVICE_ROLE_KEY` into frontend variables.

The project URL and publishable/anon key are not service-role secrets, but should still be configured privately in Vercel rather than committed. Preview-only scope prevents this branch from changing Production deployment configuration; it does not isolate the underlying Supabase project.

## Target architecture

### Browser
- Static Control Center client; no tokens in localStorage or sessionStorage.
- On startup, call same-origin `/api/admin/v1/auth/session`; render the dashboard only after server confirmation.
- All admin data and actions use same-origin `/api/admin/v1/*`.
- No public sign-up or registration flow.

### Server
- Vercel Node serverless handlers under `/api/admin/v1/`.
- Use supported Supabase server-side Auth integration; validate the cookie/session approach with a minimal proof-of-concept before selecting a package. Do not hand-roll JWT verification or refresh rotation.
- Verify the authenticated user on every request.
- Check immutable user UUID against server-only `ADMIN_OWNER_USER_IDS`.
- Require MFA assurance AAL2 for privileged admin routes.
- Use secure HttpOnly cookies if the selected supported integration can safely manage refresh rotation; add CSRF protection, strict same-origin checks, no-store responses, rate limits, and generic auth errors.
- Never return access/refresh tokens to the dashboard.
- Use the publishable/anon key for the Auth client as required. Keep service-role credentials out of ordinary authentication.

## Proposed route map
| Route | Method | Purpose |
|---|---|---|
| `/api/admin/v1/auth/session` | GET | Check session, owner UUID allowlist, and MFA assurance |
| `/api/admin/v1/auth/sign-in` | POST | Start owner sign-in with generic public errors |
| `/api/admin/v1/auth/mfa/challenge` | POST | Start configured TOTP challenge |
| `/api/admin/v1/auth/mfa/verify` | POST | Verify challenge and establish AAL2 session |
| `/api/admin/v1/auth/refresh` | POST | Refresh through supported server-side integration |
| `/api/admin/v1/auth/sign-out` | POST | Revoke session and clear cookies |

All current handlers intentionally return `503 ADMIN_AUTH_NOT_CONFIGURED`; they do not accept credentials or create sessions.

## Required checks before real authentication
1. Owner confirms the exact existing ratings Supabase project reference in the dashboard.
2. Read-only review of current Auth providers, signup behavior, redirect allowlist, MFA capability, SMTP/email behavior, and existing Auth users.
3. Decide whether an existing owner Auth identity can be safely used or a new owner identity is required. Creating/inviting a user is a production Auth change and needs explicit approval.
4. Configure Preview-only `ADMIN_SUPABASE_URL` and `ADMIN_SUPABASE_PUBLISHABLE_KEY` in Vercel for the feature branch.
5. Add exact preview callback URLs only after checking global redirect impact; no wildcard URLs.
6. Add server-only owner UUID allowlist after identity confirmation.
7. Implement sign-in, TOTP MFA, server-side session validation, owner authorization, refresh, and sign-out.
8. Test anonymous, non-owner, owner without MFA, owner with MFA, expired/revoked session, CSRF, cross-origin, and tampered client-state cases.
9. Verify unchanged public ratings and contact workflows.
10. Keep all admin data endpoints read-only initially. Any write action requires a separately reviewed contract and explicit authorization.

## Release sequencing
1. Read-only inspect shared project's identity and Auth configuration.
2. Add a minimal supported server Auth proof-of-concept and report dependency download/installed size before installing anything.
3. Implement and test owner authentication on the feature branch and Preview environment.
4. Connect read-only dashboard data only after auth tests pass.
5. Complete browser, accessibility, security, and regression testing.
6. Obtain explicit approval before any production Auth setting change, Auth user provisioning, schema/policy change, production deployment, or live integration.

## Current blockers
- Exact ratings Supabase project reference and Auth configuration have not yet been verified.
- Publishable/anon key is not present in the reviewed Vercel environment metadata.
- Owner Auth user UUID and MFA enrollment are unknown.
- The shared project is production; project-wide Auth changes could affect existing users and must not be made casually.
- Server package/cookie approach requires a small proof-of-concept before dependency selection.

## References
- https://supabase.com/docs/guides/auth
- https://supabase.com/docs/guides/auth/auth-mfa
- https://supabase.com/docs/guides/auth/choosing-a-server-package
- https://supabase.com/docs/guides/auth/server-side
