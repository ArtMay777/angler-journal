# Backend (apps/api)

## Responsibilities

- HTTP API under `/api/...` for Angler Journal: version and Fishing session CRUD as specified below. No single-record GET endpoint, no separate caught-fish endpoints, and no stats endpoint.
- Owns persistence in `store.json` (`DATA_DIR` when set, otherwise the repository `data/` directory) — see `docs/architecture/decisions.md` and `docs/architecture/data-model.md`.
- Validates input, enforces business rules from `docs/requirements.md`, returns consistent JSON.

## Structure (guidance)

- Keep `apps/api/src/server.ts` as the app entry: creates/exports Express `app`, wires middleware/routes, starts listening only when run directly (preserves testability).
- Small modular split (no services/repositories layers now): e.g. `src/routes/fishingSessions.ts`, `src/store.ts`, `src/validation/fishingSessions.ts`, `src/types.ts`. Introduce files only as needed; do not add layers "for later".
- Relative imports in the API use `.ts` extensions in source as per repo conventions. Use only erasable TypeScript syntax (no `enum`, no `namespace`, no parameter properties).

## API design rules

- All endpoints under `/api`.
- JSON request/response bodies. Use camelCase keys aligned with domain terms (`id`, `anglerName`, `date`, `waterBodyType`, `waterBodyName`, `caughtFish`, `fishCategory`, `fishSpecies`, `fishCount`, `totalWeightKg`).
- **Validation:** backend hand-written validation is the source of truth. Rules and exhaustive Fish species / Fish category mapping come only from `docs/requirements.md` §6; `docs/glossary.md` is terminology/examples only. Backend returns exact messages; frontend displays them verbatim.
- **Whole-body precedence (session endpoints):** (1) malformed JSON with a JSON `Content-Type` → `400 { "field": "body", "message": "Invalid JSON" }`; (2) missing/non-JSON `Content-Type`, empty body, `null`, array, or other non-object body → `400 { "field": "body", "message": "Invalid request body" }`; (3) `id` or any unknown field → `400 { "field": "body", "message": "Unexpected field: <field name>" }`, using ASCII-alphabetically first unknown field name when several are present at the same object level; (4) missing known fields in endpoint field order; (5) known-field validation in endpoint field order.

### Fishing session contract

- **Endpoints:** `GET /api/fishing-sessions`, `POST /api/fishing-sessions`, `PUT /api/fishing-sessions/:id`, `DELETE /api/fishing-sessions/:id`. Old `/api/catch-records` and `/api/fishing-trips` are removed; no temporary compatibility endpoints.
- **Body:** `POST` and `PUT` accept a complete JSON object with editable fields `anglerName`, `date`, `waterBodyType`, `waterBodyName`, `caughtFish`. Session-level `id` is never accepted in the body. `PUT` fully replaces one Fishing session's editable content and row composition: the session `id` from the URL remains unchanged; existing rows sent with valid `id` keep that `id` (including when reordered); rows without `id` are new and receive UUIDs; omitted stored rows are removed.
- **`caughtFish`:** required array with at least one caught-fish row. `POST` rows are objects with editable fields `fishCategory`, `fishSpecies`, `fishCount`, `totalWeightKg` and must not contain `id`. `PUT` rows may also contain an optional read-only `id` for an existing row belonging to that Fishing session. No separate caught-fish endpoints.
- **Field path format (E1a):** Nested caught-fish validation errors use dot/index paths, for example `caughtFish.0.fishSpecies`, `caughtFish.1.fishCount`, or `caughtFish` when the array itself is invalid/missing/empty.
- **Fixed validation order:** validate shared session fields first in order `anglerName`, `date`, `waterBodyType`, `waterBodyName`, then `caughtFish`; validate caught-fish rows in array order, and within each row in order `fishCategory`, `fishSpecies`, `fishCount`, `totalWeightKg`.
- **Normalization:** trim `anglerName`, `waterBodyName`, and `fishSpecies` once before validation; store and return normalized values.
- **Date rule:** `date` requires exact `YYYY-MM-DD`; parse numeric year/month/day, construct with `Date.UTC`, require resulting UTC year/month/day to match inputs; only then reject dates after the server's current UTC calendar date.
- **Weight rule:** `totalWeightKg` accepts finite numbers only; "at most two decimal places" means within a small floating-point tolerance of a whole number of hundredths; exponential JSON notation is accepted by numeric value (`1e-2` valid `0.01`).
- **Unknown fields:** reject `id` or any unknown field at session object level with `400 { "field": "body", "message": "Unexpected field: <field name>" }`, using ASCII-alphabetically first unknown field name when several are present at that level. For `caughtFish` rows, `POST` rejects `id` as an unexpected field; `PUT` allows only optional `id` in addition to the four editable row fields and still rejects any other unknown field with the same body-level unexpected-field error.

