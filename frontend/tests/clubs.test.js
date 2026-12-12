/**
 * @vitest-environment jsdom
 */

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { clubsPage, updateClubResults } from '../src/pages/clubs.js';
import { directory } from '../src/services/data.js';
import { prepareDirectory } from '../src/services/directory.js';

const club = (id, name) => ({ id, name, category: 'Academic', description: '', contact_email: '' });
const event = (id, club_id, day) => ({
  id, club_id, title: `Event ${id}`, description: '', location: 'NAC', tags: ['Academic'],
  start_time: `2026-12-${day}T12:00:00-05:00`, end_time: `2026-12-${day}T14:00:00-05:00`,
});
const countLabel = id => document.querySelector(`.club-card a[href="#/events?club=${id}"]`).previousElementSibling.textContent;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  // 1 PM on Dec 11: event 3 has started but not ended, so it is still upcoming.
  vi.setSystemTime(new Date('2026-12-11T13:00:00-05:00'));
  Object.assign(directory, prepareDirectory(
    [club(1, 'Only past'), club(2, 'Past and upcoming'), club(3, 'Two upcoming'), club(4, 'No events')],
    [event(1, 1, '01'), event(2, 2, '08'), event(3, 2, '11'), event(4, 3, '14'), event(5, 3, '15')],
  ));
  document.body.innerHTML = clubsPage();
  updateClubResults();
});

afterEach(() => {
  vi.useRealTimers();
  Object.assign(directory, { clubs: [], events: [] });
});

it('counts only upcoming events on each club card, like the Events page it links to', () => {
  expect(countLabel(1)).toBe('0 events');
  expect(countLabel(2)).toBe('1 event');
  expect(countLabel(3)).toBe('2 events');
  expect(countLabel(4)).toBe('0 events');
});
