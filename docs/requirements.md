# Product Requirements

> > **Status:** MVP — Fishing journal redesign requirements ready

This file describes **what** your application must do. AI agents read it before planning or implementing anything (it is loaded automatically through `opencode.jsonc`), so clear requirements lead to better code. Write it in English.

Keep **how** it is built (technical decisions) in `docs/architecture/` (see `docs/architecture/README.md` and `docs/architecture/decisions.md`).

## How to write good requirements

- **Define a small but complete MVP** (minimum viable product): the smallest version of your idea that a real user could use from start to finish. Example size: 3–6 user stories.
- **Be specific and observable.** "The user sees an error message when the title is empty" is testable; "the form is user-friendly" is not.
- **Write down what is out of scope.** It stops you (and the AI) from building extra features.
- **Update this file when you change your mind**, before asking an agent to implement the change.
- Ask an AI agent to help you write and critique this file, but make the final decisions yourself.

---

## 1. Product overview

Angler Journal is a web application for recording fishing sessions in one Fishing journal flow. It helps amateur anglers save a Fishing session with shared session details and one or more caught-fish rows, review their sessions, filter caught-fish rows by Fish category, and review total fish count and total weight.

## 2. Users

Amateur anglers who want to record and review their fishing sessions and catches.

## 3. User stories

1. As an amateur angler, I want to view all Fishing sessions so that I can review my fishing history.
2. As an amateur angler, I want to create a Fishing session with Your name, Date, Water body type, Water body name, and at least one caught-fish row so that I can save one outing without repeating shared details.
3. As an amateur angler, I want to add another caught-fish row while creating or editing a Fishing session so that I can record multiple kinds of fish from the same outing.
4. As an amateur angler, I want to edit or delete a Fishing session so that I can correct mistakes or remove an outing.
5. As an amateur angler, I want to filter by Fish category so that I can focus on predatory or non-predatory fish across all Fishing sessions.
6. As an amateur angler, I want to view Catch statistics so that I can see my total fish count and total weight for caught-fish rows in view.

## 4. Scope

### In scope

- One Fishing journal flow (not separate Fishing trips and Catch records workflows).
- Create, view, edit, and delete whole Fishing sessions.
- Shared Fishing session fields entered once: Your name, Date, Water body type, Water body name.
- One or more caught-fish rows per Fishing session; each row contains Fish category, Fish species, Fish count, and Total weight.
- “Add another fish” action to add a caught-fish row without re-entering shared session fields.
- Remove a caught-fish row while creating or editing a Fishing session using a `Remove fish` button on each caught-fish row when more than one row exists; when exactly one caught-fish row remains, hide removal controls. A Fishing session must always contain at least one caught-fish row.
- Fish category filter across caught-fish rows in all Fishing sessions.
- Catch statistics across caught-fish rows in all Fishing sessions currently in view.
- With an active Fish category filter, show only caught-fish rows matching that category inside each shown Fishing session; show a Fishing session only if it contains at least one matching row; Catch statistics include only matching rows.
- Deleting a Fishing session requires clear confirmation and deletes all caught-fish rows inside it.

### Out of scope

- User accounts, registration, and authentication.
- Catch photos.
- Weather forecasts or external weather APIs.
- Automatic fishing predictions or recommendations.
- Sharing records between users or a mobile application.
- A separate Fishing session details page.
- Note field on Fishing sessions.
- “No trip”, unassigned catches, or assigning catches between sessions.
- Water body types other than Pond, River, and Lake.

## 5. Acceptance criteria

### Story 1 — View all Fishing sessions

- Given Fishing sessions are loading, when the angler opens Angler Journal, then a brief loading message is shown while the data is fetched.
- Given the Fishing sessions from `data/seed.json` are loaded and no Fish category filter is active, when the angler opens Angler Journal, then all Fishing sessions are listed in one Fishing journal flow, ordered by Date descending; if Date is equal, ordered by Fishing session ID ascending. Fishing session IDs and caught-fish row IDs are never shown as user-facing fields.
- Given a Fishing session is shown, when the angler views its card, then Water body name is the card title and is not repeated in metadata. Below the title, one compact single-line metadata block is shown in a subtle bordered container: `Your name: <name> | Date: <DD.MM.YY> | Water body type: <Pond/River/Lake>`. The displayed Date uses `DD.MM.YY` format (for example `22.06.26`), while the API/store Date remains ISO `YYYY-MM-DD`. The metadata line must not wrap; on narrow screens it may scroll horizontally.
- Given a Fishing session contains multiple caught-fish rows, when the angler views that session, then all caught-fish rows are shown under the same shared session metadata without repeating shared field entry.
- Given loading Fishing sessions fails because the API is unreachable or the stored data is invalid, when the angler opens Angler Journal, then the message "Could not load fishing sessions" is shown with a Retry button. Selecting Retry attempts to load Fishing sessions again.
- Given no Fishing sessions exist, when the angler opens Angler Journal, then the message "No fishing sessions yet" is shown instead of a list.

