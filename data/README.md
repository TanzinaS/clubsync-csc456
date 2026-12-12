## Seed Data Fields

These fields match the V1 API contract and are used to seed the database.

**Club:** `id`, `name`, `category`, `description`, `contact_email`

**Event:** `id`, `club_id`, `title`, `description`, `start_time`, `end_time`, `location`, `tags`

Times use ISO 8601 format with the New York time zone offset (e.g. `2026-10-20T12:30:00-04:00`).

Do not put real student personal information in this folder.

## Frontend sample schedule

The JSON files contain fictional clubs and events linked by `club_id`. These files are database seed inputs, not the live API data source. All timestamps include the New York UTC offset. The sample schedule contains 22 events spanning November 10–December 21, 2026, providing past and upcoming events for calendar navigation and event filtering.

Use the first entry in an event's `tags` array for its display category: Tech, Cultural, Arts, Academic, Sports, Faith, Social, Community Service, or Other. Original club categories such as Engineering and Media are mapped to these display categories in `frontend/src/services/directory.js`.

The Flask endpoints read clubs and events from the database.

## Updating Seed Data

1. Update the appropriate sample JSON file.
2. Preserve existing record IDs.
3. Restart the backend to rerun database seeding.

Seeding inserts new records and updates existing records by ID without duplicating records or deleting saved follows. Event counts are determined dynamically from the seed files.

