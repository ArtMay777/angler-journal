# Fishing Trips and Spots

> **Status:** superseded — replaced by the Fishing journal / Fishing session model in `docs/requirements.md` and `docs/glossary.md`. Do not implement this old model.

## Overview

The previous direction described separate Fishing trips and Catch record assignment. The current product direction uses one **Fishing journal** flow where a **Fishing session** contains shared session fields and one or more **caught-fish rows**. There is no Note, no No trip concept, and no unassigned-catch flow.

## Current source of truth

- Requirements: `docs/requirements.md`
- Domain terms: `docs/glossary.md`
- Seed data: `data/seed.json`
