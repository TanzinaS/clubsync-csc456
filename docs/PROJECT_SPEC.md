# ClubSync Project Specification

**Status:** Draft for team review. **Proposed items are not approved.** The V1 scope was confirmed by the PM on November 5, 2026. See V1 Scope in [API_CONTRACT.md](API_CONTRACT.md#v1-scope--confirmed-pm-decisions-november-5-2026). Where this spec differs from it, the V1 scope wins.

**Based on:** `main` at `5531d16`, open PRs, and issues, as of 2026-11-05.

**Companion doc:** [API_CONTRACT.md](API_CONTRACT.md) is the draft of the data shapes and endpoints this spec refers to. Yazmyrat, the data owner, approved the format in his review of PR #63. Baking Club (club 3) keeps its existing `Culinary arts` category.

**Where things stand:** the frontend works well but only on bundled sample files. The backend exists and gained event details and club filtering in #59, but it still serves different, smaller data. The two have never been connected. Most of the remaining work depends on connecting them, and that starts with agreeing on the contract.

### How to read this document

| Tag | Meaning |
|---|---|
| `[On main]` | Implemented on `main` today |
| `[In PR]` | In an open pull request, not on `main` |
| `[Proposed]` | A suggestion that the team has not approved |
| `[Undecided]` | No decision or proposal is settled |
| `[V1]` | Required for V1 by the confirmed V1 scope. Not necessarily built yet. |
| `[Post-V1]` | Deferred until after V1. Still a proposal. |

## 1. What ClubSync is

ClubSync is a CCNY campus events and clubs web app. Students browse events, discover and follow clubs, and see a personalized calendar. CCNY club events are currently scattered across flyers, emails, social media, and word of mouth, so ClubSync brings them into one place.

**Goal:** a finished, working, deployed product by the end of the semester, not a demo with hardcoded data. The exact deadline is not recorded in the repo and should be added here.

**Primary users:** CCNY students looking for club events.

**Name to settle:** the repo and backend say ClubSync, but the frontend is branded "Campus Groups · CCNY".

## 2. Tech stack and frameworks

### In use `[On main]`

| Area | Technology | Details |
|---|---|---|
| Frontend | Plain JavaScript modules, HTML, CSS | No UI framework. Hash-based routing. |
| Frontend build | Vite 7 | Requires Node 22.12+, 24, or 26+ |
| Frontend tests | Vitest 5 with V8 coverage | 7 tests in `frontend/tests/` |
| Backend | Python, Flask 3, Flask-Cors | Runs on port 5001 |
| Backend tests | Python `unittest` | 18 tests, including `tests/backend/` |
| CI | GitHub Actions | `tests.yml` runs backend tests with coverage on pull requests to `main` |

### Current vs. proposed

Items tagged `[V1]` are confirmed for V1. **The other proposals below are not approved.**

| Area | On `main` today | V1, proposed, or still undecided |
|---|---|---|
| Authentication | None. Sign-in and sign-up forms are previews that send and save nothing. One shared demo user. | `[V1]` One shared demo user, no tokens. `[Post-V1]` Real accounts with signup, login, salted password hashes, and bearer tokens. |
| Database storage | Before #158: JSON files and in-memory follows. | `[V1]` SQLAlchemy with PostgreSQL for production and SQLite for local development and tests. Four tables: clubs, events, users, and follows. JSON files provide seed data. Follows persist across restarts. |
| Deployment | None. Everything runs locally, and `app.py` starts with `debug=True`. | `[V1]` Vercel for the frontend and Render for the backend. Production database hosting and connection are tracked in #159. |
| Event filtering | API: `club_id` only. Frontend: search, category, and club filters, in the browser on bundled data. | `[V1]` API keeps `club_id` only. `[Post-V1]` API `category`, `from`, and `to` filters. Not built. |
| Frontend CI | Not running. | `[In PR]` #53, changes requested. `[V1]` Becomes a required check once merged. |

## 3. Features

**Status key:** `[Done]` · `[In Progress]` · `[Not Started]`. These describe `main` only.

| Feature | Status | Frontend on `main` | Backend on `main` | Not yet on `main` |
|---|---|---|---|---|
| Events feed with search and category/club filtering | `[In Progress]` | Complete on bundled data | List endpoint and `club_id` filter work, on 3 in-memory events | Connection to the API. `[Post-V1]` API `category`, `from`, and `to` filters. |
| Weekly calendar view | `[In Progress]` | Complete on bundled data, opens on a sample week with a preview clock | Hides past events, which would empty earlier weeks | Connection to the API, and past events in the API (#57) |
| Club discovery and club pages | `[In Progress]` | Searchable directory works. No page for a single club. | 3 of 14 clubs. No single-club endpoint. | All 14 clubs (#57). `[Post-V1]` `GET /api/clubs/{id}` and a club page. |
| Event details view | `[In Progress]` | Detail dialog works on bundled data | `GET /api/events/{id}` works, on 3 in-memory events | Sample data format, and connection to the API |
| Follow / unfollow clubs | `[In Progress]` | No follow buttons | Works for clubs 1 to 3 only, in memory, for one demo user | All 14 clubs (#57), and follow buttons. `[Post-V1]` Per-user storage. |
| Personalized events and calendar for a logged-in user | `[In Progress]` | Not started (#58) | Demo-user endpoint only, on the old data shape. No logged-in users exist. | `start_time` support (#57), and the frontend view. `[Post-V1]` Real users. |
| Calendar export (.ics) | `[Done]` | Download works and is tested | None | `[Post-V1]` Optional backend version in #56, deferred. See section 6. |
| Authentication (sign-up, login, hashed passwords) | `[Not Started]` | Preview forms that send and save nothing | Nothing built | `[Post-V1]` See section 6. |

### Also tracked in FEATURES.md

| Feature | Status | Notes |
|---|---|---|
| Landing page and navigation | `[Done]` | Issue #7 is still open and could be reviewed for closing |
| Google Calendar integration | `[Not Started]` | `.ics` import may be enough. See section 6. |
| RSVP | `[Not Started]` | Proposed, not confirmed |

`FEATURES.md` was last updated on 2026-10-13 and is now out of date. For example, it lists the Events API as Planned.

### Tracking notes

- #57 is an issue, not a PR. It lists what the frontend needs from the backend, and the contract covers all of it.
- #57's checklist assigns work to `SShrestha57` and `sarindashrestha7-max`, but its assignees are `Yazmurat` and `sarindashrestha7-max`. The PM should confirm who owns the events and clubs work.

## 4. Architecture and components

### Architecture with persistent database storage (#158)

The frontend communicates with the Flask backend through the existing JSON API. SQLAlchemy provides persistent storage without changing API paths or response formats.

```text
  Browser
    |
    v
  FRONTEND: Vite pages -> services/data.js
    |
    | HTTPS + JSON
    v
  BACKEND: Flask API routes
    |
    v
  Services: sample_data.py / demo_user.py
    |
    v
  SQLAlchemy
    |
    v
  DATABASE
    PostgreSQL: production
    SQLite: local development and tests
    Tables: clubs, events, users, follows
    ^
    |
  seed_data.py <- data/*.json
```

JSON files provide seed data rather than live API storage. Repeated seeding preserves existing follows. Production database hosting and connection are tracked in #159. Real authentication remains Post-V1.

### Frontend components `[On main]`

| Path | Role |
|---|---|
| `src/main.js` | Hash router, event handling, detail dialog |
| `src/pages/home.js` | `#/` landing page |
| `src/pages/events.js` | `#/events` timeline with search, category, and club filters |
| `src/pages/clubs.js` | `#/clubs` searchable club directory |
| `src/pages/calendar.js` | `#/calendar` weekly calendar, day-grouped agenda on mobile |
| `src/pages/auth.js` | `#/signin` and `#/signup` preview forms |
| `src/components/ui.js` | Icons, tags, event cards, timeline, event detail |
| `src/services/data.js` | Data boundary. Imports the JSON today, and is where API calls would go. |
| `src/services/directory.js` | Joins, filters, New York dates, `.ics` generation, HTML escaping |
| `src/styles/main.css` | Design tokens and layouts |

### Backend routes `[On main]`

Verified by listing the routes of the running app at `5531d16`.

| Route | Function | File | Notes |
|---|---|---|---|
| `GET /` | `home` | `app.py` | Welcome message |
| `GET /api/health` | `health` | `app.py` | Health check |
| `GET /api/clubs` | `get_clubs` | `api/clubs.py` | 3 in-memory clubs |
| `POST /api/clubs/{id}/follow` | `follow_club_route` | `api/clubs.py` | Demo user, clubs 1 to 3 |
| `POST /api/clubs/{id}/unfollow` | `unfollow_club_route` | `api/clubs.py` | Demo user, clubs 1 to 3 |
| `GET /api/events` | `get_events` | `api/events.py` | 3 in-memory events, upcoming only. Supports `?club_id=`, with `400` for a non-integer value. |
| `GET /api/events/{id}` | `get_event_details` | `api/events.py` | 3 in-memory events. JSON `404` for an unknown ID. |
| `GET /api/events/personalized` | `get_personalized_events` | `api/events.py` | Demo user, upcoming only |

Demo user logic is in `services/demo_user.py`. `backend/models/` contains the SQLAlchemy database models. `backend/integrations/` remains empty.

### Data layer

| Source | Contents | Used by |
|---|---|---|
| `data/sample_clubs.json` | Club seed records | Database seeding |
| `data/sample_events.json` | Event seed records | Database seeding |
| PostgreSQL / SQLite | Clubs, events, users, and follows | Backend API services |

The database is the live data source for the backend. JSON files provide seed records through `backend/services/seed_data.py`.

Tables are created automatically during application startup. Repeated seeding inserts new records and updates existing records while preserving IDs and existing follows.

PostgreSQL is selected for production, while SQLite is used for local development and isolated tests. Production database integration is tracked in #159.

The existing API fields, response formats, and club category values remain unchanged.

`[Post-V1]` The draft contract proposes changing 9 club category values. Club 3 (Baking club) keeps `Culinary arts`. That change has not been applied.

### Tests and coverage

| Suite | Result | Coverage |
|---|---|---|
| Frontend | 7 of 7 pass | 21.81% of lines overall. `directory.js` is at 87.8%. `main.js`, `ui.js`, `data.js`, and all pages are at 0%. |
| Backend | 18 of 18 pass | 77% in the CI run on #50: `app.py` 95%, `demo_user.py` 91%, `events.py` 77%, `clubs.py` 55%. |

Backend tests by file: `tests/test_backend_server.py` (9), `tests/backend/test_club_following.py` (4), `tests/backend/test_club_endpoints.py` (2), `tests/backend/test_sample_data.py` (2), and `tests/backend/test_startup.py` (1). CI now discovers `tests/backend/` and reports coverage on pull requests. Frontend tests do not run in CI until #53 merges.

### Pull requests

**Open**

| PR | What it does | Review state | Note |
|---|---|---|---|
| #56 | Backend `.ics` export | Changes requested | Conflicts with `main` |
| #53 | Frontend CI | Changes requested | Update from `main`, include `data/` changes |
| #61 | Event endpoint tests | Approved | Asserts `date` and hidden past events, which the draft contract proposes changing |

**Merged recently**

| PR | What it did |
|---|---|
| #50 | Backend startup test |
| #51 | Test discovery in subfolders |
| #54 | Backend coverage reporting in CI |
| #55 | Sample data loaders in `backend/services/sample_data.py`, with tests. Nothing on `main` uses them yet. |
| #59 | `GET /api/events/{id}` and the `club_id` filter |
| #60 | Club endpoint tests |
| #62 | Follow and unfollow tests |

## 5. What's still needed, by role

Owners come from the README and #57. Please correct anything that has changed. Items tagged `[Post-V1]` are not part of V1. Items tagged `[Proposed]` or `[Undecided]` depend on decisions in section 6 and should not start until those are made.

### Frontend (Denisa)

- [ ] Switch `services/data.js` from bundled JSON to the live API once it serves the agreed format
- [ ] Add loading and error states, since startup would then depend on a network request
- [ ] Remove the sample-week default and preview clock from the calendar once real data is live
- [ ] Add follow and unfollow buttons, keeping state across refresh through `GET /api/me` (#57)
- [ ] Build the personalized calendar and feed, with an empty state for no followed clubs (#58)
- [ ] Raise test coverage: `main.js`, `ui.js`, and all pages are at 0%
- [ ] `[V1]` Read the API address from `VITE_API_BASE_URL`
- [ ] `[Post-V1]` Build a single club page, with the club's info and events
- [ ] `[Post-V1]` Remove `categoryAliases`, if the club category migration is approved, except the `Culinary arts` entry that club 3 still needs
- [ ] `[Post-V1]` Connect the sign-up, sign-in, and sign-out flow, if real accounts are approved
- [ ] `[V1]` Keep the "Continue with Google" button preview-only. `[Post-V1]` Real Google sign-in, if approved

### Backend (Sangita, Sarinda, Yazmyrat)

**Requested in #57**

- [x] Add event details and the `club_id` filter (#59)
- [ ] Move routes off the in-memory records, using the loaders from #55 in `backend/services/sample_data.py`
- [ ] Serve all 14 clubs and 12 events in the sample data format, and keep past events
- [ ] Add `GET /api/me`, returning `id`, `name`, and `followed_clubs`
- [ ] Update `/api/events/personalized` to use `start_time` and include past events
- [ ] Accept all 14 clubs in follow and unfollow

**`[V1]` From the confirmed V1 scope**

- [ ] Sort events by start time
- [ ] Return JSON for all errors, including `500` when data cannot be loaded

**`[Post-V1]` From the draft contract**

- [ ] Add `category`, `from`, and `to` filters, including `category=All`
- [ ] Add `GET /api/clubs/{id}`

**`[V1]` Database persistence (#158)**

- [x] Implement SQLAlchemy models and automatic table creation for `clubs`, `events`, `users`, and `follows`.
- [x] Seed clubs and events from JSON, preserving IDs and existing follows.
- [x] Persist the shared demo user and follows across application restarts.
- [x] Support PostgreSQL and isolated SQLite tests.

**`[Post-V1]` Real accounts, only if approved**

- [ ] Add `POST /api/auth/signup` and `POST /api/auth/login`, with salted password hashes.
- [ ] Issue tokens and protect the follow, unfollow, personalized, and current-user endpoints
- [ ] Associate follows with individual authenticated user accounts.

**`[V1]` Ready for production on Render**

- [ ] Run under a production server such as Gunicorn. `app.py` currently starts with `debug=True`.
- [x] Configure database storage through `DATABASE_URL` and document it in `.env.example` (#158).
- [ ] Configure production secrets and database connection (#159).
- [ ] Restrict CORS to the deployed frontend's origin

### Data (Yazmyrat)

- [x] Review and confirm the event and club format in the draft contract (#27). Approved in the PR #63 review, with club 3 keeping `Culinary arts`.
- [x] Build the loaders, merged in #55 (#28)
- [ ] Validate clubs and events: required fields, valid times, and matching `club_id` values (#29)
- [ ] Resolve where real club and event data will come from, and who keeps it current (section 6)
- [ ] Extend or replace the sample schedule. Sample events end on December 8, 2026, so the app would show no upcoming events after that.
- [ ] `[Post-V1]` Migrate 9 club `category` values to the shared list, if confirmed. Club 3 keeps `Culinary arts` (see the contract, section 3.2)

### QA (Ayman)

- [x] Automate the startup test (#50) and test discovery in subfolders (#51)
- [x] Add club endpoint tests (#60) and follow and unfollow tests (#62)
- [ ] Finish event endpoint tests in #61 (#32), and update them if the event format changes
- [ ] Update `tests/test_backend_server.py` when the backend moves to the sample data format
- [ ] `[V1]` Add frontend and backend integration tests against a running API. Core features must be tested end to end before V1 is finished.
- [ ] Add UI tests for key flows: browse, filter, follow, personalized calendar, and `.ics` download
- [ ] Expand backend coverage from the current 77%, starting with `clubs.py` at 55%, and agree on a target with the team
- [ ] Complete the remaining checks: calendar (#34), and full demo (#35)
- [ ] Optional for V1: add contract tests that check every endpoint's response against the agreed schemas. V1 endpoints still need automated tests.

### PM / DevOps (Tanzina)

- [ ] Run the team's review of the draft contract and record each decision
- [x] Make sure Yazmyrat has confirmed the format before #27 is closed. He approved it in the PR #63 review.
- [ ] Confirm the owners of the events and clubs work in #57 (see the tracking notes in section 3)
- [ ] Assign owners for the single-club endpoint, error handling, and future authentication.
- [x] Database implementation (#158) and production integration (#159) assigned to Sangita Shrestha.
- [x] Decide on the V1 hosts: Vercel for the frontend and Render for the backend. Production database hosting and integration are tracked in #159.
- [ ] Make `frontend-tests` a required check after #53 merges (#48)
- [ ] Update `FEATURES.md` and the README's stack and setup sections
- [ ] Add the real deadline and project board link to the docs
- [ ] Prepare the final demo (#5)
- [ ] `[Post-V1]` Wire deployment into GitHub Actions, with production settings stored as secrets. V1 needs a working deployment, not an automated one.
- [ ] `[V1]` Once deployed, set up basic monitoring: health checks on `/api/health` and error logging

## 6. Key open decisions

"Proposal" is a starting point for discussion, not an approved direction. The last column records the V1 outcome confirmed by the PM on November 5, 2026 (see the contract's V1 scope), including the subsequent database decision in #158. Decisions without a V1 outcome are still open.

| # | Decision | On `main` today | Proposal | Blocks | Needed by | V1 outcome |
|---|---|---|---|---|---|---|
| 1 | **API contract and data format (#27)** | Two different formats | Draft in `API_CONTRACT.md`. **Approved by Yazmyrat.** | **Almost everything:** #57, frontend integration, QA test updates | Now | Existing JSON fields and types, with categories unchanged. **Approved by Yazmyrat.** The post-V1 migration keeps club 3 as `Culinary arts`. |
| 2 | **Authentication: demo or real** | Demo user, no accounts | Real accounts, after demo-user work | Users table, sign-in UI, personalized view for real users | Now | Shared demo user. Real accounts are post-V1. |
| 3 | **Database** | JSON and in-memory follows before #158 | PostgreSQL | Persistent storage and follows | Sprint 4 | Decided: PostgreSQL for production, SQLite for local development and tests (#158). Production connection tracked in #159. |
| 4 | **Deployment platform** | None | None yet | CI deployment, production config, monitoring, and the managed database choice | Before auth work starts | Vercel and Render |
| 5 | Token or cookie sessions | None | Bearer tokens | Auth implementation | With decision 2 | Post-V1 |
| 6 | `.ics`: frontend only or also backend | Frontend only | Keep the frontend version, with the backend as optional | PR #56, #23 | Soon | Frontend only. Backend export is post-V1. |
| 7 | Source of real club and event data | Fictional sample files | None yet. Already an open question in `FEATURES.md`. | Moving beyond sample data, and the "not a demo" goal | Before final demo | Open |
| 8 | Can club officers post events? | No | None yet | Roles, and create and edit endpoints, which are not in the contract | Before final demo | Open |
| 9 | Scope of RSVP and Google integrations | Not built | Cut unless time remains | Only scope | Soon | Open |
| 10 | Product name | ClubSync and Campus Groups both used | None yet | Nothing technical | Before deployment | Open |

**Decision 1 and #27:** Yazmyrat, #27's assignee and the data owner, approved the club and event format in his review of this PR. Baking Club (club 3) keeps its existing `Culinary arts` category. The category migration remains post-V1.

## 7. Suggested sequence

`[Proposed]` A suggested order, not an approved plan. Step 8 includes database persistence (#158); real authentication remains post-V1. Steps 6 and 9 use the V1 hosting decision: Vercel and Render.

1. **Agree on the contract.** Review `API_CONTRACT.md`, settle decisions 1 and 2, and get Yazmyrat's confirmation so #27 can close. Yazmyrat's confirmation is done.
2. **Clear the review queue.** #50, #51, #54, #55, #59, #60, and #62 are merged. Decide on #61 and #56, and finish #53.
3. **Make the data canonical.** Apply the confirmed format and add validation (#29).
4. **Serve the real data.** Move backend routes off the in-memory records, add the missing endpoints, and update the tests together (#57).
5. **Connect the frontend to the API.** Replace the bundled data in `services/data.js` (#3). This is the point where the project first works end to end.
6. **Deploy a first version** to Vercel and Render. An early deployment finds CORS and configuration problems while they are still small, and gives every later step a real environment to test in.
7. **Add follows and personalization for the demo user.** Follow buttons, club pages, and the personalized view (#58).
8. **Database persistence (#158).** Store clubs, events, the shared demo user, and follows in the database. Production database integration is tracked in #159. `[Post-V1]` Real accounts, sign-up, login, and protected endpoints remain deferred.
9. **Finish production setup.** Restricted CORS, health checks, and error logging. `[Post-V1]` Automated deployment.
10. **Replace sample data and run the final test.** Bring in real or refreshed data, run the complete demo test (#35), and prepare the demo (#5).

**What can start in parallel now:** deployment setup, #53, #61, and frontend coverage work on `directory.js` and pages.
