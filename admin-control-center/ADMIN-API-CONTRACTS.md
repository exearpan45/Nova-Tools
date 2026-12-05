# NOVA Control Center — Admin API Contracts

## Status and boundary
**Design specification only.** These routes are proposed contracts, not implemented endpoints. The standalone Control Center remains browser-only demo software. No production API, database, Supabase project, Resend account, or Vercel deployment is connected.

All routes below are under `/api/admin/v1`. They must be implemented on a trusted server before the UI can use real data. A frontend route guard is never authorization.

## Shared request and response rules

### Authentication
- Require a valid server-validated owner session for every route.
- Require completed MFA and an active owner allowlist entry.
- Re-check session, owner identity, and permission on every request.
- Return `401 UNAUTHENTICATED` for missing, invalid, expired, or revoked sessions.
- Return `403 FORBIDDEN` for authenticated users without the required permission.
- Never accept a user ID, email, role, or permission supplied in the request body as proof of authority.

### Headers
- Requests and responses use HTTPS and `Content-Type: application/json` where a body is present.
- Responses include a server-generated `X-Request-Id` for support and audit correlation.
- Cookie-authenticated state-changing requests must have CSRF protection appropriate to the chosen framework.
- Do not put credentials, access tokens, or secrets in URLs.

### Success envelope
```json
{
  "data": {},
  "meta": {
    "requestId": "server-generated-id"
  }
}
```

