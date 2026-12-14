import { directory } from '../services/data.js';
import { dayKey, addDays, startOfWeek, formatDay, formatTime, minutesOfDay, weekEvents, groupByDay, escapeHTML as h } from '../services/directory.js';
import { followedClubIds, isFollowing } from '../services/follows.js';
import { icon, categoryClass, timeline } from '../components/ui.js';

let activeWeek = null;

// The Following filter (#114). It narrows the events the calendar already has, so it never
// fetches. onFollowChange() fires when a request starts as well as when it ends, but
// isFollowing() only changes once the server has answered, so a club's events appear or
// disappear only then, the same as in the Following feed.
let followingOnly = false;
// Whether the startup GET /api/me is 'loading', 'ready' or 'error'. Until it is ready, an
// empty follow set does not mean "follows no clubs".
let followStatus = 'loading';

const shownEvents = () => followingOnly ? directory.events.filter(event => isFollowing(event.club_id)) : directory.events;

export function setFollowStatus(status) {
  followStatus = status;
  updateCalendarResults();
}

export function toggleFollowingFilter() {
  followingOnly = !followingOnly;
  document.querySelector('[data-calendar-following]')?.setAttribute('aria-pressed', String(followingOnly));
  updateCalendarResults();
}

// Call once the directory has loaded (or failed to), so the calendar opens on the current week.
export function initCalendar() {
  activeWeek = startOfWeek(dayKey(new Date()));
}

export function changeWeek(direction) {
  if (direction === 'today') {
    activeWeek = startOfWeek(dayKey(new Date()));
  } else if (direction === 'next-event') {
    const now = new Date();

    const nextEvent = [...shownEvents()]
      .filter(event => new Date(event.end_time) > now)
      .sort((a, b) => new Date(a.start_time) - new Date(b.start_time))[0];

    if (nextEvent) {
      activeWeek = startOfWeek(dayKey(nextEvent.start_time));
    }
  } else {
    activeWeek = addDays(activeWeek, Number(direction) * 7);
  }
}

// The line under the heading: how many events are shown, and for which week.
function calendarSummary() {
  const range = `${formatDay(activeWeek, { weekday: 'short', month: 'short', day: 'numeric' })} to ${formatDay(addDays(activeWeek, 6), { weekday: 'short', month: 'short', day: 'numeric' })}`;
  if (followingOnly && !followedClubIds().length) return range;
  const { length } = weekEvents(shownEvents(), activeWeek);
  return `${length} event${length === 1 ? '' : 's'}${followingOnly ? ' from clubs you follow' : ''} · ${range}`;
}

// What the Following filter shows instead of the week when it has no events to show.
function followingEmptyState(nextEventExists) {
  if (!followedClubIds().length) {
    if (followStatus === 'loading') return '<div class="empty-state"><p>Loading your clubs’ events…</p></div>';
    if (followStatus === 'error') return `<div class="empty-state" role="alert">${icon('calendar')}<h2>We couldn’t load your clubs</h2><p>The server didn’t respond. Check your connection, then try again.</p><button class="button dark" data-retry-load>Try again</button></div>`;
    return `<div class="empty-state">${icon('people')}<h2>You don’t follow any clubs yet</h2><p>Follow a few clubs and their events will show up here.</p><a class="button dark" href="#/clubs">Browse clubs</a></div>`;
  }
  return `<div class="empty-state">${icon('calendar')}<h2>No events from your clubs this week</h2><p>The clubs you follow have nothing scheduled for these dates.</p>${nextEventExists ? `<button class="button dark" data-week="next-event">Go to next event ${icon('arrow')}</button>` : '<a class="button dark" href="#/events">Browse all events</a>'}</div>`;
}

// A Monday-first month, centered on the month containing most of the selected week.
function monthOverview(dates, today) {
  const month = dates[3].slice(0, 7);
  const first = startOfWeek(`${month}-01`);
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const date = addDays(first, i);
    const inMonth = date.startsWith(month);
    if (i >= 28 && i % 7 === 0 && !inMonth) break;
    const selected = dates.includes(date);
    cells.push(`<time datetime="${date}" class="${inMonth ? 'in-month' : 'adjacent'}${selected ? ' in-week' : ''}"${date === today ? ' aria-current="date"' : ''}>${Number(date.slice(-2))}</time>`);
  }
  return `<section class="month-overview" aria-label="Month overview">
    <h2>${formatDay(dates[3], { month: 'long', year: 'numeric' })} ${icon('calendar')}</h2>
    <div class="month-grid">
      ${dates.map(date => `<span>${formatDay(date, { weekday: 'short' })}</span>`).join('')}
      ${cells.join('')}
    </div>
  </section>`;
}

