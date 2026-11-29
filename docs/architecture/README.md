# Architecture

This folder records **how** the application is built and **why**. Keep it short and up to date. AI agents load `docs/architecture/README.md` and `docs/architecture/decisions.md` in every session (see `opencode.jsonc`).

For the product **what** (requirements), see `docs/requirements.md`. For domain terms, see `docs/glossary.md`.

## Provided infrastructure

The starter contains infrastructure only, with no product features.

| Part | Location | Technology |
| --- | --- | --- |
| Frontend | `apps/web` | React 19, TypeScript, Vite, Tailwind CSS 4 |
| Backend | `apps/api` | Node.js, Express 5, TypeScript |
| Unit tests | `apps/*/src/**/*.test.ts(x)` | Vitest, React Testing Library, Supertest |
| End-to-end tests | `e2e/` | Playwright |
| Workspace | root `package.json` | npm workspaces |

### Frontend (`apps/web`)

- `src/main.tsx` renders `src/App.tsx`, the Fishing journal screen.
- `src/api.ts` contains the functions that call the backend.
- Styling uses Tailwind utility classes (`src/index.css` imports Tailwind).

### Backend (`apps/api`)

- `apps/api/src/server.ts` exports the Express `app` (so tests can use it without a network port) and starts listening only when the file is run directly. Routes/store/validation are split into small modules as described in `docs/architecture/backend.md` (for example Fishing session routes, store, and validation).
- In development Node.js runs the TypeScript file directly (`node --watch`); `npm run build` compiles it to `dist/`.
- In production (`npm start` runs `dist/server.js`) Express also serves the built frontend from `apps/web/dist` (`serveFrontend`). Every non-`/api` GET request gets `index.html`. The port comes from `PORT`, then `API_PORT`, then 3001.

## How the applications communicate

```
Browser ──► Vite dev server (localhost:5173) ──/api/*──► Express (localhost:3001)
```

- The frontend uses relative URLs such as `fetch('/api/...')` and calls backend endpoints through `apps/web/src/api.ts`.
- In development, the Vite proxy (`apps/web/vite.config.ts`) forwards every `/api/*` request to Express. The browser sees a single origin, so no CORS setup is needed.
- Ports can be changed with the `API_PORT` and `WEB_PORT` environment variables.
- In production there is no Vite: Express serves the frontend and the API from the same origin, so relative `/api` URLs keep working and still no CORS is needed. The whole application deploys as one Node.js web service (build: `npm run build`, start: `npm start`).

## Cross-cutting rules

### API and HTTP

- All API routes live under `/api/...` (see `docs/architecture/backend.md`). Endpoints: `GET /api/version`, `GET /api/fishing-sessions`, `POST /api/fishing-sessions`, `PUT /api/fishing-sessions/:id`, `DELETE /api/fishing-sessions/:id`. Old `/api/catch-records` and `/api/fishing-trips` endpoints are removed; no temporary compatibility endpoints are retained.
- Fishing session `POST`/`PUT` accept a JSON object body with editable session fields `anglerName`, `date`, `waterBodyType`, `waterBodyName`, and nested `caughtFish` rows. `POST` caught-fish rows must not contain `id`; the server assigns UUIDs. `PUT` fully replaces one Fishing session's editable content and row composition: each `caughtFish` row may contain an optional read-only `id` for an existing row belonging to that session; a valid existing row `id` keeps that row ID after editing/reordering, a row without `id` gets a new UUID, and an omitted stored row is removed. Session `id` remains unchanged. No separate caught-fish endpoints exist.
- Matching existing `express.json()` behavior: malformed JSON with a JSON `Content-Type` returns `400 { "field": "body", "message": "Invalid JSON" }`; missing/non-JSON `Content-Type`, empty body, `null`, array, or non-object body returns `400 { "field": "body", "message": "Invalid request body" }`. Session-level `id` or any unknown field returns `400 { "field": "body", "message": "Unexpected field: <field name>" }`. `POST` caught-fish rows also reject `id` as an unexpected field; `PUT` caught-fish rows may include only optional read-only `id` and otherwise reject unknown fields with the same body-level unexpected-field error. PUT row `id` value/ownership/duplication errors use dot/index paths with the exact messages in `docs/architecture/backend.md`.
- Use consistent JSON shapes: `400` validation errors return `{ "field": "<field name>", "message": "<human-readable explanation>" }`; nested caught-fish field errors use dot/index paths such as `caughtFish.0.fishSpecies`. `404` returns `{ "message": "Fishing session not found" }`; unexpected `500` (including corrupt/invalid new-shaped store) returns `{ "message": "Internal server error" }` with no stack traces. Exact validation messages and precedence are in `docs/architecture/backend.md`; exact UI messages are in `docs/architecture/frontend.md`.

