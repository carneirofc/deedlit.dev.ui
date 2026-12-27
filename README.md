# deedlit.dev — Monorepo

[![Pages deployment](https://github.com/carneirofc/deedlit.dev.ui/actions/workflows/storybook-pages.yml/badge.svg?branch=master)](https://github.com/carneirofc/deedlit.dev.ui/actions/workflows/storybook-pages.yml)
[![site: live](https://img.shields.io/badge/site-live-222222?logo=githubpages&logoColor=white)](https://carneirofc.github.io/deedlit.dev.ui/)
[![storybook: live](https://img.shields.io/badge/storybook-live-FF4785?logo=storybook&logoColor=white)](https://carneirofc.github.io/deedlit.dev.ui/ui/storybook/)
[![Latest release](https://img.shields.io/github/v/release/carneirofc/deedlit.dev.ui)](https://github.com/carneirofc/deedlit.dev.ui/releases)
![node: 22+](https://img.shields.io/badge/node-22%2B-5FA04E?logo=nodedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)

A self-hosted library for the images you generate locally with ComfyUI and
Automatic1111. **ComfyHelper** ingests a folder of outputs, parses the
metadata embedded in each file (prompt, tags, parameters, model/LoRA
references), and lets you filter by those fields and find similar images
through hybrid vector search.

The public deedlit.dev landing site now lives in its own repo,
[`carneirofc/deedlit.dev.portal`](https://github.com/carneirofc/deedlit.dev.portal),
and consumes `@carneirofc/ui` from this repo as a published GitHub Packages
dependency.

The web apps are an pnpm workspace; the image-library backend is a mesh of standalone
**FastAPI** services (database-per-service, HTTP-only) managed with `uv`.

![ComfyHelper library in the dark theme: a masonry grid of generated pictures below the path and excluded-tag filters](./docs/screenshots/comfyhelper-library.webp)

## Screenshots

The pictures, prompts, models and jobs in these screenshots are invented.

| Image detail | Similar images |
|---|---|
| ![Detail page of a still life with its prompt, tags, LoRA and generation parameters](./docs/screenshots/comfyhelper-detail.webp) | ![Results of a similar-image search from a seascape, each with its similarity score](./docs/screenshots/comfyhelper-similar.webp) |

| Backend admin | Light theme |
|---|---|
| ![Admin page with maintenance actions and a running ingestion job broken down by pipeline stage](./docs/screenshots/comfyhelper-admin.webp) | ![ComfyHelper library in the light theme](./docs/screenshots/comfyhelper-library-light.webp) |

`pnpm --filter deedlit.dev.comfyhelper screenshots` takes them again: it runs the
real app against a mock gateway that serves generated sample pictures. Set
`CHROMIUM_PATH` to use an installed browser, and `STORYBOOK_URL` to include a
running Storybook.

## Architecture

The frontends talk only to the `deedlit.api` gateway (BFF). Each owning service is
the sole writer of its datastore and they never call each other — `search` and
`graph` are rebuildable projections of `catalog` (the canonical truth). See
[`deedlit.dev.comfyhelper/IMAGE_LIBRARY.md`](./deedlit.dev.comfyhelper/IMAGE_LIBRARY.md)
for the full design.

For a layered [C4 model](https://c4model.com/) of the same architecture (System
Context, Container, ingest/read Dynamic, and Docker Compose Deployment views), see
the [Structurizr workspace](./docs/architecture/workspace.dsl). View it locally
with [Structurizr Lite](https://structurizr.com/help/lite):

```bash
docker run -it --rm -p 8080:8080 \
  -v "$PWD/docs/architecture:/usr/local/structurizr" structurizr/lite
# then open http://localhost:8080
```

The inline Mermaid diagrams below stay as the quick at-a-glance view.

```mermaid
flowchart LR
    subgraph apps["Web apps (pnpm workspace)"]
        ch["ComfyHelper<br/>:3000"]
        ui["@carneirofc/ui"]
    end
    ui -. components .-> ch
    ui -. "published package" .-> dev["deedlit.dev.portal<br/>(separate repo)"]

    ch --> api

    subgraph services["FastAPI services"]
        api["deedlit.api :8088<br/>gateway / BFF"]
        catalog["catalog :8001"]
        search["search :8002"]
        graphsvc["graph :8003"]
        ingest["ingest :8004<br/>+ workers"]
        metadata["metadata :8005"]
        labelagent["labelagent :8006"]
        vision["vision :8000"]
    end
    api --> catalog & search & graphsvc & ingest & metadata & labelagent

    subgraph stores["Datastores"]
        pg[("Postgres")]
        rustfs[("RustFS S3")]
        qd[("Qdrant")]
        neo[("Neo4j")]
        mq[("RabbitMQ")]
    end
    catalog --> pg & rustfs
    search --> qd
    graphsvc --> neo
    ingest <--> mq

    ingest -. "DAG stages call" .-> vision & catalog & search & graphsvc & metadata & labelagent
```

### Web apps (pnpm workspace)

| Package | Port | Description |
|---|---|---|
| [`deedlit.dev.comfyhelper`](./deedlit.dev.comfyhelper/) | 3000 | ComfyHelper UI for the image library |
| [`deedlit.dev.ui`](./deedlit.dev.ui/) | — | Shared `@carneirofc/ui` component library — [live Storybook](https://carneirofc.github.io/deedlit.dev.ui/ui/storybook/) |

The public landing site (home, books, gallery, services) lives in
[`carneirofc/deedlit.dev.portal`](https://github.com/carneirofc/deedlit.dev.portal).

#### ComfyHelper — image library

Library browser with hybrid search, tag, rating and path filters; an admin page
for ingestion, source folders and maintenance jobs. See [Screenshots](#screenshots).

#### @carneirofc/ui — Storybook

Every shared component is documented in Storybook — browse it live at
[carneirofc.github.io/deedlit.dev.ui/ui/storybook](https://carneirofc.github.io/deedlit.dev.ui/ui/storybook/)
(see [GitHub Pages](#github-pages)):

![Storybook in the dark theme, showing buttons, tabs, checkboxes, pagination and tag filters at three effect intensities](./docs/screenshots/ui-storybook.webp)

### Services (FastAPI, `uv` per-package venv)

| Service | Port | Owns | Responsibility |
|---|---|---|---|
| [`deedlit.api`](./deedlit.api/) | 8088 | — | Gateway/BFF: aggregate detail pages, host MCP, dispatch ingest jobs |
| [`deedlit.catalog`](./deedlit.catalog/) | 8001 | Postgres + RustFS | Canonical: images, tags, params, references, ratings, notes, collections, thumbnails, cached vectors |
| [`deedlit.search`](./deedlit.search/) | 8002 | Qdrant | Dense (CLIP) + sparse (SPLADE) hybrid vector search |
| [`deedlit.graph`](./deedlit.graph/) | 8003 | Neo4j | Shared-asset, tag co-occurrence, lineage edges |
| [`deedlit.ingest`](./deedlit.ingest/) | 8004 | — | Scan, hash, thumbnail; publishes the per-stage ingest DAG |
| [`deedlit.metadata`](./deedlit.metadata/) | 8005 | — | Bytes → embedded prompt/tags/params + resolved reference graph |
| [`deedlit.labelagent`](./deedlit.labelagent/) | 8006 | — | Vision-LLM describe/safety/tags (local llama-server) |
| [`deedlit.vision`](./deedlit.vision/) | 8000 | — | CLIP dense + SPLADE sparse embeddings (GPU) |

Ingest is fully queue-driven over RabbitMQ as a per-stage DAG (catalog write is the
durability boundary; projections converge via idempotent rebuilds). See
[ADR 0001](./docs/adr/0001-async-queues-for-labelling-and-indexing.md) and
[ADR 0002](./docs/adr/0002-per-stage-ingest-dag.md). The cross-service id is the
SHA-256 of the image bytes — see [`id-scheme/`](./id-scheme/README.md).

```mermaid
flowchart TD
    scan["folder-scan (producer)<br/>per file: sha / phash / thumb / metadata"]
    scan -->|"catalog POST /images — VISIBLE"| cat[("catalog<br/>(rendezvous)")]
    scan --> ed(["embed.dense (GPU)"]) & es(["embed.sparse"]) & ig(["index.graph"]) & lb(["label (vision-LLM)"])

    ed -->|"PUT blob embedding"| cat
    es -->|"PUT blob sparse"| cat
    ed --> is(["index.search (fan-in)"])
    es --> is
    is -->|"both blobs present → upsert point"| qd[("Qdrant")]
    ig -->|"refs / tags / lineage edges"| neo[("Neo4j")]

    lb -->|"patch description / safety / tags"| cat
    lb -->|"text changed"| es
    lb -->|"tags changed"| ig
```

Each queue stage persists its output to catalog truth, then publishes its
successors (choreography, no orchestrator). `index.search` is the only fan-in:
whichever of `embed.dense`/`embed.sparse` finishes second finds both blobs in
the catalog and writes the Qdrant point — catalog presence is the latch.

### Infrastructure & observability (Docker Compose)

| Component | Port | Role |
|---|---|---|
| PostgreSQL | 5432 | Catalog (canonical truth) |
| Neo4j | 7474 / 7687 | Relationship graph |
| Qdrant | 6333 / 6334 | Vector store |
| RustFS (S3) | 9000 / 9001 | Thumbnails + cached embeddings |
| RabbitMQ | 5672 / 15672 | Ingest DAG broker + management UI |
| Redis | 6379 | Cache |
| Grafana / Loki / Tempo / Alloy | 3002 / 3100 / 3200 / 12345 | Logs, traces, OTLP collection, dashboards |

## Prerequisites

- **Node** managed by [fnm](https://github.com/Schniz/fnm); **pnpm** 11 (`corepack enable` picks up the version pinned in `package.json`)
- **Python** managed by [uv](https://docs.astral.sh/uv/) (per-service venvs)
- **Docker** (Compose) for datastores and observability

On Windows/PowerShell, activate Node per session: `fnm env --use-on-cd | Out-String | Invoke-Expression`.
See [`docs/agents/toolchain.md`](./docs/agents/toolchain.md) for the full toolchain layout.

## Getting started

```bash
pnpm install                # install all JS workspaces
pnpm run infra:up           # start datastores + observability (waits for health)
pnpm run dev:migrate        # apply catalog Alembic migrations
pnpm run dev                # start every app + service via mprocs (one pane each)
```

`pnpm run dev` runs [`mprocs`](./mprocs.yaml): one pane per process, `r` restarts
one, `q` tears the whole tree down cleanly. It runs `infra:up` + `dev:migrate`
first for you. Run a single piece with `pnpm run dev:<name>` (e.g.
`dev:comfyhelper`, `dev:api`, `dev:catalog`, …) or all services without the web
apps via `pnpm run dev:services`.

## Building

```bash
pnpm run build:ui           # shared UI only
pnpm run build:comfyhelper  # ComfyHelper (+ UI)
pnpm run build              # everything
```

Python services build via their per-package `Dockerfile`; `docker compose up`
brings up the full stack (see [`docker-compose.yml`](./docker-compose.yml), the
single compose file for the repo).

## GitHub Pages

The repo publishes a single GitHub Pages site via
[`storybook-pages.yml`](./.github/workflows/storybook-pages.yml):

- **<https://carneirofc.github.io/deedlit.dev.ui/>** — the monorepo landing page
  (source: [`docs/site/index.html`](./docs/site/index.html)), showcasing the apps,
  services, architecture and screenshots.
- **<https://carneirofc.github.io/deedlit.dev.ui/ui/storybook/>** — the
  `@carneirofc/ui` Storybook.

The workflow runs on every push to `master` that touches `deedlit.dev.ui/`,
`docs/site/` or `docs/screenshots/` (or manually via *workflow dispatch*), builds
the static Storybook and assembles both into one Pages artifact — the landing
page at the root and Storybook under `/ui/storybook`.

One-time repo setup: **Settings → Pages → Source: GitHub Actions**.

Run it locally instead with:

```bash
pnpm --filter @carneirofc/ui storybook          # dev server on :6006
pnpm --filter @carneirofc/ui build-storybook    # static build → deedlit.dev.ui/storybook-static
```

## Project structure

```
deedlit.dev.comfyhelper/  ← ComfyHelper image-library UI (Next.js)
deedlit.dev.ui/           ← shared component library (@carneirofc/ui)
deedlit.<service>/        ← FastAPI services (api, catalog, search, graph,
                            ingest, metadata, labelagent, vision)
contracts/                ← OpenAPI design sketches per service surface
id-scheme/                ← frozen cross-service id helper + test vectors
docs/adr/                 ← architecture decision records
docs/agents/              ← agent workflow docs (issue tracker, triage, domain)
docs/architecture/        ← Structurizr C4 workspace (workspace.dsl)
docker-compose.yml        ← the one compose file (datastores + services + o11y)
mprocs.yaml               ← local dev orchestrator
```

## Contributing

This repo uses **[Conventional Commits](https://www.conventionalcommits.org/)**:
`<type>(optional scope): <description>`. Common types: `feat`, `fix`, `docs`,
`chore`, `refactor`, `test`, `style`, `perf`.
