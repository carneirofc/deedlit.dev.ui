# deedlit.dev.comfyhelper

- UI only: every read and write goes through the `deedlit.api` gateway (`lib/api-client.ts`). New backend behaviour belongs in the owning service. Datastore drivers remain in `lib/library/{db,repositories,storage}`; do not add uses.
- `app/api/mcp/route.ts` only proxies to the gateway. Do not implement MCP tools here.
- Architecture: `IMAGE_LIBRARY.md`.
- Unit tests: `pnpm exec playwright test -c playwright.unit.config.ts`. There are no e2e tests yet, although `test:e2e` exists.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
