# Data model

This document describes the data model for Angler Journal. Domain terms come from `docs/glossary.md`.

## Entities

### Fishing session

| Field (glossary / API naming) | Type | Required | Notes |
| --- | --- | --- | --- |
| Fishing session ID (`id`) | string | Yes | Assigned by the API when a Fishing session is created, including for sessions initialized from seed data. New sessions use `crypto.randomUUID()`. Seed sessions use deterministic readable IDs (for example `seed-session-1`). Stable for the lifetime of the session; unchanged by edits. Never shown in the UI. |
| Your name (`anglerName`) | string | Yes | 1–100 characters after trimming; must contain at least one non-space character. Entered once for the whole Fishing session. |
| Date (`date`) | string, exact `YYYY-MM-DD` | Yes | Parse numeric year/month/day, construct with `Date.UTC`, require the resulting UTC year/month/day to match the inputs (so `2026-02-30` is invalid); only then reject dates after the server's current UTC calendar date. API/store keep ISO `YYYY-MM-DD`. Frontend form uses a custom controlled `DateInput` with visible `DD.MM.YY` text (`inputMode="numeric"`, placeholder `DD.MM.YY`, auto-dot insertion after day/month, manual dots tolerated, `00`–`99` => `2000`–`2099`) plus adjacent `Open calendar` popover; frontend converts complete valid visible Date to ISO before request, while incomplete/invalid entered values may still reach backend validation as the source of truth. Existing ISO values/display dates are converted to `DD.MM.YY` by direct string-part parsing/slicing, never `Date`/timezone conversion. |
| Water body type (`waterBodyType`) | string union `'pond' \| 'river' \| 'lake'` | Yes | Must be one of these three values. Stored as stable lowercase English values; UI shows labels `Pond`, `River`, `Lake`. |
| Water body name (`waterBodyName`) | string | Yes | 1–100 characters after trimming; must contain at least one non-space character. |
| Caught-fish rows (`caughtFish`) | `CaughtFishRow[]` | Yes | Must contain at least one caught-fish row. A Fishing session cannot be saved with zero caught-fish rows. |

`anglerName` and `waterBodyName` are trimmed once before validation; `POST` and `PUT` store and return the normalized values.

Duplicate Fishing sessions with identical editable values are allowed and stored as separate sessions.

### Caught-fish row

| Field (glossary / API naming) | Type | Required | Notes |
| --- | --- | --- | --- |
| Caught-fish row ID (`id`) | string | Yes | Assigned by the API when a caught-fish row is created, including for rows initialized from seed data. New rows use `crypto.randomUUID()`. Seed rows use deterministic readable IDs (for example `seed-session-1-fish-1`). IDs are globally unique across the entire store, not only within one Fishing session. Stable for the lifetime of the row while it exists. On full-session `PUT`, an existing row sent with its valid `id` keeps that `id` after editing or reordering; a row without `id` is treated as a new row and receives a new UUID; an omitted stored row is removed. Never shown or editable in the UI. |
| Fish category (`fishCategory`) | string union `'predatory' \| 'non-predatory'` | Yes | Must be one of these two values. |
| Fish species (`fishSpecies`) | string | Yes | 1–100 characters after trimming; must contain at least one non-space character. Must belong to the selected Fish category. Exhaustive allowed sets come only from `docs/requirements.md` §6: `predatory` — pike, perch, zander; `non-predatory` — crucian carp, carp, bream, silver carp. |
| Fish count (`fishCount`) | integer | Yes | >= 1. |
| Total weight (`totalWeightKg`) | number (kilograms) | Yes | Finite number > 0; "at most two decimal places" means the numeric value is within a small floating-point tolerance of a whole number of hundredths. Exponential JSON notation is accepted by numeric value, so `1e-2` is valid `0.01`. Frontend form input may accept `.` or `,` as decimal separator; frontend normalizes comma to dot and sends numeric `totalWeightKg`; API/store contract remains numeric. |

`fishSpecies` is trimmed once before validation; `POST` and `PUT` store and return the normalized value.

### Derived: Catch statistics (not stored)

Computed from caught-fish rows in view across all Fishing sessions:

- Sort loaded Fishing sessions by `date` descending; when dates are equal, sort by Fishing session `id` ascending.
- Apply the active Fish category filter (option B): when a filter is active, include only matching caught-fish rows inside sessions; show a session only if it contains at least one matching row. When All is selected, all rows in all sessions are in view.
- **Total fish count:** sum of `fishCount` over caught-fish rows in view (integer). `0` when none.
- **Total weight:** convert each allowed `totalWeightKg` to integer hundredths before summing; sum those integers; calculate half-up to one decimal from that integer sum; display as `X.Y kg` (for example `43.0 kg`). `0.0 kg` when none. Do not sum binary floats or rely on locale-dependent formatting.

## Relations

- A Fishing session contains one or more caught-fish rows (`caughtFish`).
- Caught-fish rows belong to exactly one Fishing session. A full-session `PUT` replaces the session's row composition: existing rows sent with valid IDs keep those IDs after editing/reordering, rows without IDs are new rows, and omitted stored rows are removed.
- Deleting a Fishing session deletes the session and all its caught-fish rows.

## Storage representation

- Persisted as JSON in `store.json`, owned by the API (see `docs/architecture/decisions.md`). Canonical normalized shape: `{ "fishingSessions": FishingSession[] }`. Do not keep `catchRecords` or `fishingTrips` in the canonical model.
- `data/seed.json` is immutable and resolved relative to `import.meta.url`. It contains Fishing sessions without IDs; seed initialization assigns deterministic readable IDs in seed order (for example `seed-session-1`, `seed-session-1-fish-1`).
- `DATA_DIR`, when set, is the directory for writable `store.json`; otherwise the repository `data/` directory is used. Backend tests use a separate temporary `DATA_DIR` per test, remove it after the test, and call the store module's test-only reset helper between tests; they never read or write the real `data/store.json`.
- `ensureStoreInitialized` is lazy, idempotent, and uses a cached promise before every fishing-session route, including when the Express app is imported by Supertest. If the cached promise rejects, the cache is cleared so a later Retry request can initialize again.
- **Legacy store migration (D2):** On detecting the old local `{ "catchRecords", "fishingTrips" }` store shape, first try to move `store.json` aside as `store.legacy.json`. If `store.legacy.json` already exists, never overwrite it; use the first free numbered backup name: `store.legacy.1.json`, then `store.legacy.2.json`, and so on. After a successful backup, initialize a new store from the new `data/seed.json`. Do not silently invent water body data.
- **Valid new-shaped store:** an object with a `fishingSessions` array. Every Fishing session has a unique non-empty `id`, valid `anglerName`/`date`/`waterBodyType`/`waterBodyName`, and a `caughtFish` array with at least one valid caught-fish row. Every caught-fish row has a unique non-empty `id` that is globally unique across the entire store, and valid `fishCategory`/`fishSpecies`/`fishCount`/`totalWeightKg`. Invalid or corrupt new-shaped stored data, including duplicate caught-fish row IDs anywhere in the store, makes API requests return `500 { "message": "Internal server error" }` with no stack trace.
- Writes use a single in-process promise queue, a temporary sibling file, then rename to `store.json`. Readers never observe a partial file.
- For API responses, use camelCase keys aligned with glossary/code mapping: `id`, `anglerName`, `date`, `waterBodyType`, `waterBodyName`, `caughtFish`, `fishCategory`, `fishSpecies`, `fishCount`, `totalWeightKg`.
