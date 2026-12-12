import { directory } from '../services/data.js';
import { groupByDay } from '../services/directory.js';
import { followedClubIds, isFollowing, loadFollows } from '../services/follows.js';
import { loadPersonalizedEvents } from '../services/personalized.js';
import { icon, timeline } from '../components/ui.js';
import { isUpcoming } from './events.js';

// The Following feed (#113): upcoming events from the clubs the demo user follows.
//
// GET /api/events/personalized is fetched once each time the page opens. After that, a
// follow or unfollow does not refetch. onFollowChange() fires when a request starts as well
// as when it ends, and isFollowing() only changes once the server has answered, so the view
// re-filters the events it already has by isFollowing(). Events of a newly followed club
// come from the shared directory, which already holds every event.
const feed = { status: 'idle', events: [] };
let request = 0;

export const followingPage = () => `<section class="page events-page following-page">
    <div class="page-heading"><h1>Following</h1><p id="following-count" role="status" aria-live="polite"></p></div>
    <div id="following-results" class="timeline"></div>
  </section>`;

// Personalized events first, then directory events, without duplicates. Only events of
// clubs followed right now, and only upcoming ones (the same rule as #/events).
export function feedEvents({ events = feed.events, source = directory.events, now = new Date() } = {}) {
  const seen = new Set();
  return [...events, ...source].filter(event => {
    if (seen.has(event.id) || !isFollowing(event.club_id) || !isUpcoming(event, now)) return false;
    seen.add(event.id);
    return true;
  }).sort((a, b) => new Date(a.start_time) - new Date(b.start_time));
}

export const findFeedEvent = id => feed.events.find(event => event.id === id);

export function followingResults({ status = feed.status, now = new Date() } = {}) {
  if (status === 'loading' || status === 'idle') return { count: 'Loading your clubs’ events…', html: '' };
  if (status === 'error') return { count: '', html: `<div class="empty-state" role="alert">${icon('calendar')}<h2>We couldn’t load your feed</h2><p>The server didn’t respond. Check your connection, then try again.</p><button class="button dark" data-retry-following>Try again</button></div>` };
  if (!followedClubIds().length) return { count: 'You don’t follow any clubs yet', html: `<div class="empty-state">${icon('people')}<h2>You don’t follow any clubs yet</h2><p>Follow a few clubs and their upcoming events will show up here.</p><a class="button dark" href="#/clubs">Browse clubs</a></div>` };
  const events = feedEvents({ now });
  const count = `${events.length} upcoming event${events.length === 1 ? '' : 's'} from clubs you follow`;
  if (events.length) return { count, html: timeline(groupByDay(events)) };
  return { count, html: `<div class="empty-state">${icon('calendar')}<h2>No upcoming events from your clubs</h2><p>The clubs you follow have nothing scheduled yet. Check back soon, or follow a few more.</p><a class="button dark" href="#/events">Browse all events</a></div>` };
}

// Safe to call from anywhere: it does nothing unless the Following page is on screen.
export function updateFollowingResults() {
  const results = document.querySelector('#following-results');
  if (!results) return;
  const { count, html } = followingResults();
  document.querySelector('#following-count').textContent = count;
  results.innerHTML = html;
}

// Fetches the personalized events and shows them. A newer call wins over a slower older one.
// GET /api/me is reloaded with it: the startup load may still be running or may have failed,
// and an empty follow set must mean "follows no clubs", not "not loaded yet".
export async function loadFollowingFeed() {
  const current = ++request;
  feed.status = 'loading';
  updateFollowingResults();
  try {
    const [events] = await Promise.all([loadPersonalizedEvents(), loadFollows()]);
    if (current !== request) return;
    feed.events = events;
    feed.status = 'ready';
  } catch (error) {
    if (current !== request) return;
    console.error('Could not load events from followed clubs.', error);
    feed.status = 'error';
  }
  updateFollowingResults();
}
