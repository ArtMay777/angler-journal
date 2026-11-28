# Frontend (apps/web)

## Responsibilities

- React UI for Angler Journal: view/add/edit/delete Catch records and Fishing trips; assign/reassign/unassign Catch records to Fishing trips; filter Catch records by Fish category; show Catch statistics and attached Catch record counts; handle loading/error/empty states per `docs/requirements.md`.
- Calls the backend only via relative `/api/...` URLs (proxied in dev; same origin in prod).

## Structure

- Use `src/components/`, `src/api.ts`, `src/types.ts`, and `src/utils/` only when a reusable helper is needed. `src/api.ts` is the agreed API helper location. No router, state libraries, UI kits, or new dependencies.
- `src/main.tsx` renders `src/App.tsx`; Tailwind via `src/index.css`. Keep files readable; extract components into `src/components/` as needed.
- API helpers live in `src/api.ts` with explicit TypeScript types for requests/responses.

## UI rules

- Function components and hooks, TypeScript strict. Keep one page; no router.
- **Layout:** Put the Fishing trips section above Catch records. Each section may have its own form/list and loading/error/empty states.
- **Data pipeline:** sort all loaded Catch records by `caughtAt` descending, with `id` ascending for ties; apply the active Fish category filter; derive both the displayed Catch records list and Catch statistics from that filtered list. Sort Fishing trips by `date` descending, with `id` ascending for ties. API does not promise order.
- **Catch record form:** one controlled form (`useState`) in Add mode or Edit mode. Selecting Edit pre-fills Date, Angler, Fish category, Fish species, Fish count, Total weight, Fishing trip. Catch record ID is never shown/editable. Delete uses `window.confirm("Delete this catch record?")`; only confirmed deletion calls `DELETE`. Delete uses in-progress `deletingId`; while in flight, only that record's Delete button is disabled and shows `Deleting...`; clear in `finally`. If the deleted record is being edited, reset to empty Add mode; deleting another record preserves the current edit form.
- **Fishing trip form:** one controlled form in Add mode or Edit mode. Selecting Edit pre-fills Date, Fishing spot, Note. Fishing trip ID is never shown/editable. Delete uses `window.confirm("Delete this fishing trip? Attached catch records will become unassigned.")`; only confirmed deletion calls `DELETE`. On confirm, only trip is deleted and attached catch records become unassigned. While trip delete is in flight, disable only that trip's Delete button and show `Deleting...`.
- **Forms behavior:** `noValidate` / no submission-blocking native `required` validation. While submitting, disable submit and show `Submitting...`; show `Add catch record` / `Save changes` for Catch records and `Add fishing trip` / `Save changes` for Fishing trips. Show `Cancel` in Edit mode; Cancel returns that form to empty Add mode without changing data. After successful Add/Edit, return that form to empty Add mode.
- **Catch records table:** always a `<table>`. Empty states in full-width row (`<td colSpan=...>`): `No catch records yet` when no Fish category filter is active and loaded list is empty; `No records in this fish category` when active filter has no matches. Columns in order: Date, Angler, Fish category, Fish species, Fish count, Total weight, Fishing trip, Actions. Fishing trip column is before Actions; show `No trip` when unassigned, otherwise `<Fishing spot> — <Date>`. Visible action labels `Edit`/`Delete`; each row has `data-testid="catch-record-<id>"` for tests only. Accessible names: `Edit <fishSpecies> caught on <caughtAt>, record <n>` and `Delete <fishSpecies> caught on <caughtAt>, record <n>`, where `<n>` is 1-based in currently displayed (sorted/filtered) Catch records list.
- **Fishing trips table:** always a `<table>`. Empty state `No fishing trips yet` in full-width row. Columns in order: Date, Fishing spot, Note, Attached catch record count, Actions. No Fishing trip ID shown. Show Note as empty value when no note. Visible action labels `Edit`/`Delete`. Each row has test-only `data-testid="fishing-trip-<id>"`. Accessible names are `Edit fishing trip <Fishing spot> on <Date>, trip <n>` and `Delete fishing trip <Fishing spot> on <Date>, trip <n>`, where `<n>` is the 1-based ordinal position in the currently displayed Fishing trips list.
- **Selectors:** Catch record Fish category filter is a `<select>` with All, Predatory, Non-predatory; All default after reload, no persistence. Catch record form Fishing trip selector is a `<select>` labeled `Fishing trip`; default `No trip`; options include `No trip` and available fishing trips displayed as `Fishing spot — Date`. Allow duplicate Fishing trips in selector without extra duplicate rules.
- **Display:** Date shown exactly as `YYYY-MM-DD`. Fish category shown as `Predatory` or `Non-predatory`. Total weight shown with one decimal place and ` kg` in Catch records and Catch statistics (same helper). Catch statistics appear above Catch records list, labeled `Total fish count` and `Total weight`.
- **Date pickers:** render Date fields as native calendar pickers (`<input type="date">`) synchronized with ISO `YYYY-MM-DD` form state. Backend validation remains authoritative; show inline API field errors verbatim.
- **Accessibility/terms:** semantic HTML (labels, button names, table headers/structure, live/error announcements where appropriate). Tailwind utility classes. Use domain terms from `docs/glossary.md` in UI text.