function calendarResults() {
  const events = shownEvents();
  const items = weekEvents(events, activeWeek);
  const dates = Array.from({ length: 7 }, (_, i) => addDays(activeWeek, i));
  const current = new Date();
  const clockDay = dayKey(current);
  const clockMinutes = minutesOfDay(current);
  const showClock = clockMinutes >= 540 && clockMinutes <= 1320;

  const nextEventExists = events.some(
    event => new Date(event.end_time) > current
  );

  if (followingOnly && !items.length) return followingEmptyState(nextEventExists);

  return `${monthOverview(dates, clockDay)}
    <div class="planner">
      <div class="planner-bar">
        <h2>${formatDay(dates[0], { month: 'short', day: 'numeric' })} – ${formatDay(dates[6], { month: 'short', day: 'numeric', year: 'numeric' })}</h2>
        <span class="calendar-zone">All times Eastern</span>
      </div>

      <div class="week-calendar" aria-label="Weekly schedule">
        <div class="calendar-header">
          <div></div>
          ${dates.map(date => `<div class="calendar-day ${date === clockDay ? 'current-day' : ''}">
            <span>${formatDay(date, { weekday: 'short' })}</span>
            <strong ${date === clockDay ? 'aria-current="date"' : ''}>${formatDay(date, { day: 'numeric' })}</strong>
          </div>`).join('')}
        </div>

        <div class="calendar-body">
          <div class="time-axis">
            ${Array.from({ length: 14 }, (_, i) => `<span style="--start:${i * 60}">${(i + 9) % 12 || 12} ${i + 9 < 12 ? 'AM' : 'PM'}</span>`).join('')}
          </div>

          ${dates.map(date => `<div class="day-column ${date === clockDay ? 'current-column' : ''}" aria-label="${formatDay(date, { weekday: 'long', month: 'long', day: 'numeric' })}">
            ${items.filter(e => dayKey(e.start_time) === date).map(event => {
              const start = Math.max(540, minutesOfDay(event.start_time));
              const end = Math.min(1320, minutesOfDay(event.end_time));

              return `<button class="calendar-event ${categoryClass(event.category)}" data-event="${event.id}" style="--start:${start - 540};--duration:${Math.max(30, end - start)}" aria-label="${h(event.title)}, ${formatTime(event.start_time)} to ${formatTime(event.end_time)}, ${h(event.location)}">
                <strong>${h(event.title)}</strong>
                <span>${formatTime(event.start_time)} to ${formatTime(event.end_time)}</span>
                <span>${h(event.location)}</span>
              </button>`;
            }).join('')}

            ${date === clockDay && showClock ? `<div class="now-line" style="--start:${clockMinutes - 540}" aria-label="Current time: ${formatTime(current)}"></div>` : ''}
          </div>`).join('')}
        </div>
      </div>
    </div>

    <div class="mobile-agenda">
      <h2 class="agenda-label">Your week, at a glance</h2>
      ${items.length ? timeline(groupByDay(items)) : ''}
    </div>

    ${!items.length ? `<div class="calendar-empty">
      <h2>A little room in your week.</h2>
      <p>No events scheduled for these dates.</p>
      ${nextEventExists ? `<button class="button white" data-week="next-event">Go to next event ${icon('arrow')}</button>` : ''}
    </div>` : ''}`;
}

// Safe to call from anywhere: it does nothing unless the calendar is on screen. Only the
// results are replaced, so the controls keep keyboard focus.
export function updateCalendarResults() {
  // Seeing any follow proves the follow state arrived, even if the startup load failed.
  if (followedClubIds().length) followStatus = 'ready';
  const results = document.querySelector('#calendar-results');
  if (!results) return;
  document.querySelector('.calendar-subtitle').textContent = calendarSummary();
  results.innerHTML = calendarResults();
}

export function calendarPage() {
  if (!activeWeek) initCalendar();

  return `<section class="page calendar-page">
    <div class="calendar-heading">
      <div>
        <p class="eyebrow">${formatDay(activeWeek, { month: 'long', year: 'numeric' })}</p>
        <h1>This week at CCNY</h1>
        <p class="calendar-subtitle" role="status" aria-live="polite">${calendarSummary()}</p>
      </div>
      <div class="calendar-actions">
        <button class="filter-pill calendar-filter" data-calendar-following aria-label="Following: show only events from clubs you follow" aria-pressed="${followingOnly}">Following</button>
        <a class="button dark" href="#/events">Browse events ${icon('arrow')}</a>
      </div>
      <div class="week-nav" aria-label="Calendar navigation">
        <button class="icon-button" data-week="-1" aria-label="Previous week">${icon('left')}</button>
        <button class="today-button" data-week="today">Today</button>
        <button class="icon-button" data-week="1" aria-label="Next week">${icon('right')}</button>
      </div>
    </div>

    <div id="calendar-results">${calendarResults()}</div>
  </section>`;
}
