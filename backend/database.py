import os
from pathlib import Path

from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from models.database import Base


DEFAULT_DATABASE = Path(__file__).resolve().parent / "clubsync.db"


def get_database_url(database_url=None):
    url = (database_url or os.getenv("DATABASE_URL", "")).strip()
    is_production = bool(os.getenv("RENDER"))

    if not url:
        if is_production:
            raise RuntimeError(
                "DATABASE_URL is required in production."
            )
        return f"sqlite:///{DEFAULT_DATABASE}"

    if url.startswith("postgres://"):
        url = url.replace(
            "postgres://", "postgresql+psycopg://", 1
        )
    elif url.startswith("postgresql://"):
        url = url.replace(
            "postgresql://", "postgresql+psycopg://", 1
        )

    if is_production and not url.startswith("postgresql+psycopg://"):
        raise RuntimeError(
            "Production requires a PostgreSQL database URL."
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
