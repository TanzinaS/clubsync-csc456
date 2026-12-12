import sys
from pathlib import Path
import unittest
from unittest.mock import patch

sys.path.insert(
    0, str(Path(__file__).resolve().parents[1] / "backend")
)

from database_test_utils import DatabaseTestMixin
from services.sample_data import (
    load_sample_clubs,
    load_sample_events,
    sorted_events,
)


class TestBackendServer(DatabaseTestMixin, unittest.TestCase):

    def test_home(self):
        response = self.client.get("/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.get_json()["status"],
            "running"
        )

    def test_health(self):
        response = self.client.get("/api/health")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.get_json()["status"],
            "ok"
        )

    def test_get_clubs(self):
        response = self.client.get("/api/clubs")

        self.assertEqual(response.status_code, 200)

        clubs = response.get_json()

        # Verify that all 14 clubs are returned.
        self.assertEqual(len(clubs), 14)

        # Verify that every club has an ID and name.
        for club in clubs:
            self.assertIn("id", club)
            self.assertIn("name", club)

        # Verify that all club IDs are unique.
        club_ids = [club["id"] for club in clubs]
        self.assertEqual(len(club_ids), len(set(club_ids)))

        # Check that clubs are sorted by ID.
        ids = [club["id"] for club in clubs]
        self.assertEqual(ids, sorted(ids))
        self.assertEqual(len(ids), len(set(ids)))

        # Check that all required fields are included.
        required_fields = {
            "id", "name", "category",
            "description", "contact_email"
        }

        for club in clubs:
            self.assertTrue(
                required_fields.issubset(club.keys())
            )

        # Verify actual club data matches the shared JSON.
        expected = sorted(
            load_sample_clubs(),
            key=lambda club: club["id"]
        )

        self.assertEqual(clubs, expected)
        self.assertEqual(clubs[0]["name"], "Math Wizards")

    def test_get_events(self):
        response = self.client.get("/api/events")

        self.assertEqual(response.status_code, 200)

        events = response.get_json()

        # All seeded events must be returned.
        self.assertEqual(len(events), len(load_sample_events()))

        # Verify chronological event order.
        expected_ids = [
            event["id"]
            for event in sorted_events(load_sample_events())
        ]

        actual_ids = [event["id"] for event in events]
        self.assertEqual(actual_ids, expected_ids)

        # Check required event fields.
        required_fields = {
            "id",
            "club_id",
            "title",
            "description",
            "location",
            "start_time",
            "end_time",
            "tags"
        }

        for event in events:
            self.assertTrue(
                required_fields.issubset(event.keys())
            )

    # Issue #82: Event 12 must appear before event 11.
    def test_events_chronological_order(self):
        response = self.client.get("/api/events")

        self.assertEqual(response.status_code, 200)

        event_ids = [
            event["id"] for event in response.get_json()
        ]

        self.assertLess(
            event_ids.index(12),
            event_ids.index(11)
        )

    # Issue #82: Past events must also be returned.
    @patch("api.events.load_sample_events")
    def test_get_events_includes_past_events(self, mock_load):
        past_event = {
            "id": 100,
            "club_id": 1,
            "title": "Past Club Event",
            "description": "An event from the past.",
            "location": "CCNY Campus",
            "start_time": "2020-01-01T10:00:00Z",
            "end_time": "2020-01-01T11:00:00Z",
            "tags": []
        }

        mock_load.return_value = [past_event]

        response = self.client.get("/api/events")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.get_json(),
            [past_event]
        )

    # Issue #82: Sort by actual chronological time.
    def test_events_different_timezones(self):
        events = [
            {
                "id": 1,
                "start_time": "2026-11-10T10:00:00-05:00"
            },
            {
                "id": 2,
                "start_time": "2026-11-10T14:00:00Z"
            },
            {
                "id": 3,
                "start_time": "2026-11-10T15:30:00+01:00"
            }
        ]

        result = sorted_events(events)

        actual_ids = [
            event["id"] for event in result
        ]

        self.assertEqual(actual_ids, [2, 3, 1])

    # Issue #82: Same start time sorts by event ID.
    def test_events_same_start_time(self):
        events = [
            {
                "id": 5,
                "start_time": "2026-11-10T10:00:00Z"
            },
            {
                "id": 2,
                "start_time": "2026-11-10T10:00:00Z"
            },
            {
                "id": 3,
                "start_time": "2026-11-10T10:00:00Z"
            }
        ]

        result = sorted_events(events)

        actual_ids = [
            event["id"] for event in result
        ]

        self.assertEqual(actual_ids, [2, 3, 5])

    # Issue #82: Return event details from shared JSON.
    def test_get_event_details(self):
        response = self.client.get("/api/events/2")

        self.assertEqual(response.status_code, 200)

        event = response.get_json()
        self.assertEqual(event["id"], 2)

        expected_event = next(
            event for event in load_sample_events()
            if event["id"] == 2
        )

        self.assertEqual(event, expected_event)

    # Unknown event IDs must return JSON 404.
    def test_get_event_details_not_found(self):
        response = self.client.get("/api/events/999")

        self.assertEqual(response.status_code, 404)
        self.assertEqual(
            response.get_json(),
            {"error": "Event not found"}
        )

    def test_filter_events_by_club_1(self):
        response = self.client.get("/api/events?club_id=1")

        self.assertEqual(response.status_code, 200)

        events = response.get_json()
        expected_events = [
            event for event in sorted_events(load_sample_events())
            if event["club_id"] == 1
        ]

        self.assertEqual(events, expected_events)
        self.assertTrue(all(event["club_id"] == 1 for event in events))

    def test_filter_events_by_club_2(self):
        response = self.client.get("/api/events?club_id=2")

        self.assertEqual(response.status_code, 200)

        events = response.get_json()
        self.assertEqual(len(events), 1)
        self.assertEqual(events[0]["club_id"], 2)
        self.assertEqual(
            events[0]["title"],
            "Roblox Game Jam"
        )

    # Issue #82: Club 6 has event 3.
    def test_filter_events_by_club_6(self):
        response = self.client.get("/api/events?club_id=6")

        self.assertEqual(response.status_code, 200)

        events = response.get_json()
        expected_events = [
            event for event in sorted_events(load_sample_events())
            if event["club_id"] == 6
        ]

        self.assertEqual(events, expected_events)
        self.assertTrue(all(event["club_id"] == 6 for event in events))

    # A club with no events returns an empty list.
    def test_filter_events_invalid_club(self):
        response = self.client.get("/api/events?club_id=999")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.get_json(),
            []
        )

    # Invalid club IDs must return HTTP 400.
    def test_filter_events_invalid_club_id(self):
        response = self.client.get("/api/events?club_id=abc")

        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            response.get_json(),
            {"error": "Invalid club_id"}
        )

    # Issue #88: Following club 6 shows only its events.
    def test_personalized_events_by_followed_club(self):
        follow_response = self.client.post("/api/clubs/6/follow")
        self.assertEqual(follow_response.status_code, 200)

        response = self.client.get("/api/events/personalized")
        self.assertEqual(response.status_code, 200)

        events = response.get_json()

        expected_events = [
            event for event in sorted_events(load_sample_events())
            if event["club_id"] == 6
        ]

        self.assertTrue(expected_events)
        self.assertEqual(events, expected_events)

    # Issue #88: Unfollowing club 10 leaves only club 6's events.
    def test_personalized_events_after_unfollow(self):
        self.client.post("/api/clubs/6/follow")
        self.client.post("/api/clubs/10/follow")

        unfollow_response = self.client.post("/api/clubs/10/unfollow")
        self.assertEqual(unfollow_response.status_code, 200)

        response = self.client.get("/api/events/personalized")
        self.assertEqual(response.status_code, 200)

        event_ids = [event["id"] for event in response.get_json()]
        expected_ids = [
            event["id"]
            for event in sorted_events(load_sample_events())
            if event["club_id"] == 6
        ]
        self.assertEqual(event_ids, expected_ids)

    # Issue #88: No followed clubs should return an empty list.
    def test_personalized_events_empty_state(self):
        response = self.client.get("/api/events/personalized")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json(), [])

    # Issue #88: Events from multiple clubs are sorted chronologically.
    def test_personalized_events_multiple_clubs(self):
        self.client.post("/api/clubs/5/follow")
        self.client.post("/api/clubs/10/follow")

        response = self.client.get("/api/events/personalized")
        self.assertEqual(response.status_code, 200)

        events = response.get_json()
        event_ids = [event["id"] for event in events]

        expected_ids = [
            event["id"]
            for event in sorted_events(load_sample_events())
            if event["club_id"] in {5, 10}
        ]
        self.assertEqual(event_ids, expected_ids)

    # Issue #88: Following the same club twice should not duplicate events.
    def test_personalized_events_duplicate_follows(self):
        self.client.post("/api/clubs/6/follow")
        self.client.post("/api/clubs/6/follow")

        response = self.client.get("/api/events/personalized")
        self.assertEqual(response.status_code, 200)

        events = response.get_json()
        expected_events = [
            event for event in sorted_events(load_sample_events())
            if event["club_id"] == 6
        ]

        self.assertEqual(len(events), len(expected_events))
        self.assertEqual(events, expected_events)

    # Issue #88: Personalized events include past and future events.
    @patch("api.events.load_sample_events")
    def test_personalized_events_includes_past_events(self, mock_load):
        past_event = {
            "id": 100,
            "club_id": 6,
            "title": "Past Event",
            "start_time": "2020-01-01T10:00:00Z",
        }

        future_event = {
            "id": 101,
            "club_id": 6,
            "title": "Future Event",
            "start_time": "2099-01-01T10:00:00Z",
        }

        mock_load.return_value = [future_event, past_event]

        self.client.post("/api/clubs/6/follow")

        response = self.client.get("/api/events/personalized")
        self.assertEqual(response.status_code, 200)

        event_ids = [event["id"] for event in response.get_json()]
        self.assertEqual(event_ids, [100, 101])


if __name__ == "__main__":
    unittest.main()

