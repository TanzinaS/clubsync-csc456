
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const sampleEvents = JSON.parse(readFileSync(
  new URL('../../data/sample_events.json', import.meta.url),
  'utf8'
));

const sampleClubs = JSON.parse(readFileSync(
  new URL('../../data/sample_clubs.json', import.meta.url),
  'utf8'
));

const API = 'http://127.0.0.1:5001';
const TEST_DATE = new Date('2026-11-16T09:00:00-05:00');

test.beforeEach(async ({ page }) => {
  // Keep the sample events upcoming during testing.
  await page.clock.setFixedTime(TEST_DATE);
});

test('loads all clubs from the Flask backend', async ({ page, request }) => {
  const response = await request.get(`${API}/api/clubs`);
  expect(response.ok()).toBeTruthy();

  const clubs = await response.json();

  expect(clubs).toHaveLength(14);

  expect(clubs.map(club => club.id).sort((a, b) => a - b))
    .toEqual(
      sampleClubs.map(club => club.id).sort((a, b) => a - b)
    );

  await page.goto('/#/clubs');

  await expect(page.locator('#clubs-results .club-card'))
    .toHaveCount(clubs.length);

  await expect(page.locator('#clubs-count'))
    .toContainText(`${clubs.length} clubs`);
});

test('loads events from Flask', async ({ page, request }) => {
  const response = await request.get(`${API}/api/events`);
  expect(response.ok()).toBeTruthy();

  const events = await response.json();

  // Verify the API contains every event from the seed data.
  expect(events).toHaveLength(sampleEvents.length);

  expect(events.map(event => event.id).sort((a, b) => a - b))
    .toEqual(
      sampleEvents.map(event => event.id).sort((a, b) => a - b)
    );

  const upcoming = events.filter(
    event => new Date(event.end_time) > TEST_DATE
  );

  await page.goto('/#/events');

  const expectedCount =
    `${upcoming.length} upcoming event${upcoming.length === 1 ? '' : 's'}`;

  await expect(page.locator('#events-count'))
    .toHaveText(expectedCount);

  await expect(page.locator('#events-results .event-card'))
    .toHaveCount(upcoming.length);

  // Use event IDs instead of titles to support recurring events.
  for (const event of upcoming) {
    await expect(
      page.locator('#events-results')
        .locator(`.event-title[data-event="${event.id}"]`)
    ).toBeVisible();
  }
});

test('filters events and opens the correct details', async ({ page, request }) => {
  const response = await request.get(`${API}/api/events`);
  expect(response.ok()).toBeTruthy();

  const events = await response.json();

  const upcoming = events.filter(
    event => new Date(event.end_time) > TEST_DATE
  );

  // Search also matches club names and locations.
  const searchText = item => {
    const club = sampleClubs.find(
      club => club.id === item.club_id
    );

    return `${item.title} ${club?.name ?? ''} ${item.location}`
      .toLowerCase();
  };

  // Select an event whose title produces exactly one result.
  const event = upcoming.find(item =>
    upcoming.filter(other =>
      searchText(other).includes(item.title.toLowerCase())
    ).length === 1
  );

  expect(event).toBeDefined();

  await page.goto('/#/events');

  const search = page.getByRole('searchbox', {
    name: 'Search events, clubs, places'
  });

  await search.fill(event.title);

  await expect(page.locator('#events-count'))
    .toHaveText('1 upcoming event');

  await expect(page.locator('#events-results .event-card'))
    .toHaveCount(1);

  await page.locator('#events-results')
    .locator(`.event-title[data-event="${event.id}"]`)
    .click();

  const dialog = page.locator('#event-dialog');

  await expect(dialog).toBeVisible();

  await expect(dialog.locator('#dialog-title'))
    .toHaveText(event.title);

  await expect(dialog)
    .toContainText(event.location);

  await expect(dialog)
    .toContainText(event.description);

  await dialog.getByRole('button', {
    name: 'Close event details'
  }).click();

  await expect(dialog).not.toBeVisible();
});
