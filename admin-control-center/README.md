# NOVA Control Center — Adminator-based Preview

This folder contains the isolated owner dashboard served at `/control-center/`. The previous custom dashboard shell has been replaced with a responsive Adminator-inspired shell and design-token system, adapted for NOVA's owner workspace.

## Frontend and attribution
- UI foundation: [Adminator by Colorlib](https://github.com/puikinsh/Adminator-admin-dashboard).
- Adminator is MIT-licensed. The required copyright and license notice is included in `ADMINATOR-LICENSE.txt`.
- The NOVA adaptation uses Adminator's shell layout, navigation patterns, spacing, typography hierarchy, and light/dark design-token approach. NOVA-specific screens and data rendering remain project code.
- Demo metrics, demo messages, fake notifications, sample users, and pretend actions from the template are not used.

## Current capabilities
- Server-validated owner email/password sign-in with an owner UUID allowlist and secure HttpOnly session cookies.
- Read-only access to the live GitHub `inventory.json` catalog.
- On-demand read-only lookup of public rating aggregates for one selected tool.
- Ten navigation modules with responsive layout and explicit unavailable states for integrations that are not connected.
- No fabricated visitor counts, sample inbox tickets, fake SEO scores, placeholder audit events, or browser-only settings pretending to be saved.

## Safety boundary
- All changes are isolated to the `feature/nova-adminator-dashboard` Preview branch.
- The live catalog is read-only. No production tool, database, visitor, rating, content, email, or global settings writes are enabled.
- Analytics, private inbox, CMS, SEO crawler/Search Console, provider monitoring, website settings, and durable audit-log integrations are not connected. Their dashboard sections explain this rather than displaying sample data.
- Do not treat client-side navigation or UI state as authorization. Every connected data request is checked by the server.
- Never put Supabase service-role credentials, Resend API keys, passwords, or session tokens in frontend files.
- Password-only authentication is less secure than multi-factor authentication. Keep the owner password unique and private; do not share it.

## Local visual inspection
A static server can serve the HTML/CSS/JS shell, but it cannot authenticate or load protected data without the Vercel Preview API and configured environment variables. Do not use an authentication bypass on a deployed hostname.

## Automated checks
Run from this folder with Node.js 22 or later: `node --test tests/*.test.mjs`.

These source-level tests do not replace real-browser, accessibility, Supabase integration, or security testing.

## Future integrations
Each additional module needs a real server-side API, least-privilege authorization, validation, auditability where applicable, and integration tests. Production writes and deployment remain disabled until separately reviewed and approved.
