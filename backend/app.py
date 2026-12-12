import os

import logging
import sys
import time

import sentry_sdk
from flask import Flask, jsonify, g, request
from flask_cors import CORS

from api.clubs import clubs_bp
from api.events import events_bp
from api.users import users_bp
from services.sample_data import DataUnavailableError
from database import (
    build_engine,
    initialize_database,
    create_session_factory,
)
from services.seed_data import seed_database


def init_sentry():
    """Start Sentry only when SENTRY_DSN is set, so local dev and tests run without it."""
    dsn = os.getenv("SENTRY_DSN", "").strip()
    if not dsn:
        return False

    # Render sets RENDER and RENDER_GIT_COMMIT on its services.
    environment = os.getenv("SENTRY_ENVIRONMENT") or (
        "production" if os.getenv("RENDER") else "development"
    )
    sentry_sdk.init(
        dsn=dsn,
        environment=environment,
        release=os.getenv("RENDER_GIT_COMMIT") or None,
        # Every trace in development, 10% in production.
        traces_sample_rate=0.1 if environment == "production" else 1.0,
    )
    return True


init_sentry()


def create_app(database_url=None):
    app = Flask(__name__)

    engine = build_engine(database_url)
    initialize_database(engine)
    session_factory = create_session_factory(engine)
    seed_database(session_factory)

    app.extensions["db_engine"] = engine
    app.extensions["db_session_factory"] = session_factory

    # Issue #85: Allow configured frontend origins.
    # Support both localhost addresses during local development.
    default_origins = "http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:4173,http://localhost:4173"

    frontend_origins = [
        origin.strip().rstrip("/")
        for origin in os.getenv("FRONTEND_ORIGIN", default_origins).split(",")
        if origin.strip()
    ]

    CORS(app, origins=frontend_origins)

    # Issue #84: Send application logs to standard output.
    logger = logging.getLogger("clubsync.backend")
    logger.setLevel(logging.INFO)

    if not logger.handlers:
        handler = logging.StreamHandler(sys.stdout)
        handler.setFormatter(
            logging.Formatter(
                "%(asctime)s %(levelname)s %(message)s"
            )
        )
        logger.addHandler(handler)

    logger.propagate = False

    # Issue #159: Log database type without exposing credentials.
    logger.info("Database initialized: %s", engine.dialect.name)

    app.register_blueprint(clubs_bp)
    app.register_blueprint(events_bp)
    app.register_blueprint(users_bp)

    # Issue #84: Start timing each request.
    @app.before_request
    def start_request_timer():
        g.request_start_time = time.perf_counter()

    # Issue #84: Log method, path, status, and duration.
    @app.after_request
    def log_request(response):
        start_time = g.get("request_start_time")

        if start_time is not None:
            duration_ms = (
                time.perf_counter() - start_time
            ) * 1000
        else:
            duration_ms = 0.0

        logger.info(
            "%s %s status=%s duration_ms=%.2f",
            request.method,
            request.path,
            response.status_code,
            duration_ms
        )

        return response

    @app.get("/")
    def home():
        return jsonify({
            "message": "Welcome to ClubSync API",
            "status": "running"
        })

    @app.get("/api/health")
    def health():
        return jsonify({
            "status": "ok",
            "service": "ClubSync Backend"
        })

    # Issue #83: Return JSON for unknown routes (404).
    @app.errorhandler(404)
    def not_found(error):
        return jsonify({"error": "Not found"}), 404

    # Issue #83: Preserve the Allow header for HTTP 405.
    @app.errorhandler(405)
    def method_not_allowed(error):
        return (
            jsonify({"error": "Method not allowed"}),
            405,
            {"Allow": ", ".join(error.valid_methods or [])},
        )

    # Issues #83 and #84:
    # Log shared-data errors without exposing details.
    @app.errorhandler(DataUnavailableError)
    def data_unavailable(error):
        logger.error(
            "Shared data unavailable: %s",
            request.path,
            exc_info=(
                type(error),
                error,
                error.__traceback__
            )
        )

        return jsonify({
            "error": "Data unavailable"
        }), 500

    # Issues #83 and #84:
    # Flask already logs unhandled exceptions.
    # Avoid logging the same stack trace twice.
    @app.errorhandler(500)
    def internal_server_error(error):
        return jsonify({
            "error": "Internal server error"
        }), 500

    return app


app = create_app()


if __name__ == "__main__":
    # Issue #85: Debug mode is off unless explicitly enabled.
    debug_mode = os.getenv(
        "FLASK_DEBUG", "false"
    ).lower() in ("1", "true", "yes", "on")

    # Keep port 5001 for local development.
    app.run(
        debug=debug_mode,
        port=5001
    )