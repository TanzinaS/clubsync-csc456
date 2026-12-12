# Campus Groups · CCNY

A responsive campus directory built with HTML, CSS, JavaScript modules, and Vite. The visual references are preserved in `src/mocks/`.

## Run locally

Requires Node.js 22.12+ and npm (Vitest needs an even-numbered release: 22.12+, 24, or 26+). From the repository root:

```bash
cd frontend
npm install
npm run dev
```

Open the printed local URL, normally **http://127.0.0.1:5173**. A running backend API is required to load club and event data. No environment variables are required when using the default local backend URL. To choose another port, run `npm run dev -- --port 5174`.

## Pages and behavior

| Route | Page |
|---|---|
| `#/` | Watercolor campus landing page; category links open filtered events |
| `#/events` | Timeline with combined search, category, and club filters |
| `#/clubs` | Searchable club directory with category filtering and links to club events |
| `#/calendar` | Weekly calendar on desktop and a day-grouped agenda on mobile |
| `#/signin` | Sign-in form and Google sign-in preview |
| `#/signup` | Sign-up form preview |

Filters are reflected in the URL, so filtered views can be bookmarked or shared. Event titles and calendar blocks open an accessible detail dialog. “Add to my calendar” downloads an `.ics` file that can be imported into a calendar application. Escape closes the dialog.

Authentication is **not connected**. Forms validate their inputs and explain this limitation on submission; they do not send or store credentials. Google sign-in also shows an explanatory message. Connect these screens to the eventual authentication service before using real accounts.

## Data

`src/services/data.js` loads club and event data from the Flask backend API. There are no duplicate event records in UI code. Edit the JSON files in `data/` and restart the backend to update the sample schedule.

The sample data contains 14 clubs and 22 fictional events across November 10–December 21, 2026. Category aliases map the original club interests to the nine design categories.

The calendar opens on the current week and displays the real current time in `America/New_York`. “Today” returns to the current week. Weeks without events show an empty state with a “Go to next event” button when an upcoming event exists. Past events remain accessible through calendar navigation but are excluded from the upcoming events feed.

## API client / env setup

`src/services/api.js` provides `apiGet(path)` and bodyless `apiPost(path)`, plus `getClubs()`, `getEvents()`, `getMe()`, `getPersonalizedEvents()`, `followClub(id)`, and `unfollowClub(id)` for the V1 contract. Pages load their clubs and events from the API on startup via `loadDirectory()` in `src/services/data.js`.

To configure the client, copy `.env.example` to `.env` in `frontend/` and set `VITE_API_BASE_URL` to the backend origin (without `/api`). Empty or unset uses `http://127.0.0.1:5001`. Production builds (`npm run build`) read `.env.production`, which points at the deployed backend (`https://clubsync-csc456.onrender.com`). Restart Vite after editing `.env`; production values are embedded at build time, so changes require a rebuild/redeploy. This value is public and must not contain secrets.

Requests accept JSON, send no authentication token, and time out after 15 seconds, including reading the response body. V1 POSTs have no body and need no `Content-Type` header. Failures throw `ApiError`: `message` preserves the API's `{ "error": "..." }` text and `status` carries the HTTP status, or `null` for network failures/timeouts. Invalid JSON and non-JSON HTTP errors also produce `ApiError`. Client tests mock `fetch` and require no running backend.

## Checks and production build

From `frontend/`:

```bash
npm test
npm run coverage
npm run build
npm run preview
```

Tests run with Vitest and cover data relationships, combined filters, New York date/time handling, weekly boundaries, HTML escaping, and calendar export. `npm run coverage` runs the same tests and prints a V8 coverage report for every file under `src/`. The production bundle is generated in `dist/`; preview normally runs at **http://127.0.0.1:4173**. Hash routes work on static hosting without server rewrite rules.

## Source layout

| Path | Purpose |
|---|---|
| `src/main.js` | Navigation, event handlers, modal lifecycle |
| `src/pages/` | Home, events, clubs, calendar, and authentication views |
| `src/components/ui.js` | Shared icons, event cards, timeline, and detail dialog |
| `src/services/` | JSON loading, filtering, dates, and calendar export |
| `src/styles/main.css` | Design tokens, layouts, responsive rules, and focus states |
| `src/assets/campus-watercolor.png` | Generated clean hero artwork based on the supplied landing mock |
| `src/mocks/` | Original reference screenshots, unchanged |
| `tests/` | Vitest unit tests; no browser required |

DM Sans is loaded from Google Fonts with system sans-serif fallbacks. Event data is loaded from the backend API, while hero artwork is bundled locally.
