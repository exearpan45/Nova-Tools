# NOVA Control Center — Owner Authentication Implementation Plan

## Status
A first server-side auth API foundation is committed to the isolated feature branch. It uses the owner-confirmed existing Ratings Supabase project only when Preview environment variables and a server-only owner UUID allowlist are configured. The static dashboard remains demo-only and is not yet connected to these routes.

## Confirmed project inspection
- Project reference: `vyisrvviecykgepnvlzn`.
- Email provider: enabled (owner-confirmed).
- Email confirmation: enabled.
- Project-wide new-user signups: enabled.
- TOTP authenticator MFA: enabled.
- Site URL: `http://localhost:3000`.
- Redirect URL allowlist: empty.
- No existing owner Auth account (owner-confirmed).

These settings are observations only. Do not change them as part of this implementation.

## Shared production project safety model
This is the same Supabase project used by public NOVA Tools ratings. It is not a staging project.
- Do not modify ratings tables, rows, schema, RLS policies, grants, triggers, or the public ratings API.
- Do not disable project-wide signups or alter global Auth settings. Existing public features may depend on them.
- Do not create/invite an Auth user, enroll MFA, add redirect URLs, or change project settings without a separate explicit approval after reviewing the exact action.
- Do not add production credentials to the feature branch or GitHub Actions.
- Do not deploy this branch to Production.
- All Control Center data and privileged operations remain disabled until owner provisioning, Preview configuration, and security tests are complete.

## Implemented server routes
All routes are same-origin Vercel Node handlers under `/api/admin/v1/auth`:
- `GET /session`: verifies Supabase user server-side, checks immutable user UUID against `ADMIN_OWNER_USER_IDS`, and reports MFA assurance.
- `POST /sign-in`: password sign-in; generic invalid-credential response; rejects identities outside the owner UUID allowlist; requires a verified TOTP factor.
- `POST /mfa/challenge`: starts a challenge only for a verified TOTP factor belonging to the authenticated allowlisted owner.
- `POST /mfa/verify`: verifies the challenge and confirms AAL2 before reporting authenticated state.
- `POST /refresh`: validates owner and MFA state; Supabase SSR cookie adapter handles session refresh/rotation.
- `POST /sign-out`: revokes the local Supabase session.

Implementation details:
- Uses `@supabase/ssr` server client and Supabase's supported cookie/session implementation.
- Session cookies are HttpOnly, SameSite=Lax, scoped to `/api/admin/v1`, and Secure in production.
- No access or refresh token is returned to the browser API response.
- POST requests require a matching same-origin Origin header.
- Responses are no-store and include request IDs.
- Provider errors and secrets are not returned to the client.
- No service-role key is used for ordinary authentication.
- No registration, password-reset, or MFA-enrollment route is exposed.
- Supabase SSR handles session cookie encoding, chunking, and refresh rotation; the Vercel adapter enforces HttpOnly when writing cookies.

## Required environment configuration
Only configure these in Vercel **Preview** scope, limited to branch `feature/nova-control-center-standalone`:
- `ADMIN_SUPABASE_URL` = `https://vyisrvviecykgepnvlzn.supabase.co`
- `ADMIN_SUPABASE_PUBLISHABLE_KEY` = the project's publishable key (legacy anon key may be used if still provided by the project).

Server-only variable, add only after the owner Auth user exists:
- `ADMIN_OWNER_USER_IDS` = exact owner Auth UUID.

Never use a Vite-prefixed variable for these values. Never put the service-role key in frontend variables. Do not select Production scope.

The runtime dependency `@supabase/ssr@0.12.7` must be installed and `bun.lock` regenerated in a controlled checkout before Preview deployment. This remote repository edit did not install packages or execute the Vercel build.

## Owner provisioning — not performed
No Auth user exists yet. Creating the owner Auth identity and enrolling its TOTP factor are production Auth changes and have not been performed. A separate explicit approval is required before provisioning. Do not send credentials, MFA codes, recovery codes, or keys in chat.

## Verification still required
1. Install `@supabase/ssr@0.12.7`, regenerate `bun.lock`, and inspect the lockfile diff.
2. Run the complete Node regression suite and add integration tests using a disposable test project or mocked Supabase client.
3. Configure Preview-only environment variables and deploy only to Vercel Preview.
4. Provision the owner identity only after separate approval; then set the Preview-only owner UUID allowlist.
5. Test anonymous, non-owner, owner without MFA, owner with MFA/AAL2, expired/revoked session, CSRF, cross-origin, cookie rotation, and sign-out.
6. Confirm public ratings and contact workflows remain unchanged.
7. Connect the static dashboard to the auth session only after the above tests pass.
8. Obtain separate approval before any production deployment or global Supabase setting change.

## Official references
- https://supabase.com/docs/guides/auth/choosing-a-server-package
- https://supabase.com/docs/guides/auth/server-side
- https://supabase.com/docs/guides/auth/auth-mfa
