// Load Sentry first so it can catch errors from every other module.
import './instrument.js';
import './styles/main.css';
import { directory, loadDirectory } from './services/data.js';
import { calendarFile } from './services/directory.js';
import { logo, eventDetail, loadingState, loadError, syncFollowButtons, LOADING_MESSAGE, SLOW_LOADING_MESSAGE } from './components/ui.js';
import { loadFollows, onFollowChange, toggleFollow } from './services/follows.js';
import { withRetry } from './services/retry.js';
import { siteFooter } from './components/footer.js';
import { homePage } from './pages/home.js';
import { eventsPage, eventFilters, updateEventResults } from './pages/events.js';
import { clubsPage, updateClubResults } from './pages/clubs.js';
import { calendarPage, changeWeek, initCalendar, setFollowStatus, toggleFollowingFilter, updateCalendarResults } from './pages/calendar.js';
import { followingPage, loadFollowingFeed, updateFollowingResults, findFeedEvent } from './pages/following.js';
import { authPage } from './pages/auth.js';

const main = document.querySelector('#main');
const dialog = document.querySelector('#event-dialog');
let filters = {};
let currentRoute = '';
let loaded = false;
const SLOW_LOAD_MS = 5000;

const route = () => (location.hash.slice(1) || '/').split('?');

function renderHeader(path) {
  document.querySelector('#header').innerHTML = `<div class="nav-inner"><a class="brand" href="#/" aria-label="ClubSync · CCNY home">${logo()}<span>ClubSync</span><span class="brand-campus">· CCNY</span></a>
    <nav aria-label="Main navigation">
      <a href="#/" ${path === '/' ? 'class="active" aria-current="page"' : ''}>Home</a>
      ${['Events', 'Clubs', 'Following', 'Calendar'].map(label => `<a href="#/${label.toLowerCase()}" ${path === '/' + label.toLowerCase() ? 'class="active" aria-current="page"' : ''}>${label}</a>`).join('')}
      <span class="nav-divider"></span><a class="nav-signin" href="#/signin" ${['/signin', '/signup'].includes(path) ? 'aria-current="page"' : ''}>Sign in</a>
    </nav></div>`;
}

function render() {
  const [path, query = ''] = route();
  const params = new URLSearchParams(query);
  currentRoute = path;
  renderHeader(path);
  if (dialog.open) dialog.close();
  main.className = path === '/' ? 'home-main' : '';
  if (path === '/') main.innerHTML = homePage();
  else if (path === '/events') { filters = eventFilters(params); main.innerHTML = eventsPage(params); updateEventResults(filters); }
  else if (path === '/clubs') { main.innerHTML = clubsPage(); updateClubResults(); }
  else if (path === '/following') { main.innerHTML = followingPage(); loadFollowingFeed(); }
  else if (path === '/calendar') main.innerHTML = calendarPage();
  else if (path === '/signin' || path === '/signup') main.innerHTML = authPage(path === '/signup');
  else main.innerHTML = '<section class="page empty-state"><h1>This path is a little quiet.</h1><p>Let’s find something happening on campus.</p><a class="button dark" href="#/events">Browse events</a></section>';
  const titles = { '/': 'ClubSync', '/events': 'Campus events', '/clubs': 'Campus clubs', '/following': 'Following', '/calendar': 'This week at CCNY', '/signin': 'Sign in', '/signup': 'Sign up' };
  document.title = `${titles[path] || 'Page not found'} · CCNY`;
}

function syncFilters() {
  const params = new URLSearchParams();
  if (filters.search) params.set('search', filters.search);
  if (filters.category !== 'All') params.set('category', filters.category);
  if (filters.club !== 'all') params.set('club', filters.club);
  history.replaceState(null, '', `#/events${params.size ? '?' + params.toString() : ''}`);
  updateEventResults(filters);
}

// A failed follow keeps the previous state and shows the error next to the clicked button.
async function handleFollow(button) {
  const error = button.closest('.follow-control').querySelector('.follow-error');
  error.textContent = '';
  try {
    await toggleFollow(Number(button.dataset.follow));
  } catch (failure) {
    console.error('Could not update the follow.', failure);
    error.textContent = 'Couldn’t update. Try again.';
  }
}

// Keeps every follow button on screen (club cards and event details) in sync with the shared state,
// and the Following feed and calendar filter on the clubs followed right now, without refetching.
onFollowChange(() => { syncFollowButtons(); updateFollowingResults(); updateCalendarResults(); });

function authNotice(google = false) {
  const message = document.querySelector('#auth-message');
  message.hidden = false;
  message.textContent = google ? 'Google sign-in isn’t connected yet. You can explore all events and clubs without an account.' : 'Accounts aren’t connected yet. Your details have not been sent or saved. You can browse campus events without signing in.';
}

