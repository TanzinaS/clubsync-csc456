
import sys
import unittest
from pathlib import Path

sys.path.insert(
    0, str(Path(__file__).resolve().parents[2] / "backend")
)

from database_test_utils import DatabaseTestMixin
from services.demo_user import (
    get_demo_user,
    follow_club,
    unfollow_club
)


class TestClubFollowing(DatabaseTestMixin, unittest.TestCase):


    def test_follow_club(self):
        # Following a club adds it to the list.
        follow_club(1)
        self.assertIn(1, get_demo_user()["followed_clubs"])

    def test_follow_club_no_duplicates(self):
        # Following the same club twice shouldn't duplicate it.
        follow_club(1)
        follow_club(1)

        self.assertEqual(
            get_demo_user()["followed_clubs"],
            [1]
        )

    def test_unfollow_club(self):
        # Following, then unfollowing removes the club.
        follow_club(1)
        unfollow_club(1)

        self.assertNotIn(1, get_demo_user()["followed_clubs"])

    def test_unfollow_club_not_followed(self):
        unfollow_club(99)

        self.assertEqual(
            get_demo_user()["followed_clubs"],
            []
        )

    def test_follow_club_6_api(self):
        client = self.client

        response = client.post("/api/clubs/6/follow")

        self.assertEqual(response.status_code, 200)
        self.assertIn(6, response.get_json()["followed_clubs"])

    def test_follow_club_14_api(self):
        client = self.client

        response = client.post("/api/clubs/14/follow")

        self.assertEqual(response.status_code, 200)
        self.assertIn(14, response.get_json()["followed_clubs"])

    def test_follow_unknown_club_api(self):
        client = self.client

        response = client.post("/api/clubs/999/follow")

        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.get_json(), {"error": "Club not found"})
        self.assertEqual(get_demo_user()["followed_clubs"], [])

    def test_unfollow_unknown_club_api(self):
        client = self.client

        response = client.post("/api/clubs/999/unfollow")

        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.get_json(), {"error": "Club not found"})
        self.assertEqual(get_demo_user()["followed_clubs"], [])

    def test_follow_then_unfollow_club_6_api(self):
        client = self.client

        follow_response = client.post("/api/clubs/6/follow")
        self.assertEqual(follow_response.status_code, 200)
        self.assertIn(6, get_demo_user()["followed_clubs"])

        unfollow_response = client.post("/api/clubs/6/unfollow")
        self.assertEqual(unfollow_response.status_code, 200)
        self.assertNotIn(6, get_demo_user()["followed_clubs"])

    def test_follow_same_club_twice_api(self):
        client = self.client

        response1 = client.post("/api/clubs/6/follow")
        response2 = client.post("/api/clubs/6/follow")

        self.assertEqual(response1.status_code, 200)
        self.assertEqual(response2.status_code, 200)
        self.assertEqual(get_demo_user()["followed_clubs"], [6])

    def test_unfollow_not_followed_club_api(self):
        client = self.client

        response = client.post("/api/clubs/6/unfollow")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(get_demo_user()["followed_clubs"], [])
if __name__ == "__main__":
    unittest.main()
