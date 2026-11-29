# Frontend (apps/web)

## Responsibilities

- React UI for Angler Journal: one Fishing journal flow to view/create/edit/delete Fishing sessions with shared session fields and dynamic caught-fish rows; filter by Fish category; show Catch statistics; handle loading/error/empty states per `docs/requirements.md`.
- Calls the backend only via relative `/api/...` URLs (proxied in dev; same origin in prod).

## Structure

- Use `src/components/`, `src/api.ts`, `src/types.ts`, and `src/utils/` only when a reusable helper is needed. `src/api.ts` is the agreed API helper location. No router, state libraries, UI kits, or new dependencies.
- `src/main.tsx` renders `src/App.tsx`; Tailwind via `src/index.css`. Keep files readable; extract components into `src/components/` as needed.
- API helpers live in `src/api.ts` with explicit TypeScript types for requests/responses.

## UI rules

- Function components and hooks, TypeScript strict. Keep one page; no router. This is one user flow, not separate Fishing trips/Catch records sections.
- **Data pipeline:** load Fishing sessions from `GET /api/fishing-sessions`. Sort loaded sessions by `date` descending; when dates are equal, sort by Fishing session `id` ascending. Apply the active Fish category filter (option B): when active, show only matching caught-fish rows inside shown sessions; show a session only if it contains at least one matching row. Derive Catch statistics from caught-fish rows currently in view across all shown sessions. API does not promise order.
- **Fishing session form:** one controlled form (`useState`) in Add mode or Edit mode. Shared session fields entered once: Your name, Date, Water body type, Water body name. The Date form control is a native browser date input (`type="date"`) and works with ISO `YYYY-MM-DD` values. The form includes a dynamic caught-fish rows editor for `caughtFish` rows (Fish category, Fish species, Fish count, Total weight).
- **Total weight input normalization:** the Total weight input accepts decimal text with either `.` or `,` (for example `6.5` or `6,5`). Before creating the API payload, the frontend normalizes `,` to `.` and converts the value to a number for `totalWeightKg`. API/store remain unchanged and receive numeric `totalWeightKg`.
- **Dynamic rows:** "Add another fish" appends a caught-fish row without clearing or re-entering shared session fields. User-facing row titles are `Fish 1`, `Fish 2`, etc., in sequence. Render each title inside the row card as a normal heading element, never as a `<fieldset>`/`<legend>` that breaks the border. The row card has a continuous border. The removal button label is `Remove fish`. Hide removal controls when exactly one caught-fish row exists; show one `Remove fish` button per row only when more than one row exists. At least one caught-fish row remains mandatory. Submitting zero rows is invalid and must surface the API error.
- **Edit/delete:** Selecting Edit pre-fills shared session fields and all caught-fish rows with current values. Fishing session ID and caught-fish row IDs are never shown and cannot be edited. The frontend may keep existing caught-fish row IDs in internal state and include them as read-only `id` fields in the `PUT` payload so the backend preserves row identity across edits/reordering; rows added in the UI are sent without `id`. Delete uses `window.confirm("Delete this fishing session? All caught-fish rows inside it will be deleted.")`; only confirmed deletion calls `DELETE`. If the deleted session is being edited, reset to empty Add mode; deleting another session preserves the current edit form.
- **Forms behavior:** `noValidate` / no submission-blocking native `required` validation. While submitting, disable submit and show `Submitting...`; show `Add fishing session` / `Save changes` depending on mode. Show `Cancel` in Edit mode; Cancel returns the form to empty Add mode without changing data. After successful Add/Edit, return to empty Add mode.
- **Session display:** show sessions in one Fishing journal list/section. Water body name is the card title and is not repeated in metadata. Below the title, render one subtle bordered metadata block on exactly one non-wrapping line: `Your name: <name> | Date: <DD.MM.YY> | Water body type: <Pond/River/Lake>`. Include a visible gap after each colon and around each `|` separator. On narrow screens, the metadata block may scroll horizontally instead of wrapping. Show caught-fish rows under the shared session metadata. With filter option B active, show only matching rows inside matching sessions. Sessions may use test-only `data-testid="fishing-session-<id>"`; IDs are never visually displayed.
- **Empty/loading/error states:** loading shows `Loading fishing sessions...`. Load failure shows `Could not load fishing sessions` with a `Retry` button. When no sessions exist and no active filter, show `No fishing sessions yet`. When filter has no matches, show `No fishing sessions in this fish category`.
- **Filter:** Fish category filter is a `<select>` with All, Predatory, Non-predatory; All default after reload, no persistence.
- **Display:** API/store Date remains ISO `YYYY-MM-DD`; session cards display Date as `DD.MM.YY`. Derive the display date safely from the ISO string by parsing `YYYY`, `MM`, and `DD` parts directly (string split/slice), without `Date` object timezone conversion. Water body type shown as `Pond`, `River`, or `Lake`. Fish category shown as `Predatory` or `Non-predatory`. Total weight shown with one decimal place and ` kg` in rows and Catch statistics (same helper). Catch statistics appear above the session list and are labeled `Total fish count` and `Total weight`.
- **Accessibility/terms:** semantic HTML (labels, button names, table/list structure, live/error announcements where appropriate). Tailwind utility classes. Use domain terms from `docs/glossary.md` in UI text.