### Error envelope
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request could not be processed.",
    "fields": {}
  },
  "meta": {
    "requestId": "server-generated-id"
  }
}
```
Error messages must not reveal secrets, internal stack traces, database details, or whether an arbitrary email address has an account.

### Validation and operational controls
- Validate route IDs, query parameters, JSON shape, enum values, and content lengths on the server.
- Reject unknown fields on privileged write requests.
- Set conservative request-body and pagination limits; use cursor pagination for collections.
- Rate-limit authentication, recovery, exports, search, and state-changing operations.
- Use parameterized queries and least-privilege database access.
- Do not return stack traces or raw database errors to the browser.
- Record privileged changes in an append-only audit stream.
- Do not log passwords, MFA codes, cookies, tokens, API keys, or full private message bodies.

## Permission model

Permissions are server-defined and assigned only to the verified owner identity. The initial deployment should have one owner role with narrowly scoped permissions.

| Permission | Purpose |
|---|---|
| `overview.read` | Read operational summary |
| `tools.read` | Read tool metadata |
| `tools.metadata.write` | Change approved catalog metadata only |
| `analytics.read` | Read privacy-minimized aggregate analytics |
| `ratings.read` | Read rating summaries and moderation queue |
| `ratings.moderate` | Apply an approved, reasoned moderation action |
| `inbox.read` | Read visitor messages |
| `inbox.reply` | Send a reply through the approved server-side email workflow |
| `content.read` | Read content entries and versions |
| `content.draft.write` | Create or edit unpublished drafts |
| `content.publish` | Publish approved content |
| `seo.read` | Read SEO metadata and audit results |
| `seo.publish` | Publish approved SEO metadata |
| `health.read` | Read service health summaries |
| `settings.read` | Read safe website configuration |
| `settings.write` | Change explicitly allowlisted settings |
| `audit.read` | Read audit events |

A permission check must happen on the server for each endpoint and each target resource. Hiding a button does not replace that check.

## Endpoint contracts

All methods below are proposals. Until implementation and security tests are complete, the corresponding UI actions remain disabled or use clearly labelled sample data.

### Overview
- `GET /overview` — requires `overview.read`; returns summary counts, service state, and recent non-sensitive activity.
- Only aggregate counts and minimal event summaries are returned. No message bodies, secrets, or personal data are included.

### Tool management
- `GET /tools?query=&status=&cursor=&limit=` — requires `tools.read`; returns paginated metadata.
- `GET /tools/{toolId}` — requires `tools.read`; returns one tool's approved metadata.
- `PATCH /tools/{toolId}/metadata` — requires `tools.metadata.write`; accepts only allowlisted fields such as display name, category, and visibility status.
- Tool source code, route handlers, build configuration, and arbitrary executable content are explicitly outside this API.

### Analytics
- `GET /analytics/summary?from=&to=` — requires `analytics.read`; returns aggregate counts for an approved date range.
- `GET /analytics/top-tools?from=&to=&limit=` — requires `analytics.read`; returns aggregated tool usage.
- Do not expose raw IP addresses, fingerprinting identifiers, full URLs containing personal data, or individual visitor histories.

### Ratings
- `GET /ratings/summary` — requires `ratings.read`; returns aggregate rating statistics.
- `GET /ratings/queue?status=&cursor=&limit=` — requires `ratings.read`; returns only fields needed for moderation.
- `POST /ratings/{ratingId}/moderation` — requires `ratings.moderate`; accepts a documented action and a required reason.
- Moderation must preserve the original record, be reversible where possible, and be audited. The existing public rating submission/read contract must not be changed by this admin API.

### Feedback and inbox
- `GET /inbox?status=&cursor=&limit=` — requires `inbox.read`; returns paginated messages with access limited to the owner.
- `GET /inbox/{ticketId}` — requires `inbox.read`; returns the selected ticket.
- `PATCH /inbox/{ticketId}` — requires `inbox.read`; may update only the allowed ticket status and internal handling metadata.
- `POST /inbox/{ticketId}/reply` — requires `inbox.reply`; disabled until sender identity, recipient validation, abuse controls, delivery logging, and the existing contact workflow have been reviewed.
- Avoid storing message bodies in audit events. Audit the ticket ID, action, outcome, and actor instead.

### Content management
- `GET /content?type=&status=&cursor=&limit=` — requires `content.read`.
- `POST /content/drafts` — requires `content.draft.write`; creates an unpublished draft.
- `PATCH /content/{contentId}` — requires `content.draft.write`; edits an unpublished draft and increments its version.
- `POST /content/{contentId}/publish` — requires `content.publish`; disabled until preview, approval, version history, and rollback are implemented.
- Never allow draft HTML or scripts to execute in the admin interface. Render untrusted content as text or through a reviewed sanitizer and strict content policy.

### SEO
- `GET /seo/summary` and `GET /seo/pages?cursor=&limit=` — require `seo.read`.
- `POST /seo/audits` — requires `seo.read`; starts a bounded, read-only audit.
- `PATCH /seo/pages/{pageId}` — requires `seo.publish`; disabled until the exact metadata fields, preview, validation, and rollback behavior are approved.
- Do not allow arbitrary script injection, custom HTML, or unreviewed structured-data markup.

### System health
- `GET /health/summary` — requires `health.read`; returns high-level service status.
- Never return environment variables, credentials, internal hostnames, raw exception traces, or infrastructure secrets.

### Website settings
- `GET /settings` — requires `settings.read`; returns only an allowlist of non-secret settings.
- `PATCH /settings` — requires `settings.write`; disabled until individual fields have validation, audit logging, and rollback behavior.
- Secrets and provider credentials are managed outside this UI and are never returned by this endpoint.

### Security and audit
- `GET /audit/events?cursor=&limit=&from=&to=` — requires `audit.read`; returns append-only event summaries.
- Audit records include actor ID, action, target type/ID, timestamp, outcome, request ID, and a concise reason when required.
- No endpoint may edit or delete audit events through the admin UI.

## Initial enablement policy

| Capability | Initial state |
|---|---|
| Read-only overview and service summaries | Enable only after auth and API tests pass |
| Tool metadata writes | Disabled |
| Rating moderation | Disabled |
| Inbox replies | Disabled |
| CMS publishing | Disabled |
| SEO publishing | Disabled |
| Global website settings writes | Disabled |
| Code editing, deployment, and migrations | Not supported by this admin API |

## Required tests before any integration
1. Anonymous requests to every route are rejected.
2. Authenticated non-owner requests are rejected.
3. Owner sessions without completed MFA are rejected.
4. Expired and revoked sessions are rejected.
5. Client-side role or permission tampering has no effect.
6. Direct API calls cannot bypass UI restrictions.
7. Invalid, oversized, malformed, and unexpected payloads are rejected.
8. Rate limits are enforced and do not leak account existence.
9. Secrets do not appear in browser assets, responses, logs, or exports.
10. Audit records are created for privileged changes and cannot be edited through the UI.
11. Public ratings and contact submission regression tests pass unchanged.
12. Backups and a tested rollback plan exist before any production write path is enabled.

## Integration gate
This document does not authorize connecting a database, modifying production schema or policies, sending email, publishing content, changing global settings, merging to the production branch, or deploying. Each requires a separate reviewed implementation and explicit owner approval.