### Story 2 — Create a Fishing session

- Given valid shared session values (Your name "Oleksii", Date `2026-04-12`, Water body type `Lake`, Water body name "Lake Svityaz") and one valid caught-fish row (Fish category `predatory`, Fish species "pike", Fish count 2, Total weight 3.4), when the angler submits the form, then a new Fishing session appears in the list in the defined order with those values, and Catch statistics increase by 2 fish and 3.4 kg.
- Given the angler is creating a Fishing session, when the angler enters Your name, Date, Water body type, and Water body name, then those shared session fields are entered once for the session and apply to every caught-fish row in that session. The Date field is a custom Fishing session Date input with visible format `DD.MM.YY` and placeholder `DD.MM.YY`, independent of Windows/browser locale. The angler may type digits manually; as digits are entered, dots are automatically inserted after day and month (for example `111126` becomes `11.11.26`), and typing dots manually is also tolerated. A two-digit year `00`–`99` represents `2000`–`2099`.
- Given the angler uses the Date field, when the angler opens the calendar control and selects a date, then the same Date text input is filled in `DD.MM.YY`. The angler can use either manual typing or the calendar. The Date field has an accessible Date label, the calendar control has an accessible name, and keyboard users can open/close the calendar and select a date.
- Given the angler enters an invalid or incomplete Date value, when the angler submits the form, then the frontend still sends the request so backend validation can respond; an inline error shows the existing API Date message for that field, no Fishing session is added, and the existing future-date rule remains unchanged.
- Given the angler enters Total weight as `6,5` or `6.5`, when the angler submits a valid caught-fish row, then the frontend accepts either decimal separator, normalizes the value before sending it to the API, and the API/store continue to use a numeric Total weight value.
- Given a Fishing session with identical values already exists, when the angler submits the same values again, then both Fishing sessions are listed.
- Given a required shared session field is empty, or Your name or Water body name is empty after trimming (including when it contains only spaces), when the angler submits the form, then an inline error shows the API message for that field, no Fishing session is added, and the API responds with HTTP 400 JSON `{ "field": "<field name>", "message": "<human-readable explanation>" }`.
- Given Your name or Water body name is longer than 100 characters, or Date is not a real `YYYY-MM-DD` date or is in the future (rejected using the server’s current UTC calendar date), or Water body type is not `pond`, `river`, or `lake`, when the angler submits the form, then an inline error shows the API message for that field, no Fishing session is added, and the API responds with HTTP 400 JSON `{ "field": "<field name>", "message": "<human-readable explanation>" }`.
- Given a caught-fish row required field is empty, or Fish species is empty after trimming (including when it contains only spaces), when the angler submits the form, then an inline error shows the API message for that caught-fish row field, no Fishing session is added, and the API responds with HTTP 400 JSON `{ "field": "<field name>", "message": "<human-readable explanation>" }`.
- Given Fish species "perch" with Fish category `non-predatory`, when the angler submits the form, then an inline error shows the API message for Fish species, no Fishing session is added, and the API responds with HTTP 400 JSON `{ "field": "<field name>", "message": "<human-readable explanation>" }`.
- Given Fish count 0 or a non-integer, or Total weight 0, a negative value, or more than two decimal places, when the angler submits the form, then an inline error shows the API message for that caught-fish row field, no Fishing session is added, and the API responds with HTTP 400 JSON `{ "field": "<field name>", "message": "<human-readable explanation>" }`.
- Given a Fishing session has no caught-fish rows, when the angler submits the form, then an inline error shows the API message for caught-fish rows, no Fishing session is added, and the API responds with HTTP 400 JSON `{ "field": "<field name>", "message": "<human-readable explanation>" }`.