## Exact UI messages

Use these strings verbatim; do not invent alternatives.

| Situation | Message |
| --- | --- |
| Loading catch records | `Loading catch records...` |
| Catch records load failure | `Could not load catch records` with a `Retry` button |
| No catch records and no active filter | `No catch records yet` |
| No catch records matching active category filter | `No records in this fish category` |
| Catch record delete confirmation | `Delete this catch record?` |
| Catch record `404` form message | `Catch record not found` |
| Catch record create/update network or `500` failure | `Could not save catch record. Please try again.` |
| Catch record delete network or `500` failure | `Could not delete catch record. Please try again.` |
| Loading fishing trips | `Loading fishing trips...` |
| Fishing trips load failure | `Could not load fishing trips` with a `Retry` button |
| No fishing trips | `No fishing trips yet` |
| Fishing trip delete confirmation | `Delete this fishing trip? Attached catch records will become unassigned.` |
| Fishing trip `404` form message | `Fishing trip not found` |
| Fishing trip create/update network or `500` failure | `Could not save fishing trip. Please try again.` |
| Fishing trip delete network or `500` failure | `Could not delete fishing trip. Please try again.` |
| `400` validation failure | API `message` verbatim — inline for field errors, form-level for `body` |

## API integration

- Call the backend only from `src/api.ts` using relative URLs (`fetch('/api/...')`).
- Backend is source of truth for validation. Display API `400` field errors verbatim inline for exact field names (`caughtAt`, `anglerName`, `fishCategory`, `fishSpecies`, `fishCount`, `totalWeightKg`, `fishingTripId`, `date`, `fishingSpot`, `note`); `field: "body"` is shown verbatim as a form-level message.
- **Load flow:** load Catch records and Fishing trips in parallel on initial load/retry (`GET /api/catch-records`, `GET /api/fishing-trips`). Follow data pipeline rules (sort/filter/derive Catch statistics from filtered Catch records; derive attached counts from Fishing trip responses or consistent refetched data).
- **No optimistic updates.** Keep displayed data unchanged until mutation succeeds.
- **Post-mutation refetch:** After any successful Catch record or Fishing trip mutation, refetch both Catch records and Fishing trips so lists, assignments, and attached counts remain consistent.
- **Mutation failure UI:** `400` shows API message inline for its field; `404` shows `Catch record not found` or `Fishing trip not found` as form-level message for the relevant form; create/update/delete network or `500` failures show the exact save/delete messages above. If a mutation succeeds but required follow-up refetch fails, show the relevant load-failure message with Retry, keep last rendered lists/statistics visible where possible, and never automatically repeat the successful mutation.
- **Reuse:** one helper in `src/utils/` calculates Catch statistics and formats total weight. Convert each allowed weight to integer hundredths before summing; calculate half-up to one decimal from that integer sum, then format as `X.Y kg`. Both Catch statistics `Total weight` and Catch records Total weight column use this same helper. Do not duplicate logic across components.

## Testing

- Vitest + React Testing Library. Tests next to components (`*.test.tsx`). Query by role/label/text. Mock `fetch` with `vi.stubGlobal`. Test loading, success, and error paths for API-backed behavior.
- Preserve existing Catch records coverage: sorting tie-break, exact UI messages, edit prefill, delete confirm/cancel, submission reaching API despite empty fields, inline `400` messages verbatim, form-level `404`/`500`/network errors, unchanged list on failed mutation, refetch after success, refetch failure after successful mutation (message + Retry, last rendered data retained, no repeated mutation), integer-hundredth half-up formatting, filter dropdown/default, Catch records columns including Fishing trip and Actions, row action labels/ordinal accessible names/test ids, Add/Save/Cancel labels, exact `YYYY-MM-DD` and `Predatory`/`Non-predatory` display, duplicate records, Catch statistics placement/labels, Add/Edit/Cancel transitions, and delete form-state rules.
- Add Fishing trips coverage: trips loading/empty/error/retry, create/edit/delete flows, exact delete confirmation text, trip ID never shown, note empty display when absent, note submitted as omitted/`null`/empty/whitespace-only treated as no note, duplicate trips allowed, attached catch record count display/updates, delete-trip unassigns attached catch records in UI after refetch, exact row test ids `data-testid="fishing-trip-<id>"`, and accessible names `Edit fishing trip <Fishing spot> on <Date>, trip <n>` / `Delete fishing trip <Fishing spot> on <Date>, trip <n>`.
- Add assignment coverage: Catch record form Fishing trip selector default/options/labels (`No trip`, `Fishing spot — Date`), assign/reassign/unassign, prefill selected trip, `fishingTripId` 400 inline error, and Catch records Fishing trip column display.
- The end-to-end scenario (Playwright, temporary `DATA_DIR`) is defined in `docs/architecture/README.md`: extend the existing single isolated sequential scenario with Fishing trip steps while preserving all current assertions and isolation behavior.