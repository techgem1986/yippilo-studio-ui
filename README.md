# Yippilo Studio — UI

React 19 + TypeScript + Vite single-page application for **Yippilo Studio**, a local-first AI
faceless video production and social-media automation platform. It ships with two explicit,
compile-time transports sharing the same `AppShell` layout:

- **`mock` (default)** — typed in-memory simulation (`src/api/client.ts`) for offline prototyping.
- **`http`** — live Spring Boot `/api/v1` client (`src/api/http-client.ts`) with cookie sessions,
  CSRF protection, workspace headers, async job polling, and RFC 9457 error handling.

> **Status:** **All 14 routes (including `/journey` and HTTP-only `/media`) are implemented in
> HTTP mode** with no placeholder screens remaining. All 39 findings from the
> `2026-12-29` creator-POV UI/a11y audit (mobile nav drawer, responsive layouts, focus traps, live
> regions, WCAG contrast, consistent titles/copy, draft persistence, 404 screen) have been resolved.

## Technology baseline

| Area | Version / choice |
|---|---|
| Runtime / PM | Node.js `26.15.1` LTS (`.nvmrc`), pnpm `12.30.1` (`packageManager`) |
| UI & Routing | React `19.3.1`, React Router `7.18.8` (route-level `React.lazy`) |
| Language | TypeScript `7.1.2` strict (`@typescript/typescript6` alias for `typescript-eslint` `8.77`) |
| Build & Styling | Vite `8.4.6`, Tailwind CSS `4.3.5` (`@tailwindcss/vite`), `lucide-react` `1.96` |
| Tests & Lint | Vitest `5.1.2` (jsdom, Testing Library, v8 coverage), Playwright `1.66.1`, ESLint `10` |

## Routes (shared `AppShell` & `TITLES` registry)

| Route | Title | Mock screen | HTTP screen |
|---|---|---|---|
| `/` (signed out) | Sign in / Sign up | `login.tsx` / `signup.tsx` | `login.tsx` / `signup.tsx` |
| `/` (signed in) | Dashboard | `dashboard.tsx` | `http-dashboard.tsx` |
| `/journey` | Create a video | `video-journey.tsx` | `video-journey.tsx` (dual-mode) |
| `/series` | Series | `series.tsx` | `http-series.tsx` |
| `/scripts` | Script studio | `scripts.tsx` | `http-scripts.tsx` (polls queued RabbitMQ jobs) |
| `/media` | Media library *(HTTP only)* | `MockMediaUnavailable` | `http-media.tsx` (polls queued RabbitMQ jobs) |
| `/videos` | Video library | `videos.tsx` | `http-videos.tsx` |
| `/editor` | Video editor | `editor.tsx` | `http-editor.tsx` |
| `/platforms` | Social accounts | `platforms.tsx` | `http-platforms.tsx` |
| `/calendar` | Publishing calendar | `calendar.tsx` | `http-publishing.tsx` |
| `/automation` | Automation | `automation.tsx` | `http-automation.tsx` |
| `/providers` | AI providers | `providers.tsx` | `http-providers.tsx` |
| `/billing` | Usage & billing | `billing.tsx` | `http-billing.tsx` |
| `/analytics` | Analytics | `analytics.tsx` | `http-analytics.tsx` |
| `/settings` | Settings | `settings.tsx` | `http-settings.tsx` + `http-settings-extra.tsx` |
| `*` | Not found | `not-found.tsx` | `not-found.tsx` |

`src/components/layout/nav.ts` defines `NAV`, `TITLES`, and `PALETTE_ENTRIES` as a single source of
truth across the desktop sidebar, mobile slide-over drawer (`mobile-nav.tsx`), topbar, page `<h1>`,
and `⌘K` command palette.

## Architecture highlights

- **Explicit transport selection (`src/api/transport.ts`)**: `vite.config.ts` inlines
  `VITE_API_MODE` as `__YIPPILO_API_MODE__` (`mock` | `http`). There is **no silent fallback** to
  mock data in HTTP mode.
