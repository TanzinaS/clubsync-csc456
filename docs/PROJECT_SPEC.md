# ClubSync Project Specification

**Status:** Draft for team review. **Proposed items are not approved.** The V1 scope was confirmed by the PM on November 5, 2026. See V1 Scope in [API_CONTRACT.md](API_CONTRACT.md#v1-scope--confirmed-pm-decisions-november-5-2026). Where this spec differs from it, the V1 scope wins.

**Based on:** `main` at `5531d16`, open PRs, and issues, as of 2026-11-05.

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

**Goal:** a finished, working, deployed product by the end of the semester, not a demo with hardcoded data. The exact deadline is not recorded in the repo and should be added here.

**Primary users:** CCNY students looking for club events.

**Name to settle:** the repo and backend say ClubSync, but the frontend is branded "Campus Groups · CCNY".

## 2. Tech stack and frameworks

### In use `[On main]`

| Area | Technology | Details |
|---|---|---|
| Frontend | Plain JavaScript modules, HTML, CSS | No UI framework. Hash-based routing. |
| Frontend build | Vite 7 | Requires Node 22.12+, 24, or 26+ |
| Frontend tests | Vitest 5 with V8 coverage | 131 tests passed in PR #157 CI |
| Backend | Python, Flask 3, Flask-Cors | Runs on port 5001 |
| Backend tests | Python `unittest` | 82 tests passed in PR #157 CI |
| CI | GitHub Actions | `tests.yml` runs backend tests with coverage on pull requests to `main` |

### Current vs. proposed

Items tagged `[V1]` are confirmed for V1. **The other proposals below are not approved.**

| Area | On `main` today | V1, proposed, or still undecided |
|---|---|---|
| Authentication | None. Sign-in and sign-up forms are previews that send and save nothing. One shared demo user. | `[V1]` One shared demo user, no tokens. `[Post-V1]` Real accounts with signup, login, salted password hashes, and bearer tokens. |
| Database storage | None. Clubs and events are in-memory records, and follows are in memory and lost on restart. | `[V1]` No database: JSON files for clubs and events, and in-memory follows that reset when the backend restarts. `[Post-V1]` Database choice is still open. `[Proposed]` Postgres with users, clubs, events, and follows tables. |
| Deployment | None. Everything runs locally, and `app.py` starts with `debug=True`. | `[V1]` Vercel for the frontend and Render for the backend. `[Post-V1]` Managed database provider, if a database is approved. |
| Event filtering | API: `club_id` only. Frontend: search, category, and club filters, in the browser on bundled data. | `[V1]` API keeps `club_id` only. `[Post-V1]` API `category`, `from`, and `to` filters. Not built. |
| Frontend CI | Running in GitHub Actions (PR #53). | V1 frontend CI and coverage checks are implemented. |

## 3. Features

**Status key:** `[Done]` · `[In Progress]` · `[Not Started]`. These describe `main` only.

| Feature | Status | Frontend on `main` | Backend on `main` | Not yet on `main` |
|---|---|---|---|---|
| Events feed with search and category/club filtering | `[Done]` | Loads events from the API with client-side filtering (PR #120) | Shared events and club filtering (PR #123) | `[Post-V1]` API `category`, `from`, and `to` filters. |
| Weekly calendar view | `[In Progress]` | Connected to the API (PR #120) | Returns past and upcoming events (PR #123) | Current week and real clock (#96); Following toggle (#114). |
| Club discovery and club pages | `[Done]` | Searchable directory loads from the API (PR #120) | All 14 clubs (PR #122) | `[Post-V1]` `GET /api/clubs/{id}` and a club page. |
| Event details view | `[Done]` | Detail dialog uses API-loaded data (PR #120) | Shared event format (PR #123) | None for V1. |
| Follow / unfollow clubs | `[Done]` | Follow controls and current-user state (PR #147) | Supports all 14 clubs (PR #128); current user endpoint (PR #101) | `[Post-V1]` Per-user storage. |
| Personalized events and calendar for a demo user | `[In Progress]` | Personalized data service implemented (PR #150) | Personalized events use the shared event format (PR #129) | Feed UI (#113), calendar toggle (#114), and testing (#72). `[Post-V1]` Real users. |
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

### On `main` today: two disconnected halves

```text
  FRONTEND (Vite)                         BACKEND (Flask, port 5001)
  pages + components                      api/clubs.py     3 clubs
        |                                 api/events.py    3 events
        v                                 services/demo_user.py
  services/data.js                              |
        |  imported at build time               v
        v                                 In-memory Python records
  data/sample_clubs.json     (14 clubs)
  data/sample_events.json    (12 events)

  No network calls connect the two sides.
```

### Target: Phase 1 is `[V1]`, Phase 2 is `[Post-V1]`

The loaders are `[On main]` in `backend/services/sample_data.py` (#55), but no endpoint uses them yet. V1 hosting is Vercel and Render, which both serve over HTTPS. The database is post-V1.

```text
  Browser
    |
    v
  FRONTEND: pages -> services/data.js -> fetch
    |
    |  HTTPS + JSON, defined by docs/API_CONTRACT.md (draft)
    v
  BACKEND: api/ routes -> services/ business logic
    |
    +-- Phase 1: sample data loaders -> data/*.json
    |
    +-- Phase 2, post-V1, if approved: database (users, clubs, events, follows)
```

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
| `GET /api/clubs` | `get_clubs` | `api/clubs.py` | All 14 shared clubs, sorted by ID (PR #122). |
| `POST /api/clubs/{id}/follow` | `follow_club_route` | `api/clubs.py` | Demo user, clubs 1 to 3 |
| `POST /api/clubs/{id}/unfollow` | `unfollow_club_route` | `api/clubs.py` | Demo user, clubs 1 to 3 |
| `GET /api/events` | `get_events` | `api/events.py` | All shared events, including past events, sorted by start time. Supports `?club_id=`, with `400` for a non-integer value (PR #123). |
| `GET /api/events/{id}` | `get_event_details` | `api/events.py` | Individual events in the shared data format. JSON `404` for an unknown ID (PRs #123, #124). |
| `GET /api/events/personalized` | `get_personalized_events` | `api/events.py` | Demo user, upcoming only |

Demo user logic is in `services/demo_user.py`. `backend/models/` and `backend/integrations/` are empty.

### Data layer

| Source | Clubs | Events | Used by |
|---|---|---|---|
| `data/*.json` | 14 | 12, from November 16 to December 8, 2026 | Frontend |
| Python records in `backend/api/` | 3 | 3 | Backend |

The two sources disagree on more than size. Club 1 is Math Wizards in the JSON but Computer Science Club in the backend. Events use `start_time` and `end_time` in the JSON but `date` in the backend. `[V1]` The JSON shape is the single standard, with `category` values unchanged. `[Post-V1]` The draft contract also proposes changing 9 club `category` values. Club 3 (Baking club) keeps `Culinary arts`. That change has not been applied.

### Tests and coverage

| Suite | Result | Coverage |
|---|---|---|
| Frontend | 131 of 131 pass (PR #157) | Statements 89.25%, branches 80.98%, functions 95.23%, lines 92.48%. |
| Backend | 82 of 82 pass (PR #157) | 97% overall coverage, exceeding the 95% coverage gate. |

Backend and frontend automated tests run in GitHub Actions. PR #157 passed both test suites and their coverage gates. Frontend CI was introduced in PR #53.

### Pull requests

**Open**

| PR | What it does | Review state | Note |
|---|---|---|---|
| #160 | Backend `.ics` export | Open | Replaces the previous PR #56 for issue #23; awaiting approval and merge. |
| #53 | Frontend CI | Merged | Frontend automated tests run in CI. |
| #61 | Event endpoint tests | Merged | Event endpoint tests are included in the backend suite. |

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

- [x] Switch `services/data.js` to the live API (PR [#120](https://github.com/TanzinaS/clubsync-csc456/pull/120))
- [x] Add loading, error, and retry states (PR [#146](https://github.com/TanzinaS/clubsync-csc456/pull/146))
- [ ] Remove the sample-week default and preview clock from the calendar ([#96](https://github.com/TanzinaS/clubsync-csc456/issues/96)).
- [x] Add follow and unfollow buttons, with state loaded through `GET /api/me` (PRs [#101](https://github.com/TanzinaS/clubsync-csc456/pull/101), [#147](https://github.com/TanzinaS/clubsync-csc456/pull/147))
- [ ] Complete the personalized feed ([#113](https://github.com/TanzinaS/clubsync-csc456/issues/113)) and calendar ([#114](https://github.com/TanzinaS/clubsync-csc456/issues/114)), including empty states and personalized feature testing ([#72](https://github.com/TanzinaS/clubsync-csc456/issues/72)).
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
- [x] Serve all 14 clubs and 12 events in the shared format, including past events (PRs [#122](https://github.com/TanzinaS/clubsync-csc456/pull/122), [#123](https://github.com/TanzinaS/clubsync-csc456/pull/123))
- [x] Add `GET /api/me`, returning `id`, `name`, and `followed_clubs` (PR [#101](https://github.com/TanzinaS/clubsync-csc456/pull/101))
- [x] Update `/api/events/personalized` to use `start_time` and include past events (PR [#129](https://github.com/TanzinaS/clubsync-csc456/pull/129))
- [x] Accept all 14 clubs in follow and unfollow (PR [#128](https://github.com/TanzinaS/clubsync-csc456/pull/128))

**`[V1]` From the confirmed V1 scope**

- [x] Sort events by start time (PR [#123](https://github.com/TanzinaS/clubsync-csc456/pull/123))
- [x] Return JSON for all errors, including data-loading failures (PR [#124](https://github.com/TanzinaS/clubsync-csc456/pull/124))

**`[Post-V1]` From the draft contract**

- [ ] Add `category`, `from`, and `to` filters, including `category=All`
- [ ] Add `GET /api/clubs/{id}`

**`[Post-V1]` Real accounts and persistence, only if approved**

- [ ] Set up the database, models, and migrations in `backend/models/`
- [ ] Load clubs and events into the database from the JSON files, keeping the same IDs
- [ ] Add a users table, `POST /api/auth/signup`, and `POST /api/auth/login`, with salted password hashes
- [ ] Issue tokens and protect the follow, unfollow, personalized, and current-user endpoints
- [ ] Persist follows per user in the database, replacing `DEMO_USER`

**`[V1]` Ready for production on Render**

- [x] Run under Gunicorn with debug disabled by default. (PR [#126](https://github.com/TanzinaS/clubsync-csc456/pull/126))
- [ ] Load secrets and database settings from environment variables, and add `.env.example`
- [x] Restrict CORS to configured frontend origins. (PR [#126](https://github.com/TanzinaS/clubsync-csc456/pull/126))

### Data (Yazmyrat)

- [x] Review and confirm the event and club format in the draft contract (#27). Approved in the PR [#63](https://github.com/TanzinaS/clubsync-csc456/pull/63) review, with club 3 keeping `Culinary arts`.
- [x] Build the loaders, merged in [#55](https://github.com/TanzinaS/clubsync-csc456/pull/55) (#28)
- [ ] Validate clubs and events: required fields, valid times, and matching `club_id` values ([#29](https://github.com/TanzinaS/clubsync-csc456/issues/29))
- [ ] Resolve where real club and event data will come from, and who keeps it current (section 6)
- [ ] Extend or replace the sample schedule ([#80](https://github.com/TanzinaS/clubsync-csc456/issues/80)).
- [ ] `[Post-V1]` Migrate 9 club `category` values to the shared list, if confirmed. Club 3 keeps `Culinary arts` (see the contract, section 3.2)

### QA (Ayman)

- [x] Automate the startup test ([#50](https://github.com/TanzinaS/clubsync-csc456/pull/50)) and test discovery in subfolders ([#51](https://github.com/TanzinaS/clubsync-csc456/pull/51))
- [x] Add club endpoint tests ([#60](https://github.com/TanzinaS/clubsync-csc456/pull/60)) and follow and unfollow tests ([#62](https://github.com/TanzinaS/clubsync-csc456/pull/62))
- [x] Add event endpoint tests (#32). (PR [#61](https://github.com/TanzinaS/clubsync-csc456/pull/61))
- [x] Update `tests/test_backend_server.py` for shared club and event data (#73). (PRs [#122](https://github.com/TanzinaS/clubsync-csc456/pull/122), [#123](https://github.com/TanzinaS/clubsync-csc456/pull/123), [#128](https://github.com/TanzinaS/clubsync-csc456/pull/128), [#129](https://github.com/TanzinaS/clubsync-csc456/pull/129))
- [x] Add Playwright end-to-end testing infrastructure (PR [#143](https://github.com/TanzinaS/clubsync-csc456/pull/143)).
- [x] Add post-deployment smoke testing (PR [#144](https://github.com/TanzinaS/clubsync-csc456/pull/144)).
- [ ] Complete end-to-end testing of all remaining V1 features ([#72](https://github.com/TanzinaS/clubsync-csc456/issues/72), [#34](https://github.com/TanzinaS/clubsync-csc456/issues/34), [#35](https://github.com/TanzinaS/clubsync-csc456/issues/35)).
- [x] Add frontend interaction tests (PR [#152](https://github.com/TanzinaS/clubsync-csc456/pull/152)).
- [ ] Complete personalized feature testing ([#72](https://github.com/TanzinaS/clubsync-csc456/issues/72)) and calendar export verification ([#34](https://github.com/TanzinaS/clubsync-csc456/issues/34)).
- [x] Enforce the 95% backend coverage gate (PR [#141](https://github.com/TanzinaS/clubsync-csc456/pull/141)). PR [#157](https://github.com/TanzinaS/clubsync-csc456/pull/157) passed with 97% coverage.
- [ ] Complete the remaining checks: calendar ([#34](https://github.com/TanzinaS/clubsync-csc456/issues/34)), and full demo ([#35](https://github.com/TanzinaS/clubsync-csc456/issues/35))
- [x] Add API contract tests for the agreed response schemas. (PR [#149](https://github.com/TanzinaS/clubsync-csc456/pull/149))

### PM / DevOps (Tanzina)

- [ ] Run the team's review of the draft contract and record each decision
- [x] Make sure Yazmyrat has confirmed the format before #27 is closed. He approved it in the PR [#63](https://github.com/TanzinaS/clubsync-csc456/pull/63) review.
- [ ] Confirm the owners of the events and clubs work in [#57](https://github.com/TanzinaS/clubsync-csc456/issues/57) (see the tracking notes in section 3)
- [ ] Assign owners for the single-club endpoint and error handling, and for the database and authentication if approved
- [x] Decide on the V1 hosts: Vercel for the frontend and Render for the backend. The database provider is post-V1.
- [x] Make frontend CI a required merge check (#48). (PR [#53](https://github.com/TanzinaS/clubsync-csc456/pull/53))
- [x] Update `FEATURES.md` and the README's stack and setup sections. (PR [#145](https://github.com/TanzinaS/clubsync-csc456/pull/145))
- [ ] Add the real deadline and project board link to the docs
- [ ] Prepare the final demo ([#5](https://github.com/TanzinaS/clubsync-csc456/issues/5))
- [ ] `[Post-V1]` Wire deployment into GitHub Actions, with production settings stored as secrets. V1 needs a working deployment, not an automated one.
- [x] `[V1]` Implement monitoring infrastructure: request logging (PR [#125](https://github.com/TanzinaS/clubsync-csc456/pull/125)), Sentry integration (PR [#133](https://github.com/TanzinaS/clubsync-csc456/pull/133)), and post-deployment smoke checks (PR [#144](https://github.com/TanzinaS/clubsync-csc456/pull/144)).

## 6. Key open decisions

"Proposal" is a starting point for discussion, not an approved direction. The last column records the V1 outcome confirmed by the PM on November 5, 2026 (see the contract's V1 scope). Decisions without a V1 outcome are still open.

| # | Decision | On `main` today | Proposal | Blocks | Needed by | V1 outcome |
|---|---|---|---|---|---|---|
| 1 | **API contract and data format (#27)** | Two different formats | Draft in `API_CONTRACT.md`. **Approved by Yazmyrat.** | **Almost everything:** #57, frontend integration, QA test updates | Now | Existing JSON fields and types, with categories unchanged. **Approved by Yazmyrat.** The post-V1 migration keeps club 3 as `Culinary arts`. |
| 2 | **Authentication: demo or real** | Demo user, no accounts | Real accounts, after demo-user work | Users table, sign-in UI, personalized view for real users | Now | Shared demo user. Real accounts are post-V1. |
| 3 | **Database** | None | Postgres | Models, real accounts, persistent follows | Before auth work starts | No database. Post-V1. |
| 4 | **Deployment platform** | None | None yet | CI deployment, production config, monitoring, and the managed database choice | Before auth work starts | Vercel and Render |
| 5 | Token or cookie sessions | None | Bearer tokens | Auth implementation | With decision 2 | Post-V1 |
| 6 | `.ics`: frontend only or also backend | Frontend only | Keep the frontend version, with the backend as optional | PR #56, #23 | Soon | Frontend only. Backend export is post-V1. |
| 7 | Source of real club and event data | Fictional sample files | None yet. Already an open question in `FEATURES.md`. | Moving beyond sample data, and the "not a demo" goal | Before final demo | Open |
| 8 | Can club officers post events? | No | None yet | Roles, and create and edit endpoints, which are not in the contract | Before final demo | Open |
| 9 | Scope of RSVP and Google integrations | Not built | Cut unless time remains | Only scope | Soon | Open |
| 10 | Product name | ClubSync and Campus Groups both used | None yet | Nothing technical | Before deployment | Open |

**Decision 1 and #27:** Yazmyrat, #27's assignee and the data owner, approved the club and event format in his review of this PR. Baking Club (club 3) keeps its existing `Culinary arts` category. The category migration remains post-V1.

## 7. Suggested sequence

`[Proposed]` A suggested order, not an approved plan. Step 8 is post-V1. Steps 6 and 9 use the V1 hosting decision: Vercel and Render.

1. **Agree on the contract.** Review `API_CONTRACT.md`, settle decisions 1 and 2, and get Yazmyrat's confirmation so #27 can close. Yazmyrat's confirmation is done.
2. **Clear the review queue.** PRs #50, #51, #53, #54, #55, #59, #60, #61, and #62 are merged. Backend calendar export remains under review in PR #160.
3. **Make the data canonical.** Apply the confirmed format and add validation (#29).
4. **Serve the shared data — completed.** Backend routes use shared club and event data, with updated endpoint tests (PRs #122, #123, #128, #129).
5. **Connect the frontend to the API — completed.** Frontend data loading uses the backend API (PRs #116, #120).
6. **Deploy a first version** to Vercel and Render. An early deployment finds CORS and configuration problems while they are still small, and gives every later step a real environment to test in.
7. **Add follows and personalization for the demo user.** Follow buttons, club pages, and the personalized view (#58).
8. **`[Post-V1]` If approved, add the database, then real accounts.** Move data and follows into the database, then add sign-up, login, and protected endpoints, then the frontend sign-in flow.
9. **Finish production setup.** Restricted CORS, health checks, and error logging. `[Post-V1]` Automated deployment.
10. **Replace sample data and run the final test.** Bring in real or refreshed data, run the complete demo test (#35), and prepare the demo (#5).

**What can proceed in parallel now:** Documentation synchronization (#136) for merged features. Personalized testing (#72) follows completion of #113 and #114.
