# NOVA Tools 3.0 — Security Report

Generated: 2026-12-18

## Checks run

| Check | Result |
| --- | --- |
| `npm audit --omit=dev` | 0 vulnerabilities in production dependencies. |
| `npm run lint` | Pass. |
| `npm run audit:registry` | Pass; all 331 tools have unique IDs and slugs and mapped icons. |
| `npm run build` | Pass; includes the security helper tests (28 checks), API tests and SEO verification. |
| Secret scan of changed files | No API keys, tokens or passwords were added. The new tools do not call a server. |

## Security properties of the new tools

- **Local processing:** all 11 new tools run in the browser. No file or text is uploaded to a NOVA server.
- **PDF metadata editor:** loads the PDF with pdf-lib, writes the information fields and saves a new file. The original file is not changed.
- **PDF comparison and blank-page detector:** read the local file only. The blank-page detector uses pdf.js in the browser and does not OCR or upload pages.
- **SVG optimizer:** removes `<script>` blocks, inline `on*` event attributes, comments, metadata and editor-only attributes. It rejects input that is not a complete SVG document.
- **Open Graph generator:** escapes every value for an HTML attribute and rejects URLs that are not `http` or `https`.
- **HTTP header analyzer:** static parsing only. It does not send a request to the server being inspected.
- **TOML formatter:** validates keys, strings, arrays, inline tables, numbers, booleans and dates. It rejects duplicate keys and unclosed values with a line number.
- **Text template generator:** treats template values as plain text and renders them through React text nodes, not raw HTML.
- **Meeting notes formatter:** treats input as plain text and outputs Markdown text.
- **Image tools:** validate file type and size, use the browser Canvas API, and release object URLs on reset and unmount.

## Fixes made

- `src/tools/PasswordGeneratorTool.tsx` no longer falls back to `Math.random()` when Web Crypto is unavailable. It now throws a clear error instead of generating a weak password.
- Search copy no longer claims “zero quality loss” for lossy compression.
- The homepage no longer presents random picks as real usage data.

## Existing protections preserved

- No secrets were added to frontend code.
- The main app keeps the strict CSP, Trusted Types policy and security headers in `vercel.json`. One scoped exception was added for the Live Code Playground host frame (`/playground-frame` and `/playground-frame.html`): that page needs inline/external scripts and styles for user websites and has its own CSP with `frame-ancestors 'self'`, `object-src 'none'` and `nosniff`. It runs in a sandboxed opaque-origin iframe with scripts only; messages from the parent and nested preview are validated by source, and the main playground builds documents as text without `innerHTML` or `DOMParser` Trusted Types sinks. All other paths still use the strict CSP with Trusted Types.
- The existing local-only processing model for public tools was preserved.
- The admin app, Supabase migration and server API routes were not changed in this workspace.

## Remaining risks and limits

- No penetration test or manual security review of the full platform was run.
- Live header checks passed after deployment: `/tools/code-playground` keeps the strict CSP with Trusted Types and the original allowlist, while `/playground-frame` serves the scoped frame CSP with `frame-ancestors 'self'`, `object-src 'none'` and `nosniff`.
- The new tools and the fixed older tools have recorded preview-browser interactions; the full `npm run qa:tools` run still needs a Chromium with system libraries.
- The HTTP header analyzer is an educational static check; it does not prove that a live server is secure.
- PDF encryption/protection and PDF-to-image are not implemented; no encrypted-PDF writer is present.
- The admin deployment, migration and production environment variables remain unverified without owner credentials.
