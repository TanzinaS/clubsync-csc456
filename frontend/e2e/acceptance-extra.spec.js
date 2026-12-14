
import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const API = 'http://127.0.0.1:5001';
const TEST_DATE = new Date('2026-11-16T09:00:00-05:00');

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(TEST_DATE);
});

async function getEvents(request) {
  const response = await request.get(`${API}/api/events`);

  expect(response.ok()).toBeTruthy();

  return await response.json();
}

async function getUpcomingEvents(request) {
  const events = await getEvents(request);

  return events.filter(
    event => new Date(event.end_time) > TEST_DATE
  );
}

async function resetFollows(request) {
  const response = await request.get(`${API}/api/me`);

  expect(response.ok()).toBeTruthy();

  const user = await response.json();

  for (const clubId of user.followed_clubs) {
    const result = await request.post(
      `${API}/api/clubs/${clubId}/unfollow`
    );

    expect(result.ok()).toBeTruthy();
  }
}

async function expectEventResults(page, events) {
  const expectedCount =
    `${events.length} upcoming event${events.length === 1 ? '' : 's'}`;

  await expect(page.locator('#events-count'))
    .toHaveText(expectedCount);

  await expect(page.locator('#events-results .event-card'))
    .toHaveCount(events.length);

  for (const event of events) {
    await expect(
      page.locator(
        `#events-results .event-title[data-event="${event.id}"]`
      )
    ).toBeVisible();
  }
}

// Calendar navigation

test('navigates between calendar weeks and returns to Today', async ({ page }) => {
  await page.goto('/#/calendar');

  const subtitle = page.locator('.calendar-subtitle');

  await expect(subtitle).toBeVisible();

  const originalWeek = await subtitle.textContent();

  await page.getByRole('button', {
    name: 'Previous week'
  }).click();

  await expect(subtitle).not.toHaveText(originalWeek);

  await expect(subtitle).toContainText('Nov 9');

  await page.getByRole('button', {
    name: 'Next week'
  }).click();

  await expect(subtitle).toHaveText(originalWeek);

  await page.getByRole('button', {
    name: 'Next week'
  }).click();

  await expect(subtitle).toContainText('Nov 23');

  await page.getByRole('button', {
    name: 'Today',
    exact: true
  }).click();

  await expect(subtitle).toHaveText(originalWeek);
});

// Empty calendar week

test('shows an empty calendar week and jumps to the next event', async ({ page }) => {
  await page.goto('/#/calendar');

  const previous = page.getByRole('button', {
    name: 'Previous week'
  });

  for (let i = 0; i < 10; i++) {
    await previous.click();
  }

  await expect(page.locator('.calendar-empty'))
    .toBeVisible();

  await expect(page.locator('.calendar-empty'))
    .toContainText('No events scheduled for these dates.');

  await expect(page.locator('.calendar-event'))
    .toHaveCount(0);

  await page.getByRole('button', {
    name: 'Go to next event'
  }).click();

  await expect(page.locator('.calendar-empty'))
    .toHaveCount(0);

  await expect(page.locator('.calendar-event').first())
    .toBeVisible();
});

// Calendar file download

test('downloads a valid ICS file from a calendar event', async ({ page, request }) => {
  const events = await getEvents(request);

  await page.goto('/#/calendar');

  const eventButton = page.locator('.calendar-event').first();

  await expect(eventButton).toBeVisible();

  const eventId = Number(
    await eventButton.getAttribute('data-event')
  );

  const event = events.find(item => item.id === eventId);

  expect(event).toBeDefined();

  await eventButton.click();

  const dialog = page.locator('#event-dialog');

  await expect(dialog).toBeVisible();

  await expect(dialog.locator('#dialog-title'))
    .toHaveText(event.title);

  const downloadPromise = page.waitForEvent('download');

  await dialog.getByRole('button', {
    name: 'Add to my calendar'
  }).click();

  const download = await downloadPromise;

  expect(download.suggestedFilename())
    .toBe(`campus-event-${eventId}.ics`);

  const filePath = await download.path();

  expect(filePath).toBeTruthy();

  const content = (await readFile(filePath, 'utf8'))
    .replace(/\r\n[ \t]/g, '');

  const stamp = value => new Date(value)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');

  const escapeText = value => String(value)
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');

  expect(content).toContain('BEGIN:VCALENDAR');
  expect(content).toContain('BEGIN:VEVENT');

  expect(content)
    .toContain(`SUMMARY:${escapeText(event.title)}`);

  expect(content)
    .toContain(`DTSTART:${stamp(event.start_time)}`);

  expect(content)
    .toContain(`DTEND:${stamp(event.end_time)}`);

  expect(content)
    .toContain(`LOCATION:${escapeText(event.location)}`);

  expect(content).toContain('END:VEVENT');
  expect(content).toContain('END:VCALENDAR');
});