### Exact validation messages

Use these exact strings. Backend is the source of truth; frontend displays them verbatim. Keep dot/index nested field paths, for example `caughtFish.0.fishSpecies`.

**Whole-body messages:**

- `Invalid JSON`
- `Invalid request body`
- `Unexpected field: <field name>`

**Shared Fishing session fields:**

| Field | Invalid when | Exact `message` |
| --- | --- | --- |
| `anglerName` | missing or empty after trim | `Your name is required` |
| `anglerName` | wrong type | `Your name must be a string` |
| `anglerName` | >100 chars | `Your name must be 100 characters or fewer` |
| `date` | missing | `Date is required` |
| `date` | not exact real `YYYY-MM-DD` or wrong type | `Date must be a valid date` |
| `date` | future (server UTC calendar date) | `Date cannot be in the future` |
| `waterBodyType` | missing, wrong type, or not `pond`/`river`/`lake` | `Water body type must be pond, river, or lake` |
| `waterBodyName` | missing or empty after trim | `Water body name is required` |
| `waterBodyName` | wrong type | `Water body name must be a string` |
| `waterBodyName` | >100 chars | `Water body name must be 100 characters or fewer` |

**`caughtFish` array:**

| Field/path | Invalid when | Exact `message` |
| --- | --- | --- |
| `caughtFish` | missing or wrong type / not array | `Caught fish must be an array` |
| `caughtFish` | empty array | `At least one caught-fish row is required` |
| `caughtFish.n` | row is not an object | `Caught-fish row must be an object` |

**Caught-fish-row field messages (field path `caughtFish.n.<field>`):**

| Field | Invalid when | Exact `message` |
| --- | --- | --- |
| `fishCategory` | missing, wrong type, or not allowed | `Fish category must be predatory or non-predatory` |
| `fishSpecies` | missing or empty after trim | `Fish species is required` |
| `fishSpecies` | wrong type | `Fish species must be a string` |
| `fishSpecies` | >100 chars | `Fish species must be 100 characters or fewer` |
| `fishSpecies` | not in selected category | `Fish species does not match the selected category` |
| `fishCount` | missing, wrong type, non-integer, or <1 | `Fish count must be an integer of at least 1` |
| `totalWeightKg` | missing, wrong type, not finite, or <=0 | `Total weight must be a number greater than 0` |
| `totalWeightKg` | finite >0 but more than two decimal places | `Total weight can have at most two decimal places` |

**PUT caught-fish-row `id` messages (field path `caughtFish.n.id`):**

| Field | Invalid when | Exact `message` |
| --- | --- | --- |
| `id` | present in PUT row but wrong type, empty, or otherwise invalid format | `Caught-fish row ID is invalid` |
| `id` | valid format but does not identify an existing caught-fish row in the target Fishing session | `Caught-fish row ID must belong to this fishing session` |
| `id` | valid and belongs to session but appears more than once in the PUT payload | `Caught-fish row ID must not be duplicated` |

### Error format

- `400`: `{ "field": "<field name>", "message": "<human-readable explanation>" }`. Nested caught-fish field errors use dot/index paths such as `caughtFish.0.fishSpecies`.
- `404` missing Fishing session: `{ "message": "Fishing session not found" }`.
- Unexpected `500`: `{ "message": "Internal server error" }`. Corrupt/invalid new-shaped store or legacy-migration failure is handled as this safe `500`; missing store is initialized from seed first. Never leak stack traces.

## Data and storage

