import { directory } from '../services/data.js';
import { CATEGORIES, dayKey, escapeHTML as h, formatDay, formatTime } from '../services/directory.js';
import { categoryClass, icon } from '../components/ui.js';
import { isUpcoming } from './events.js';

function previewCard(event) {
  const date = formatDay(dayKey(event.start_time), { weekday: 'short', month: 'short', day: 'numeric' });
  return `<button class="preview-card ${categoryClass(event.category)}" data-event="${event.id}">
    <span class="preview-top"><strong>${h(event.title)}</strong><span class="preview-tag">${h(event.category)}</span></span>
    <span class="preview-time">${icon('calendar')}${date} · ${formatTime(event.start_time)}</span>
    <span class="preview-bottom">
      <span class="preview-initial" aria-hidden="true">${h(event.club.name[0])}</span>
      <span>${h(event.club.name)}</span>${icon('arrow')}
    </span>
  </button>`;
}

export function homePage() {
  const now = new Date();
  const upcoming = directory.events.filter(event => isUpcoming(event, now));
  return `<section class="hero">
    <div class="hero-content">
      <p class="home-label"><span class="campus-sun" aria-hidden="true"></span>The City College of New York</p>
      <h1>Everything happening on campus, <em>in one place.</em></h1>
      <div class="hero-actions">
        <a class="button dark" href="#/events">Browse events ${icon('arrow')}</a>
        <a class="campus-counts" href="#/clubs">
          <span>Find your club ${icon('arrow')}</span>
          <span><strong>${directory.clubs.length}</strong>Clubs</span>
          <span><strong>${upcoming.length}</strong>Upcoming events</span>
          <span><strong>${CATEGORIES.length}</strong>Categories</span>
        </a>
      </div>
    </div>
    <section class="home-upcoming">
      <div class="home-label"><h2>Coming up</h2><a href="#/calendar">${icon('calendar')} Calendar</a></div>
      <div class="preview-list">
        ${upcoming.length ? upcoming.slice(0, 3).map(previewCard).join('') : `<div class="preview-empty">
          <h3>No upcoming events</h3><p>Explore past weeks on the calendar or find a club to follow.</p>
          <a class="button dark" href="#/calendar">Open calendar ${icon('arrow')}</a>
        </div>`}
      </div>
    </section>
    <section class="home-interests">
      <h2 class="home-label">Explore by interest</h2>
      <div class="hero-categories" aria-label="Browse events by category">${CATEGORIES.map(category =>
        `<a class="category-pill ${categoryClass(category)}" href="#/events?category=${encodeURIComponent(category)}">${category}${icon('arrow')}</a>`
      ).join('')}</div>
    </section>
  </section>`;
}