### Story 3 — Add or remove caught-fish rows in a session

- Given the angler is creating or editing a Fishing session with at least one caught-fish row, when the angler clicks "Add another fish", then a new caught-fish row is added to that session form without clearing or re-entering Your name, Date, Water body type, or Water body name.
- Given the angler is creating or editing a Fishing session, when caught-fish rows are shown in the form, then each row is labeled `Fish 1`, `Fish 2`, and so on in sequence. The `Fish N` heading appears inside the row card (not on or through its border), and the caught-fish card border is continuous. Technical user-facing wording such as `Caught-fish row 1` is not used.
- Given a Fishing session form has more than one caught-fish row, when the angler views the rows, then each row shows a `Remove fish` button; when the angler clicks `Remove fish`, only that row is removed and the shared session fields and remaining rows are unchanged.
- Given a Fishing session form has exactly one caught-fish row, when the angler views that row, then no removal button is shown and the final remaining caught-fish row cannot be removed. A Fishing session must always contain at least one caught-fish row.
- Given the angler submits a Fishing session with zero caught-fish rows, when the API validates the request, then it responds with HTTP 400 JSON `{ "field": "<field name>", "message": "<human-readable explanation>" }` and no Fishing session is created or updated.

### Story 4 — Edit or delete a Fishing session

- Given a Fishing session, when the angler opens its edit form, then Your name, Date, Water body type, Water body name, and all caught-fish rows are prefilled with current values. An existing stored ISO Date is prefilled in the Date text input as `DD.MM.YY`. Fishing session ID and caught-fish row IDs are never shown and cannot be edited.
- Given a Fishing session, when the angler changes shared session fields and/or adds, edits, or removes caught-fish rows to valid values and saves, then that Fishing session is updated, the list and Catch statistics update immediately, and shared session fields remain shared across all caught-fish rows in that session.
- Given a Fishing session with exactly one caught-fish row, when the angler edits that row or shared session fields to valid values and saves, then the Fishing session is updated and still contains at least one caught-fish row.
- Given a Fishing session, when the angler saves invalid values, then an inline error shows the API message for the invalid field, that Fishing session remains unchanged, and the API responds with HTTP 400 JSON `{ "field": "<field name>", "message": "<human-readable explanation>" }`.
- Given a Fishing session, when the angler chooses to delete it, then a clear confirmation explains that deleting the Fishing session will delete all caught-fish rows inside it. If the angler confirms, the Fishing session and all its caught-fish rows are removed, and the list and Catch statistics update immediately.
- Given a Fishing session, when the angler chooses to delete it and cancels the confirmation, then no Fishing session or caught-fish row is removed.
- Given only one Fishing session remains, when the angler deletes it and confirms, then "No fishing sessions yet" is shown and Catch statistics show 0 fish and 0.0 kg.

### Story 5 — Filter by Fish category

- Given the Fishing sessions from `data/seed.json` are loaded and no Fish category filter is active (All is selected by default after a page reload), when the angler selects Predatory, then only Fishing sessions containing at least one predatory caught-fish row are shown, only predatory caught-fish rows are shown inside those sessions, and Catch statistics include only predatory caught-fish rows: 20 fish and 14.3 kg.
- Given the Fishing sessions from `data/seed.json` are loaded, when the angler selects Non-predatory, then only Fishing sessions containing at least one non-predatory caught-fish row are shown, only non-predatory caught-fish rows are shown inside those sessions, and Catch statistics include only non-predatory caught-fish rows: 24 fish and 28.7 kg.
- Given an active Fish category filter, when the angler selects All, then all Fishing sessions are shown, all caught-fish rows are shown, and Catch statistics include all caught-fish rows across all Fishing sessions. No filter persistence is required across page reloads (All is selected after reload).
- Given no caught-fish row matches the selected Fish category, when that filter is applied, then "No fishing sessions in this fish category" is shown and Catch statistics show 0 fish and 0.0 kg.
- Given an active Fish category filter and a Fishing session contains both matching and non-matching caught-fish rows, when the angler views that session, then the session is shown because it contains a matching row, only matching caught-fish rows are shown inside that session, and Catch statistics include only matching rows.

### Story 6 — View Catch statistics