- **HTTP client (`src/api/http-client.ts`)**:
  - `credentials: 'include'` for first-party `YIPPILO_SESSION` cookies.
  - Echoes `XSRF-TOKEN` cookie as `X-XSRF-TOKEN` on unsafe methods.
  - Sends `X-Workspace-Id` from persisted workspace selection (`src/lib/workspace-selection.ts`).
  - Decodes `application/problem+json` into `HttpApiError` (`status`, `code`, `requestId`, `errors`).
  - Fires `onUnauthorized` on authenticated `401` responses (never for public `/api/v1/auth/*` calls).
- **Workspace isolation in UI (`src/screens/http-workspace-provider.tsx`)**:
  - `HttpWorkspaceProvider` replaces the legacy `http-mode.tsx` tabbed console.
  - Workspace-scoped routes mount with `key={activeWorkspaceId ?? 'no-workspace'}` so switching
    workspaces resets local state.
- **Async job polling**: `http-scripts.tsx`, `http-media.tsx`, `video-journey.tsx`, and
  `http-editor.tsx` poll `GET /api/v1/jobs/{id}` until terminal status (`SUCCEEDED`/`FAILED`/
  `CANCELLED`) to work cleanly with RabbitMQ-backed generation and render queues.
- **Draft persistence & accessibility**:
  - `src/lib/script-draft.ts` preserves unsaved script edits in `sessionStorage`.
  - `src/lib/color.ts` & `src/lib/contrast.test.ts` verify WCAG contrast across dark and light themes.
  - Shared `Modal`/`Drawer`/`MobileNav` include focus trapping; shell renders `aria-live` toast regions.

## Getting started

### Mock mode (default)

```bash
cd yippilo-studio-ui
pnpm install
pnpm dev      # http://localhost:3000
```

Demo sign-in (mock mode only): `admin@yippilo.local` / `yippilo`.

### HTTP mode (against `yippilo-studio-service`)

**Full Docker Compose stack (recommended):**

```bash
cd ../yippilo-studio-service
./scripts/local-up.sh      # builds SPA with VITE_API_MODE=http behind nginx on :3000
```

**Local Vite dev server:** create `.env.local`:

```bash
VITE_API_MODE=http
VITE_BACKEND_URL=http://localhost:8080
```

Then run `pnpm dev` and sign in with the backend credentials from `yippilo-studio-service/.env`.

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_MODE` | `mock` | Compile-time transport selection (`mock` \| `http`). |
| `VITE_BACKEND_URL` | `http://localhost:8080` | Vite dev-server `/api` proxy target. |
| `VITE_API_BASE_URL` | *(empty → same origin)* | Optional API base URL (leave empty for cookie/CSRF safety). |
| `E2E_BASE_URL` | *(unset)* | Existing HTTP-mode stack URL for Playwright `@http-phase*` specs. |
| `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD` | `admin@yippilo.local` / *(unset)* | Credentials for live-stack E2E specs. |
| `E2E_STUB_PROVIDER_URL` | *(unset)* | Optional local stub URL (`e2e/support/provider-stub.mjs`). |

## Scripts & testing

```bash
pnpm typecheck     # tsc --noEmit (TS 7 native compiler)
pnpm lint          # ESLint 10 flat config
pnpm test          # Vitest unit/component tests (16 test files)
pnpm build         # typecheck + Vite production build
pnpm coverage      # v8 coverage report

# Playwright browser tests
env -u VITE_API_MODE pnpm exec playwright test --grep '@phase-1'   # mock smoke
# Live HTTP stack specs (set E2E_BASE_URL, E2E_ADMIN_PASSWORD, etc.):
pnpm exec playwright test --grep '@phase-2|@phase-3|@phase-4|@phase-5|@phase-6|@phase-7|@phase-8|@phase-9'
```

*(On pnpm 12, prefer `pnpm exec playwright test --grep '...'` over `pnpm test:e2e -- --grep` so the
filter flag forwards cleanly.)*

## License

No `LICENSE` file has been selected yet; treat as proprietary/internal.
