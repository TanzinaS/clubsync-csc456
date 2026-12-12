import { logo } from './ui.js';

const links = [['Home', '#/'], ['Clubs', '#/clubs'], ['Events', '#/events'], ['Calendar', '#/calendar']];

export const siteFooter = () => `<footer class="site-footer">
    <div class="footer-inner">
      <div class="footer-about"><a class="brand" href="#/" aria-label="Campus Groups · CCNY home">${logo()}<span>Campus Groups</span><span class="brand-campus">· CCNY</span></a>
        <p>A CSC 456 student project.</p></div>
      <div><h2>Contact</h2><address>The City College of New York<br>160 Convent Avenue<br>New York, NY 10031<br>United States</address></div>
      <div><h2 id="footer-links-title">Links</h2><ul class="footer-links" aria-labelledby="footer-links-title">${links.map(([label, href]) => `<li><a href="${href}">${label}</a></li>`).join('')}</ul></div>
    </div>
    <p class="footer-legal">© 2026 ClubSync — CSC 456</p>
  </footer>`;
