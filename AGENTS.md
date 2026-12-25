# Deedlit monorepo

- No code comments. Use names, structure and known patterns; the comment check enforces it.
- The portal (`/portal` dashboard, landing site) lives in `carneirofc/deedlit.dev.portal`, not here.
- Reusable, app-agnostic UI goes in `deedlit.dev.ui`; app-specific behaviour stays in the app. When a change touches both, change and build the UI first.
- There is exactly one compose file, the root `docker-compose.yml`. Never add another in any subdirectory; add new infrastructure to the root file.
- Toolchain: Node through fnm, Python through `uv run`. On Windows neither is on the bare PATH and bare `python` is the Store stub: see `docs/agents/toolchain.md`.
- Before working on an issue or a label, read `docs/agents/issue-tracker.md` and `docs/agents/triage-labels.md`.
- ADRs in `docs/adr/` are the design of record. Flag a conflict instead of overriding it, and add a new ADR rather than rewriting one.

## Checks
- `pnpm run lint` (Biome, comment check, ruff), `pnpm run check` (adds formatting and imports), `pnpm typecheck` (build the UI first with `pnpm run build:ui`).
- `uv run --directory deedlit.<service> pytest`; `uv run --with openapi-spec-validator --with pyyaml python contracts/validate.py`.
- Skip git hooks with `LEFTHOOK=0` only for a reason you would put in the commit body. Never use `--no-verify` to dodge a real failure.

## Services
- `catalog` (Postgres, object store), `search` (Qdrant) and `graph` (Neo4j) are the sole writers of their stores and never call each other, except that `search` and `graph` read `catalog` during `POST /rebuild`. The other services are stateless.
- `search` and `graph` are projections: a rebuild from `catalog` must fully reproduce them.
- The `catalog` write is the durability boundary. Ingest stages persist there first, then publish their successors; `index.search` upserts only once both the dense and sparse blobs are in `catalog`.
- RabbitMQ is a hard dependency of ingest; do not add an inline path.
- The `label` queue stays serial (prefetch 1, exclusive): the local `llama-server` is single-threaded.
- `deedlit.api` is a thin gateway with no state. It holds the downstream credentials server-side; never expose them to clients. MCP tools live only in `deedlit.api/mcp.py`.
- Catalog schema changes need a new Alembic revision in `deedlit.catalog/alembic/versions/`; apply with `pnpm run dev:migrate`.
- Image identity is frozen: the id is the SHA-256 hex of the image bytes, the Qdrant point id is `uuid5(NAMESPACE, sha256)`. Never change `NAMESPACE` or an existing pair in `id-scheme/vectors.json`, which would orphan every stored id; only add vectors.
- Services share no source. `activity.py` (every service) and `id_scheme.py` (ingest, search, vision, plus `lib/library/id-scheme.ts` in comfyhelper) are copies: change them all together.
- `contracts/*.openapi.yaml` are design sketches; the live `/openapi.json` is authoritative. Update the sketch when a service's surface changes.
- Do not loosen the `torch`, `torchvision` or `onnxruntime-gpu` pins in `deedlit.vision` without checking that the GPU build still loads.
- Vector dimensions must match across `vision` and its consumers (ViT-H 1024, ViT-bigG 1280); changing the model means rebuilding the collection.
