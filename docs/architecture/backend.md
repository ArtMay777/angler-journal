# Backend (apps/api)

## Responsibilities

- HTTP API under `/api/...` for Angler Journal: version, Catch records CRUD, and Fishing trips CRUD as specified below. No single-record GET endpoints and no stats endpoint.
- Owns persistence in `store.json` (`DATA_DIR` when set, otherwise the repository `data/` directory) — see `docs/architecture/decisions.md` and `docs/architecture/data-model.md`.
- Validates input, enforces business rules from `docs/requirements.md`, returns consistent JSON.

## Structure (guidance)

- Keep `apps/api/src/server.ts` as the app entry: creates/exports Express `app`, wires middleware/routes, starts listening only when run directly (preserves testability).
- Small modular split (no services/repositories layers now): e.g. `src/routes/catchRecords.ts`, `src/routes/fishingTrips.ts`, `src/store.ts`, `src/validation/catchRecords.ts`, `src/validation/fishingTrips.ts`, `src/types.ts`. Introduce files only as needed; do not add layers “for later”.
- Relative imports in the API use `.ts` extensions in source as per repo conventions. Use only erasable TypeScript syntax (no `enum`, no `namespace`, no parameter properties).

## API design rules

- All endpoints under `/api`.
- JSON request/response bodies. Use camelCase keys aligned with domain terms (`caughtAt`, `anglerName`, `fishCategory`, `fishSpecies`, `fishCount`, `totalWeightKg`, `id`, `fishingTripId`, `date`, `fishingSpot`, `note`, `attachedCatchRecordCount`).
- **Validation:** backend hand-written validation is the source of truth. Rules and exhaustive Fish species / Fish category mapping come only from `docs/requirements.md` §6; `docs/glossary.md` is terminology/examples only. Backend returns exact messages below; frontend displays them verbatim.
- **Whole-body precedence (both resource endpoints):** (1) malformed JSON with a JSON `Content-Type` → `400 { "field": "body", "message": "Invalid JSON" }`; (2) missing/non-JSON `Content-Type`, empty body, `null`, array, or other non-object body → `400 { "field": "body", "message": "Invalid request body" }`; (3) `id` or any unknown field → `400 { "field": "body", "message": "Unexpected field: <field name>" }`, using ASCII-alphabetically first unknown field name when several are present; (4) missing known fields in endpoint field order; (5) known-field validation in endpoint field order.

### Catch record contract

- **Body:** `POST` and `PUT` accept JSON object with editable fields `caughtAt`, `anglerName`, `fishCategory`, `fishSpecies`, `fishCount`, `totalWeightKg`, `fishingTripId` (optional). `fishingTripId` is the optional seventh field after `totalWeightKg`.
- **`fishingTripId`:** omitted or `null` means unassigned / "No trip". When unassigned, omit `fishingTripId` from stored Catch records and API responses. If present and non-null, it must be a string referencing an existing Fishing trip; otherwise `400 { "field": "fishingTripId", "message": "Fishing trip must reference an existing fishing trip" }`.
- **Fixed validation order:** `caughtAt`, `anglerName`, `fishCategory`, `fishSpecies`, `fishCount`, `totalWeightKg`, `fishingTripId`. Within `totalWeightKg`, first validate finite number > 0; only then validate at most two decimal places.
- **Normalization:** trim `anglerName` and `fishSpecies` once before validation; store and return normalized values.
- **Date/weight rules:** `caughtAt` uses the common exact `YYYY-MM-DD`/`Date.UTC`/server UTC-today rule. `totalWeightKg` accepts finite numbers only; “at most two decimal places” means within a small floating-point tolerance of a whole number of hundredths; exponential JSON notation accepted by numeric value (`1e-2` valid `0.01`).
- **Exact messages:**

  | Field | Invalid when | Exact `message` |
  | --- | --- | --- |
  | `caughtAt` | missing or wrong type | `Date is required` |
  | `caughtAt` | not exact real `YYYY-MM-DD` | `Date must be a valid date` |
  | `caughtAt` | future (server UTC calendar date) | `Date cannot be in the future` |
  | `anglerName` | missing or wrong type | `Angler is required` |
  | `anglerName` | after trim empty or >100 chars | `Angler must be 100 characters or fewer` |
  | `fishCategory` | missing, wrong type, or not allowed value | `Fish category must be predatory or non-predatory` |
  | `fishSpecies` | missing or wrong type | `Fish species is required` |
  | `fishSpecies` | after trim empty or >100 chars | `Fish species must be 100 characters or fewer` |
  | `fishSpecies` | not in selected category | `Fish species does not match the selected category` |
  | `fishCount` | missing, wrong type, non-integer, or <1 | `Fish count must be an integer of at least 1` |
  | `totalWeightKg` | missing, wrong type, not finite, or <=0 | `Total weight must be a number greater than 0` |
  | `totalWeightKg` | finite >0 but more than two decimal places | `Total weight can have at most two decimal places` |
  | `fishingTripId` | present/non-null and not string, or nonexistent Fishing trip | `Fishing trip must reference an existing fishing trip` |
  | `body` | whole-body errors | `Invalid request body` / `Invalid JSON` / `Unexpected field: <field name>` |

