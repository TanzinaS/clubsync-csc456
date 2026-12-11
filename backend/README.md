# Backend

Server-side code for ClubSync: API endpoints, data handling, authentication, and external integrations.

**Team:** Sangita, Sarinda, Yazmyrat (Backend Developers)
**Framework:** Python / Flask, with Flask-Cors.
**Database:** SQLAlchemy with PostgreSQL support and SQLite for local development and testing.

Individual responsibilities will be listed in the root README once finalized.

## Folders

| Folder | Purpose | Examples |
|---|---|---|
| `api/` | Endpoints (routes) the frontend calls | Get list of events, get one club |
| `models/` | SQLAlchemy database models | Club, Event, User, Follow |
| `services/` | Business logic, kept separate from routes | Filtering events by club, building a user's calendar |
| `integrations/` | Code that talks to outside services | Google Calendar (planned) |

## Configuration and Secrets

Never hard-code API keys, database passwords, or OAuth secrets. Load them from environment variables (a local `.env` file, ignored by Git).

The `backend/.env.example` file documents the environment variables used by the backend. It contains no real credentials.

### Environment Variables

- `DATABASE_URL` (optional): Database connection URL. If unset, SQLite uses `backend/clubsync.db`. PostgreSQL is supported through psycopg.

- `FLASK_DEBUG=false` — Disables Flask debug mode by default. Set to `true` only for local development.
- `FRONTEND_ORIGIN=http://localhost:5173` — Specifies which frontend origin is allowed to access the API.
- `SENTRY_DSN` (optional): the DSN of the `clubsync-server` Sentry project. Unset turns Sentry off, so local dev works without it.

For production, set `FRONTEND_ORIGIN` to the actual deployed frontend URL in Render's environment settings. Set `SENTRY_DSN` there too, so production errors reach Sentry.

## Setup

See the root README's [setup instructions](../README.md#setup) for virtual environment setup, dependency installation, starting the API, and running tests.

### Install Backend Dependencies

From the repository root:

```bash
python -m pip install -r backend/requirements.txt
```

### Run Flask Locally

From the repository root:

```bash
python backend/app.py
```

The development server runs at:

`http://127.0.0.1:5001`

To test the health endpoint:

```bash
curl http://127.0.0.1:5001/api/health
```

Expected JSON response:

```json
{
  "status": "ok",
  "service": "ClubSync Backend"
}
```

### Run Gunicorn Locally

From the repository root:

```bash
gunicorn --workers 1 --bind 127.0.0.1:5001 --chdir backend app:app
```

Gunicorn runs the Flask application using one worker.

The single-worker setting is retained for the current deployment configuration. Demo-user follows are stored in the database.

### Render Deployment Configuration

The backend is prepared for deployment as a Render Web Service.

Use the following settings:

**Root Directory:** Leave blank (repository root).

**Build Command:**

```bash
pip install -r backend/requirements.txt
```

**Start Command:**

```bash
gunicorn --workers 1 --bind 0.0.0.0:$PORT --chdir backend app:app
```

**Environment Variables:**

```text
FLASK_DEBUG=false
FRONTEND_ORIGIN=https://your-frontend-domain.example
```

Replace the example frontend URL with the actual deployed frontend origin.

Render provides the `PORT` environment variable.

The current deployment uses one Gunicorn worker. Production PostgreSQL configuration is tracked in Issue #159.

The backend health endpoint is:

`/api/health`

Render service creation and deployment settings will be coordinated with Tanzina.

## Database Storage

- `database.py` configures the engine and session factory.
- `models/database.py` defines Club, Event, User, and Follow.
- `services/seed_data.py` seeds records by ID.
- `services/sample_data.py` reads database records.
- `services/demo_user.py` manages persistent follows.

Tables are created and seeded automatically on startup.
Repeated seeding preserves saved follows.
Automated tests use isolated SQLite databases.

## Demo User Limitations (V1)

- All visitors share one demo user.
- Followed clubs persist across application restarts.
- Database constraints prevent duplicate follows.
- `reset_demo_user()` clears saved demo-user follows.
- Real authentication and individual accounts are not implemented.

Production database hosting is tracked in Issue #159.

### Local Environment Setup

The Flask application does not automatically load variables
from a `.env` file.

For local development, export environment variables in
the terminal before starting the backend.

Example:

    export FRONTEND_ORIGIN=http://localhost:5173
    export FLASK_DEBUG=false

For deployment on Render, configure environment variables
in the Render dashboard under Environment.

Keep Flask debug mode disabled in production.