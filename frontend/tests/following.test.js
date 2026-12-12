/**
 * @vitest-environment jsdom
 */

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// A small stand-in for the Flask demo user. GET /api/events/personalized returns the
// events of the clubs followed on the "server", like the real endpoint.
const backend = vi.hoisted(() => ({ followed: [], hold: null, failFeed: false, feedHold: null }));

vi.mock('../src/services/api.js', async importOriginal => {
  const real = await importOriginal();
  const clubs = (await import('../../data/sample_clubs.json')).default;
  const events = (await import('../../data/sample_events.json')).default;
  const user = () => ({ id: 1, name: 'Demo User', followed_clubs: [...backend.followed] });
  const respond = async change => {
    if (backend.hold) await backend.hold;
    change();
    return user();
  };
  return {
    ...real,
    getClubs: vi.fn(async () => clubs),
    getEvents: vi.fn(async () => events),
    getMe: vi.fn(async () => user()),
    getPersonalizedEvents: vi.fn(async () => {
      if (backend.feedHold) await backend.feedHold;
      if (backend.failFeed) throw new real.ApiError('Data unavailable', 500);
      return events.filter(event => backend.followed.includes(event.club_id));
    }),
    followClub: vi.fn(id => respond(() => { if (!backend.followed.includes(id)) backend.followed.push(id); })),
    unfollowClub: vi.fn(id => respond(() => { backend.followed = backend.followed.filter(clubId => clubId !== id); })),
  };
});

let api;
let sampleEvents;
let isFollowing;
const main = () => document.querySelector('#main');
const cards = () => [...main().querySelectorAll('#following-results .event-card')];
const cardIds = () => cards().map(card => Number(card.querySelector('.event-title').dataset.event));
const count = () => main().querySelector('#following-count').textContent;

// Expectations come from the sample data, not fixed totals, so adding events does not break them.
const upcomingOf = clubIds => sampleEvents.filter(event => clubIds.includes(event.club_id) && new Date(event.end_time) > new Date());
const byId = (a, b) => a - b;

// The feed shows every upcoming event of these clubs and nothing else, and the count line agrees.
function expectFeedOf(clubIds) {
  for (const id of clubIds) expect(upcomingOf([id]), `club ${id} needs an upcoming sample event`).not.toHaveLength(0);
  const ids = cardIds();
  expect(ids.every(id => isFollowing(sampleEvents.find(event => event.id === id).club_id))).toBe(true);
  expect([...ids].sort(byId)).toEqual(upcomingOf(clubIds).map(event => event.id).sort(byId));
  expect(count()).toBe(`${ids.length} upcoming event${ids.length === 1 ? '' : 's'} from clubs you follow`);
}

// Opens the Following page from another route, so every visit is a fresh page load.
async function openFeed() {
  window.location.hash = '#/events';
  await vi.waitFor(() => expect(main().querySelector('#events-results')).not.toBeNull());
  window.location.hash = '#/following';
  await vi.waitFor(() => expect(count()).not.toMatch(/Loading/));
}

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-16T09:00:00-05:00'));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  document.body.innerHTML = '<header id="header"></header><main id="main" tabindex="-1"></main><dialog id="event-dialog"></dialog>';
  HTMLDialogElement.prototype.close = vi.fn();
  HTMLDialogElement.prototype.showModal = vi.fn();
  window.scrollTo = vi.fn();
  window.location.hash = '#/clubs';
  sampleEvents = (await import('../../data/sample_events.json')).default;
  api = await import('../src/services/api.js');
  ({ isFollowing } = await import('../src/services/follows.js'));
  await import('../src/main.js');
  await vi.waitFor(() => expect(document.querySelectorAll('.club-card')).toHaveLength(14));
});