document.addEventListener('click', event => {
  if (event.target.closest('.skip-link')) {
    event.preventDefault(); main.focus(); main.scrollIntoView(); return;
  }
  if (event.target.closest('#event-dialog a')) dialog.close();
  const target = event.target.closest('button');
  if (!target) return;
  if (target.dataset.event) {
    const item = directory.events.find(e => e.id === Number(target.dataset.event)) || findFeedEvent(Number(target.dataset.event));
    dialog.innerHTML = eventDetail(item);
    dialog.showModal();
  }
  if (target.hasAttribute('data-close')) dialog.close();
  if (target.dataset.follow) handleFollow(target);
  if (target.dataset.download) {
    const item = directory.events.find(e => e.id === Number(target.dataset.download)) || findFeedEvent(Number(target.dataset.download));
    const url = URL.createObjectURL(new Blob([calendarFile(item)], { type: 'text/calendar;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url; link.download = `campus-event-${item.id}.ics`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  if (target.dataset.category) { filters.category = target.dataset.category; syncFilters(); }
  if (target.hasAttribute('data-clear-events')) {
    filters = { search: '', category: 'All', club: 'all' };
    document.querySelector('#event-search').value = '';
    document.querySelector('#club-filter').value = 'all';
    syncFilters();
    document.querySelector('#event-search').focus();
  }
  if (target.hasAttribute('data-clear-clubs')) {
    document.querySelector('#club-search').value = '';
    document.querySelector('#club-category').value = 'All';
    updateClubResults();
    document.querySelector('#club-search').focus();
  }
  if (target.dataset.week) {
    changeWeek(target.dataset.week);
    main.innerHTML = calendarPage();
    main.querySelector(`[data-week="${target.dataset.week}"]`)?.focus({ preventScroll: true });
  }
  if (target.hasAttribute('data-calendar-following')) toggleFollowingFilter();
  if (target.hasAttribute('data-google')) authNotice(true);
  if (target.hasAttribute('data-retry-load')) loadAndRender();
  if (target.hasAttribute('data-retry-following')) loadFollowingFeed();
});

document.addEventListener('input', event => {
  if (event.target.id === 'event-search') { filters.search = event.target.value; syncFilters(); }
  if (event.target.id === 'club-search') updateClubResults(event.target.value, document.querySelector('#club-category').value);
});
document.addEventListener('change', event => {
  if (event.target.id === 'club-filter') { filters.club = event.target.value; syncFilters(); }
  if (event.target.id === 'club-category') updateClubResults(document.querySelector('#club-search').value, event.target.value);
});
document.addEventListener('submit', event => {
  if (event.target.id === 'auth-form') { event.preventDefault(); authNotice(); event.target.reset(); }
});
dialog.addEventListener('click', event => { if (event.target === dialog && (event.clientX < dialog.getBoundingClientRect().left || event.clientX > dialog.getBoundingClientRect().right || event.clientY < dialog.getBoundingClientRect().top || event.clientY > dialog.getBoundingClientRect().bottom)) dialog.close(); });
// Keep the live indicator current after choosing Today, without closing an open event.
setInterval(() => { if (currentRoute === '/calendar' && !dialog.open && !document.activeElement?.matches('button, a, input, select')) main.innerHTML = calendarPage(); }, 60_000);

// Follows come from GET /api/me, so they survive a page refresh. They are not needed to
// browse, so they load next to the directory with their own retries and never block it.
// Until they arrive, or if they never do, every club shows as not followed, and
// onFollowChange() updates the buttons as soon as they land. The calendar's Following filter
// is told how the load went, so it never mistakes "not loaded" for "follows no clubs".
function loadFollowsQuietly() {
  setFollowStatus('loading');
  withRetry(loadFollows).then(() => setFollowStatus('ready'), error => {
    console.error('Could not load followed clubs. Showing every club as not followed.', error);
    setFollowStatus('error');
  });
}

// Shows the loading state, retries failed loads with backoff, and falls back to an error
// with a Try again button. Used on startup and by that button, without a page reload.
async function loadAndRender() {
  main.innerHTML = loadingState();
  let slow = false;
  let retries = '';
  const showStatus = () => {
    const status = main.querySelector('#load-status');
    if (status) status.textContent = slow || retries ? `${SLOW_LOADING_MESSAGE}${retries}` : LOADING_MESSAGE;
  };
  const slowTimer = setTimeout(() => { slow = true; showStatus(); }, SLOW_LOAD_MS);
  loadFollowsQuietly();
  try {
    await withRetry(loadDirectory, { onRetry: ({ retry, of }) => { retries = ` Retrying (${retry} of ${of}).`; showStatus(); } });
  } catch (error) {
    console.error('Could not load clubs and events from the API.', error);
    main.innerHTML = loadError();
    main.querySelector('[data-retry-load]').focus();
    return;
  } finally {
    clearTimeout(slowTimer);
  }
  if (!loaded) initCalendar();
  loaded = true;
  render();
}

function start() {
  renderHeader(route()[0]);
  // The footer is the same on every route, so it is added once, outside the part render() replaces.
  main.insertAdjacentHTML('afterend', siteFooter());
  // Until the directory loads, only the nav follows the URL. render() picks up the route afterwards.
  window.addEventListener('hashchange', () => {
    if (!loaded) { renderHeader(route()[0]); return; }
    render(); window.scrollTo(0, 0); main.focus({ preventScroll: true });
  });
  loadAndRender();
}

start();
