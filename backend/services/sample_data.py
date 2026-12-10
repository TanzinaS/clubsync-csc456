from datetime import datetime

from flask import current_app
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError

from models.database import Club, Event
from services.seed_data import DATA_DIR


class DataUnavailableError(Exception):
    pass


def get_session_factory():
    return current_app.extensions["db_session_factory"]


def club_to_dict(club):
    return {
        "id": club.id,
        "name": club.name,
        "category": club.category,
        "description": club.description,
        "contact_email": club.contact_email,
    }


def event_to_dict(event):
    return {
        "id": event.id,
        "club_id": event.club_id,
        "title": event.title,
        "description": event.description,
        "start_time": event.start_time,
        "end_time": event.end_time,
        "location": event.location,
        "tags": event.tags,
    }


def load_sample_clubs():
    try:
        with get_session_factory()() as session:
            clubs = session.scalars(
                select(Club).order_by(Club.id)
            ).all()
            return [club_to_dict(club) for club in clubs]
    except SQLAlchemyError as error:
        raise DataUnavailableError(
            "Unable to load club data"
        ) from error


def load_sample_events():
    try:
        with get_session_factory()() as session:
            events = session.scalars(
                select(Event).order_by(Event.id)
            ).all()
            return [event_to_dict(event) for event in events]
    except SQLAlchemyError as error:
        raise DataUnavailableError(
            "Unable to load event data"
        ) from error


def get_club(club_id):
    return next(
        (club for club in load_sample_clubs()
         if club["id"] == club_id),
        None,
    )


def get_event(event_id):
    return next(
        (event for event in load_sample_events()
         if event["id"] == event_id),
        None,
    )


def sorted_events(events):
    return sorted(
        events,
        key=lambda event: (
            datetime.fromisoformat(
                event["start_time"].replace("Z", "+00:00")
            ),
            event["id"],
        ),
    )
