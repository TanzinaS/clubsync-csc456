# ClubSync Project Specification

**Status:** Draft for team review. **Proposed items are not approved.** The V1 scope was confirmed by the PM on November 5, 2026. See V1 Scope in [API_CONTRACT.md](API_CONTRACT.md#v1-scope--confirmed-pm-decisions-november-5-2026). Where this spec differs from it, the V1 scope wins.

**Based on:** `main` at `8561a61`, merged PRs, and open issues, as of 2026-12-13.

**Companion doc:** [API_CONTRACT.md](API_CONTRACT.md) is the draft of the data shapes and endpoints this spec refers to. Yazmyrat, the data owner, approved the format in his review of PR #63. Baking Club (club 3) keeps its existing `Culinary arts` category.

**Where things stand:** The frontend and backend are connected through the API. The backend serves shared club and event data (PRs #122, #123), and the frontend loads it through the API (PR #120). Following and personalized event services are implemented (PRs #128, #129, #150). Remaining V1 features and final QA are tracked in the project issues.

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

**Goal:** a finished, working, deployed product by the end of the semester, not a demo with hardcoded data. The final presentation and Sprint 4 report are due December 14, 2026.

**Primary users:** CCNY students looking for club events.

**Name to settle:** the repo and backend say ClubSync, but the frontend is branded "Campus Groups · CCNY".

## 2. Tech stack and frameworks

### In use `[On main]`

| Area | Technology | Details |
|---|---|---|
| Frontend | Plain JavaScript modules, HTML, CSS | No UI framework. Hash-based routing. |
| Frontend build | Vite 7 | Requires Node 22.12+, 24, or 26+ |
| Frontend tests | Vitest 5 with V8 coverage | 173 tests passed locally on 2026-12-13 |
| Backend | Python, Flask 3, Flask-Cors | Runs on port 5001 |
| Backend tests | Python `unittest` | 115 tests passed locally on 2026-12-13 |
| CI | GitHub Actions | `tests.yml` runs backend tests with coverage on pull requests to `main` |

### Current vs. proposed

Items tagged `[V1]` are confirmed for V1. **The other proposals below are not approved.**

| Area | On `main` today | V1, proposed, or still undecided |
|---|---|---|
| Authentication | None. Sign-in and sign-up forms are previews that send and save nothing. One shared demo user. | `[V1]` One shared demo user, no tokens. `[Post-V1]` Real accounts with signup, login, salted password hashes, and bearer tokens. |
| Database storage | SQLAlchemy with persistent database storage (PR #161). | `[V1]` SQLAlchemy with PostgreSQL for production and SQLite for local development and tests. Four tables: clubs, events, users, and follows. JSON files provide seed data. Follows persist across restarts. |
| Deployment | Vercel frontend and Render backend deployment configuration; Gunicorn and restricted CORS (PR #126). | `[V1]` Vercel for the frontend and Render for the backend. Production PostgreSQL integration was completed in PR #164 (#159). |
| Event filtering | API: `club_id` only. Frontend: search, category, and club filters, in the browser using API-loaded data (PR #120). | `[V1]` API keeps `club_id` only. `[Post-V1]` API `category`, `from`, and `to` filters. Not built. |
| Frontend CI | Running in GitHub Actions (PR #53). | V1 frontend CI and coverage checks are implemented. |

## 3. Features

**Status key:** `[Done]` · `[In Progress]` · `[Not Started]`. These describe `main` only.

| Feature | Status | Frontend on `main` | Backend on `main` | Not yet on `main` |
|---|---|---|---|---|
| Events feed with search and category/club filtering | `[Done]` | Loads events from the API with client-side filtering (PR #120) | Shared events and club filtering (PR #123) | `[Post-V1]` API `category`, `from`, and `to` filters. |
| Weekly calendar view | `[Done]` | API-connected calendar, real clock and Following toggle (PRs #120, #154, #169) | Returns past and upcoming events (PR #123) | None for V1. |
| Club discovery and club pages | `[Done]` | Searchable directory loads from the API (PR #120) | All 14 clubs (PR #122) | `[Post-V1]` `GET /api/clubs/{id}` and a club page. |
| Event details view | `[Done]` | Detail dialog uses API-loaded data (PR #120) | Shared event format (PR #123) | None for V1. |
| Follow / unfollow clubs | `[Done]` | Follow controls and current-user state (PR #147) | Supports all 14 clubs (PR #128); current user endpoint (PR #101) | `[Post-V1]` Per-user storage. |
| Personalized events and calendar for a demo user | `[In Progress]` | Personalized service, Following feed and calendar implemented (PRs #150, #162, #169) | Personalized events use the shared event format (PR #129) | Final personalized testing (#72) remains. `[Post-V1]` Real users. |
| Calendar export (.ics) | `[Done]` | Download works; final QA completed (#34) | Backend export implemented (PR #160) | None for V1. |
| Authentication (sign-up, login, hashed passwords) | `[Not Started]` | Preview forms that send and save nothing | Nothing built | `[Post-V1]` See section 6. |

### Also tracked in FEATURES.md

| Feature | Status | Notes |
|---|---|---|
| Landing page and navigation | `[Done]` | Issue #7 is still open and could be reviewed for closing |
| Google Calendar integration | `[Not Started]` | `.ics` import may be enough. See section 6. |
| RSVP | `[Not Started]` | Proposed, not confirmed |

`FEATURES.md` and `README.md` were synchronized with V1 features in PR #145.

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
  FRONTEND: Vite pages -> data / follows / personalized services
             -> services/api.js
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

JSON files provide seed data rather than live API storage. Repeated seeding preserves existing follows. Production PostgreSQL integration was completed in PR #164 (#159). Real authentication remains Post-V1.

### Frontend components `[On main]`

| Path | Role |
|---|---|
| `src/main.js` | Hash router, event handling, detail dialog |
| `src/pages/home.js` | `#/` landing page |
| `src/pages/events.js` | `#/events` timeline with search, category, and club filters |
| `src/pages/clubs.js` | `#/clubs` searchable club directory |
| `src/pages/calendar.js` | `#/calendar` weekly calendar, day-grouped agenda on mobile |
| `src/pages/following.js` | `#/following` personalized upcoming events |
| `src/pages/auth.js` | `#/signin` and `#/signup` preview forms |
| `src/components/footer.js` | Shared footer and project information |
| `src/components/ui.js` | Icons, tags, event cards, timeline, event detail |
| `src/services/data.js` | Data boundary. Loads clubs and events through the backend API (PR #120). |
| `src/services/api.js` | Backend API client and request error handling |
| `src/services/follows.js` | Shared follow state and follow/unfollow operations |
| `src/services/personalized.js` | Personalized event loading |
| `src/services/retry.js` | Retry utilities |
| `src/instrument.js` | Frontend Sentry instrumentation |
| `src/services/directory.js` | Joins, filters, New York dates, `.ics` generation, HTML escaping |
| `src/styles/main.css` | Design tokens and layouts |

### Backend routes `[On main]`

Route status reviewed against the implementation on `main` at `8561a61`.

| Route | Function | File | Notes |
|---|---|---|---|
| `GET /` | `home` | `app.py` | Welcome message |
| `GET /api/health` | `health` | `app.py` | Health check |
| `GET /api/clubs` | `get_clubs` | `api/clubs.py` | All 14 shared clubs, sorted by ID (PR #122). |
| `POST /api/clubs/{id}/follow` | `follow_club_route` | `api/clubs.py` | Shared demo user, all 14 clubs (PR #128) |
| `POST /api/clubs/{id}/unfollow` | `unfollow_club_route` | `api/clubs.py` | Shared demo user, all 14 clubs (PR #128) |
| `GET /api/events` | `get_events` | `api/events.py` | All shared events, including past events, sorted by start time. Supports `?club_id=`, with `400` for a non-integer value (PR #123). |
| `GET /api/events/{id}` | `get_event_details` | `api/events.py` | Individual events in the shared data format. JSON `404` for an unknown ID (PRs #123, #124). |
| `GET /api/me` | Demo user endpoint | `api/users.py` | Returns ID, name, and followed clubs (PR #101). |
| `GET /api/events/{id}/calendar` | Calendar export endpoint | `api/events.py` | Downloads an ICS file; JSON 404 for an unknown event (PR #160). |
| `GET /api/events/personalized` | `get_personalized_events` | `api/events.py` | Shared demo user, past and upcoming events from followed clubs (PR #129) |

Demo user logic is in `services/demo_user.py`. `backend/models/` contains the SQLAlchemy database models. `backend/integrations/` remains empty.

### Data layer

| Source | Contents | Used by |
|---|---|---|
| `data/sample_clubs.json` | Club seed records | Database seeding |
| `data/sample_events.json` | Event seed records | Database seeding |
| PostgreSQL / SQLite | Clubs, events, users, and follows | Backend API services |

The database is the live data source for the backend. JSON files provide seed records through `backend/services/seed_data.py`.

Tables are created automatically during application startup. Repeated seeding inserts new records and updates existing records while preserving IDs and existing follows.

PostgreSQL is selected for production, while SQLite is used for local development and isolated tests. Production database integration was completed in PR #164 (#159).

The existing API fields, response formats, and club category values remain unchanged.

`[Post-V1]` The draft contract proposes changing 9 club category values. Club 3 (Baking club) keeps `Culinary arts`. That change has not been applied.

### Tests and coverage

| Suite | Result | Coverage |
|---|---|---|
| Frontend | 173 of 173 pass (local verification) | Statements 96.75%, branches 91.25%, functions 97.98%, lines 97.90%. |
| Backend | 115 of 115 pass (local verification) | 98% overall coverage, exceeding the 95% coverage gate. |

Backend and frontend automated tests run in GitHub Actions. PR #157 passed both test suites and their coverage gates. Local verification against main at `8561a61` on 2026-12-13 passed all 288 automated tests, both coverage gates, and the frontend production build. Frontend CI was introduced in PR #53.

### CI workflows

| Workflow | Purpose |
|---|---|
| `tests.yml` | Backend tests and coverage gate |
| `frontend-tests.yml` | Frontend tests, coverage gates, and production build |
| `e2e-tests.yml` | Playwright end-to-end tests |
| `lighthouse.yml` | Lighthouse quality checks |
| `post-deploy-smoke.yml` | Post-deployment smoke tests |

### Pull requests

**Completed PRs**

| PR | What it does | Review state | Note |
|---|---|---|---|
| #160 | Backend `.ics` export | Merged | Completes issue #23 using previous work from PR #56. |
| #53 | Frontend CI | Merged | Frontend automated tests run in CI. |
| #61 | Event endpoint tests | Merged | Event endpoint tests are included in the backend suite. |

**Merged recently**

| PR | What it did |
|---|---|
| #50 | Backend startup test |
| #51 | Test discovery in subfolders |
| #54 | Backend coverage reporting in CI |
| #55 | Sample data loaders in `backend/services/sample_data.py`, with tests. These loader interfaces are used by the backend and now read from the database (PR #161). |
| #59 | `GET /api/events/{id}` and the `club_id` filter |
| #60 | Club endpoint tests |
| #62 | Follow and unfollow tests |

## 5. What's still needed, by role

Owners come from the README and #57. Please correct anything that has changed. Items tagged `[Post-V1]` are not part of V1. Items tagged `[Proposed]` or `[Undecided]` depend on decisions in section 6 and should not start until those are made.

### Frontend (Denisa)

- [x] Switch `services/data.js` to the live API (PR [#120](https://github.com/TanzinaS/clubsync-csc456/pull/120))
- [x] Add loading, error, and retry states (PR [#146](https://github.com/TanzinaS/clubsync-csc456/pull/146))
- [x] Remove the sample-week default and preview clock from the calendar (PR [#154](https://github.com/TanzinaS/clubsync-csc456/pull/154)).
- [x] Add follow and unfollow buttons, with state loaded through `GET /api/me` (PRs [#101](https://github.com/TanzinaS/clubsync-csc456/pull/101), [#147](https://github.com/TanzinaS/clubsync-csc456/pull/147))
- [x] Complete the personalized feed, including empty states (PR [#162](https://github.com/TanzinaS/clubsync-csc456/pull/162)).
- [x] Complete the personalized calendar (PR [#169](https://github.com/TanzinaS/clubsync-csc456/pull/169), #114).
- [ ] Complete personalized feature testing ([#72](https://github.com/TanzinaS/clubsync-csc456/issues/72)).
- [x] Raise frontend test coverage and enforce coverage thresholds (PRs [#141](https://github.com/TanzinaS/clubsync-csc456/pull/141), [#142](https://github.com/TanzinaS/clubsync-csc456/pull/142))
- [x] `[V1]` Read the API address from `VITE_API_BASE_URL` (PR [#116](https://github.com/TanzinaS/clubsync-csc456/pull/116))
- [ ] `[Post-V1]` Build a single club page, with the club's info and events
- [ ] `[Post-V1]` Remove `categoryAliases`, if the club category migration is approved, except the `Culinary arts` entry that club 3 still needs
- [ ] `[Post-V1]` Connect the sign-up, sign-in, and sign-out flow, if real accounts are approved
- [ ] `[V1]` Keep the "Continue with Google" button preview-only. `[Post-V1]` Real Google sign-in, if approved

### Backend (Sangita, Sarinda, Yazmyrat)

**Requested in #57**

- [x] Add event details and the `club_id` filter ([#59](https://github.com/TanzinaS/clubsync-csc456/pull/59))
- [x] Move routes to the shared data loaders (PRs [#122](https://github.com/TanzinaS/clubsync-csc456/pull/122), [#123](https://github.com/TanzinaS/clubsync-csc456/pull/123), [#128](https://github.com/TanzinaS/clubsync-csc456/pull/128), [#129](https://github.com/TanzinaS/clubsync-csc456/pull/129))
- [x] Serve all 14 clubs and all shared events in the shared format, including past events (PRs [#122](https://github.com/TanzinaS/clubsync-csc456/pull/122), [#123](https://github.com/TanzinaS/clubsync-csc456/pull/123))
- [x] Add `GET /api/me`, returning `id`, `name`, and `followed_clubs` (PR [#101](https://github.com/TanzinaS/clubsync-csc456/pull/101))
- [x] Update `/api/events/personalized` to use `start_time` and include past events (PR [#129](https://github.com/TanzinaS/clubsync-csc456/pull/129))
- [x] Accept all 14 clubs in follow and unfollow (PR [#128](https://github.com/TanzinaS/clubsync-csc456/pull/128))

**`[V1]` From the confirmed V1 scope**

- [x] Sort events by start time (PR [#123](https://github.com/TanzinaS/clubsync-csc456/pull/123))
- [x] Return JSON for all errors, including data-loading failures (PR [#124](https://github.com/TanzinaS/clubsync-csc456/pull/124))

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

- [x] Run under Gunicorn with debug disabled by default. (PR [#126](https://github.com/TanzinaS/clubsync-csc456/pull/126))
- [x] Configure database storage through `DATABASE_URL` and document it in `.env.example` (#158).
- [x] Configure production secrets and database connection (#159). (PR #164)
- [x] Restrict CORS to configured frontend origins. (PR [#126](https://github.com/TanzinaS/clubsync-csc456/pull/126))

### Data (Yazmyrat)

- [x] Review and confirm the event and club format in the draft contract (#27). Approved in the PR [#63](https://github.com/TanzinaS/clubsync-csc456/pull/63) review, with club 3 keeping `Culinary arts`.
- [x] Build the loaders, merged in [#55](https://github.com/TanzinaS/clubsync-csc456/pull/55) (#28)
- [x] Validate clubs and events: required fields, valid times, and matching `club_id` values ([#29](https://github.com/TanzinaS/clubsync-csc456/issues/29)) (PR [#154](https://github.com/TanzinaS/clubsync-csc456/pull/154); 9 validation tests passed locally.)
- [ ] Resolve where real club and event data will come from, and who keeps it current (section 6)
- [x] Extend the sample event schedule (PR [#154](https://github.com/TanzinaS/clubsync-csc456/pull/154)).
- [ ] `[Post-V1]` Migrate 9 club `category` values to the shared list, if confirmed. Club 3 keeps `Culinary arts` (see the contract, section 3.2)

### QA (Ayman)

- [x] Automate the startup test ([#50](https://github.com/TanzinaS/clubsync-csc456/pull/50)) and test discovery in subfolders ([#51](https://github.com/TanzinaS/clubsync-csc456/pull/51))
- [x] Add club endpoint tests ([#60](https://github.com/TanzinaS/clubsync-csc456/pull/60)) and follow and unfollow tests ([#62](https://github.com/TanzinaS/clubsync-csc456/pull/62))
- [x] Add event endpoint tests (#32). (PR [#61](https://github.com/TanzinaS/clubsync-csc456/pull/61))
- [x] Update `tests/test_backend_server.py` for shared club and event data (#73). (PRs [#122](https://github.com/TanzinaS/clubsync-csc456/pull/122), [#123](https://github.com/TanzinaS/clubsync-csc456/pull/123), [#128](https://github.com/TanzinaS/clubsync-csc456/pull/128), [#129](https://github.com/TanzinaS/clubsync-csc456/pull/129))
- [x] Add Playwright end-to-end testing infrastructure (PR [#143](https://github.com/TanzinaS/clubsync-csc456/pull/143)).
- [x] Add post-deployment smoke testing (PR [#144](https://github.com/TanzinaS/clubsync-csc456/pull/144)).
- [ ] Complete remaining V1 testing ([#72](https://github.com/TanzinaS/clubsync-csc456/issues/72), [#77](https://github.com/TanzinaS/clubsync-csc456/issues/77), [#35](https://github.com/TanzinaS/clubsync-csc456/issues/35)).
- [x] Add frontend interaction tests (PR [#152](https://github.com/TanzinaS/clubsync-csc456/pull/152)).
- [ ] Complete personalized feature testing ([#72](https://github.com/TanzinaS/clubsync-csc456/issues/72)).
- [x] Complete calendar export verification ([#34](https://github.com/TanzinaS/clubsync-csc456/issues/34)).
- [x] Enforce the 95% backend coverage gate (PR [#141](https://github.com/TanzinaS/clubsync-csc456/pull/141)). PR [#157](https://github.com/TanzinaS/clubsync-csc456/pull/157) passed with 97% coverage. Latest local verification passed with 98% coverage.
- [ ] Complete the full demo verification ([#35](https://github.com/TanzinaS/clubsync-csc456/issues/35)).
- [ ] Complete remaining E2E acceptance tests ([#77](https://github.com/TanzinaS/clubsync-csc456/issues/77)); initial tests merged in PR #163.
- [ ] Complete remaining frontend work ([#137](https://github.com/TanzinaS/clubsync-csc456/issues/137)).
- [x] Add API contract tests for the agreed response schemas. (PR [#149](https://github.com/TanzinaS/clubsync-csc456/pull/149))

### PM / DevOps (Tanzina)

- [ ] Run the team's review of the draft contract and record each decision
- [x] Make sure Yazmyrat has confirmed the format before #27 is closed. He approved it in the PR [#63](https://github.com/TanzinaS/clubsync-csc456/pull/63) review.
- [ ] Confirm the owners of the events and clubs work in [#57](https://github.com/TanzinaS/clubsync-csc456/issues/57) (see the tracking notes in section 3)
- [ ] Assign owners for the single-club endpoint, error handling, and future authentication.
- [x] Database implementation (#158) and production integration (#159) assigned to Sangita Shrestha.
- [x] Decide on the V1 hosts: Vercel for the frontend and Render for the backend. Production PostgreSQL hosting and integration are complete (PR #164, #159).
- [x] Make frontend CI a required merge check (#48). (PR [#53](https://github.com/TanzinaS/clubsync-csc456/pull/53))
- [x] Update `FEATURES.md` and the README's stack and setup sections. (PR [#145](https://github.com/TanzinaS/clubsync-csc456/pull/145))
- [x] Add the final presentation and Sprint 4 report deadline (December 14, 2026) and the [ClubSync Project Board](https://github.com/users/TanzinaS/projects/1/views/7) to the docs. Project board reference: PR [#145](https://github.com/TanzinaS/clubsync-csc456/pull/145).
- [ ] Prepare the final demo ([#5](https://github.com/TanzinaS/clubsync-csc456/issues/5))
- [ ] `[Post-V1]` Wire deployment into GitHub Actions, with production settings stored as secrets. V1 needs a working deployment, not an automated one.
- [x] `[V1]` Implement monitoring infrastructure: request logging (PR [#125](https://github.com/TanzinaS/clubsync-csc456/pull/125)), Sentry integration (PR [#133](https://github.com/TanzinaS/clubsync-csc456/pull/133)), and post-deployment smoke checks (PR [#144](https://github.com/TanzinaS/clubsync-csc456/pull/144)).

## 6. Key open decisions

"Proposal" is a starting point for discussion, not an approved direction. The last column records the V1 outcome confirmed by the PM on November 5, 2026 (see the contract's V1 scope), including the subsequent database decision in #158. Decisions without a V1 outcome are still open.

| # | Decision | On `main` today | Proposal | Blocks | Needed by | V1 outcome |
|---|---|---|---|---|---|---|
| 1 | **API contract and data format (#27)** | Two different formats | Draft in `API_CONTRACT.md`. **Approved by Yazmyrat.** | **Almost everything:** #57, frontend integration, QA test updates | Now | Existing JSON fields and types, with categories unchanged. **Approved by Yazmyrat.** The post-V1 migration keeps club 3 as `Culinary arts`. |
| 2 | **Authentication: demo or real** | Demo user, no accounts | Real accounts, after demo-user work | Users table, sign-in UI, personalized view for real users | Now | Shared demo user. Real accounts are post-V1. |
| 3 | **Database** | PostgreSQL in production; SQLite locally | PostgreSQL | Persistent storage and follows | Sprint 4 | Decided: PostgreSQL for production, SQLite for local development and tests (#158). Production connection completed in PR #164 (#159). |
| 4 | **Deployment platform** | Vercel and Render | Implemented | CI deployment, production config, monitoring, and the managed database choice | Before auth work starts | Vercel and Render |
| 5 | Token or cookie sessions | None | Bearer tokens | Auth implementation | With decision 2 | Post-V1 |
| 6 | `.ics`: frontend only or also backend | Frontend and backend export | Keep the frontend version, with the backend as optional | PR #56, #23 | Soon | Originally frontend only. Subsequently revised under #23; backend export merged in PR #160. |
| 7 | Source of real club and event data | Fictional sample files | None yet. Already an open question in `FEATURES.md`. | Moving beyond sample data, and the "not a demo" goal | Before final demo | Open |
| 8 | Can club officers post events? | No | None yet | Roles, and create and edit endpoints, which are not in the contract | Before final demo | Open |
| 9 | Scope of RSVP and Google integrations | Not built | Cut unless time remains | Only scope | Soon | Open |
| 10 | Product name | ClubSync and Campus Groups both used | None yet | Nothing technical | Before deployment | Open |

**Decision 1 and #27:** Yazmyrat, #27's assignee and the data owner, approved the club and event format in his review of this PR. Baking Club (club 3) keeps its existing `Culinary arts` category. The category migration remains post-V1.

## 7. Suggested sequence

`[Proposed]` A suggested order, not an approved plan. Step 8 includes database persistence (#158); real authentication remains post-V1. Steps 6 and 9 use the V1 hosting decision: Vercel and Render.

1. **Agree on the contract.** Review `API_CONTRACT.md`, settle decisions 1 and 2, and get Yazmyrat's confirmation so #27 can close. Yazmyrat's confirmation is done.
2. **Clear the review queue.** PRs #50, #51, #53, #54, #55, #59, #60, #61, and #62 are merged. Backend calendar export is complete and merged in PR #160.
3. **Make the data canonical — completed.** Shared format and validation implemented (PR #154, #29).
4. **Serve the shared data — completed.** Backend routes use shared club and event data, with updated endpoint tests (PRs #122, #123, #128, #129).
5. **Connect the frontend to the API — completed.** Frontend data loading uses the backend API (PRs #116, #120).
6. **Deploy a first version — completed.** Frontend on Vercel and backend on Render.
7. **Add follows and personalization — implemented.** Follow controls, Following feed and personalized calendar (PRs #147, #162, #169). Remaining QA is tracked in #72.
8. **Database persistence (#158) — completed in PR #161.** Store clubs, events, the shared demo user, and follows in the database. Production database integration was completed in PR #164 (#159). `[Post-V1]` Real accounts, sign-up, login, and protected endpoints remain deferred.
9. **Production setup — implemented.** Restricted CORS, health checks, error logging and production PostgreSQL (PRs #125, #126, #164). `[Post-V1]` Automated deployment.
10. **Replace sample data and run the final test.** Bring in real or refreshed data, run the complete demo test (#35), and prepare the demo (#5).

**What can proceed in parallel now:** Documentation synchronization (#136) for merged features. The Following feed (#113) is complete. Personalized testing (#72) can now proceed following the merge of PR #169 (#114).

**Verified CI baseline (PR #154):** The final pull-request CI run at `c7b80af`, subsequently merged into main at `3d45e50`, passed 115 backend tests with 98% coverage and 160 frontend tests with 93.60% statements, 88.77% branches, 95.71% functions, and 95.17% lines. All coverage gates and the frontend production build passed. These are historical CI results. [CI evidence](https://github.com/TanzinaS/clubsync-csc456/pull/154/checks).