- Missing known Catch record fields use exact messages: `fishCategory` → `Fish category must be predatory or non-predatory`; `fishCount` → `Fish count must be an integer of at least 1`; `totalWeightKg` → `Total weight must be a number greater than 0`.

### Fishing trip contract

- **Body:** `POST` and `PUT` accept JSON object with editable fields `date`, `fishingSpot`, `note` (optional).
- **`note`:** optional; `POST`/`PUT` accept `note` as omitted, `null`, an empty string, or a whitespace-only string to mean no note. Trimmed before storage. If no note, store and return no note as an omitted field.
- **Fixed validation order:** `date`, `fishingSpot`, `note`.
- **Normalization:** trim `fishingSpot` once before validation. Trim `note` before validation/storage; omitted/`null`/empty/whitespace-only becomes no note.
- **Date rule:** `date` uses the common exact `YYYY-MM-DD`/`Date.UTC`/server UTC-today rule.
- **Exact messages:**

  | Field | Invalid when | Exact `message` |
  | --- | --- | --- |
  | `date` | missing or wrong type | `Date is required` |
  | `date` | not exact real `YYYY-MM-DD` | `Date must be a valid date` |
  | `date` | future (server UTC calendar date) | `Date cannot be in the future` |
  | `fishingSpot` | missing | `Fishing spot is required` |
  | `fishingSpot` | wrong type | `Fishing spot must be a string` |
  | `fishingSpot` | after trim empty | `Fishing spot is required` |
  | `fishingSpot` | after trim >100 chars | `Fishing spot must be 100 characters or fewer` |
  | `note` | present, non-null, and wrong type | `Note must be a string` |
  | `note` | after trim >500 chars | `Note must be 500 characters or fewer` |
  | `body` | whole-body errors | `Invalid request body` / `Invalid JSON` / `Unexpected field: <field name>` |

### Error format

- `400`: `{ "field": "<field name>", "message": "<exact message>" }`.
- `404` missing catch record: `{ "message": "Catch record not found" }`.
- `404` missing fishing trip: `{ "message": "Fishing trip not found" }`.
- Unexpected `500`: `{ "message": "Internal server error" }`. Corrupt/unreadable store is handled as this `500`; missing store is initialized from seed first. Never leak stack traces.

## Data and storage

- `data/seed.json` is immutable and is resolved relative to `import.meta.url`, so the same path works from `src/` and `dist/`. Never write to it.
- The writable store is `store.json`. When `DATA_DIR` is set, it is the directory containing `store.json`; otherwise the repository `data/` directory is used. Backend tests use a separate temporary `DATA_DIR` per test and remove it after the test, so they never read or write the real `data/store.json`.
- `ensureStoreInitialized` is lazy, idempotent, and uses a cached promise. Call it before every catch-record/fishing-trip route, including when the app is imported by Supertest — not only inside the `import.meta.main` startup block. If the cached promise rejects, clear the cache entry so a later Retry request can initialize again.
- The store module exposes a test-only reset helper that clears the initialization cache and the write queue between tests. Production routes must not call it.
- **Store compatibility/normalization:** Existing local stores must stay usable. Missing `fishingTrips` normalizes to an empty list, and missing `fishingTripId` on a Catch record means unassigned. Never delete existing data. Persist the normalized new shape on a later write.
- On first use: if `store.json` does not exist, initialize it from `data/seed.json` once. If it exists, validate it before use. A valid normalized store is an object with a `catchRecords` array and a `fishingTrips` array; records/trips have unique non-empty IDs and valid field values; any present `fishingTripId` must reference an existing Fishing trip ID in the same store. Anything else makes API requests return the safe `500 { "message": "Internal server error" }` with no stack trace; the process must neither crash nor overwrite the bad file.
- IDs: seed catch records receive `seed-1` through `seed-10` in `data/seed.json` array order; new Catch records and Fishing trips use `crypto.randomUUID()`. IDs never change, including after edits.
- All writes go through a single in-process promise queue: write a temporary sibling file, then rename it to `store.json`. Readers never observe a partial file. Deleting a Fishing trip and unassigning all its attached Catch records must happen in one queued store write.
- These safeguards (small module split, atomic temp-file rename, write queue, validation on read, store compatibility normalization) are intentional choices, not over-engineering (see `docs/architecture/decisions.md`).

