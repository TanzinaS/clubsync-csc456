import sys
import unittest
from unittest.mock import patch
from pathlib import Path
from datetime import datetime, timezone

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "backend"))

from database_test_utils import DatabaseTestMixin
from api.events import escape_ics, fold_ics_line
from services.sample_data import load_sample_events
from sqlalchemy.exc import SQLAlchemyError


class TestCalendarExport(DatabaseTestMixin, unittest.TestCase):

    def test_valid_calendar_export(self):
        response = self.client.get("/api/events/1/calendar")

        self.assertEqual(response.status_code, 200)
        self.assertIn("text/calendar", response.content_type)
        self.assertIn(b"BEGIN:VCALENDAR", response.data)
        self.assertIn(b"BEGIN:VEVENT", response.data)
        self.assertIn(b"END:VCALENDAR", response.data)

    def test_invalid_calendar_export(self):
        response = self.client.get("/api/events/99999/calendar")

        self.assertEqual(response.status_code, 404)
        self.assertEqual(
            response.get_json(),
            {"error": "Event not found"}
        )



    def test_calendar_export_data_unavailable(self):
        with patch(
            "services.sample_data.get_session_factory",
            side_effect=SQLAlchemyError("Database unavailable"),
        ):
            response = self.client.get("/api/events/1/calendar")

        self.assertEqual(response.status_code, 500)
        self.assertEqual(
            response.get_json(),
            {"error": "Data unavailable"}
        )

    def test_calendar_download_header(self):
        response = self.client.get("/api/events/1/calendar")
        self.assertEqual(
            response.headers["Content-Disposition"],
            'attachment; filename="event_1.ics"'
        )

    def test_calendar_utc_conversion(self):
        events = load_sample_events()
        self.assertTrue(events)

        for event in events:
            event_id = event["id"]

            with self.subTest(event_id=event_id):
                response = self.client.get(
                    f"/api/events/{event_id}/calendar"
                )
                self.assertEqual(response.status_code, 200)

                calendar = response.get_data(as_text=True)
                calendar = calendar.replace("\r\n ", "")
                lines = calendar.split("\r\n")

                for field, prefix in [
                    ("start_time", "DTSTART"),
                    ("end_time", "DTEND"),
                ]:
                    timestamp = datetime.fromisoformat(
                        event[field].replace("Z", "+00:00")
                    ).astimezone(timezone.utc)

                    expected = timestamp.strftime("%Y%m%dT%H%M%SZ")
                    self.assertIn(f"{prefix}:{expected}", lines)

                self.assertIn(
                    "SUMMARY:" + escape_ics(event["title"]),
                    lines
                )
                self.assertIn(
                    "LOCATION:" + escape_ics(event["location"]),
                    lines
                )
                self.assertIn(
                    "DESCRIPTION:" + escape_ics(event["description"]),
                    lines
                )

    def test_calendar_text_escaping(self):
        self.assertEqual(
            escape_ics("A,B;C\\D\r\nE\rF\nG"),
            r"A\,B\;C\\D\nE\nF\nG"
        )

    def test_calendar_utf8_line_folding(self):
        original = "DESCRIPTION:" + "é" * 100
        folded = fold_ics_line(original)
        lines = folded.split("\r\n")

        self.assertGreater(len(lines), 1)

        for line in lines:
            self.assertLessEqual(len(line.encode("utf-8")), 75)

        for line in lines[1:]:
            self.assertTrue(line.startswith(" "))

        self.assertEqual(
            folded.replace("\r\n ", ""),
            original
        )


if __name__ == "__main__":
    unittest.main()