### Validation and errors

- Validate request input (body, params, query) before using it. Return `400` with a clear JSON error for invalid input, `404` for missing resources. Never leak stack traces to clients.
- Frontend forms use `noValidate` / no submission-blocking native `required` validation: the backend receives the request and returns the inline API field error required by the acceptance criteria.
- Express 5 forwards errors thrown in `async` handlers to error middleware; add a single error-handling middleware when needed.

### Configuration and environment

- Secrets and environment-specific values (for example database URLs, API keys) come from environment variables. Never hard-code secrets, never commit `.env`, and keep `.env.example` up to date with variable names and fake values.
- Ports: `PORT`, then `API_PORT`, then default `3001` (backend behavior as implemented in `apps/api`). E2E runs override these with `3101` (API) and `5174` (frontend); see “End-to-end tests” below.
- `DATA_DIR`: optional directory containing the writable `store.json`. When unset, the repository `data/` directory is used; tests set a temporary `DATA_DIR`. `data/seed.json` is immutable and resolved relative to `import.meta.url`.

### Storage and persistence

- The API owns a writable JSON store at `store.json` in `DATA_DIR`, or in the repository `data/` directory when `DATA_DIR` is unset (see `docs/architecture/decisions.md`). Canonical normalized shape: `{ "fishingSessions": FishingSession[] }`. Do not keep `catchRecords` or `fishingTrips` in the canonical model. The frontend does not read/write persistence directly except through the API.
- Immutable `data/seed.json`, resolved relative to `import.meta.url`, is the source for initializing a new Fishing journal store. Seed initialization assigns deterministic readable IDs (for example `seed-session-1`, `seed-session-1-fish-1`). `ensureStoreInitialized` is lazy, idempotent, cached, and called before every fishing-session route so imported apps/Supertest are seeded too.
- **Legacy store migration (D2):** On detecting the old local `{ "catchRecords", "fishingTrips" }` store shape, first try to move `store.json` aside as `store.legacy.json`. If `store.legacy.json` already exists, never overwrite it; use the first free numbered backup name: `store.legacy.1.json`, then `store.legacy.2.json`, and so on. After a successful backup, initialize a new store from the new `data/seed.json`. Do not silently invent water body data. New-shaped stores remain validated normally.
- Stored JSON is validated on read; invalid or corrupt new-shaped data yields the safe `500` JSON error. Writes use a single in-process promise queue with a temporary sibling file and rename. A whole-session `PUT`/`DELETE` is persisted as one queued store write.
- The deployment host must provide a persistent disk/volume for the directory containing `store.json`.
- The small backend module split, atomic temp-file rename, single write queue, validation on read, and explicit legacy-store handling are intentional choices, not over-engineering (see `docs/architecture/decisions.md`).

### End-to-end tests

- Playwright covers one sequential isolated Fishing journal scenario, replacing the old Catch record/Fishing trip scenario. Preserve the existing Playwright isolation harness.
- The scenario should cover the Fishing journal MVP flow through the UI: fresh seed list/load, Fish category filter option B and Catch statistics, create session with multiple caught-fish rows, edit session (shared fields and rows), delete session with confirmation, and relevant empty/loading/error-visible states as appropriate.
- The scenario targets Fishing session rows/cards with test-only `data-testid="fishing-session-<id>"`; Fishing session IDs and caught-fish row IDs are never visually displayed.
- E2E uses its own ports and store, never the development/production ports or the real `data/store.json`:
  - API on port `3101`, frontend on port `5174`.
  - `workers: 1`; already-running local servers are never reused.
  - The API receives `DATA_DIR=test-results/angler-journal-e2e-data`.
  - Cleanup uses Node `fs` APIs only (no shell commands), in this exact sequence: `playwright.config.ts` removes the E2E data directory when the config is loaded, before the E2E web servers are spawned; Playwright global setup then removes it again idempotently (Playwright spawns web servers *before* global setup runs); global teardown removes it after the run.

### Documentation maintenance

- Update `docs/architecture/decisions.md` after significant changes (new endpoints, data model, storage, folder structure, dependencies).
- Update the relevant files in `docs/architecture/` (`data-model.md`, `backend.md`, `frontend.md`) when those areas change.
- Also keep the “API endpoints” summary in `docs/architecture/backend.md` (and any linked tables) up to date.
- Build must later update `docs/development.md` with the E2E ports `3101`/`5174` and the rule that Playwright never reuses running local servers; Architect does not edit that file.