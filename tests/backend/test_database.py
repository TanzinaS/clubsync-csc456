import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch, MagicMock

sys.path.insert(
    0, str(Path(__file__).resolve().parents[2] / "backend")
)

from sqlalchemy import select, func, inspect
from sqlalchemy.exc import SQLAlchemyError, IntegrityError

from database_test_utils import DatabaseTestMixin
from app import create_app
from database import get_database_url, DEFAULT_DATABASE
from models.database import Club, Event, User, Follow
from services.seed_data import seed_database, read_seed_file
from services.demo_user import (
    get_demo_user,
    follow_club,
    unfollow_club,
    reset_demo_user,
)
from services.sample_data import DataUnavailableError


class TestDatabase(DatabaseTestMixin, unittest.TestCase):

    def test_database_tables(self):
        engine = self.app.extensions["db_engine"]
        self.assertEqual(
            set(inspect(engine).get_table_names()),
            {"clubs", "events", "users", "follows"},
        )

    def test_seeded_data_counts(self):
        factory = self.app.extensions["db_session_factory"]

        with factory() as session:
            for model, filename in [
                (Club, "sample_clubs.json"),
                (Event, "sample_events.json"),
            ]:
                count = session.scalar(
                    select(func.count()).select_from(model)
                )
                self.assertEqual(count, len(read_seed_file(filename)))

            self.assertEqual(
                session.scalar(select(func.count()).select_from(User)),
                1,
            )

    def test_reseeding_preserves_follows(self):
        follow_club(6)
        follow_club(1)

        factory = self.app.extensions["db_session_factory"]

        seed_database(factory)
        seed_database(factory)

        self.assertEqual(
            get_demo_user()["followed_clubs"], [6, 1]
        )

        self.test_seeded_data_counts()

    def test_seed_inserts_and_updates_events(self):
        clubs = read_seed_file("sample_clubs.json")
        events = read_seed_file("sample_events.json")

        updated = dict(events[0])
        updated["title"] = "Updated event"

        new_event = dict(events[0])
        new_event["id"] = max(e["id"] for e in events) + 1
        new_event["title"] = "New event"

        new_events = [updated] + events[1:] + [new_event]

        factory = self.app.extensions["db_session_factory"]

        with patch(
            "services.seed_data.read_seed_file",
            side_effect=[clubs, new_events],
        ):
            seed_database(factory)

        with factory() as session:
            self.assertEqual(
                session.get(Event, updated["id"]).title,
                "Updated event",
            )
            self.assertEqual(
                session.get(Event, new_event["id"]).title,
                "New event",
            )
            self.assertEqual(
                session.scalar(select(func.count()).select_from(Event)),
                len(events) + 1,
            )

    def test_follow_persistence(self):
        with TemporaryDirectory() as directory:
            url = f"sqlite:///{Path(directory) / 'test.db'}"

            first = create_app(url)

            try:
                client = first.test_client()
                client.post("/api/clubs/6/follow")
                client.post("/api/clubs/1/follow")
                self.assertEqual(
                    client.get("/api/me").get_json()["followed_clubs"],
                    [6, 1],
                )
            finally:
                first.extensions["db_engine"].dispose()

            second = create_app(url)

            try:
                self.assertEqual(
                    second.test_client()
                    .get("/api/me")
                    .get_json()["followed_clubs"],
                    [6, 1],
                )
            finally:
                second.extensions["db_engine"].dispose()

    def test_reset_demo_user(self):
        follow_club(6)
        follow_club(1)

        reset_demo_user()

        self.assertEqual(
            get_demo_user()["followed_clubs"], []
        )

    def test_missing_demo_user(self):
        factory = self.app.extensions["db_session_factory"]

        with factory.begin() as session:
            session.delete(session.get(User, 1))

        with self.assertRaises(DataUnavailableError):
            get_demo_user()

    def test_database_service_errors(self):
        operations = [
            (get_demo_user, ()),
            (follow_club, (6,)),
            (unfollow_club, (6,)),
            (reset_demo_user, ()),
        ]

        for operation, args in operations:
            with self.subTest(operation=operation.__name__):
                with patch(
                    "services.demo_user.get_session_factory",
                    side_effect=SQLAlchemyError("Database unavailable"),
                ):
                    with self.assertRaises(DataUnavailableError):
                        operation(*args)

    def test_follow_integrity_error(self):
        with self.assertRaises(DataUnavailableError):
            follow_club(99999)

    def test_concurrent_duplicate_follow_recovery(self):
        session = MagicMock()
        session.scalar.side_effect = [None, Follow()]
        session.commit.side_effect = IntegrityError(
            "INSERT", {}, Exception("Duplicate follow")
        )

        factory = MagicMock()
        factory.return_value.__enter__.return_value = session

        expected = {
            "id": 1,
            "name": "Demo User",
            "followed_clubs": [6],
        }

        with patch(
            "services.demo_user.get_session_factory",
            return_value=factory,
        ), patch(
            "services.demo_user.get_demo_user",
            return_value=expected,
        ):
            self.assertEqual(follow_club(6), expected)

        session.rollback.assert_called_once()

    def test_unique_follow_constraint(self):
        follow_club(6)

        factory = self.app.extensions["db_session_factory"]

        with self.assertRaises(IntegrityError):
            with factory.begin() as session:
                session.add(Follow(user_id=1, club_id=6))

    def test_default_database_url(self):
        with patch.dict("os.environ", {"DATABASE_URL": ""}):
            self.assertEqual(
                get_database_url(),
                f"sqlite:///{DEFAULT_DATABASE}",
            )

    def test_postgresql_url_conversion(self):
        for prefix in ["postgres://", "postgresql://"]:
            with self.subTest(prefix=prefix):
                with patch.dict(
                    "os.environ",
                    {"DATABASE_URL": prefix + "localhost/clubsync"},
                ):
                    self.assertEqual(
                        get_database_url(),
                        "postgresql+psycopg://localhost/clubsync",
                    )



    def test_production_missing_database_url(self):
        with patch.dict("os.environ", {"RENDER": "true"}, clear=True):
            with self.assertRaisesRegex(
                RuntimeError, "DATABASE_URL is required in production"
            ):
                get_database_url()

    def test_production_empty_database_url(self):
        for url in ["", "   "]:
            with self.subTest(url=url):
                with patch.dict(
                    "os.environ",
                    {"RENDER": "true", "DATABASE_URL": url},
                    clear=True,
                ):
                    with self.assertRaisesRegex(
                        RuntimeError, "DATABASE_URL is required in production"
                    ):
                        get_database_url()

    def test_production_rejects_sqlite(self):
        with patch.dict(
            "os.environ",
            {"RENDER": "true", "DATABASE_URL": "sqlite:///:memory:"},
            clear=True,
        ):
            with self.assertRaisesRegex(
                RuntimeError, "Production requires a PostgreSQL database URL"
            ):
                get_database_url()

    def test_production_accepts_postgresql(self):
        for prefix in [
            "postgres://",
            "postgresql://",
            "postgresql+psycopg://",
        ]:
            with self.subTest(prefix=prefix):
                with patch.dict(
                    "os.environ",
                    {
                        "RENDER": "true",
                        "DATABASE_URL": prefix + "localhost/clubsync",
                    },
                    clear=True,
                ):
                    self.assertEqual(
                        get_database_url(),
                        "postgresql+psycopg://localhost/clubsync",
                    )

    def test_local_sqlite_fallback(self):
        with patch.dict("os.environ", {}, clear=True):
            self.assertEqual(
                get_database_url(),
                f"sqlite:///{DEFAULT_DATABASE}",
            )


if __name__ == "__main__":
    unittest.main()