afterAll(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('Following feed', () => {
  it('has a nav link that marks the page as current', async () => {
    const link = () => document.querySelector('#header nav a[href="#/following"]');
    expect(link().textContent).toBe('Following');
    expect(link().hasAttribute('aria-current')).toBe(false);
    await openFeed();
    expect(link().getAttribute('aria-current')).toBe('page');
    expect(document.title).toBe('Following · CCNY');
    expect(main().querySelector('h1').textContent).toBe('Following');
  });

  it('shows an empty state that points to the club directory when the user follows no clubs', async () => {
    backend.followed = [];
    await openFeed();
    expect(main().querySelector('.empty-state h2').textContent).toBe('You don’t follow any clubs yet');
    expect(main().querySelector('.empty-state a').getAttribute('href')).toBe('#/clubs');
    expect(cards()).toHaveLength(0);
  });

  it('shows a different empty state when the followed clubs have no upcoming events', async () => {
    // Move past the last sample event instead of relying on certain clubs having no events.
    const lastEnd = Math.max(...sampleEvents.map(event => new Date(event.end_time).getTime()));
    vi.setSystemTime(new Date(lastEnd + 1000));
    backend.followed = [1, 6];
    await openFeed();
    vi.setSystemTime(new Date('2026-11-16T09:00:00-05:00'));
    expect(main().querySelector('.empty-state h2').textContent).toBe('No upcoming events from your clubs');
    expect(main().querySelector('.empty-state a[href="#/clubs"]')).toBeNull();
    // Zero is what this state means, so this number does not depend on the sample data.
    expect(count()).toBe('0 upcoming events from clubs you follow');
  });

  it('renders the upcoming events of followed clubs only, with the shared event cards', async () => {
    backend.followed = [1, 6];
    const calls = api.getPersonalizedEvents.mock.calls.length;
    await openFeed();
    expect(api.getPersonalizedEvents).toHaveBeenCalledTimes(calls + 1);
    expectFeedOf([1, 6]);
    expect(main().querySelectorAll('#following-results .timeline-day').length).toBeGreaterThan(0);
  });

  it('leaves out events that have already ended', async () => {
    const [robotics] = upcomingOf([6]);
    vi.setSystemTime(new Date(new Date(robotics.end_time).getTime() + 1000));
    await openFeed();
    expect(cardIds()).not.toContain(robotics.id);
    vi.setSystemTime(new Date('2026-11-16T09:00:00-05:00'));
    await openFeed();
    expect(cardIds()).toContain(robotics.id);
  });

  it('opens event details from a feed card', async () => {
    const [robotics] = upcomingOf([6]);
    main().querySelector(`#following-results [data-event="${robotics.id}"]`).click();
    expect(document.querySelector('#dialog-title').textContent).toBe(robotics.title);
    expect(document.querySelector('#event-dialog [data-follow="6"]').getAttribute('aria-pressed')).toBe('true');
  });

  it('removes an unfollowed club’s events only once the request finishes, without refetching', async () => {
    const [robotics] = upcomingOf([6]);
    const calls = api.getPersonalizedEvents.mock.calls.length;
    let release;
    backend.hold = new Promise(resolve => { release = resolve; });
    document.querySelector('#event-dialog [data-follow="6"]').click();

    // onFollowChange() has fired for the request starting, but nothing has changed yet.
    expect(api.unfollowClub).toHaveBeenCalledWith(6);
    expect(cardIds()).toContain(robotics.id);

    backend.hold = null;
    release();
    await vi.waitFor(() => expect(cardIds()).not.toContain(robotics.id));
    expectFeedOf([1]);
    expect(api.getPersonalizedEvents).toHaveBeenCalledTimes(calls);
  });

  it('adds a newly followed club’s events from the loaded directory, without refetching', async () => {
    const [robotics] = upcomingOf([6]);
    const calls = api.getPersonalizedEvents.mock.calls.length;
    document.querySelector('#event-dialog [data-follow="6"]').click();
    await vi.waitFor(() => expect(cardIds()).toContain(robotics.id));
    expectFeedOf([1, 6]);
    expect(api.getPersonalizedEvents).toHaveBeenCalledTimes(calls);
  });

  it('switches to the no-follows empty state when the last club is unfollowed', async () => {
    backend.followed = [6];
    await openFeed();
    main().querySelector('#following-results [data-event]').click();
    document.querySelector('#event-dialog [data-follow="6"]').click();
    await vi.waitFor(() => expect(main().querySelector('.empty-state h2')?.textContent).toBe('You don’t follow any clubs yet'));
  });

  it('shows an inline error with Try again when the feed fails to load', async () => {
    backend.followed = [1];
    backend.failFeed = true;
    await openFeed();
    expect(main().querySelector('[role="alert"] h2').textContent).toBe('We couldn’t load your feed');
    expect(document.querySelector('#header nav')).not.toBeNull();

    backend.failFeed = false;
    main().querySelector('[data-retry-following]').click();
    await vi.waitFor(() => expectFeedOf([1]));
  });

  it('ignores a slow earlier load when the page was opened again', async () => {
    let release;
    backend.followed = [1];
    backend.feedHold = new Promise(resolve => { release = resolve; });
    window.location.hash = '#/events';
    await vi.waitFor(() => expect(main().querySelector('#events-results')).not.toBeNull());
    window.location.hash = '#/following';
    await vi.waitFor(() => expect(count()).toMatch(/Loading/));

    // Open the page again. This newer load answers right away.
    backend.feedHold = null;
    await openFeed();
    expectFeedOf([1]);

    // The first load now fails, but it is out of date, so the feed stays as it is.
    backend.failFeed = true;
    release();
    await new Promise(resolve => setTimeout(resolve, 0));
    backend.failFeed = false;
    expect(main().querySelector('[role="alert"]')).toBeNull();
    expectFeedOf([1]);
  });
});
