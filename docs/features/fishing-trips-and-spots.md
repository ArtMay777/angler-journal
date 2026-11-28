# Fishing Trips and Spots

> **Status:** in progress — requirements defined in `docs/requirements.md`; do not implement until asked.

## Overview

This feature lets an angler create a fishing trip and group multiple catch records under it. A fishing trip describes where and when the angler went fishing, while catch records describe the individual results of that trip.

## User stories

1. As an amateur angler, I want to create, view, edit, and delete fishing trips so that I can organize my outings.
2. As an amateur angler, I want to assign a catch record to a fishing trip or leave it unassigned so that I can group catches by outing.
3. As an amateur angler, I want to view attached catch record count for a fishing trip so that I can compare outings at a glance.

## Acceptance criteria

See `docs/requirements.md` Stories 6–8 for the authoritative acceptance criteria, including error/empty cases and data rules.

## Expected impact

- **Data:** add a Fishing trip entity and an optional Fishing trip assignment on Catch record. `data/seed.json` remains unchanged; existing seed catch records remain unassigned.
- **API:** add endpoints for fishing trips and update catch record requests/responses to support an optional trip assignment.
- **UI:** add a Fishing trips list and form, and a Fishing trip selector in the Catch record form; show assigned trip in Catch records list. No separate fishing trip details page.
