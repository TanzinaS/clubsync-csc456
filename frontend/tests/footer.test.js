/**
 * @vitest-environment jsdom
 */

import { afterAll, beforeAll, expect, it, vi } from 'vitest';

vi.mock('../src/services/api.js', async importOriginal => ({
  ...(await importOriginal()),
  getClubs: vi.fn(async () => (await import('../../data/sample_clubs.json')).default),
  getEvents: vi.fn(async () => (await import('../../data/sample_events.json')).default),
  getMe: vi.fn(async () => ({ id: 1, name: 'Demo User', followed_clubs: [] })),
}));

const main = () => document.querySelector('#main');
const footers = () => document.querySelectorAll('footer.site-footer');

async function goTo(hash) {
  main().innerHTML = '';
  window.location.hash = hash;
  await vi.waitFor(() => expect(main().innerHTML).not.toBe(''));
}

beforeAll(async () => {
  document.body.innerHTML = '<header id="header"></header><main id="main" tabindex="-1"></main><dialog id="event-dialog"></dialog>';
  window.scrollTo = vi.fn();
  window.location.hash = '#/clubs';
  await import('../src/main.js');
  // The footer is there while the directory is still loading.
  expect(main().querySelector('.load-state')).not.toBeNull();
  expect(footers()).toHaveLength(1);
  await vi.waitFor(() => expect(main().querySelector('.club-card')).not.toBeNull());
});

afterAll(() => vi.restoreAllMocks());

it.each(['#/', '#/events', '#/clubs', '#/calendar', '#/signin', '#/signup', '#/no-such-page'])('shows one footer after the content on %s', async hash => {
  await goTo(hash);
  expect(footers()).toHaveLength(1);
  expect(main().nextElementSibling).toBe(footers()[0]);
});

it('links only to pages that exist in the app', async () => {
  const hrefs = [...footers()[0].querySelectorAll('a')].map(link => link.getAttribute('href'));
  expect(hrefs).toEqual(expect.arrayContaining(['#/', '#/events', '#/clubs', '#/calendar']));
  for (const href of new Set(hrefs)) {
    await goTo(href);
    expect(document.title).not.toMatch(/Page not found/);
  }
});
