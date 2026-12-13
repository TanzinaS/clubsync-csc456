/**
 * @vitest-environment jsdom
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { addDays, dayKey, startOfWeek } from '../src/services/directory.js';

// A small stand-in for the Flask demo user, like the one in following.test.js.
const backend = vi.hoisted(() => ({ followed: [], hold: null, fail: false }));

vi.mock('../src/services/api.js', async importOriginal => {
  const real = await importOriginal();
  const clubs = (await import('../../data/sample_clubs.json')).default;
  const events = (await import('../../data/sample_events.json')).default;
  const user = () => ({ id: 1, name: 'Demo User', followed_clubs: [...backend.followed] });
  const respond = async change => {
    if (backend.hold) await backend.hold;
    if (backend.fail) throw new real.ApiError('Data unavailable', 500);
    change();
    return user();
  };
  return {
    ...real,
    getClubs: vi.fn(async () => clubs),
    getEvents: vi.fn(async () => events),
    getMe: vi.fn(async () => user()),
    getPersonalizedEvents: vi.fn(async () => events.filter(event => backend.followed.includes(event.club_id))),
    followClub: vi.fn(id => respond(() => { if (!backend.followed.includes(id)) backend.followed.push(id); })),
    unfollowClub: vi.fn(id => respond(() => { backend.followed = backend.followed.filter(clubId => clubId !== id); })),
  };
});

let api;
let calendar;
let follows;
let sampleEvents;
const main = () => document.querySelector('#main');
const filter = () => main().querySelector('[data-calendar-following]');
const isOn = () => filter().getAttribute('aria-pressed') === 'true';
const subtitle = () => main().querySelector('.calendar-subtitle').textContent;
const emptyTitle = () => main().querySelector('.empty-state h2')?.textContent;
const week = direction => main().querySelector(`[data-week="${direction}"]`).click();
const byId = (a, b) => a - b;
const idsIn = selector => [...main().querySelectorAll(selector)].map(node => Number(node.dataset.event)).sort(byId);

// Expectations come from the sample data, so adding events does not break them.
const weekOf = event => startOfWeek(dayKey(event.start_time));
const expectedIds = (monday, clubIds) => sampleEvents
  .filter(event => weekOf(event) === monday && (!clubIds || clubIds.includes(event.club_id)))
  .map(event => event.id).sort(byId);

// The desktop grid and the mobile agenda must always agree.
function expectEvents(ids) {
  expect(idsIn('.calendar-event')).toEqual(ids);
  expect(idsIn('.mobile-agenda .event-title')).toEqual(ids);
}

const setFilter = on => { if (isOn() !== on) filter().click(); };
async function setFollows(ids) {
  backend.followed = [...ids];
  await follows.loadFollows();
}
// The follow button lives in the event dialog, which stays open over the calendar.
const openEvent = id => document.querySelector(`.calendar-event[data-event="${id}"]`).click();
const clickFollow = clubId => document.querySelector(`#event-dialog [data-follow="${clubId}"]`).click();

// The busiest week of the sample data, and two clubs with events in it.
let monday;
let clubA;
let clubB;

beforeAll(async () => {
  sampleEvents = (await import('../../data/sample_events.json')).default;
  const weeks = [...new Set(sampleEvents.map(weekOf))];
  const clubsIn = start => [...new Set(sampleEvents.filter(event => weekOf(event) === start).map(event => event.club_id))];
  monday = weeks.sort((a, b) => clubsIn(b).length - clubsIn(a).length)[0];
  expect(clubsIn(monday).length, 'the sample data needs a week with events of three clubs').toBeGreaterThanOrEqual(3);
  [clubA, clubB] = clubsIn(monday);

  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${monday}T12:00:00Z`));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  document.body.innerHTML = '<header id="header"></header><main id="main" tabindex="-1"></main><dialog id="event-dialog"></dialog>';
  HTMLDialogElement.prototype.close = vi.fn();
  HTMLDialogElement.prototype.showModal = vi.fn();
  window.scrollTo = vi.fn();
  window.location.hash = '#/calendar';
  api = await import('../src/services/api.js');
  calendar = await import('../src/pages/calendar.js');
  follows = await import('../src/services/follows.js');
  await import('../src/main.js');
  await vi.waitFor(() => expect(filter()).not.toBeNull());
});

beforeEach(async () => {
  backend.hold = null;
  backend.fail = false;
  week('today');
  setFilter(false);
  await setFollows([]);
});

afterAll(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('calendar Following filter', () => {
  it('is off by default and shows every event of the week, whatever the user follows', async () => {
    vi.resetModules();
    const fresh = await import('../src/pages/calendar.js');
    expect(fresh.calendarPage()).toContain('aria-pressed="false">Following</button>');
    await setFollows([clubA]);
    expectEvents(expectedIds(monday));
    expect(subtitle()).not.toContain('from clubs you follow');
  });

  it('shows only events of followed clubs when on, and every event again when off', async () => {
    await setFollows([clubA, clubB]);
    filter().focus();
    filter().click();
    const ids = expectedIds(monday, [clubA, clubB]);
    expect(ids.length).toBeLessThan(expectedIds(monday).length);
    expect(isOn()).toBe(true);
    expect(document.activeElement).toBe(filter());
    expectEvents(ids);
    expect(subtitle()).toContain(`${ids.length} events from clubs you follow`);

    filter().click();
    expect(isOn()).toBe(false);
    expectEvents(expectedIds(monday));
  });

  it('points to the club directory when the user follows no clubs', () => {
    setFilter(true);
    expect(emptyTitle()).toBe('You don’t follow any clubs yet');
    expect(main().querySelector('.empty-state a').getAttribute('href')).toBe('#/clubs');
    expectEvents([]);
  });

  it('shows a different message when followed clubs have no events this week, and jumps to their next one', async () => {
    // Start one week after the last sample event, so that week is empty for its club.
    const later = [...sampleEvents].sort((a, b) => new Date(b.start_time) - new Date(a.start_time))[0];
    const club = later.club_id;
    await setFollows([club]);
    setFilter(true);
    vi.setSystemTime(new Date(new Date(later.start_time).getTime() - 1000));
    week('today');
    week('1');
    expect(emptyTitle()).toBe('No events from your clubs this week');
    expect(main().querySelector('.empty-state a[href="#/clubs"]')).toBeNull();
    week('next-event');
    expectEvents(expectedIds(weekOf(later), [club]));

    // With nothing left to jump to, it offers all events instead.
    vi.setSystemTime(new Date(new Date(later.end_time).getTime() + 1000));
    week('1');
    expect(emptyTitle()).toBe('No events from your clubs this week');
    expect(main().querySelector('[data-week="next-event"]')).toBeNull();
    expect(main().querySelector('.empty-state a').getAttribute('href')).toBe('#/events');
    vi.setSystemTime(new Date(`${monday}T12:00:00Z`));
  });

  it('keeps the filter on through Previous, Today and Next, including past weeks', async () => {
    await setFollows([clubA, clubB]);
    setFilter(true);
    for (const [direction, start] of [['-1', addDays(monday, -7)], ['today', monday], ['1', addDays(monday, 7)], ['today', monday]]) {
      week(direction);
      expect(isOn()).toBe(true);
      expectEvents(expectedIds(start, [clubA, clubB]));
    }
    // Looking back from a later date, the same week is in the past and still shows its events.
    vi.setSystemTime(new Date(`${addDays(monday, 7)}T12:00:00Z`));
    week('today');
    week('-1');
    expectEvents(expectedIds(monday, [clubA, clubB]));
    vi.setSystemTime(new Date(`${monday}T12:00:00Z`));
  });

  it('updates after an unfollow and a follow only once each request finishes, without refetching or reloading', async () => {
    await setFollows([clubA, clubB]);
    setFilter(true);
    const both = expectedIds(monday, [clubA, clubB]);
    const onlyA = expectedIds(monday, [clubA]);
    const page = main().querySelector('.calendar-page');
    const reads = [api.getEvents, api.getClubs, api.getMe, api.getPersonalizedEvents];
    const calls = reads.map(read => read.mock.calls.length);
    openEvent(expectedIds(monday, [clubB])[0]);

    for (const [before, after] of [[both, onlyA], [onlyA, both]]) {
      let release;
      backend.hold = new Promise(resolve => { release = resolve; });
      clickFollow(clubB);
      // onFollowChange() has fired for the request starting, but nothing may change yet.
      expect(follows.isFollowPending(clubB)).toBe(true);
      expectEvents(before);
      release();
      await vi.waitFor(() => expect(follows.isFollowPending(clubB)).toBe(false));
      expectEvents(after);
    }
    expect(reads.map(read => read.mock.calls.length)).toEqual(calls);
    expect(main().querySelector('.calendar-page')).toBe(page);
  });

  it('keeps the events when an unfollow fails', async () => {
    await setFollows([clubA]);
    setFilter(true);
    openEvent(expectedIds(monday, [clubA])[0]);
    backend.fail = true;
    clickFollow(clubA);
    await vi.waitFor(() => expect(document.querySelector('#event-dialog .follow-error').textContent).not.toBe(''));
    expectEvents(expectedIds(monday, [clubA]));
  });

  it('does not say "no clubs" while follows are loading or when they failed to load', async () => {
    setFilter(true);
    calendar.setFollowStatus('loading');
    expect(emptyTitle()).toBeUndefined();
    expect(main().querySelector('.empty-state').textContent).toContain('Loading');
    calendar.setFollowStatus('error');
    expect(emptyTitle()).toBe('We couldn’t load your clubs');

    // Try again uses the app's existing retry, which loads the follows again.
    backend.followed = [clubA];
    main().querySelector('[data-retry-load]').click();
    await vi.waitFor(() => expectEvents(expectedIds(monday, [clubA])));
  });
});
