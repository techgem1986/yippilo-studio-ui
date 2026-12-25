# Yippilo Studio — UI

A runnable prototype of the Yippilo Studio interface and API surface. The product SRS & technical design live in the
parent workspace (`../docs`), outside this repository.

Stack: **React 19 · TypeScript · Vite 6 · Tailwind CSS · shadcn-style primitives · lucide-react · react-router 7**

## Run it

```bash
cd yippilo-studio-ui
pnpm install
pnpm dev          # http://localhost:3000
```

Sign in with the pre-filled local admin account:

| Field | Value |
|---|---|
| Email | `admin@yippilo.local` |
| Password | `yippilo` |

## Quality gates

| Command | What it does |
|---|---|
| `pnpm typecheck` | `tsc --noEmit` over app, tests and config |
| `pnpm lint` | ESLint 10 flat config: `@eslint/js` + `typescript-eslint` + `react-hooks` + `react-refresh` |
| `pnpm lint:fix` | same, with `--fix` |
| `pnpm test` | Vitest (jsdom) unit + component tests, single run |
| `pnpm test:watch` | Vitest in watch mode |
| `pnpm coverage` | Vitest with v8 coverage report |
| `pnpm build` | `tsc --noEmit && vite build` |
| `pnpm preview` | serve the production build on port 3000 |

Dev-only scripts (headless Chrome/Chromium over CDP, no npm dependencies):

```bash
node scripts/screenshot.mjs http://localhost:3000 ./.screenshots   # PNG of every route
node scripts/smoke.mjs      http://localhost:3000                  # real clicks + assertions
```

Install Chrome or Chromium and ensure it is discoverable on your PATH or at a recognized absolute path. Set
`CHROME_PATH` when the executable is outside the default locations (for example,
`CHROME_PATH=/opt/google/chrome node scripts/smoke.mjs`).

`smoke.mjs` signs in, queues a render and waits for it to finish, schedules a publish from the editor, onboards a social
account through the OAuth consent flow (including a second account for one platform), reconnects an expired token, opens a
provider drawer and validates a credential, generates a script hook, approves a queued publishing job and toggles the theme.

## Screens (mapped to the SRS)

| Route | Screen | Spec |
|---|---|---|
| `/` (signed out) | Login (local admin, no external registration) | FR-AUTH-003 |
| `/` (signed in) | Dashboard — video queue, publishing calendar, provider health, performance, activity | §8.1 |
| `/series` | Content Series Studio + 4-step wizard (incl. the 16 image styles) | §8.3, FR-CONT-001…012 |
| `/scripts` | Script Studio — topics, editor, AI rewrite, hook, scene breakdown, versions | §8.4, FR-CONT-006…011 |
| `/videos` | Video library + render worker/queue summary | §8.5 |
| `/editor` | Video Editor — asset rail, 9:16 preview, inspector, 4-track timeline, render/export, **schedule publishing** | §8.5, FR-VID-001…016 |
| `/platforms` | **Social accounts** — OAuth onboarding for YouTube / Facebook / Instagram, token health, media delivery, readiness | §3.2, §5.6, FR-SOC-001…011 |
| `/calendar` | Publishing Calendar — drag-drop reschedule, approvals, history, failures | §8.6, FR-AUTO-005…011 |
| `/automation` | Automation engine — per-series config, 12 queues, jobs, runs | §11 |
| `/providers` | AI Provider Hub — cards, wizard, validation, model discovery, task routing | §8.2, FR-AI-001…015 |
| `/billing` | Usage & billing — BYOK + managed ledgers, budgets, CSV export | §4.8, FR-BILL-001…012 |
| `/analytics` | Analytics — throughput, growth, published posts | FR-SOC-014 |
| `/settings` | Workspace, simulated key rotation, appearance, runtime, demo reset | §9.6, §10 |

## Architecture

```
src/
├── api/client.ts          typed mock of the §7 /api/v1 contract (latency + job ticks)
├── data/types.ts          domain model mirroring §6 PostgreSQL tables
├── data/seed.ts           seeded local workspace (providers, series, scripts, videos, ledger…)
├── data/labels.ts         display labels / status tones
├── store/app-store.tsx    React context: db snapshot, auth, theme, toasts, job runner (700 ms tick)
├── components/ui.tsx      primitives: Button, Panel, Badge, Tabs, Modal, Drawer, Select, Switch, Slider…
├── components/charts.tsx  hand-rolled SVG line chart, bar list, ring
├── components/layout/     sidebar, topbar, ⌘K palette, shell
├── components/{providers,series,scripts,editor,calendar}/   feature components
└── screens/               one file per route
```

* **The scene manifest is the source of truth** (§5.5) — the editor mutates `video.scenes` only.
* **Nothing secret is ever returned** (§7.2) — credentials expose a masked value only.
* **Two ledgers** (§4.8) — BYOK debits and managed `RESERVE → DEBIT → RELEASE` are real rows in the seed.
* **Jobs progress like a worker** — `api.tick()` advances `QUEUED → RUNNING → SUCCEEDED`, and a finished render flips
  the video to `READY` while a finished publish writes an `externalPostId`.
* **Snapshots are isolated** — the mock returns cloned database snapshots so timer-driven changes reliably trigger React updates.

## Prototype boundaries

The frontend currently runs only against an in-memory mock. The Spring Boot API, real HTTP transport, authentication,
OAuth, provider adapters, secret encryption, media upload, and FFmpeg rendering are not integrated. The Vite `/api`
proxy and `VITE_BACKEND_URL` are reserved for later backend integration and do not enable it today.

## What is intentionally out of scope for this prototype

* **No Java backend yet** — Spring Boot 4.x, PostgreSQL/Flyway, RabbitMQ, Redis, MinIO and FFmpeg are described in §5
  and §9 but not implemented here; the mock layer stands in for them.
* **Media is placeholder gradients**, not generated images/video, so the prototype carries no third-party artwork.
* **OAuth flows are simulated** — `social.connect()` flips an account to CONNECTED instead of a real redirect handshake.
* **Rendering does not invoke FFmpeg** — the render record, job progress, reservation and download are simulated.
* **Security features are not active** — demo credentials are masked placeholders; no user passwords, provider secrets,
  OAuth tokens, or encryption keys are persisted or encrypted.
