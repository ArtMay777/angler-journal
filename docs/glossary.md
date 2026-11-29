# Glossary

> **Status:** draft

## Terms

| Term | Meaning in this app | Not to be confused with | In code |
| --- | --- | --- | --- |
| Fishing journal | The one user flow for recording and reviewing fishing sessions and their caught-fish rows. | Separate Fishing trips and Catch records workflows, which are not used. | — |
| Fishing session | One saved fishing outing. It contains shared session fields (Your name, Date, Water body type, Water body name) and one or more caught-fish rows. UI label: “Fishing session” (Риболовля). | A caught-fish row, which describes one kind of fish caught in the session. | `FishingSession` |
| Fishing session ID | The stable identifier assigned to a Fishing session by the API when it is created, including for sessions initialized from seed data. It is used internally to edit or delete one Fishing session and is never shown in the UI. | Your name, which is editable and not an identifier. | `id` |
| Your name | The name of the person who went fishing. It belongs to the whole Fishing session and is entered once. UI label: “Your name” (Ваше ім’я). Same concept as the previous Angler. | An authenticated app user; the app has no accounts. | `anglerName` |
| Date | The calendar date on which the Fishing session happened. The API/store keep ISO `YYYY-MM-DD`. The form uses a custom Date input with visible format `DD.MM.YY` and placeholder `DD.MM.YY`, independent of Windows/browser locale. The user may type digits manually; dots are automatically inserted after day and month (for example `111126` becomes `11.11.26`), and typing dots manually is also tolerated. A two-digit year `00`–`99` represents `2000`–`2099`. A calendar control fills the same input in `DD.MM.YY`; manual typing or calendar can be used. In Edit mode, an existing stored ISO Date is prefilled as `DD.MM.YY`. The frontend converts a complete valid visible Date to ISO before the request; invalid/incomplete entered Date values still reach backend validation and show the existing inline Date error. The existing future-date rule remains unchanged. The Date input has an accessible Date label, the calendar control has an accessible name, and keyboard users can open/close the calendar and select a date. Fishing session cards display Date as `DD.MM.YY` (for example `22.06.26`). | The date when the session was added to the application. | `date` |
| Water body type | The kind of water body where the Fishing session happened: Pond, River, or Lake. UI label: “Water body type” (Тип водойми). | Water body name. | `waterBodyType` |
| Pond | A Water body type value for a pond. | River, Lake. | `'pond'` |
| River | A Water body type value for a river. | Pond, Lake. | `'river'` |
| Lake | A Water body type value for a lake. | Pond, River. | `'lake'` |
| Water body name | The name of the pond, river, or lake where the Fishing session happened. UI label: “Water body name” (Назва водойми). | Water body type. | `waterBodyName` |
| Caught-fish row | One saved row inside a Fishing session describing fish caught: Fish category, Fish species, Fish count, and Total weight. UI label/context: “Caught fish” (Спіймані риби). | A Fishing session, which contains one or more caught-fish rows. | `CaughtFishRow` |
| Caught-fish row ID | The stable identifier assigned to a caught-fish row by the API when it is created or initialized from seed data. It is used internally to edit or remove a row and is never shown in the UI. | Fishing session ID. | `id` |
| Fish category | A high-level group for a fish species: predatory or non-predatory. | Fish species. | `fishCategory` |
| Predatory fish | A fish category for species that hunt other fish, such as pike, perch, and zander. | Non-predatory fish. | `'predatory'` |
| Non-predatory fish | A fish category for species that do not hunt other fish, such as crucian carp, carp, bream, and silver carp. | Predatory fish. | `'non-predatory'` |
| Fish species | The specific kind of fish in a caught-fish row, such as pike or carp. | Fish category. | `fishSpecies` |
| Fish count | The total number of fish in one caught-fish row. | Total weight. | `fishCount` |
| Total weight | The combined weight of all fish in one caught-fish row, measured in kilograms. The form accepts decimal input with either `.` or `,` (for example `6.5` or `6,5`); the frontend normalizes it before sending, and the API/store continue to use a numeric value. | Fish count. | `totalWeightKg` |
| Catch statistics | The total fish count and total weight shown for caught-fish rows currently in view across all Fishing sessions. | A caught-fish row, which holds one result. | — |
| Fish category filter | The active selection in the Fish category filter dropdown: All (default after page reload, no persistence required), Predatory, or Non-predatory. It determines which caught-fish rows are included in Catch statistics and row display, and which Fishing sessions are shown. | Fish category, which is a property of a caught-fish row rather than a selection. | — |
