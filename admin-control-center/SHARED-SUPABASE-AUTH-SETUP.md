# NOVA Control Center — Shared Supabase Auth Setup

The owner chose to reuse the existing NOVA Tools Supabase project that stores public ratings because the free plan cannot create another project. This is shared production infrastructure, not staging.

## 1. Read-only project inspection

In https://supabase.com/dashboard, select the existing ratings project and confirm its project reference. Inspect (do not change) current Auth providers, public-signup behavior, redirect allowlist, email/SMTP settings, MFA support, and whether existing NOVA Tools features depend on Supabase Auth.

Do not make global Auth changes during this inspection.

## 2. Current implementation status
The feature branch now includes the server-side password sign-in, owner UUID allowlist, TOTP challenge/verification, session check, refresh, sign-out, and a static owner login gate at `/control-center/` in Vercel builds. The login UI does not permit registration. The dashboard modules still show demo data.

## 3. Preview-only Vercel variables

In Vercel Project Settings → Environment Variables, configure these for Preview only and scope them to `feature/nova-control-center-standalone`:
- `ADMIN_SUPABASE_URL`
- `ADMIN_SUPABASE_PUBLISHABLE_KEY` (or legacy anon key)

These point to the existing ratings project. Do not select Production, use Vite-prefixed names, commit values, or expose any service-role key. The existing `SUPABASE_SERVICE_ROLE_KEY` remains untouched and is not needed for ordinary owner sign-in.

## 4. Owner identity and authorization

No Auth user is provisioned by this guide. First determine whether an existing owner Auth identity can safely be used. Creating/inviting a user, enrolling MFA, adding redirect URLs, or changing any project-wide Auth setting requires a separate impact review and explicit approval.

The implementation will require:
- Server-only `ADMIN_OWNER_USER_IDS` containing the approved owner UUID.
- TOTP MFA and AAL2 for privileged admin routes.
- No public Control Center registration UI.
- Server-side session and owner validation on every admin request.

Do not disable project-wide signups without confirming that no existing production feature relies on them.

## 5. Production protection

Do not alter ratings tables, rows, schema, RLS policies, grants, triggers, or the existing public ratings API. Do not deploy this feature branch to Production. Preview-only Vercel variables protect deployment configuration but still point to the shared production Supabase project.

Never share passwords, service-role/secret keys, access tokens, TOTP seeds, or recovery codes in chat or GitHub.

## 6. Report back

After read-only inspection, report only the short project reference, whether Auth is already used by any current NOVA Tools feature (if known), and whether TOTP MFA is available. Do not send secrets or personal user lists.

## References
- https://supabase.com/docs/guides/auth
- https://supabase.com/docs/guides/auth/auth-mfa
- https://supabase.com/docs/guides/auth/choosing-a-server-package
- https://supabase.com/docs/guides/auth/server-side
