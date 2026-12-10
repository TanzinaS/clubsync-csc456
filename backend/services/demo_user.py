from sqlalchemy import select, delete
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from models.database import User, Follow
from services.sample_data import (
    get_session_factory,
    DataUnavailableError,
)

DEMO_USER_ID = 1


def get_demo_user():
    try:
        with get_session_factory()() as session:
            user = session.get(User, DEMO_USER_ID)

            if user is None:
                raise DataUnavailableError("Demo user unavailable")

            followed_clubs = session.scalars(
                select(Follow.club_id)
                .where(Follow.user_id == DEMO_USER_ID)
                .order_by(Follow.id)
            ).all()

            return {
                "id": user.id,
                "name": user.name,
                "followed_clubs": list(followed_clubs),
            }
    except SQLAlchemyError as error:
        raise DataUnavailableError(
            "Unable to load demo user"
        ) from error


def follow_club(club_id):
    try:
        with get_session_factory()() as session:
            existing = session.scalar(
                select(Follow).where(
                    Follow.user_id == DEMO_USER_ID,
                    Follow.club_id == club_id,
                )
            )

            if existing is None:
                session.add(
                    Follow(
                        user_id=DEMO_USER_ID,
                        club_id=club_id,
                    )
                )
                try:
                    session.commit()
                except IntegrityError:
                    session.rollback()
                    existing = session.scalar(
                        select(Follow).where(
                            Follow.user_id == DEMO_USER_ID,
                            Follow.club_id == club_id,
                        )
                    )
                    if existing is None:
                        raise

        return get_demo_user()

    except SQLAlchemyError as error:
        raise DataUnavailableError(
            "Unable to follow club"
        ) from error


def unfollow_club(club_id):
    try:
        with get_session_factory().begin() as session:
            session.execute(
                delete(Follow).where(
                    Follow.user_id == DEMO_USER_ID,
                    Follow.club_id == club_id,
                )
            )

        return get_demo_user()

    except SQLAlchemyError as error:
        raise DataUnavailableError(
            "Unable to unfollow club"
        ) from error


def reset_demo_user():
    try:
        with get_session_factory().begin() as session:
            session.execute(
                delete(Follow).where(
                    Follow.user_id == DEMO_USER_ID
                )
            )
    except SQLAlchemyError as error:
        raise DataUnavailableError(
            "Unable to reset demo user"
        ) from error
