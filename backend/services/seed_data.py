import json
from pathlib import Path

from models.database import Club, Event, User


DATA_DIR = Path(__file__).resolve().parents[2] / "data"


def read_seed_file(filename):
    with (DATA_DIR / filename).open(
        "r", encoding="utf-8"
    ) as file:
        return json.load(file)


def seed_database(session_factory):
    clubs = read_seed_file("sample_clubs.json")
    events = read_seed_file("sample_events.json")

    with session_factory.begin() as session:
        for club in clubs:
            session.merge(Club(**club))

        session.flush()

        for event in events:
            session.merge(Event(**event))

        if session.get(User, 1) is None:
            session.add(User(id=1, name="Demo User"))
