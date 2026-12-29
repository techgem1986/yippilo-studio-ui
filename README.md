# Yippilo Studio — UI

React 19 + TypeScript + Vite single-page application for **Yippilo Studio**, a local-first AI
faceless video production and social-media automation platform. The app ships as a complete,
runnable prototype of every product screen backed by a typed in-memory mock of the `/api/v1`
contract, plus an explicit **HTTP transport boundary** that talks to the Spring Boot backend
(`yippilo-studio-service`) with cookie sessions and CSRF protection.

> **Status:** all 13 screen states (login + 12 authenticated routes) are implemented against the
> mock transport, with self-service account creation (`POST /api/v1/auth/register`) available from
> the sign-in screen. HTTP mode (`VITE_API_MODE=http`) covers the complete Phase 2 identity/workspace
> slice — login/session, account creation, expired-session handling, workspace selector & settings,
> members/projects and profile/preferences — backed by the Spring Boot API and covered by Playwright
> flows. Remaining feature screens migrate in their backend phases. The toolchain is on Node 26.15.1 LTS,
> pnpm 12.30.1, React 19.3.1, Vite 8.4.6, TypeScript 7.1.2 and Tailwind CSS 4.3.5. See
> [Current status](#current-status) and the [Roadmap](#roadmap).

## Table of contents

- [Current status](#current-status)
- [Screens and features](#screens-and-features)
- [Technology baseline](#technology-baseline)
- [Architecture](#architecture)
- [Mock mode vs HTTP mode](#mock-mode-vs-http-mode)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Available scripts](#available-scripts)
- [Testing](#testing)
- [Data model and API contract](#data-model-and-api-contract)
- [Design system and UX](#design-system-and-ux)
- [Prototype boundaries and simulated behaviour](#prototype-boundaries-and-simulated-behaviour)
- [Quality gates — last verified results](#quality-gates--last-verified-results)
- [Roadmap](#roadmap)
- [Troubleshooting](#troubleshooting)
- [License](#license)

## Current status

### Implemented

- **13 screen states** — login (with an account-creation switch) plus 12 authenticated routes (dashboard,
  series, scripts, videos, editor, social accounts, publishing calendar, automation, AI provider hub,
  billing, analytics, settings), route-level code splitting and a persistent dark/light theme.
- **Typed mock transport** (`src/api/client.ts`) covering the SRS §7 `/api/v1` surface: auth,
  workspace, providers/credentials/models/task routing, series/topics/scripts, media, videos and
  scene manifests, social accounts, publishing jobs, settings, notifications, and a simulated job
  runner. Credentials are masked; nothing secret is returned in full.
- **Explicit HTTP transport boundary** — `src/api/transport.ts` selects `mock` or `http` via
  `VITE_API_MODE` (compile-time inlined); `src/api/http-client.ts` implements cookie sessions,
  CSRF cookie echo (`XSRF-TOKEN` → `X-XSRF-TOKEN`), RFC 9457 `application/problem+json` error
  decoding, and an explicit `HttpTransportError` for operations that are not migrated yet. There is
  **no silent fallback** to mock data in HTTP mode.
- **HTTP identity & workspace console** (`src/screens/http-mode.tsx`) — session restore from the
  database-backed cookie, login/logout, explicit expired-session notice, workspace selector with
  persisted selection, workspace settings (ADMIN), member/project lists, workspace creation, and
  profile/preferences editing (FR-AUTH-004, FR-WS-001…004).
- **Tests** — 126 Vitest unit/component tests across 17 files, plus a Playwright 1.66.1 browser suite
  (`e2e/smoke.spec.ts`, `e2e/http-connectivity.spec.ts`, `e2e/http-workspace-profile.spec.ts`,
  `e2e/http-signup.spec.ts`) with `@phase-N` tags and live-stack `@http-phase2` flows.
- **Toolchain upgrade complete** — Node 26.15.1 LTS (`.nvmrc`), pnpm 12.30.1, React 19.3.1,
  Vite 8.4.6, TypeScript 7.1.2 (TS 6 API side-by-side alias for typescript-eslint), Tailwind CSS
  4.3.5 (`@tailwindcss/vite`), Tailwind Merge 3.7.3, lucide-react 1.96.0.
- **Build quality** — strict TypeScript, ESLint 10 flat config, production build with route-level
  chunks (entry bundle ≈ 383 kB / 120 kB gzip), Tailwind 4 + CSS token theming.

### Not migrated yet / known gaps

- Feature screens still read the mock snapshot in mock mode; in HTTP mode they are intentionally
  hidden until migrated (backend Phases 3–9: providers, content, media, editor,
  platforms/calendar, automation, billing/analytics/settings).
- No `LICENSE` file has been selected yet (see [License](#license)).

## Screens and features

All routes are lazy-loaded and require sign-in (except the login screen). The mock transport
implements each screen's actions end-to-end so every flow can be exercised locally.

| Route | Screen | Highlights | SRS mapping |
|---|---|---|---|
| `/` (signed out) | Login | Local admin sign-in; in HTTP mode posts to `/api/v1/auth/login` and restores the cookie session; in mock mode uses the pre-filled local account; links to the create-account form | FR-AUTH-003 |
| `/` (signed out) | Create account | New-user signup: display name, email, password + confirmation with inline validation matching the backend policy; posts to `/api/v1/auth/register` and then signs the new account in with `/api/v1/auth/login`. Controlled registration — the backend answers `403 REGISTRATION_DISABLED` unless `YIPPILO_ALLOW_REGISTRATION=true`, and the UI shows that problem (code + request id) on the form | FR-AUTH-001 |
| `/` (signed in) | Dashboard | KPI tiles, video queue, publishing calendar preview, provider health, AI expenditure, recent activity | §8.1 |
| `/series` | Content Series Studio | Series list and 4-step create wizard (niche, language, tone, audience, duration, **16 named image styles**, narration voice, schedule, approval mode, budget), per-series automation toggle | §8.3, FR-CONT-001…012 |
| `/scripts` | Script Studio | Topic generation with dedupe, script generation, live word count and 150 wpm narration estimate, `[SCENE n]` breakdown, AI rewrite, hook generation, version snapshots, approve/reject, "create video project" | §8.4, FR-CONT-006…011 |
| `/videos` | Video library | Project cards with production status, render history, render worker/queue summary | §8.5 |
| `/editor` | Video editor | Asset rail → 9:16 preview → inspector (scene/audio/text) → 4-track timeline; scene duration/motion/transition/subtitle edits; reorder; render quality presets; live job progress; download; render history/retry; **schedule publishing** to connected accounts | §8.5, FR-VID-001…016 |
| `/platforms` | Social accounts | Per-platform onboarding requirements (Google Cloud/YouTube Data API, Meta app/Page permissions, Meta app/professional account), simulated OAuth consent listing exact scopes, multi-account support, token expiry warnings, reconnect/disconnect, three media-delivery modes, publishing-readiness summary | §3.2, §5.6, FR-SOC-001…011 |
| `/calendar` | Publishing calendar | Month grid with drag-and-drop rescheduling, platform filter chips, approval queue, publishing history, failed jobs with safe retry (blocked for expired tokens) | §8.6, FR-AUTO-005…011 |
| `/automation` | Automation engine | Per-series pause/resume, the 12 RabbitMQ queue definitions with depth/consumers/concurrency, recent jobs with progress, run history | §11 |
| `/providers` | AI Provider Hub | Seven seeded providers from the §4.2 integration matrix, per-capability pricing, 3-step add-provider wizard, credential validation, model discovery, enable/disable, task→model routing with capability filtering and an explicit "no fallback" option, masked secrets | §8.2, FR-AI-001…015 |
| `/billing` | Usage & billing | Separate BYOK and managed ledgers, `RESERVE → DEBIT → RELEASE` rows, per-credential budgets, managed balance, CSV export | §4.8, FR-BILL-001…012 |
| `/analytics` | Analytics | Throughput chart, audience growth, published posts and engagement metrics | FR-SOC-014 |
| `/settings` | Settings | Workspace details, JSON export, simulated key-version change (`k1 → k2`), theme toggle, runtime profile, development reset-to-seed | §9.6, §10 |

## Technology baseline

| Area | Version / choice | Notes |
|---|---|---|
| Runtime | Node.js 26.15.1 LTS (`.nvmrc`), pnpm 12.30.1 (`packageManager`) | Enforced via `engines`; the frontend Docker build uses `node:26-alpine` + `pnpm@12.30.1`. |
| UI framework | React 19.3.1 + TypeScript 7.1.2 (strict) | Function components + hooks; `tsc --noEmit` (TS 7 native compiler) covers app, tests, e2e and configs. `typescript-eslint` 8.77 uses the `@typescript/typescript6` API alias because it does not yet support TS 7. |
| Build | Vite 8.4.6 (`@vitejs/plugin-react` 6.4, `@tailwindcss/vite` 4.3) | Dev server on port 3000 (`strictPort`), `/api` proxy to `http://localhost:8080`. |
| Routing | React Router 7 (`react-router-dom` 7.18) | Route-level `React.lazy` screen chunks. |
| Styling | Tailwind CSS 4.3.5 + CSS custom-property tokens (`src/styles.css`) | CSS-first setup (`@import 'tailwindcss'; @config "../tailwind.config.js";`); dark default with light theme via `<html data-theme>`. |
| Icons / utilities | `lucide-react` 1.96, `clsx`, `tailwind-merge` 3.7 | No heavy UI kit; shadcn-style primitives in `src/components/ui.tsx`. |
| Unit/component tests | Vitest 5.1.2 (jsdom), Testing Library, user-event, jest-dom | Coverage via `@vitest/coverage-v8`. |
| Browser tests | Playwright 1.66.1 (Chromium) | `playwright.config.ts`; starts `pnpm dev` unless `E2E_BASE_URL` is set. |
| Lint | ESLint 10 flat config (`@eslint/js`, `typescript-eslint`, `react-hooks`, `react-refresh`) | `pnpm lint`. |

## Architecture

```text
                    ┌──────────────────────────────────────────────────────┐
                    │  Browser (React 19 SPA)                              │
                    │  App.tsx ── route-level lazy screens                 │
                    │      │                                               │
                    │  AppProvider (store/app-store.tsx)                   │
                    │   • db snapshot (mock) / isAuthed / toasts / theme   │
                    │   • act() busy+error wrapper                         │
                    └───────┬───────────────────────────────┬──────────────┘
                            │ mock mode                     │ http mode
                    ┌───────▼───────────────┐      ┌────────▼─────────────────┐
                    │ src/api/client.ts     │      │ src/api/http-client.ts   │
                    │ in-memory database +  │      │ fetch, credentials:      │
                    │ api.tick() job runner │      │ 'include', XSRF-TOKEN →  │
                    │ snapshot() cloning    │      │ X-XSRF-TOKEN, problem+json│
                    └───────────────────────┘      └────────┬─────────────────┘
                                                            │ /api/v1
                            ┌───────────────────────────────▼────────────────┐
                            │ Vite dev proxy (:3000 → :8080) or nginx proxy  │
                            │ in the backend Compose stack (same origin)     │
                            └───────────────────────────────┬────────────────┘
                                                            │
                                               Spring Boot backend
                                               (yippilo-studio-service)
```

### Directory layout

```text
yippilo-studio-ui/
├── index.html, vite.config.ts        # app shell + dev server / proxy / define (__YIPPILO_API_MODE__)
├── vitest.config.ts                  # jsdom test env, setup file, coverage, mock transport define
├── playwright.config.ts              # Chromium project, webServer (pnpm dev) or E2E_BASE_URL
├── tsconfig.json                     # strict TS, @/* alias, includes src, e2e, configs
├── tailwind.config.js, eslint.config.js   # Tailwind theme (via @config) + ESLint flat config
├── .nvmrc                            # Node 26.15.1 LTS pin (+ packageManager pnpm@12.30.1)
├── .env.example                      # VITE_API_MODE / VITE_BACKEND_URL / VITE_API_BASE_URL
├── e2e/
│   ├── smoke.spec.ts                 # @phase-1 mock-mode startup smoke
│   ├── http-connectivity.spec.ts     # @phase-1 @http-phase1 live-stack checks
│   └── http-workspace-profile.spec.ts # @phase-2 @http-phase2 identity/workspace live flows
├── scripts/
│   ├── screenshot.mjs                # legacy CDP screenshots of every route
│   └── smoke.mjs                     # legacy CDP interaction smoke (21 checks)
└── src/
    ├── main.tsx, App.tsx             # entry + routes (lazy screens), HTTP-mode gate
    ├── styles.css                    # design tokens, base styles, theme variables
    ├── api/
    │   ├── client.ts                 # typed mock of the /api/v1 contract (latency + job ticks)
    │   ├── contracts.ts              # reviewed HTTP DTOs (session, user, workspace, problem…)
    │   ├── http-client.ts            # cookie/CSRF fetch client + HttpApiError/HttpTransportError
    │   └── transport.ts              # VITE_API_MODE → mock|http, shared httpClient instance
    ├── data/
    │   ├── types.ts                  # domain model mirroring SRS §6 PostgreSQL tables
    │   ├── seed.ts                   # seeded local workspace (providers, series, videos, ledger…)
    │   ├── labels.ts                 # display labels / status tones
    │   ├── platforms.ts              # platform metadata (scopes, onboarding steps, delivery modes)
    │   └── provider-presets.ts       # §4.2 provider integration matrix
    ├── store/
    │   ├── app-context.ts            # context value + useApp() hook
    │   └── app-store.tsx             # provider: session, transport mode, theme, toasts, acts
    ├── lib/                          # format helpers, cn() class merge, workspace-selection helpers
    ├── components/
    │   ├── ui.tsx                    # Button, Panel, Badge, Tabs, Modal, Drawer, Switch…
    │   ├── charts.tsx                # hand-rolled SVG line chart, bar list, ring
    │   ├── layout/                   # app-shell, sidebar, topbar, ⌘K command palette, nav
    │   ├── auth/                     # shared brand panel for the sign-in / create-account screens
    │   ├── calendar/                 # month grid, job lists, job drawer
    │   ├── editor/                   # inspector, timeline, render card, publish modal
    │   ├── platforms/                # OAuth consent/connect modal
    │   ├── providers/                # add-provider modal, provider drawer, routing table
    │   ├── scripts/                  # script-side panel
    │   └── series/                   # series wizard
    └── screens/                      # one file per route + http-mode.tsx landing screen
```

### State, data flow and design rules

- **Single store via React context.** `AppProvider` owns the UI state: the mock database snapshot,
  authentication flag, toasts, busy labels and theme. Screens call `act(label, fn)` to run an
  operation with busy tracking and explicit error toasts.
- **Mock snapshots are isolated.** `snapshot()` returns a `structuredClone` of the in-memory
  database so timer-driven job ticks reliably trigger React re-renders. In mock mode a 700 ms
  interval advances jobs (`api.tick()`), mirroring how worker consumers progress jobs.
- **The scene manifest is the source of truth** (SRS §5.5). The editor only mutates
  `video.scenes` (asset, duration, motion, transition, narration, subtitle, order); totals and
  status derive from the manifest.
- **Secrets are never displayed in full.** Credentials expose only `maskedSecret`; the mock
  records masked values only. Real encryption belongs to the backend.
- **Two ledgers.** BYOK debits and managed `RESERVE → DEBIT → RELEASE` rows are distinct entries
  in the mock ledger; render completion releases the unused reservation.
- **Approval, idempotency and safety rules are simulated in the UI logic:** duplicate publishing
  requests for the same video/account/time are rejected, pending jobs need approval when requested,
  expired social tokens block retry with an actionable message, and only approved scripts can
  create a video project.
- **Theme** is stored in `localStorage`, applied as `<html data-theme="dark|light">`, and read from
  CSS tokens in `src/styles.css`.

### Transport boundary (mock vs HTTP)

```text
src/api/transport.ts
  apiMode   : 'mock' | 'http'      ← compile-time constant from VITE_API_MODE
  isHttpMode: boolean
  httpClient: YippiloHttpClient    ← base URL from VITE_API_BASE_URL (default: same origin)
```

- **Compile-time selection.** `vite.config.ts` reads `VITE_API_MODE` via `loadEnv` and injects
  `__YIPPILO_API_MODE__` with `define`. This guarantees the mode is inlined at build time
  regardless of Vite's client-env rules (the Docker image writes `.env.production` from the
  `VITE_API_MODE` build arg; Vitest defines `mock`). There is **no implicit fallback** between
  modes.
- **`src/api/http-client.ts`** — a small fetch wrapper for the reviewed `/api/v1` contract:
  - `credentials: 'include'` so the HttpOnly `YIPPILO_SESSION` cookie is sent.
  - On unsafe methods it reads the readable `XSRF-TOKEN` cookie and sends it as `X-XSRF-TOKEN`; if
    the cookie is missing it first calls `GET /api/v1/auth/session` to force issuance.
  - Non-2xx responses are decoded from `application/problem+json` into `HttpApiError`
    (`status`, `code`, `requestId`, `errors`, `message`) so the UI shows the backend code rather
    than a generic failure.
  - `notMigrated(operation)` throws `HttpTransportError` — used to make missing HTTP operations
    explicit instead of silently returning mock data.
  - Implemented operations today: `systemInfo`, `session`, `login`, `register`, `logout`, `me`,
    `listWorkspaces`, `updateWorkspace`, plus the generic `request<T>()` helper. A `401` from a
    public `/api/v1/auth/*` endpoint (failed login, refused registration) never triggers the
    expired-session listener — only authenticated operations do.
- **`src/store/app-store.tsx`** — in HTTP mode it restores the session from the cookie on mount,
  performs login/logout over HTTP, and disables the mock job ticker. `register(input)` posts
  `POST /api/v1/auth/register` (in mock mode `api.auth.register`) and then signs the new account in
  through the same login path, because registration returns the created user without a session.
  `App.tsx` renders the login screen when signed out and, in HTTP mode, the `HttpModeScreen` after
  sign-in rather than any mock-backed screen.

## Mock mode vs HTTP mode

| Capability | `VITE_API_MODE=mock` (default) | `VITE_API_MODE=http` |
|---|---|---|
| Sign in / sign out | Local demo account (`admin@yippilo.local` / `yippilo`) checked in memory; auth flag stored in `sessionStorage` | `POST /api/v1/auth/login` with CSRF header; HttpOnly `YIPPILO_SESSION` cookie; session restored via `GET /api/v1/auth/session` on load; logout invalidates server side |
| Create account | `api.auth.register` enforces the backend rules (display name required, valid email, password ≥ 10 characters, unique address) and keeps the account in memory for the session; sign-up then signs in | `POST /api/v1/auth/register` (CSRF header, `201` + created user, no session) followed by `POST /api/v1/auth/login`; `403 REGISTRATION_DISABLED` / `409 EMAIL_ALREADY_EXISTS` / `400 WEAK_PASSWORD` surface on the form as problem details |
| Expired session | Not applicable | Any authenticated call returning `401` triggers the store's unauthorized handler → returns to login with an explicit "session expired" notice; re-login works |
| Workspace selector | Mock snapshot workspaces (`api.workspace.setActive`) | `GET /api/v1/workspaces`; selection persisted in `localStorage`, validated against memberships and restored on reload (FR-WS-001…004) |
| Workspace settings | Mock `api.workspace.update` | `GET/PUT /api/v1/workspaces/{id}` (ADMIN only — members see read-only fields); members and projects via `GET …/members`, `GET …/projects`; workspace creation via `POST /api/v1/workspaces` |
| Profile & preferences | Mock user object | `GET/PUT /api/v1/users/me` — display name, email and free-form preferences (`locale`, `timezone`, `theme`), preserving unknown keys |
| Feature screens | Seeded in-memory database (`src/data/seed.ts`) | **Not rendered** — `App.tsx` shows `HttpModeScreen` instead of mock-backed screens, so mock data is never shown in HTTP mode |
| Backend status | Not applicable | `GET /api/v1/system/info` (service, runtime role, profiles, version) + session expiry + "screen migration status" notice |
| Job progress | `api.tick()` every 700 ms | Server-side jobs/SSE in later phases; no mock ticker runs in HTTP mode |
| Errors | Thrown `Error` messages shown as toasts | `HttpApiError` with backend `code` + `requestId` shown in an alert; errors remain visible |
| Missing operations | Implemented in mock | Explicit `HttpTransportError` — no silent fallback |

### HTTP-mode identity & workspace console

After an HTTP-mode login, `src/screens/http-mode.tsx` renders the migrated identity/workspace slice:
header with backend identity and account badge, theme toggle, refresh and sign-out; workspace
selector with persisted selection; **Workspace** tab (settings form, create workspace, members and
projects); **Profile & preferences** tab (display name, email, locale/timezone/theme preferences);
and the screen-migration notice. It never presents prototype mock data as backend results.

## Getting started

### Prerequisites

- **Node.js 26 LTS** (pinned in `.nvmrc` as 26.15.1) and **pnpm 12.30.1** (`packageManager`).
  `pnpm install` uses the committed `pnpm-lock.yaml` (`--frozen-lockfile` in Docker).
- For Playwright browser tests: run `pnpm exec playwright install chromium` once (downloads the
  pinned Chromium build).
- For HTTP mode: the Spring Boot backend (`yippilo-studio-service`) reachable at
  `http://localhost:8080` (e.g. via its `compose.yaml`) or the full Compose stack that serves this
  SPA behind nginx on `http://localhost:3000`. `POST /api/v1/auth/register` is controlled: set
  `YIPPILO_ALLOW_REGISTRATION=true` on the backend (e.g. in the untracked
  `yippilo-studio-service/.env`, then `docker compose up -d api`) to use **Create an account** or
  the live signup/cross-workspace Playwright flows; otherwise the endpoint answers
  `403 REGISTRATION_DISABLED`.
- Optional, only for the legacy CDP scripts (`scripts/*.mjs`): a local Chrome/Chromium binary;
  set `CHROME_PATH` if it is not in a default location.

### Install and run (mock mode, default)

```bash
cd yippilo-studio-ui
pnpm install
pnpm dev            # http://localhost:3000 (port is strict)
```

Sign in with the pre-filled demo account (mock mode only):

| Field | Value |
|---|---|
| Email | `admin@yippilo.local` |
| Password | `yippilo` |

The mock transport also accepts **Create an account** from the sign-in screen: the new account is
kept in memory for the browser session (the same rules as the backend apply — display name, valid
email, password ≥ 10 characters, unique address) and is signed in immediately. The mock database
resets on page reload; **Settings → reset** restores the seeded workspace without reloading and
clears mock accounts.

Use **Create a video** in the Studio navigation for a guided journey from an approved script to a
scheduled post. Choose images or video clips before creating a project: the journey generates one
visual per scene using the configured provider and assigns it to the scene. These calls may incur
charges. Keep the page open during generation; completed scenes are saved and missing visuals can
be retried without replacing existing assets. Mock mode simulates visuals rather than producing
real media. Edit and render the project, then return to choose a connected account, publishing
time and approval setting. Existing studio and calendar workflows remain available. The project is
retained when returning from the editor; scheduling details must be re-entered if you leave the
journey before submitting.

### Run against the backend (HTTP mode)

**Option A — full local stack (recommended end-to-end check).** From the backend repository:

```bash
cd yippilo-studio-service
./scripts/local-up.sh        # builds the SPA with VITE_API_MODE=http, starts everything
# open http://localhost:3000  (nginx serves the SPA and proxies /api to the API container)
```

The image build materialises `.env.production` with `VITE_API_MODE=http`; sign in with the
bootstrap admin credentials stored in `yippilo-studio-service/.env`
(`YIPPILO_BOOTSTRAP_ADMIN_EMAIL` / `YIPPILO_BOOTSTRAP_ADMIN_PASSWORD`).

**Option B — local Vite dev server with HTTP transport.** Create an untracked `.env.local`:

```bash
VITE_API_MODE=http
VITE_BACKEND_URL=http://localhost:8080
```

then run `pnpm dev` and sign in with the backend bootstrap credentials. Vite proxies `/api` to
the backend (`VITE_BACKEND_URL`), so cookies stay first-party. Leave `VITE_API_BASE_URL` empty for
same-origin calls; the backend does not enable CORS, so cross-origin direct calls are not
supported.

### Production build and preview

```bash
pnpm build           # tsc --noEmit && vite build → dist/
pnpm preview         # serve dist/ on http://localhost:3000
```

Set `VITE_API_MODE=http` (in `.env.production` or the shell) to build an HTTP-mode bundle.

## Environment variables

Copy `.env.example` to `.env.local` (git-ignored) for local overrides. Vite exposes only
`VITE_`-prefixed variables.

| Variable | Default | Used by | Purpose |
|---|---|---|---|
| `VITE_API_MODE` | `mock` | `vite.config.ts` → compile-time `define` | Selects `mock` or `http` transport. Any value other than `http` resolves to `mock`. Inlined at build time; restart the dev server after changing it. |
| `VITE_BACKEND_URL` | `http://localhost:8080` | Vite dev server proxy | Target for `/api` requests during `pnpm dev` only. Not used in production builds. |
| `VITE_API_BASE_URL` | *(empty → same origin)* | `src/api/http-client.ts` | Optional base URL prepended to `/api/v1/...` requests in HTTP mode. Leave empty so requests go through the same-origin Vite/nginx proxy (cookies remain first-party; the backend has no CORS configuration). |
| `CHROME_PATH` | *(auto-detected)* | legacy `scripts/*.mjs` | Chrome/Chromium executable for the CDP screenshot/smoke scripts. |
| `E2E_BASE_URL` | *(unset)* | `playwright.config.ts` | When set, Playwright tests run against this already-running base URL instead of starting `pnpm dev`. Used for the `@http-phase1` / `@http-phase2` live-stack checks. |
| `E2E_ADMIN_EMAIL` | `admin@yippilo.local` | Playwright `@phase-2` live flows | Administrator email used to sign in against the running stack. |
| `E2E_ADMIN_PASSWORD` | *(unset — live flows skip)* | Playwright `@phase-2` live flows | Bootstrap administrator password (from `yippilo-studio-service/.env`). |

Docker note: the companion backend's `docker/frontend.Dockerfile` builds this app with
`VITE_API_MODE` passed as a build arg (default `http`) and writes it to `.env.production` before
`pnpm build`, so the compiled bundle always carries the selected transport. `vitest.config.ts`
defines `__YIPPILO_API_MODE__` as `mock` so unit tests are deterministic.

## Available scripts

| Command | Description |
|---|---|
| `pnpm dev` | Start the Vite dev server on <http://localhost:3000> (strict port; `/api` proxied to `VITE_BACKEND_URL`). |
| `pnpm build` | Type-check (`tsc --noEmit`) and build production assets into `dist/`. |
| `pnpm preview` | Serve the production build on port 3000. |
| `pnpm typecheck` | `tsc --noEmit` over `src/`, `e2e/`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`. |
| `pnpm lint` | ESLint 10 flat config (`@eslint/js`, `typescript-eslint`, `react-hooks`, `react-refresh`). |
| `pnpm lint:fix` | Same as `lint` with `--fix`. |
| `pnpm test` | Run Vitest unit/component tests once (jsdom). |
| `pnpm test:watch` | Vitest watch mode. |
| `pnpm test:e2e` | Run the Playwright specs in `e2e/` (starts `pnpm dev` unless `E2E_BASE_URL` is set). |
| `pnpm test:e2e:ui` | Open Playwright UI mode. |
| `pnpm coverage` | Vitest run with v8 coverage (`coverage/`, git-ignored). |

Legacy development scripts (kept for reference; Playwright is the canonical browser suite):

```bash
node scripts/screenshot.mjs http://localhost:3000 ./.screenshots   # PNG of every route via CDP
node scripts/smoke.mjs      http://localhost:3000                  # 21 CDP click/assert checks
```

`scripts/smoke.mjs` signs in, queues a render and waits for completion, schedules a publish from
the editor, onboards a social account through the consent flow (including a second account for the
same platform), reconnects an expired token, opens a provider drawer and validates a credential,
generates a script hook, approves a queued publishing job and toggles the theme.

## Testing

### Unit and component tests (Vitest)

```bash
pnpm test            # single run (jsdom)
pnpm test:watch      # watch mode
pnpm coverage        # v8 coverage report
```

`vitest.config.ts` keeps test settings separate from the Vite dev config: jsdom environment,
`src/test/setup.ts` (`@testing-library/jest-dom`), `restoreMocks`, coverage include/exclude rules,
and `__YIPPILO_API_MODE__ = 'mock'`.

| File | Tests | What it covers |
|---|---|---|
| `src/api/client.test.ts` | 18 | Mock `/api/v1` behaviour: seeded local admin login success/failure, mock registration (new account signs in, backend rules — weak password, invalid email, blank display name, duplicate/seeded address — and the seeded admin stays usable), snapshot isolation, provider add/validate/discovery/masking, rendering job lifecycle and ledger entries, duplicate publishing rejection, approval/cancel/reschedule/retry rules, script generation/versions/rewrite/hook/approval, topic dedupe and selection, exponential-free tick progression (`vi.useFakeTimers`). |
| `src/api/http-client.test.ts` | 16 | HTTP transport boundary: cookie-first-party fetch, CSRF token fetch + `X-XSRF-TOKEN` header on unsafe requests, `POST /api/v1/auth/register` body + CSRF header, refused registration (`403 REGISTRATION_DISABLED`) and `401` from public auth endpoints left off the expired-session listener, problem+json decoding into `HttpApiError`, `HttpTransportError` for unmigrated operations, profile PUT + workspace/member/project endpoints, 401 unauthorized listener signalling (not fired for failed login), `describeHttpError` formatting, multipart upload, social/publishing paths. |
| `src/lib/format.test.ts` | 15 | Formatting helpers used across screens (durations, relative time, currency/percent formatting, labels). |
| `src/lib/workspace-selection.test.ts` | 5 | Pure helpers: active workspace selection priority/fallback, persisted workspace storage, preference string reads and merge that preserves unknown keys. |
| `src/screens/login.test.tsx` | 2 | Sign-in screen (stubbed store): pre-filled mock account signs in through the `login` action; switches to the create-account form and back. |
| `src/screens/signup.test.tsx` | 4 | Create-account screen (stubbed store): registers trimmed credentials, blocks weak password / mismatched confirmation / invalid email before calling the API, surfaces `403 REGISTRATION_DISABLED` problem details (code + request id) and re-enables the form, returns to sign-in. |
| `src/screens/platforms.test.tsx` | 4 | Social accounts screen: onboarding requirements per platform, seeded accounts with token health, simulated OAuth consent flow adding a second account, reconnect clears expiry warning. |
| `src/screens/http-settings.test.tsx` | 8 | HTTP-mode shell and settings: shared shell with backend session/workspace/members/projects, workspace settings save, workspace switch + persisted selection, workspace creation, profile/preferences save preserving unknown keys, backend failures as alerts, unmigrated routes as explicit placeholders, sidebar navigation. |
| `src/screens/http-providers.test.tsx` | 9 | Provider hub over the persisted API: lists providers/credentials/models/routing/usage, registers and edits providers, credential add/validate/budget, task routing with explicit fallback, capability tagging, delete confirmation, enable/disable, discovery and health probes, backend problem codes. |
| `src/screens/http-series.test.tsx` | 5 | Series studio: persisted series/niches/projects, creation, automation + approval mode updates, edits and admin-only delete confirmation, member restrictions, empty and error states. |
| `src/screens/http-scripts.test.tsx` | 7 | Script studio: topics, scene breakdown, version history, topic + script generation, edit/snapshot, rewrite/hook/metadata, approve/reject and approved-state immutability, problem codes. |
| `src/screens/http-media.test.tsx` | 7 | Media library: provenance/versions/download links, upload with license + label, image generation job progress, regeneration as a new version, admin-only delete confirmation, cancelled generation jobs, music generation errors. |
| `src/screens/http-editor.test.tsx` | 4 | Video editor: manifest + media rail, scene asset assignment and edits, project settings, scene reorder/removal, render via job API with preview/download/history, render failure + retry. |
| `src/screens/http-videos.test.tsx` | 4 | Video library: persisted projects with manifest stats, render status and download; creation from an approved script; empty and error states. |
| `src/screens/http-platforms.test.tsx` | 7 | Social accounts over HTTP: token status, OAuth redirect start, provider outage, disconnect confirmation, reconnect reconciliation, admin-only media-delivery mode, callback outcome + load errors. |
| `src/screens/http-publishing.test.tsx` | 6 | Publishing queue: job listing, idempotent scheduling, approve/reject/retry lifecycle, run/cancel with confirmation and attempts, reschedule, empty state and backend errors. |
| `src/screens/http-automation.test.tsx` | 5 | Automation: configurations with schedule/run history/notifications, creation, run-now/pause/resume/delete lifecycle, member restrictions + notification read, empty state. |

Last verified result: **17 files, 126 tests passed**.

### Browser tests (Playwright)

`playwright.config.ts` configures a Chromium project with `baseURL` from `E2E_BASE_URL` (default
`http://localhost:3000`), `webServer: pnpm dev` with reuse when `E2E_BASE_URL` is unset, trace on
failure, screenshot on failure, and 45 s test timeout.

```bash
pnpm exec playwright install chromium                     # once, downloads the pinned Chromium

# Mock-mode suites (auto-starts pnpm dev; live-stack specs skip explicitly without E2E_BASE_URL)
pnpm test:e2e                    # 2 passed, 8 skipped (all live-stack specs)
pnpm test:e2e --grep '@phase-1'  # mock smoke (both tests)

# Live-stack checks against a running HTTP-mode stack (Compose frontend or Vite dev server)
E2E_BASE_URL=http://localhost:3000 E2E_ADMIN_PASSWORD='<bootstrap password>' \
  pnpm test:e2e --grep '@http-phase1'   # 3 tests: system endpoint, HTTP login screen, 401 problem+json

E2E_BASE_URL=http://localhost:3000 E2E_ADMIN_PASSWORD='<bootstrap password>' \
  pnpm test:e2e --grep '@http-phase2'   # 5 tests: workspace/profile/expired-session/cross-tenant flows

# Interactive debugging
pnpm test:e2e:ui
```

| Spec | Tags | Scenario |
|---|---|---|
| `e2e/smoke.spec.ts` | `@phase-1` | Mock-mode journey: sign in from a fresh browser profile → dashboard renders without console errors; **create an account** from the sign-in screen (weak-password validation, then register + auto sign-in → dashboard greets the new user); navigate to `/providers` → provider cards render. |
| `e2e/http-connectivity.spec.ts` | `@phase-1 @http-phase1` | Against `E2E_BASE_URL`: `GET /api/v1/system/info` returns the service identity; the SPA loads and renders the HTTP-mode login screen; unauthenticated `GET /api/v1/workspaces` returns `401` `application/problem+json` with `code: UNAUTHENTICATED`. Skipped explicitly when `E2E_BASE_URL` is unset. |
| `e2e/http-workspace-profile.spec.ts` | `@phase-2 @http-phase2` | Against `E2E_BASE_URL` + `E2E_ADMIN_PASSWORD`: login → workspace update → reload with persisted session; workspace selector switch + persisted selection; profile/preferences persistence; expired session (session cookie cleared) returns to login with notice and allows re-login; cross-workspace denial — a second registered user (requires `YIPPILO_ALLOW_REGISTRATION=true`, otherwise skipped with an explicit message) gets `403 WORKSPACE_ACCESS_DENIED` and only ever lists their own workspace. |
| `e2e/http-signup.spec.ts` | `@phase-2 @http-phase2` | Against `E2E_BASE_URL`: create-account screen posts `POST /api/v1/auth/register` (expects `201`) and the store signs the new account in through `POST /api/v1/auth/login` → app shell loads. Skips explicitly when `E2E_BASE_URL` is unset or the stack answers `403 REGISTRATION_DISABLED` (start it with `YIPPILO_ALLOW_REGISTRATION=true`). |

`@phase-N` tags mirror the backend implementation phases, so a single phase slice can be run with
`pnpm test:e2e -- --grep '@phase-N'`.

### Legacy CDP scripts

`scripts/screenshot.mjs` and `scripts/smoke.mjs` remain available for quick local spot checks with
a host Chrome/Chromium (no npm dependency, uses the DevTools protocol). They are not part of the
CI gate; `e2e/` Playwright specs replace the custom CDP mechanics while preserving the journey
intent (render → publish → social onboarding → provider validation → script hook → approvals →
theme toggle).

## Data model and API contract

- **`src/data/types.ts`** mirrors the SRS §6 PostgreSQL model as TypeScript types:
  `User`, `Workspace`, `Provider`, `Credential`, `ProviderModel`, `TaskMapping`, `Series`, `Topic`,
  `Script`/`ScriptVersion`, `MediaAsset`, `VideoProject`/`VideoScene`/`RenderRecord`,
  `SocialAccount`, `PublishingJob`, `CreditTransaction`, `Job`, `AutomationRun`, `Notification`,
  `ActivityEvent`, `QueueStat`, `AnalyticsSnapshot`, `SystemSettings` and the `Database` aggregate,
  plus label maps (`TASK_LABELS`, `PLATFORM_LABELS`, `APPROVAL_MODE_LABELS`, `VISUAL_STYLES`,
  `LANGUAGES`, `TONES`).
- **`src/data/seed.ts`** builds the deterministic local workspace: the seven §4.2 providers (Google
  Gemini, OpenRouter, Hugging Face, Pollinations, Deepgram, ElevenLabs, OpenAI-compatible), 13
  models with per-capability pricing, task→model mappings, two workspaces, series, topics, scripts
  with versions, media assets, video projects with scene manifests and render history, social
  accounts (one expired), publishing jobs, BYOK + managed ledger transactions, background jobs,
  automation runs, queues, notifications, activity, analytics and settings.
- **`src/api/client.ts`** is the typed mock of the SRS §7 `/api/v1` surface. Groups:
  - `auth` (local login), `workspace` (active workspace, update), `settings` (update, rotate key,
    reset) and `notifications`.
  - `providers` (add/validate/discover/remove/budget/toggle) and `models` (task mapping, enable).
  - `series`, `topics` (generate with dedupe, select), `scripts` (generate, update, save version,
    rewrite, hook, approve, reject).
  - `media` (image generation with ledger debit and provenance), `videos` (create from approved
    script, scene edits, reorder, add/remove, settings, render job with managed reservation).
  - `social` (simulated OAuth connect/reconnect/disconnect with `mode: 'new'` multi-account),
    `publishing` (create with duplicate rejection and approval gating, approve/reject/cancel,
    reschedule, safe retry).
  - `tick()` job runner and `snapshot()` full-state clone for the store.
- **`src/api/contracts.ts`** holds the reviewed HTTP DTOs used by `http-client.ts`:
  `ProblemDetails`, `SystemInfo`, `SessionResponse`, `UserDto`, `WorkspaceDto`,
  `PageResponse<T>`, `LoginRequest`.
- **Backend contract:** the authoritative `/api/v1` OpenAPI document lives in the backend
  repository `yippilo-studio-service` at
  `yippilo-studio-api/src/main/resources/openapi/yippilo-studio-api.yaml` (100 paths, 93 schemas).
  `contracts.ts` is kept aligned with the schemas that are wired in HTTP mode today.

## Design system and UX

- **Theme.** Dark cinematic studio look by default; light theme toggled from the top bar or
  Settings (`<html data-theme="light">`). Colours, radii and surfaces are Tailwind tokens plus CSS
  custom properties defined in `src/styles.css`; no external font/CDN or third-party artwork —
  media previews are CSS gradients and brand marks are coloured dots/labels.
- **Primitives** (`src/components/ui.tsx`): `Button`, `Panel`, `PanelHeader`, `Badge`, `Chip`,
  `StatusDot`, `Progress`, `Input`, `Textarea`, `Select`, `Field`, `Switch`, `Slider`, `Modal`,
  `Drawer`, `Tabs`, `EmptyState`, `StatTile`, `SectionTitle`.
- **Charts** (`src/components/charts.tsx`) are hand-rolled SVG line/bar/ring components with no
  charting dependency.
- **Layout** (`components/layout/`): collapsible sidebar navigation, workspace selector and
  notifications in the top bar, theme toggle, and a ⌘K command palette for quick route jumps.
- **Feature components** are grouped per feature (`calendar`, `editor`, `platforms`, `providers`,
  `scripts`, `series`) to keep screens thin and testable.
- **Responsive.** Sidebar collapses and layouts stack on smaller viewports; the editor keeps the
  preview above the timeline on narrow screens.
- **Route-level code splitting** keeps the entry bundle around 380 kB (≈118 kB gzip); heavier
  screens (editor, providers, series, scripts) load on demand.

## Prototype boundaries and simulated behaviour

The mock transport is intentionally a faithful UX simulation, not a backend. Each simulated
behaviour maps to a real component in the backend plan:

| Prototype behaviour | Real implementation (backend) |
|---|---|
| `api.tick()` every 700 ms advances jobs (`QUEUED → RUNNING → SUCCEEDED`) | RabbitMQ consumers per queue with durable `background_jobs` state (Phases 4–8) |
| Render record, progress and `sizeMb` computed in memory | FFmpeg worker in `yippilo-studio-worker` writing output to object storage (Phase 6) |
| Ledger rows on render / image generation (`RESERVE → DEBIT → RELEASE`) | Atomic billing reservations and reconciliation against provider usage (Phase 9) |
| `social.connect()` flips an account to `CONNECTED` with a simulated consent modal | OAuth 2.0 redirect/callback with state/PKCE, encrypted access/refresh tokens (Phase 7) |
| CSS-gradient media placeholders and generated asset labels | Real objects in SeaweedFS S3 created by provider/media adapters (Phase 5) |
| In-memory mock API and `Database` snapshot | Spring Boot `/api/v1` REST API with PostgreSQL, sessions and tenant isolation (Phases 2+) |
| Provider "validation" checks the base URL heuristic | Real credential validation calls behind WireMock in tests and real providers when configured (Phase 3) |
| Script/rewrite/hook generated from templates | Routed text model calls with budgets and usage accounting (Phases 3–4) |
| Settings key-version toggle (`k1 → k2`) changes labels only | Transactional key rotation / re-encryption in the backend (Phase 9) |
| Reset restores seeded demo data | Workspace export/permanent deletion lifecycle (Phase 9) |

### What is intentionally out of scope for this prototype

- **No real AI, social, or payments calls** — all external boundaries are represented by the mock
  transport; the HTTP transport currently reaches only the implemented backend endpoints.
- **No real media or FFmpeg rendering** — previews are gradients and render progress is simulated.
- **No real OAuth handshakes** — consent screens are simulated modals listing the real scopes for
  documentation purposes; no tokens are obtained, stored or encrypted.
- **No persisted security state in mock mode** — demo credentials are client-side checks; real
  authentication, sessions, CSRF protection, password hashing and secret encryption live in the
  Spring Boot backend.
- **TikTok and X are intentionally absent** (out of scope per SRS §1); only YouTube, Facebook and
  Instagram are modelled.

## Quality gates — last verified results

| Gate | Command | Result |
|---|---|---|
| Type check | `pnpm typecheck` | PASS (exit 0) — TypeScript 7.1.2 strict over `src/`, `e2e/` and configs |
| Lint | `pnpm lint` | PASS (exit 0) — ESLint 10 + typescript-eslint 8.77 via TS 6 API alias |
| Unit/component tests | `pnpm test` | PASS — 17 files, **126 tests** |
| Production build | `pnpm build` | PASS — Vite 8.4.6 + Tailwind 4.3.5; entry chunk ≈ 383 kB (≈120 kB gzip) |
| Playwright mock suite | `pnpm test:e2e` | PASS — 3 passed (sign-in, **create account**, provider hub), 26 live-stack tests explicitly skipped (require `E2E_BASE_URL`) |
| Playwright live stack — phase 1 | `E2E_BASE_URL=… pnpm test:e2e --grep '@http-phase1'` | PASS — 3/3 (system endpoint, HTTP-mode login screen on the containerised SPA, unauthenticated `401` problem+json) |
| Playwright live stack — phase 2 | `E2E_BASE_URL=… E2E_ADMIN_PASSWORD=… pnpm test:e2e --grep '@http-phase2'` | PASS — 5/5 with `YIPPILO_ALLOW_REGISTRATION=true` on the stack (workspace update + reload persistence, workspace switch + persisted selection, profile/preferences persistence, expired-session notice + re-login, cross-workspace denial with a second registered user) |
| Playwright live stack — signup | `E2E_BASE_URL=… pnpm test:e2e e2e/http-signup.spec.ts` | PASS — 1/1 against the Compose stack with `YIPPILO_ALLOW_REGISTRATION=true` (`POST /api/v1/auth/register` → `201` → `POST /api/v1/auth/login` → app shell). With the default `false` the stack answers `403 REGISTRATION_DISABLED` and the spec skips explicitly with that message |

The live-stack runs were executed against the backend Compose stack (`node:26-alpine` /
`pnpm@12.30.1` frontend image built with `VITE_API_MODE=http`, API + PostgreSQL + RabbitMQ +
SeaweedFS healthy, `YIPPILO_ALLOW_REGISTRATION=true` for the cross-workspace flow). Backend-side
evidence lives in the backend repository: `./mvnw verify` and `./mvnw -Pintegration verify`
(13 integration tests) both pass.

## Roadmap

UI work is sequenced with the backend implementation phases (same `@phase-N` tags as the backend
tests). Screens stay on the mock transport until their backend phase lands, then move to HTTP **as
a complete workflow** — never partially with silent mock fallback.

| Backend phase | UI migration | Status |
|---|---|---|
| 1 — Foundation | Explicit mock/HTTP transport boundary, HTTP client + contract DTOs, HTTP-mode landing screen, Playwright scaffold | ✅ done |
| 2 — Identity & workspaces | Login/session, **create-account screen** (`POST /api/v1/auth/register` + auto sign-in), expired-session handling, workspace selector/settings/members/projects, profile/preferences, HTTP-mode Playwright persistence + cross-workspace denial flows; toolchain upgrade (Node 26 LTS, pnpm 12, React 19.3, Vite 8.4, TS 7.1, Tailwind 4.3) | ✅ done |
| 3 — AI provider hub | Providers screen: persisted providers, credential add/validate (masked), model discovery, task routing, budgets, usage, health | ⏳ planned |
| 4 — Content studio | Series/niches, topics with dedupe, scripts + versions + approve/reject, prompt templates, metadata; typed loading/error/empty states | ⏳ planned |
| 5 — Media | Real uploads to object storage, generation jobs, asset library filters, progress events, provenance/version history | ⏳ planned |
| 6 — Video | Manifest-backed editor, render jobs/progress, preview/download, render history and retry | ⏳ planned |
| 7 — Social publishing | OAuth account management and readiness, publishing modal, calendar/history, safe retry, engagement metrics | ⏳ planned |
| 8 — Automation | Calendar + automation screens on durable configs, approvals, queues/jobs, notifications; remove mock ticking from HTTP mode | ⏳ planned |
| 9 — Billing/analytics/lifecycle | Dashboard, billing ledgers/budgets/export, analytics, settings, workspace export/deletion on persisted APIs | ⏳ planned |
| 10 — Hardening & release | Full Playwright multi-step journeys (identity/content, render, publishing/automation, billing/lifecycle) (toolchain upgrade already completed with Phase 2) | ⏳ planned |

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `pnpm dev` fails with “Port 3000 is already in use” | The dev server uses `strictPort`. Stop the other process (often the backend Compose frontend on 3000) or run `pnpm preview`/the Compose stack instead. |
| HTTP mode login fails with a network error | Ensure the backend is running at `VITE_BACKEND_URL` (default `http://localhost:8080`) or, when using the Compose stack, open the SPA through `http://localhost:3000` so the `/api` proxy is used. Direct cross-origin calls need CORS, which the backend does not enable. |
| HTTP requests return `403` right after login | CSRF token mismatch — re-fetch `GET /api/v1/auth/session` so the client has the current `XSRF-TOKEN` cookie; the HTTP client does this automatically when the cookie is missing. Hard-reload clears stale cookies. |
| Create account fails with `REGISTRATION_DISABLED` | Controlled registration: the backend disables `POST /api/v1/auth/register` unless it runs with `YIPPILO_ALLOW_REGISTRATION=true` (default `false`). Start the stack with that variable set, or have an administrator invite/add the member. The form shows the backend detail, code and request id. |
| Changing `VITE_API_MODE` seems ignored | The mode is inlined at build/dev-server start. Restart `pnpm dev` / rebuild; in Docker the value is a build arg and the image must be rebuilt and the container recreated. |
| `pnpm test:e2e` says no browser executable | Run `pnpm exec playwright install chromium` once. |
| HTTP Playwright specs report “skipped” | They require `E2E_BASE_URL` pointing at a running stack, e.g. `E2E_BASE_URL=http://localhost:3000 E2E_ADMIN_PASSWORD=… pnpm test:e2e --grep '@http-phase2'`. The cross-workspace test additionally needs `YIPPILO_ALLOW_REGISTRATION=true` on the backend (otherwise it skips with an explicit message). Note: use `--grep` directly after the script name (`pnpm test:e2e --grep …`), not `-- --grep`. |
| `pnpm` install or `vite` fails on an older Node | The project requires Node 26 LTS and pnpm 12.30.1 (see `.nvmrc` / `packageManager`); run `nvm use` (or equivalent) and reinstall with `pnpm install`. |
| Typecheck fails on Playwright types | Dependencies are out of date — run `pnpm install` (the lockfile includes `@playwright/test`). |
| Legacy CDP scripts cannot find Chrome | Install Chrome/Chromium or set `CHROME_PATH=/path/to/chrome` (e.g. macOS: `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`). |
| Mock data looks stale after edits | The mock database is in memory; reload the page or use Settings → reset (mock mode only). |

## License

No `LICENSE` file has been added to this repository yet. Until a license is chosen, treat the
source as proprietary/all-rights-reserved and do not redistribute it without an explicit licensing
decision. Third-party dependencies (React, Vite, Tailwind CSS, React Router, lucide-react, Vitest,
Playwright, Testing Library, ESLint) remain under their respective open-source licenses; see
`pnpm-lock.yaml` for exact versions.









