# NOVA Tools / NOVA Admin sync — progress

## Chosen architecture

- **One catalogue:** `src/data/toolsData.ts` (`TOOLS_DATA`) + `src/data/everydayToolsData.ts`.
- **Published catalogue:** `generate-tool-registry.ts` writes `public/registry/tools.json` at build time.
  It contains 158 tools, 13 suites, 20 guides, stable per-tool `version` hashes and a stable `registryVersion`.
- **Endpoint:** `https://nova-tools-dun.vercel.app/registry/tools.json` (static JSON, `must-revalidate`, CORS `*`).
- **Admin:** `nova-tools-admin/server/novaSource.ts` fetches that JSON. It no longer parses TypeScript.
- **Realtime:** none. The admin reloads on open, on tab focus and every 60 seconds. This is near-live, not instant.
- **Operational fields:** activation, visibility and featured stay in `admin_tool_overrides` (Supabase or local SQLite).
  The public site reads them from `/api/tool-overrides`.
- **Conflict rule:** public metadata always wins. Pending admin metadata edits are returned as `pendingPatch`
  and are not applied over the registry. Publishing metadata still requires a GitHub commit from the admin.
- **Caching:** admin server snapshot cache 60 s; browser poll 60 s. Registry HTTP cache is revalidated.

## Status

- [x] Audited both repositories.
- [x] Found cause: admin parsed only `RAW_TOOLS_DATA` (107 tools); the 51 everyday tools live in another file.
- [x] Main registry generator and build step.
- [x] Admin reads registry; cache reduced to 60 s; polling and last-sync label.
- [x] Admin typecheck and build pass.
- [x] Main build passes (158 routes, 213 sitemap URLs).
- [ ] Deploy main, verify registry JSON (158).
- [ ] Run admin API tests against live registry.
- [ ] Deploy admin and verify count, poll, activation.
- [ ] Remove temp test data.

## Test tool plan

After both deploys, add a temporary tool in the main registry on a branch, verify it appears in admin,
rename/recategorise it, then remove it. Do not merge test data into production.
