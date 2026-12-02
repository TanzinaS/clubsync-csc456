import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(
    0, str(Path(__file__).resolve().parents[2] / "backend")
)

from app import create_app
from flask import g
from services.sample_data import DataUnavailableError


class TestBackendApp(unittest.TestCase):

    def setUp(self):
        self.app = create_app()
        self.app.config.update(
            TESTING=True,
            PROPAGATE_EXCEPTIONS=False
        )
        self.client = self.app.test_client()

    def test_home_endpoint(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json(), {
            "message": "Welcome to ClubSync API",
            "status": "running"
        })

    def test_method_not_allowed(self):
        response = self.client.post("/api/health")
        self.assertEqual(response.status_code, 405)
        self.assertEqual(response.get_json(), {
            "error": "Method not allowed"
        })
        self.assertIn("GET", response.headers["Allow"])

    def test_data_unavailable(self):
        @self.app.get("/test/data-error")
        def data_error():
            raise DataUnavailableError("Private error details")

        with self.assertLogs("clubsync.backend", level="ERROR") as logs:
            response = self.client.get("/test/data-error")

        self.assertEqual(response.status_code, 500)
        self.assertEqual(response.get_json(), {
            "error": "Data unavailable"
        })
        self.assertIn("Shared data unavailable", logs.output[0])

    def test_internal_server_error(self):
        @self.app.get("/test/internal-error")
        def internal_error():
            raise RuntimeError("Private error details")

        response = self.client.get("/test/internal-error")
        self.assertEqual(response.status_code, 500)
        self.assertEqual(response.get_json(), {
            "error": "Internal server error"
        })

    def test_request_logging(self):
        with self.assertLogs("clubsync.backend", level="INFO") as logs:
            response = self.client.get("/api/health")

        self.assertEqual(response.status_code, 200)
        self.assertRegex(
            logs.output[-1],
            r"GET /api/health status=200 duration_ms=\d+\.\d{2}"
        )

    def test_request_timing_fallback(self):
        @self.app.before_request
        def remove_timer():
            g.pop("request_start_time", None)

        with self.assertLogs("clubsync.backend", level="INFO") as logs:
            response = self.client.get("/api/health")

        self.assertEqual(response.status_code, 200)
        self.assertIn("duration_ms=0.00", logs.output[-1])

    def test_allowed_cors_origin(self):
        origin = "https://example.com"

        with patch.dict(os.environ, {"FRONTEND_ORIGIN": origin}):
            client = create_app().test_client()

        response = client.get(
            "/api/health", headers={"Origin": origin}
        )
        self.assertEqual(
            response.headers.get("Access-Control-Allow-Origin"),
            origin
        )

    def test_disallowed_cors_origin(self):
        with patch.dict(os.environ, {
            "FRONTEND_ORIGIN": "https://example.com"
        }):
            client = create_app().test_client()

        response = client.get(
            "/api/health",
            headers={"Origin": "https://untrusted.example"}
        )
        self.assertNotIn(
            "Access-Control-Allow-Origin", response.headers
        )


if __name__ == "__main__":
    unittest.main()
