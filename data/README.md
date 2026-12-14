## Seed Data Fields

These fields match the V1 API contract and are used to seed the database.

**Club:** `id`, `name`, `category`, `description`, `contact_email`

**Event:** `id`, `club_id`, `title`, `description`, `start_time`, `end_time`, `location`, `tags`

See the confirmed schemas and field requirements in
[Section 3.2 — Club](../docs/API_CONTRACT.md#32-club) and
[Section 3.3 — Event](../docs/API_CONTRACT.md#33-event).

Times use ISO 8601 format with the New York time zone offset (e.g. `2026-10-20T12:30:00-04:00`).

Do not put real student personal information in this folder.

## Frontend sample schedule

The JSON files contain fictional clubs and events linked by `club_id`. These files are database seed inputs, not the live API data source. All timestamps include the New York UTC offset. The sample schedule contains 22 events spanning November 10–December 21, 2026, providing past and upcoming events for calendar navigation and event filtering.

Use the first entry in an event's `tags` array for its display category: Tech, Cultural, Arts, Academic, Sports, Faith, Social, Community Service, or Other. Original club categories such as Engineering and Media are mapped to these display categories in `frontend/src/services/directory.js`.

The Flask endpoints `/api/clubs` and `/api/events` read clubs and events from the database. The frontend loads this data through the API rather than importing the JSON files directly.

## How to Add a Club or Event

1. Append new records to the appropriate sample JSON file using new, unique integer IDs. Never renumber existing records.
2. Ensure all required fields follow the confirmed API contract.
3. For new events, use a `club_id` that matches an existing club.
4. Use ISO 8601 timestamps with the correct New York UTC offset (`-04:00` during daylight saving time or `-05:00` during standard time). Ensure `end_time` is after `start_time`.
5. Ensure each event has a non-empty `tags` array with a valid display category as its first entry.
6. Run the data validation tests introduced in [Issue #29](https://github.com/TanzinaS/clubsync-csc456/issues/29) from the repository root:

   ```bash
   python -m unittest discover -s tests/backend -p "test_data_validation.py" -v
   ```

7. Update any affected backend and frontend test counts or expectations. Derive counts dynamically from the seed files where possible.
8. Restart the backend to rerun database seeding.

Seeding inserts new records and updates existing records by ID without duplicating records or deleting saved follows. Event counts are determined dynamically from the seed files.


