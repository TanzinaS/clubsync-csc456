from unittest.mock import patch

with patch.dict("os.environ", {"DATABASE_URL": "sqlite:///:memory:"}):
    from app import create_app


class DatabaseTestMixin:
    def setUp(self):
        super().setUp()

        self.app = create_app("sqlite:///:memory:")
        self.app.config["TESTING"] = True

        self.addCleanup(
            self.app.extensions["db_engine"].dispose
        )

        self.context = self.app.app_context()
        self.context.push()
        self.addCleanup(self.context.pop)

        self.client = self.app.test_client()
