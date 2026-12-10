
import sys
import unittest
from pathlib import Path

sys.path.insert(
    0, str(Path(__file__).resolve().parents[2] / "backend")
)

from database_test_utils import DatabaseTestMixin


class TestCurrentUser(DatabaseTestMixin, unittest.TestCase):


    def test_get_current_user(self):
        response = self.client.get("/api/me")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json(), {
            "id": 1,
            "name": "Demo User",
            "followed_clubs": []
        })

    def test_followed_clubs_updated(self):
        follow_response = self.client.post("/api/clubs/1/follow")
        self.assertEqual(follow_response.status_code, 200)

        response = self.client.get("/api/me")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.get_json()["followed_clubs"], [1]
        )


if __name__ == "__main__":
    unittest.main()
