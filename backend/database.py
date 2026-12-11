import os
from pathlib import Path

from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from models.database import Base


DEFAULT_DATABASE = Path(__file__).resolve().parent / "clubsync.db"


def get_database_url(database_url=None):
    url = (database_url or os.getenv("DATABASE_URL", "")).strip()

    if not url:
        return f"sqlite:///{DEFAULT_DATABASE}"

    if url.startswith("postgres://"):
        return url.replace(
            "postgres://", "postgresql+psycopg://", 1
        )

    if url.startswith("postgresql://"):
        return url.replace(
            "postgresql://", "postgresql+psycopg://", 1
        )

    return url


def build_engine(database_url=None):
    url = get_database_url(database_url)
    engine = create_engine(url, pool_pre_ping=True)

    if engine.dialect.name == "sqlite":
        @event.listens_for(engine, "connect")
        def enable_foreign_keys(connection, record):
            cursor = connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

    return engine


def initialize_database(engine):
    Base.metadata.create_all(engine)


def create_session_factory(engine):
    return sessionmaker(bind=engine, expire_on_commit=False)