// Category filtering

test('filters upcoming events by category', async ({ page, request }) => {
  const upcoming = await getUpcomingEvents(request);

  const expected = upcoming.filter(
    event => event.tags[0] === 'Tech'
  );

  expect(expected.length).toBeGreaterThan(0);

  await page.goto('/#/events');

  const techFilter = page.locator(
    '[data-category="Tech"]'
  );

  await techFilter.click();

  await expect(techFilter)
    .toHaveAttribute('aria-pressed', 'true');

  await expectEventResults(page, expected);
});

// Club filtering

test('filters upcoming events by club', async ({ page, request }) => {
  const upcoming = await getUpcomingEvents(request);

  expect(upcoming.length).toBeGreaterThan(0);

  const clubId = upcoming[0].club_id;

  const expected = upcoming.filter(
    event => event.club_id === clubId
  );

  await page.goto('/#/events');

  await page.locator('#club-filter')
    .selectOption(String(clubId));

  await expectEventResults(page, expected);
});

// Backend failure and retry

test('shows an error when the API is unavailable and recovers after retry', async ({ page }) => {
  const clubsRoute = `${API}/api/clubs`;
  const eventsRoute = `${API}/api/events`;

  await page.route(clubsRoute, route => route.abort());
  await page.route(eventsRoute, route => route.abort());

  await page.goto('/#/clubs');

  const retryButton = page.getByRole('button', {
    name: 'Try again',
    exact: true
  });

  await expect(page.locator('#main [role="alert"]'))
    .toBeVisible({ timeout: 20000 });

  await expect(retryButton).toBeVisible();

  // Restore access to the real Flask backend.
  await page.unroute(clubsRoute);
  await page.unroute(eventsRoute);

  await retryButton.click();

  await expect(page.locator('#clubs-results .club-card'))
    .toHaveCount(14);

  await expect(page.locator('#main [role="alert"]'))
    .toHaveCount(0);
});

// Follow persistence and personalized feed

test('follows a club, persists after refresh, and removes its events after unfollowing', async ({ page, request }) => {
  await resetFollows(request);

  try {
    const upcoming = await getUpcomingEvents(request);

    expect(upcoming.length).toBeGreaterThan(0);

    const clubId = upcoming[0].club_id;

    const expected = upcoming.filter(
      event => event.club_id === clubId
    );

    await page.goto('/#/clubs');

    const followButton = page.locator(
      `#clubs-results [data-follow="${clubId}"]`
    );

    await expect(followButton)
      .toHaveAttribute('aria-pressed', 'false');

    const followResponse = page.waitForResponse(response =>
      response.url() === `${API}/api/clubs/${clubId}/follow`
      && response.request().method() === 'POST'
    );

    await followButton.click();

    expect((await followResponse).ok()).toBeTruthy();

    await expect(followButton)
      .toHaveAttribute('aria-pressed', 'true');

    await page.reload();

    await expect(followButton)
      .toHaveAttribute('aria-pressed', 'true');

    await page.getByRole('navigation', {
      name: 'Main navigation'
    }).getByRole('link', {
      name: 'Following',
      exact: true
    }).click();

    await expect(
      page.locator('#following-results .event-card')
    ).toHaveCount(expected.length);

    for (const event of expected) {
      await expect(
        page.locator(
          `#following-results .event-title[data-event="${event.id}"]`
        )
      ).toBeVisible();
    }

    await page.getByRole('navigation', {
      name: 'Main navigation'
    }).getByRole('link', {
      name: 'Clubs',
      exact: true
    }).click();

    await expect(followButton)
      .toHaveAttribute('aria-pressed', 'true');

    const unfollowResponse = page.waitForResponse(response =>
      response.url() === `${API}/api/clubs/${clubId}/unfollow`
      && response.request().method() === 'POST'
    );

    await followButton.click();

    expect((await unfollowResponse).ok()).toBeTruthy();

    await expect(followButton)
      .toHaveAttribute('aria-pressed', 'false');

    await page.getByRole('navigation', {
      name: 'Main navigation'
    }).getByRole('link', {
      name: 'Following',
      exact: true
    }).click();

    await expect(
      page.locator('#following-results .event-card')
    ).toHaveCount(0);

    await expect(
      page.locator('#following-results')
        .getByRole('heading', {
          name: 'You don’t follow any clubs yet'
        })
    ).toBeVisible();

    const response = await request.get(`${API}/api/me`);

    expect(response.ok()).toBeTruthy();

    const user = await response.json();

    expect(user.followed_clubs).toHaveLength(0);

  } finally {
    // Leave the local demo user clean for other tests.
    await resetFollows(request);
  }
});