- Given the Fishing sessions from `data/seed.json` and no Fish category filter, when the angler views Catch statistics, then total fish count is 44 and total weight is shown as 43.0 kg.
- Given an active Fish category filter, when the angler views Catch statistics, then the totals include only caught-fish rows matching that filter across all Fishing sessions in view.
- Given caught-fish rows whose Total weight sums to 3.46 kg, when the angler views Catch statistics, then total weight is shown as 3.5 kg.
- Given no Fishing sessions, or no caught-fish rows matching the active Fish category filter, when the angler views Catch statistics, then 0 fish and 0.0 kg are shown.
- Given a Fishing session is added, edited, or deleted, when the change is saved, then Catch statistics update immediately.

## 6. Data

### Fishing session

`data/seed.json` contains Fishing session examples. The 10 existing seeded caught-fish examples are preserved (same fish values where possible) and grouped into sensible Fishing sessions with representative water body data. The API assigns Fishing session IDs and caught-fish row IDs when initializing the store from seed data.

| Field | Type | Required | Validation rules |
| --- | --- | --- | --- |
| Fishing session ID | string | Yes | Assigned by the API when a Fishing session is created, including for sessions initialized from seed data; stable for the lifetime of the session and unchanged by edits. Never shown in the UI. |
| Your name | string | Yes | 1–100 characters after trimming; must contain at least one non-space character. Entered once for the whole Fishing session. |
| Date | string in `YYYY-MM-DD` format | Yes | A real calendar date, never in the future (rejected using the server’s current UTC calendar date). The API/store keep ISO `YYYY-MM-DD`. The form uses a custom Date input with visible format `DD.MM.YY`, placeholder `DD.MM.YY` independent of locale, manual digit entry with automatic dot insertion after day and month (typing dots manually tolerated), and a calendar control that fills the same input. Two-digit years `00`–`99` represent `2000`–`2099`. The frontend converts a complete valid visible Date to ISO before the request; invalid/incomplete entered Date values still reach backend validation and show the existing inline Date error. Fishing session cards display Date as `DD.MM.YY`. |
| Water body type | string: `pond`, `river`, or `lake` | Yes | Must be one of these three values. Stored as stable lowercase English values; UI shows labels `Pond`, `River`, `Lake`. |
| Water body name | string | Yes | 1–100 characters after trimming; must contain at least one non-space character. |
| Caught-fish rows | array of Caught-fish row | Yes | Must contain at least one caught-fish row. A Fishing session cannot be saved with zero caught-fish rows. |

### Caught-fish row

| Field | Type | Required | Validation rules |
| --- | --- | --- | --- |
| Caught-fish row ID | string | Yes | Assigned by the API when a caught-fish row is created, including for rows initialized from seed data; stable for the lifetime of the row and unchanged by edits. Never shown in the UI. |
| Fish category | string: `predatory` or `non-predatory` | Yes | Must be one of these two values. |
| Fish species | string | Yes | 1–100 characters after trimming; must contain at least one non-space character; must belong to the selected Fish category: `predatory` — pike, perch, zander; `non-predatory` — crucian carp, carp, bream, silver carp. |
| Fish count | integer | Yes | Greater than or equal to 1. |
| Total weight | number, kilograms | Yes | Greater than 0 with at most two decimal places. The form accepts decimal input with either `.` or `,` (for example `6.5` or `6,5`); the frontend normalizes it before sending, and the API/store continue to use a numeric value. |

### Catch statistics (derived, not stored)

| Value | Type | Derivation |
| --- | --- | --- |
| Total fish count | integer | Sum of Fish count over caught-fish rows in view across all Fishing sessions; 0 when there are none. |
| Total weight | number, kilograms | Sum of Total weight over caught-fish rows in view across all Fishing sessions, rounded to one decimal place using half-up rounding; shown as a number with one decimal place and “ kg” (for example 43.0 kg). If there are no caught-fish rows in view, shown as 0.0 kg. |

Caught-fish rows in view are all caught-fish rows across all Fishing sessions when no Fish category filter is active. When a Fish category filter is active, only caught-fish rows matching that Fish category are in view for Catch statistics and row display, and only Fishing sessions containing at least one matching caught-fish row are shown.

## 7. Open questions

- None. API shape, field names, and exact validation/error messages are defined in `docs/architecture/backend.md` and `docs/architecture/decisions.md`.
