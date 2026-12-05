# NOVA Control Center — Staging Supabase Setup

## Purpose and safety boundary

Create a separate Supabase project used only for NOVA Control Center authentication development and QA. The existing NOVA Tools production Supabase project remains untouched.

This guide does not create accounts, change settings, or deploy anything. The project owner performs the dashboard steps. Do not paste passwords, secret keys, service-role keys, recovery codes, or access tokens into chat or GitHub.

## 1. Create a separate staging project

In the Supabase dashboard:
1. Create a new project named `nova-control-center-staging`.
2. Select a region suitable for the test environment (Mumbai if available and appropriate).
3. Generate a unique database password and store it in a password manager. Do not reuse the production database password.
4. Wait for project provisioning to finish.
5. Do not connect the staging project to production data or import production ratings/contact records.

The staging project can be disposable. Use synthetic test data only.

## 2. Configure Auth for owner-only testing

In the staging project's Auth settings:
1. Enable only the email authentication method needed for the test.
2. Disable public sign-ups for the admin surface.
3. Use the dashboard's controlled invite/provisioning flow for the one test owner account.
4. Configure the allowed redirect URLs for the exact staging preview origin only. Do not use a wildcard redirect.
5. Enable TOTP authenticator MFA and enroll the test owner.
6. Confirm that the project supports the required MFA assurance-level checks before connecting the dashboard.

Do not create a public registration page. Do not use the real production owner password for staging.

## 3. Record only non-secret project details

From the staging project's Connect/API settings, identify:
- Project URL.
- Publishable key (or legacy anon key if that is what the project currently exposes).

These are the only project values expected to be used by a browser-facing Supabase Auth client. Never use the service-role/secret key in browser code.

The project URL and publishable key should be configured as Preview-only Vercel environment variables for the exact branch:
- `ADMIN_SUPABASE_URL`
- `ADMIN_SUPABASE_PUBLISHABLE_KEY`

Add them in Vercel Project Settings → Environment Variables, select Preview, and scope them to:
`feature/nova-control-center-standalone`

Do not select Production. Do not add them to Vite-prefixed variables. Do not commit them to `.env`, source files, GitHub Actions logs, or this repository.

A later server-only owner allowlist variable will be added only after the staging test owner has been created and its stable user UUID is confirmed:
- `ADMIN_OWNER_USER_IDS`

Do not add a service-role key for the admin auth flow unless a separately reviewed server-side operation proves it is necessary. Normal sign-in/session verification should use the user's Auth session and server-side verification, not service-role impersonation.

## 4. Keep staging and production isolated

Before any implementation:
- Confirm Vercel Preview environment variables are scoped to the exact feature branch.
- Confirm no staging values target Production.
- Confirm the preview deployment uses a non-production URL.
- Keep all staging Auth users and test records synthetic.
- Do not modify production Supabase Auth, tables, RLS, storage, or secrets.

## 5. What to report back

After the staging project is created and the Preview-only variables are configured, report only:
- Staging project created: yes/no.
- Preview variables added: yes/no.
- TOTP MFA enabled in staging: yes/no.
- The staging project's project reference (the short identifier in its URL), if comfortable sharing.

Never send database passwords, service-role/secret keys, TOTP seeds, recovery codes, access tokens, or screenshots that expose them.

## 6. What happens next

Once the staging environment exists, implementation can proceed on the isolated branch:
1. Verify the staging URL/key are available to the preview runtime without printing their values.
2. Build a small auth API proof-of-concept and verify per-request client isolation.
3. Implement sign-in, TOTP challenge/verification, server-side owner allowlisting, session checks, and sign-out.
4. Add negative authorization and session lifecycle tests.
5. Only then connect the dashboard's data views to authenticated read-only endpoints.

## Official references

- Supabase Auth overview: https://supabase.com/docs/guides/auth
- Supabase MFA: https://supabase.com/docs/guides/auth/auth-mfa
- Choosing a server package: https://supabase.com/docs/guides/auth/choosing-a-server-package
- Server-side Auth and cookie guidance: https://supabase.com/docs/guides/auth/server-side
