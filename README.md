# Angler Journal

A full-stack web app for recording fishing sessions and reviewing caught-fish rows, fish-category statistics, and shared outing details in one Fishing journal flow.

## Live demo

[https://angler-journal-artmay777.onrender.com](https://angler-journal-artmay777.onrender.com)

## Screenshot

![Angler Journal screenshot](docs/screenshot.png)

*Screenshot placeholder — the image will be added at `docs/screenshot.png`.*

## Features

- Create, edit, and delete fishing sessions with a confirmation step for deletion.
- Add several fish rows to one session, each with fish category, species, count, and total weight.
- Filter fish rows by category across all sessions.
- View catch statistics for the sessions and fish rows currently in view.
- Enter dates with a custom `DD.MM.YY` input and calendar control.
- Backend validation with inline errors, loading and empty states, and a responsive UI.

## Tech stack

React, TypeScript, Vite, Tailwind CSS, Node.js, Express, Vitest, React Testing Library, Supertest, Playwright.

## Run locally

Requires Node.js 22.18 or newer. Run these commands from the repository root.

```bash
npm install
npm run dev
npm run test
npm run verify
npm run test:e2e
```

## How it was built

Angler Journal was built with an AI-first workflow in [OpenCode](https://opencode.ai): requirements → plan → implement → verify. Specialized analyst, architect, frontend, backend, and reviewer agents helped shape the product, record technical decisions, implement the app, and check the result. The project sources of truth are [docs/requirements.md](docs/requirements.md), [docs/architecture/](docs/architecture/), and [AGENTS.md](AGENTS.md).

## Demo data note

The public demo runs on Render Free, so saved demo data may reset after inactivity or a redeploy.
