# Yippilo Studio — UI

React 19 + TypeScript + Vite single-page application for **Yippilo Studio**, a faceless AI video
production and social publishing platform with two personas:

- **Creator** (every signed-in account): landing, Create Video journey, Series, Video Library,
  Settings, Guide.
- **Administrator** (`users.role = ADMIN`): the creator menu plus Usage Dashboard, AI Providers and
  Admin Settings.

There is a **single HTTP transport** (`/api/v1`, first-party session cookie + CSRF); there is no
in-browser mock layer (decision D4). Architecture detail lives in
[`../docs/knowledge-base/06-frontend-architecture.md`](../docs/knowledge-base/06-frontend-architecture.md).

## Technology baseline

| Area | Version / choice |
|---|---|
| Runtime / PM | Node.js `26.15.1` LTS (`.nvmrc`), pnpm `12.30.1` (`packageManager`) |
| UI & Routing | React `19.3.1`, React Router `7.18.8` (route-level `React.lazy`) |
| Language | TypeScript strict (`tsc --noEmit`) |
| Build & Styling | Vite `8.4.6`, Tailwind CSS `4.3.5`, `lucide-react` |
| Tests & Lint | Vitest `5.1.2`, Playwright `1.66.1`, ESLint `10` |

## Routes

| Route | Access | Screen |
|---|---|---|
| `/` | public | Landing (hero + Create Video CTA); signed in: creator home |
| `/login`, `/signup` | public | Sign in / Create account |
| `/journey` (`/create` redirects) | creator | Create Video — 9-step journey |
| `/series` | creator | Scheduled series: edit, pause/resume, delete |
| `/videos` | creator | Video Library: preview, targets, failures, retry, publish now |
| `/settings` | creator | Profile · Social accounts · Delete account |
| `/guide` | creator | Tutorials for one-time videos and scheduled series |
| `/admin/usage` | admin | Usage Dashboard (all accounts, range filter, ROI KPIs) |
| `/admin/providers` | admin | AI Providers (platform-wide) |
| `/admin/settings` | admin | Admin Settings (runtime, OAuth apps, media delivery, reset) |
| legacy | — | `/dashboard`→`/`, `/providers`→`/admin/providers`, `/platforms`→`/settings?tab=social` |

`src/components/layout/nav.ts` is the single source of truth for navigation labels, page titles
and command-palette entries, filtered by role via `visibleNav(isAdmin)`.

## Architecture highlights

- **Session & auth (`src/store/`)**: `AppProvider` restores the session from the cookie, handles
  login/register/logout, theme and live-region toasts; a 401 from any authenticated call returns to
  sign-in with an explicit notice.
- **Persona session (`src/screens/session-provider.tsx`)**: loads the account and system info and
  exposes `isAdmin`; `App.tsx` gates `/admin/*` behind `RequireAdmin`.
- **HTTP client (`src/api/http-client.ts`)**: `credentials: 'include'`, echoes `XSRF-TOKEN` as
  `X-XSRF-TOKEN` on unsafe methods, decodes `application/problem+json` into `HttpApiError`, and only
  models the endpoints the screens actually call (`src/api/contracts.ts` mirrors that subset).
- **Create Video journey (`src/screens/video-journey.tsx` + `src/components/journey/`)**: niche,
  language & voice, background music, art style, caption style, effects, accounts (inline OAuth
  connect), branding, publish. Step 9 chooses **Publish now** (one-time run: `ONE_TIME` series +
  immediate automation run, no schedule) or **Schedule** (series + automation config). The draft is
  kept per account in `sessionStorage` (`src/lib/journey-draft.ts`).
- **Video Library (`src/screens/video-library.tsx`)**: `GET /api/v1/videos/library` with preview,
  per-account targets and failure reasons; `POST /api/v1/videos/{id}/publish-now` publishes with
  generated captions/hashtags.
- **Admin Usage Dashboard (`src/screens/admin-usage.tsx`)**: `GET /api/v1/admin/usage/overview` with
  range presets (24 h / 7 d / 30 d / 2 months), KPI tiles, estimated-cost chart and task/model/provider
  breakdowns. Actual and estimated usage and cost are shown separately; an unknown cost is "—", not
  zero. Model prices used for estimates are editable on the AI Provider screen
  (`PUT /api/v1/models/{id}/pricing`).
- **Accessibility**: shared `Modal`/`Drawer`/`MobileNav` include focus traps, `aria-live` toast
  regions exist on every screen, every screen sets one `<h1>` and its document title, and
  `src/lib/contrast.test.ts` guards WCAG contrast in both themes.

## Getting started

```bash
cd yippilo-studio-ui
pnpm install
pnpm dev          # http://localhost:3000; /api is proxied to VITE_BACKEND_URL (default :8080)
```

Create an account from the sign-up page (registration must be enabled on the backend) or sign in
with the bootstrap administrator account from `yippilo-studio-service/.env`.

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `VITE_BACKEND_URL` | `http://localhost:8080` | Vite dev-server `/api` proxy target. |
| `VITE_API_BASE_URL` | *(empty → same origin)* | Optional API base URL. |
| `E2E_BASE_URL` | *(unset)* | Running stack URL for Playwright; the HTTP specs skip themselves without it. |
| `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD` | *(unset)* | Credentials the Playwright specs sign in with. |

## Scripts & testing

```bash
pnpm dev           # Vite dev server on :3000
pnpm typecheck     # tsc --noEmit
pnpm lint          # ESLint 10 flat config
pnpm test          # Vitest unit tests
pnpm build         # typecheck + Vite production build
pnpm test:e2e      # Playwright (set E2E_BASE_URL to test a running stack)
```

## License

No `LICENSE` file has been selected yet; treat as proprietary/internal.
