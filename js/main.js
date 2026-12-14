// Lightweight hash navigation: works on static hosting without server routes.
const views = [...document.querySelectorAll('.view')];
const navLinks = [...document.querySelectorAll('nav a')];
const main = document.getElementById('main');
let currentView;

function renderView({ initial = false } = {}) {
  const rawHash = window.location.hash.slice(1);
  // Keep links from the previous version working.
  const hash = rawHash === 'art' ? 'gallery' : rawHash === 'lab' ? 'unfinished' : rawHash;
  const next = views.some(view => view.id === hash) ? hash : 'home';
  const changed = currentView !== next;
  views.forEach(view => { view.hidden = view.id !== next; });
  const activeNav = views.find(view => view.id === next)?.dataset.parent || next;
  navLinks.forEach(link => {
    if (link.hash === `#${activeNav}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  const label = navLinks.find(link => link.hash === `#${next}`)?.textContent || views.find(view => view.id === next)?.querySelector('h1')?.textContent || 'Home';
  document.title = `RebornAlex | ${label}`;
  currentView = next;
  if (hash === 'explore') {
    document.getElementById('explore').scrollIntoView();
  } else if (hash === 'main') {
    main.focus();
  } else if (changed && !initial) {
    main.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}
renderView({ initial: true });
window.addEventListener('hashchange', () => renderView());
