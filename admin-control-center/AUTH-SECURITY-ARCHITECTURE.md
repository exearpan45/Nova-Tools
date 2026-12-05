# NOVA Control Center — Authentication & Security Architecture

## Status
Design specification only. No authentication provider, credentials, secrets, database schema, or production service has been connected.

## Goals
- Only the verified NOVA owner can access the control center.
- Authentication must be enforced on the server, not by hiding frontend screens.
- Every privileged operation must re-check the owner identity and permission.
- The admin prototype remains isolated until the owner explicitly approves integration.
- Existing public ratings and contact workflows must remain unchanged.

## Proposed architecture

### 1. Identity provider
Use the existing Supabase Auth project only after confirming the correct project and reviewing its current configuration.
- Disable public sign-up for the admin surface.
- Provision the owner identity through a controlled administrative process.
- Require verified email and MFA (TOTP) before granting admin access.
- Do not add a public registration page.
- Do not trust a client-supplied email address or role claim by itself.

### 2. Session handling
- Use the supported Supabase Auth session flow with secure, HTTP-only cookies where the chosen server framework supports it.
- Enforce HTTPS in every deployed environment.
- Set Secure, HttpOnly, and appropriate SameSite cookie attributes.
- Apply idle and absolute session expiry.
- Provide owner-initiated sign-out and session revocation.
- Re-check session validity on every privileged server request.
- Never store service-role keys or privileged tokens in localStorage, sessionStorage, HTML, CSS, or browser JavaScript.

### 3. Server-side authorization
Every admin API route must:
1. Validate the Supabase session server-side.
2. Verify the authenticated user ID against a server-controlled owner allowlist.
3. Verify the required permission for the requested action.
4. Validate and normalize request data.
5. Apply rate limits to sensitive operations.
6. Write an audit event for successful privileged changes.
7. Return only the minimum data required by the UI.

A frontend route guard is a convenience only; it is not a security boundary.

### 4. Data access and RLS
- Keep Row Level Security enabled on all exposed tables.
- Use least-privilege policies.
- Prefer narrow server-side RPCs or API handlers for privileged workflows.
- Never expose the Supabase service-role key to the browser.
- Preserve the existing public ratings read/write contract and contact submission workflow.
- Do not alter production tables or policies until a separate migration review, backup, and rollback plan is approved.

### 5. MFA and recovery
- Require TOTP MFA for owner access.
- Recovery codes must be generated and stored securely by the identity provider or an approved secure flow.
- Do not email passwords or MFA codes.
- Recovery must verify ownership through a controlled process and create an audit event.
- Avoid account enumeration in sign-in and recovery responses.

### 6. Audit trail
Record at minimum:
- Actor user ID
- Action and target resource
- Timestamp
- Outcome
- Request/correlation ID
- A concise reason for sensitive changes

Never log passwords, MFA codes, access tokens, service keys, or full sensitive message contents. Audit records should be append-only to the admin application and not editable through the UI.

### 7. Protected operations
Initially keep these operations read-only or disabled until their individual API and rollback plans pass review:
- Tool catalog metadata changes
- Ratings moderation
- Contact replies
- CMS publishing
- SEO metadata publishing
- Global website settings
- Deployment or code changes
- Database migrations

The admin panel must not execute arbitrary code or edit tool source files.

## Suggested implementation sequence
1. Confirm the exact Supabase project and deployment framework during the separately approved integration phase.
2. Create a dedicated owner identity and disable public sign-up for the admin surface.
3. Implement server-side session validation and owner allowlisting.
4. Enforce MFA and secure session lifecycle.
5. Add a minimal authenticated read-only dashboard API.
6. Add RLS/API tests and negative authorization tests.
7. Add append-only audit logging.
8. Enable one privileged feature at a time behind explicit authorization and rollback.
9. Run regression tests for public ratings and contact workflows.
10. Stage deployment, verify, and obtain explicit owner approval before production release.

## Required security tests
- Anonymous request to every admin API is rejected.
- Authenticated non-owner request is rejected.
- Owner without completed MFA is rejected.
- Expired/revoked session is rejected.
- Client-side role tampering does not grant access.
- Direct API calls cannot bypass UI permissions.
- Invalid and oversized payloads are rejected.
- Rate limits work for sign-in, recovery, and write operations.
- Secrets do not appear in built frontend assets or browser network responses.
- Audit records are created for privileged actions and cannot be altered by the admin UI.
- Public ratings and contact submission regression tests pass.

## Current prototype limitations
The current static preview has no real login, session, authorization, backend, or production data. Its demo controls are not secure and must never be deployed as a real admin panel. This specification does not claim that any of the controls above have been implemented.