## Exact UI messages

Use these strings verbatim where applicable; do not invent alternatives.

| Situation | Message |
| --- | --- |
| Loading fishing sessions | `Loading fishing sessions...` |
| Fishing sessions load failure | `Could not load fishing sessions` with a `Retry` button |
| No fishing sessions and no active filter | `No fishing sessions yet` |
| No fishing sessions matching active category filter | `No fishing sessions in this fish category` |
| Fishing session delete confirmation | `Delete this fishing session? All caught-fish rows inside it will be deleted.` |
| Fishing session `404` form message | `Fishing session not found` |
| Fishing session create/update network or `500` failure | `Could not save fishing session. Please try again.` |
| Fishing session delete network or `500` failure | `Could not delete fishing session. Please try again.` |
| `400` validation failure | API `message` verbatim — inline for field/path errors, form-level for `body` |

## API integration

- Call the backend only from `src/api.ts` using relative URLs (`fetch('/api/...')`).
- Backend is source of truth for validation. Display API `400` field errors verbatim inline for exact field names/paths (`anglerName`, `date`, `waterBodyType`, `waterBodyName`, `caughtFish`, `caughtFish.n.fishCategory`, `caughtFish.n.fishSpecies`, `caughtFish.n.fishCount`, `caughtFish.n.totalWeightKg`); `field: "body"` is shown verbatim as a form-level message.
- **Load flow:** `GET /api/fishing-sessions` on initial load/retry. Follow data pipeline rules (sort, filter option B, derive Catch statistics from visible caught-fish rows).
- **Request payload IDs:** `POST` sends editable session fields and `caughtFish` rows without `id`. `PUT` sends editable session fields and `caughtFish` rows where existing rows include their read-only `id` and newly added rows omit `id`; the frontend never displays or makes IDs editable.
- **No optimistic updates.** Keep displayed data unchanged until mutation succeeds.
- **Post-mutation refetch:** After any successful Fishing session create/update/delete, refetch `GET /api/fishing-sessions`.
- **Mutation failure UI:** `400` shows API message inline for its field/path; `404` shows `Fishing session not found` as form-level message; create/update/delete network or `500` failures show the exact save/delete messages above. If a mutation succeeds but follow-up refetch fails, show `Could not load fishing sessions` with Retry, keep last rendered data visible where possible, and never automatically repeat the successful mutation.
- **Reuse:** one helper in `src/utils/` calculates Catch statistics and formats total weight. Convert each allowed weight to integer hundredths before summing; calculate half-up to one decimal from that integer sum, then format as `X.Y kg`. Both row Total weight and Catch statistics Total weight use this same helper. Do not duplicate logic across components.

## Testing

- Vitest + React Testing Library. Tests next to components (`*.test.tsx`). Query by role/label/text. Mock `fetch` with `vi.stubGlobal`. Test loading, success, and error paths for API-backed behavior.
- Coverage must include: loading/empty/load-failure/retry, session list display with Water body name as title, non-repeated single-line metadata (`Your name`, `DD.MM.YY` Date, `Water body type`) with visible gaps after colons and around separators, add session with one row, add another fish row without clearing shared fields, hide removal control when exactly one row exists, show `Remove fish` per row when more than one exists, edit prefill including all rows, edit saves shared fields and row changes, Total weight input accepts `,` and `.` and normalizes to numeric `totalWeightKg` in API payloads, `POST` payloads omit row IDs, `PUT` payloads include existing row IDs as read-only internal data and omit IDs for newly added rows, delete confirmation/cancel, delete removes session and updates stats, filter option B row visibility/session visibility/stats, Catch statistics formatting and updates, `noValidate` submission reaching API, inline 400 path errors verbatim (including `caughtFish.n.id` messages), 404/500/network form messages, unchanged data on failed mutation, refetch after success, refetch failure after successful mutation (message + Retry, last rendered data retained, no repeated mutation).
- The end-to-end scenario (Playwright, temporary `DATA_DIR`) is defined in `docs/architecture/README.md`: one sequential isolated Fishing journal scenario replacing the old scenario.