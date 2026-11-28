# Data model

This document describes the data model for Angler Journal. Domain terms come from `docs/glossary.md`.

## Entities

### Catch record

| Field (glossary / API/UI naming context) | Type | Required | Notes |
| --- | --- | --- | --- |
| Catch record ID | string | Yes | Assigned by the API: seed records get `seed-1` through `seed-10` in seed-array order; new records use `crypto.randomUUID()`. Stable for the lifetime of the record; unchanged by edits. |
| Date (`caughtAt`) | string, exact `YYYY-MM-DD` | Yes | Parse numeric year/month/day, construct with `Date.UTC`, require the resulting UTC year/month/day to match the inputs (so `2026-02-30` is invalid); only then reject dates after the server's current UTC calendar date. |
| Angler (`anglerName`) | string | Yes | 1–100 characters after trimming; must contain at least one non-space character after trimming. |
| Fish category (`fishCategory`) | string union `'predatory' \| 'non-predatory'` (not a TypeScript `enum`) | Yes | Must be one of these two values. |
| Fish species (`fishSpecies`) | string | Yes | 1–100 characters after trimming; must contain at least one non-space character after trimming; must belong to the selected Fish category (exhaustive allowed sets come only from `docs/requirements.md` §6; `docs/glossary.md` is terminology/examples only). |
| Fish count (`fishCount`) | integer | Yes | >= 1. |
| Total weight (`totalWeightKg`) | number (kilograms) | Yes | Finite number > 0; “at most two decimal places” means the numeric value is within a small floating-point tolerance of a whole number of hundredths. Exponential JSON notation is accepted by numeric value, so `1e-2` is valid `0.01`. |
| Fishing trip (`fishingTripId`) | string reference, or absent | No | Optional seventh Catch record input field after `totalWeightKg`. On `POST`/`PUT`, omitted or `null` means unassigned / "No trip". When unassigned, `fishingTripId` is omitted from stored Catch records and API responses. If present and non-null, it must be a string referencing an existing Fishing trip ID. |

Angler and Fish species are trimmed once before validation; `POST` and `PUT` store and return the normalized values.

Only the Catch record ID is unique. Catch records with identical editable values are allowed and stored as separate records (requirements Story 2).

Seed examples live in `data/seed.json` (no IDs in the seed file; IDs `seed-1`…`seed-10` are assigned on initialization in array order). Existing seed Catch records remain unassigned and `data/seed.json` remains unchanged.

### Fishing trip

| Field (glossary / API/UI naming context) | Type | Required | Notes |
| --- | --- | --- | --- |
| Fishing trip ID (`id`) | string | Yes | Assigned by the API when created (`crypto.randomUUID()`). Stable for the lifetime of the trip; unchanged by edits. Never shown in the UI. |
| Date (`date`) | string, exact `YYYY-MM-DD` | Yes | Same Date rule as Catch record Date: parse numeric year/month/day, construct with `Date.UTC`, require the resulting UTC year/month/day to match inputs; only then reject dates after the server's current UTC calendar date. |
| Fishing spot (`fishingSpot`) | string | Yes | 1–100 characters after trimming; must contain at least one non-space character after trimming. |
| Note (`note`) | string, or absent | No | On `POST`/`PUT`, `note` may be omitted, `null`, an empty string, or a whitespace-only string to mean no note. Trimmed before storage; maximum 500 characters after trimming. If no note, store and return no note as an omitted field. |

Duplicate Fishing trips are allowed (no uniqueness rule on Date/Fishing spot/Note).

### Derived: Attached catch record count (not stored)

- `attachedCatchRecordCount`: integer count of Catch records currently assigned to the Fishing trip (`fishingTripId === trip.id`); `0` when none. Returned by Fishing trip API responses; not persisted in `store.json`.

### Derived: Catch statistics (not stored)

Computed from catch records in view after sorting all loaded records by `caughtAt` descending with `id` ascending for ties and then applying the active Fish category filter (with All selected, all records are in view; otherwise only records matching the selected category):

- Total fish count: sum of `fishCount` (integer). `0` when none.
- Total weight: convert each allowed `totalWeightKg` (at most two decimal places) to integer hundredths before summing; sum those integers; calculate half-up to one decimal from that integer sum; display as `X.Y kg` (e.g. `43.0 kg`). `0.0 kg` when none. Do not sum binary floats or rely on locale-dependent formatting.

## Relations

- A Catch record may reference zero or one Fishing trip via optional `fishingTripId`.
- A Fishing trip may have zero or more attached Catch records.
- Deleting a Fishing trip does **not** delete Catch records. In the same queued store write, the Fishing trip is removed and every attached Catch record becomes unassigned by omitting `fishingTripId`.

## Storage representation (summary)

- Persisted as JSON in `store.json`, owned by the API (see `docs/architecture/decisions.md`). Conceptual normalized shape: `{ "catchRecords": CatchRecord[]; "fishingTrips": FishingTrip[] }`.
- `data/seed.json` is immutable, contains no IDs, and is resolved relative to `import.meta.url`; IDs are assigned when the store is initialized from it. Seed initialization creates `fishingTrips: []`; existing seed Catch records remain unassigned.
- **Store compatibility/normalization:** Existing local stores must stay usable. Missing `fishingTrips` normalizes to an empty list. Missing `fishingTripId` on a Catch record means unassigned. Never delete existing data. Persist the normalized new shape on a later write.
- `DATA_DIR`, when set, is the directory for the writable `store.json`; otherwise the repository `data/` directory is used. Backend tests use a separate temporary `DATA_DIR` per test, remove it after the test, and call the store module's test-only reset helper between tests; they never read or write the real `data/store.json`.
- `ensureStoreInitialized` is lazy, idempotent, and uses a cached promise before every catch-record/fishing-trip route, including when the Express app is imported by Supertest. If the cached promise rejects, the cache is cleared so a later Retry request can initialize again.
- A valid normalized store is an object with a `catchRecords` array and a `fishingTrips` array. Every Catch record has a unique non-empty `id`, valid values for all required editable fields, and if `fishingTripId` is present it must be a string referencing an existing Fishing trip ID in the same store. Every Fishing trip has a unique non-empty `id` and valid `date`/`fishingSpot`/optional `note` values. Invalid or corrupt stored data, including a Catch record referencing a missing Fishing trip, makes API requests return `500 { "message": "Internal server error" }` with no stack trace.
- Writes use a single in-process promise queue, a temporary sibling file, then rename to `store.json`. Deleting a Fishing trip and unassigning all attached Catch records must happen in one queued store write.
- For API responses, use camelCase keys consistent with glossary/code mapping (`caughtAt`, `anglerName`, `fishCategory`, `fishSpecies`, `fishCount`, `totalWeightKg`, `id`, `fishingTripId`, `date`, `fishingSpot`, `note`, `attachedCatchRecordCount`). Omit `fishingTripId` when a Catch record is unassigned; omit `note` when a Fishing trip has no note.