- `data/seed.json` is immutable and resolved relative to `import.meta.url`. Never write to it.
- The writable store is `store.json`. When `DATA_DIR` is set, it is the directory containing `store.json`; otherwise the repository `data/` directory is used. Backend tests use a separate temporary `DATA_DIR` per test and remove it after the test, so they never read or write the real `data/store.json`.
- `ensureStoreInitialized` is lazy, idempotent, and uses a cached promise. Call it before every fishing-session route, including when the app is imported by Supertest — not only inside the `import.meta.main` startup block. If the cached promise rejects, clear the cache entry so a later Retry request can initialize again.
- The store module exposes a test-only reset helper that clears the initialization cache and the write queue between tests. Production routes must not call it.
- **Legacy store migration (D2):** On detecting the old local `{ "catchRecords", "fishingTrips" }` store shape, first try to move `store.json` aside as `store.legacy.json`. If `store.legacy.json` already exists, never overwrite it; use the first free numbered backup name: `store.legacy.1.json`, then `store.legacy.2.json`, and so on. After a successful backup, initialize a new store from the new `data/seed.json`. Do not silently invent water body data. New-shaped stores remain validated normally.
- **Valid new-shaped store:** object with `fishingSessions` array. Each session has unique non-empty `id`, valid session fields, and `caughtFish` array with at least one valid row. Each row has a unique non-empty `id` that is globally unique across the entire store, and valid row fields. Anything invalid/corrupt, including duplicate caught-fish row IDs anywhere in the store, makes API requests return safe `500 { "message": "Internal server error" }` with no stack trace; the process must neither crash nor overwrite the bad file.
- IDs: seed sessions/rows receive deterministic readable IDs in seed order (for example `seed-session-1`, `seed-session-1-fish-1`); new sessions and rows use `crypto.randomUUID()`. All caught-fish row IDs are globally unique across the entire store. Session IDs never change. Caught-fish row IDs are stable for the lifetime of the row: on `PUT`, a valid existing row `id` keeps its ID after editing/reordering, a row without `id` receives a new UUID, and an omitted stored row is removed.
- All writes go through a single in-process promise queue: write a temporary sibling file, then rename it to `store.json`. Readers never observe a partial file. `PUT` and `DELETE` are whole-session operations persisted as one queued store write.

## API endpoints (detail)

| Method | Path | Description | Response |
| --- | --- | --- | --- |
| GET | `/api/version` | API name and version | `200 { name, version }` |
| GET | `/api/fishing-sessions` | List all Fishing sessions | `200 FishingSession[]` |
| POST | `/api/fishing-sessions` | Create a Fishing session with nested `caughtFish` rows | `201` created `FishingSession`; `400` validation error shape above |
| PUT | `/api/fishing-sessions/:id` | Replace one Fishing session's editable content and row composition; optional row `id` preserves existing row identity | `200` updated `FishingSession`; `400` validation error shape above; `404` `{ "message": "Fishing session not found" }` |
| DELETE | `/api/fishing-sessions/:id` | Delete one Fishing session and all its caught-fish rows | `204` no body; `404` `{ "message": "Fishing session not found" }` |

Notes: No `GET /api/fishing-sessions/:id`, no caught-fish row endpoints, and no stats endpoint. `GET /api/fishing-sessions` makes no ordering guarantee; the frontend sorts/filters and derives Catch statistics from visible rows. After successful mutations, the frontend refetches `GET /api/fishing-sessions`. A failed mutation leaves displayed data unchanged.

## Testing

- Vitest + Supertest. Tests live next to code. Cover success, invalid input (`400` shape, exact field names/paths and messages), and not-found (`404`) cases, including multi-field-invalid cases that assert fixed error order.
- Give each test its own temporary `DATA_DIR`, remove it after the test, and call the test-only store reset helper between tests so no test reads or writes the real `data/store.json`.
- Coverage must include: first-use seeding with deterministic readable session/row IDs, UUID generation for new sessions/rows, idempotent initialization, rejected-cache retry, corrupt-store `500` (including duplicate caught-fish row IDs anywhere in the store), duplicate identical sessions allowed, session-level `id`/unknown-field rejection (ASCII-alphabetical first unknown), `POST` row `id` rejected as unexpected field, `PUT` optional row `id` accepted, valid existing row IDs preserved across edits/reordering, rows without `id` assigned new UUIDs, omitted stored rows removed, invalid/non-belonging/duplicated PUT row IDs rejected with exact messages/paths, malformed JSON with JSON `Content-Type` (`400 Invalid JSON`), missing/non-JSON `Content-Type`/empty-body/`null`/array/non-object `400 Invalid request body`, full error-precedence chain, exact validation messages from the catalogue above, invalid calendar dates such as `2026-02-30`, server UTC today boundary, water body type validation, fish species/category mismatch, fish count integer >=1, finite-number/tolerance weight checks including `1e-2`, `caughtFish` empty/missing/not-array/non-object-row cases, and dot/index error paths.
- Legacy migration coverage must include: old `{ catchRecords, fishingTrips }` store is first moved aside as `store.legacy.json` without deletion and a new store is initialized from new `data/seed.json`; if `store.legacy.json` already exists, migration uses the first free numbered backup name (`store.legacy.1.json`, `store.legacy.2.json`, etc.) without overwriting any existing backup; after a successful backup the new canonical store is seeded from `data/seed.json`; original legacy data remains preserved; new-shaped stores are validated normally.
- End-to-end coverage is defined in `docs/architecture/README.md`: one sequential isolated Fishing journal Playwright scenario replacing the old scenario. E2E uses a separate temporary `DATA_DIR`, never the real `data/store.json`, and removes it before and after each run.
