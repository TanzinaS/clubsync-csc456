
import { test, expect } from '@playwright/test';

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
  expect(events.length).toBeGreaterThan(0);

  const upcoming = events.filter(
    event => new Date(event.end_time) > TEST_DATE
  );

  await page.goto('/#/events');

  await expect(page.locator('#events-count'))
    .toHaveText(`${upcoming.length} upcoming events`);

  for (const event of upcoming) {
    await expect(
      page.locator('#events-results')
        .getByRole('button', { name: event.title, exact: true })
    ).toBeVisible();
  }
});

test('filters events and opens the correct details', async ({ page, request }) => {
  const response = await request.get(`${API}/api/events`);
  expect(response.ok()).toBeTruthy();

  const events = await response.json();
  const event = events.find(
    item => new Date(item.end_time) > TEST_DATE
  );

  expect(event).toBeDefined();

  await page.goto('/#/events');

  const search = page.getByRole('searchbox', {
    name: 'Search events, clubs, places'
  });

  await search.fill(event.title);

  await expect(page.locator('#events-count'))
    .toContainText('1 upcoming event');

  await page.locator('#events-results')
    .getByRole('button', { name: event.title, exact: true })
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
