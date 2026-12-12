from datetime import datetime, timezone
from flask import Blueprint, jsonify, request, Response
from services.demo_user import get_demo_user
from services.sample_data import load_sample_events, sorted_events, get_event

events_bp = Blueprint("events", __name__)





# Issues #82: Return all events (paste and future),
# optionally filtered by club ID and sorted chronologically.
@events_bp.get("/api/events")
def get_events():
    events = load_sample_events()

    club_id = request.args.get("club_id")

    if club_id is not None:
        try:
            club_id = int(club_id)
        except ValueError:
            return jsonify({"error": "Invalid club_id"}), 400

        events = [
            event for event in events
            if event["club_id"] == club_id
        ]

    events = sorted_events(events)
    return jsonify(events)

@events_bp.get("/api/events/personalized")
def get_personalized_events():
    user = get_demo_user()
    followed_clubs = user["followed_clubs"]

    events = load_sample_events()

    personalized_events = [
        event for event in events
        if event["club_id"] in followed_clubs
    ]
    
    personalized_events = sorted_events(personalized_events)

    return jsonify(personalized_events), 200

# Issue #16: Return a specific event by its ID.
@events_bp.get("/api/events/<int:event_id>")
def get_event_details(event_id):
    event = get_event(event_id)

    if event is not None:
        return jsonify(event), 200

    return jsonify({"error": "Event not found"}), 404


def escape_ics(value):
    return (
        str(value)
        .replace("\\", "\\\\")
        .replace("\r\n", "\n")
        .replace("\r", "\n")
        .replace("\n", "\\n")
        .replace(",", "\\,")
        .replace(";", "\\;")
    )

def fold_ics_line(line):
    folded = []
    current = ""
    limit = 75

    for char in line:
        char_size = len(char.encode("utf-8"))

        if len(current.encode("utf-8")) + char_size > limit:
            folded.append(current)
            current = " " + char

        else:
            current += char

    folded.append(current)
    return "\r\n".join(folded)

@events_bp.get("/api/events/<int:event_id>/calendar")
def export_event_calendar(event_id):
    event = get_event(event_id)

    if event is None:
        return jsonify({"error": "Event not found"}), 404

    start = datetime.fromisoformat(event["start_time"].replace("Z", "+00:00"))
    end = datetime.fromisoformat(event["end_time"].replace("Z", "+00:00"))

    start_utc = start.astimezone(timezone.utc)
    end_utc = end.astimezone(timezone.utc)

    ics_content = "\r\n".join(
        fold_ics_line(line) for line in [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//ClubSync//Calendar Export//EN",
        "BEGIN:VEVENT",
        f"UID:clubsync-event-{event_id}@clubsync.local",
        f"DTSTAMP:{datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')}",
        f"DTSTART:{start_utc.strftime('%Y%m%dT%H%M%SZ')}",
        f"DTEND:{end_utc.strftime('%Y%m%dT%H%M%SZ')}",
        f"SUMMARY:{escape_ics(event['title'])}",
        f"DESCRIPTION:{escape_ics(event['description'])}",
        f"LOCATION:{escape_ics(event['location'])}",
        "END:VEVENT",
        "END:VCALENDAR",
        ""
    ])

    return Response(
        ics_content,
        mimetype="text/calendar",
        headers={
            "Content-Disposition":
                f'attachment; filename="event_{event_id}.ics"'
        }
    )