## API endpoints (detail)

| Method | Path | Description | Response |
| --- | --- | --- | --- |
| GET | `/api/version` | API name and version | `200 { name, version }` |
| GET | `/api/catch-records` | List all catch records (array) | `200 CatchRecord[]` |
| POST | `/api/catch-records` | Create a catch record (editable fields in body) | `201` created `CatchRecord`; `400` validation error shape above |
| PUT | `/api/catch-records/:id` | Replace editable fields for the record | `200` updated `CatchRecord`; `400` validation error shape above; `404` `{ "message": "Catch record not found" }` |
| DELETE | `/api/catch-records/:id` | Remove the record | `204` no body; `404` `{ "message": "Catch record not found" }` |
| GET | `/api/fishing-trips` | List all fishing trips with derived attached count | `200 FishingTripResponse[]` |
| POST | `/api/fishing-trips` | Create a fishing trip | `201` created `FishingTripResponse` (`attachedCatchRecordCount` 0); `400` validation error shape above |
| PUT | `/api/fishing-trips/:id` | Replace editable Fishing trip fields | `200` updated `FishingTripResponse` with current `attachedCatchRecordCount`; `400`; `404` `{ "message": "Fishing trip not found" }` |
| DELETE | `/api/fishing-trips/:id` | Delete trip and unassign attached catch records in one queued store write | `204` no body; `404` `{ "message": "Fishing trip not found" }` |

Notes: No `GET /api/catch-records/:id`, no `GET /api/fishing-trips/:id`, and no separate stats endpoint. `GET /api/catch-records` makes no ordering guarantee; the frontend sorts/filters and derives Catch statistics from the filtered list. After successful mutations, the frontend refetches affected resources (see frontend architecture). A failed mutation leaves the displayed list unchanged.

## Testing

- Vitest + Supertest. Tests live next to code (e.g. `apps/api/src/*.test.ts`). Cover success, invalid input (`400` shape, exact field names and messages), and not-found (`404`) cases, including multi-field-invalid cases that assert fixed error order.
- Give each test its own temporary `DATA_DIR`, remove it after the test, and call the test-only store reset helper between tests so no test reads or writes the real `data/store.json`.
- Catch record coverage remains: first-use seeding with `seed-1`…`seed-10`, UUID generation for new records, idempotent initialization, rejected-cache retry, corrupt-store `500`, duplicate identical records (both stored), `id`/unknown-field rejection (including several unknown fields and ASCII-alphabetical selection), malformed JSON with a JSON `Content-Type` (`400 Invalid JSON`), missing/non-JSON `Content-Type`, empty-body, `null`/array/non-object `400 Invalid request body`, full error-precedence chain, wrong-type messages, missing-field messages, invalid calendar dates such as `2026-02-30`, server UTC today boundary, finite-number/tolerance weight checks including `1e-2`.
- Fishing trip coverage adds: CRUD success, `attachedCatchRecordCount` correctness, Date/Fishing spot/Note validation and exact messages, `note` accepted as omitted/`null`/empty/whitespace-only for no note and stored/returned as omitted field, 404 `{ "message": "Fishing trip not found" }`, duplicate trips allowed, and delete-trip unassigns attached catch records in one queued store write without deleting them.
- Catch record assignment coverage adds: create/update with omitted `fishingTripId`, `null` `fishingTripId`, valid assignment, reassign, unassign, and invalid/nonexistent `fishingTripId` -> `400 { "field": "fishingTripId", "message": "Fishing trip must reference an existing fishing trip" }`.
- Store compatibility coverage adds: old store without `fishingTrips` and without `fishingTripId` on catch records remains readable/usable, normalizes safely, never deletes existing data, and persists normalized shape on later write.
- End-to-end coverage is defined in `docs/architecture/README.md`: extend the existing single isolated sequential Playwright scenario with Fishing trip steps while preserving all current assertions and isolation behavior. E2E uses a separate temporary `DATA_DIR`, never the real `data/store.json`, and removes it before and after each run.