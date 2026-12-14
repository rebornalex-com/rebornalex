// modules/conditionReference.js

const API_URL   = 'https://api.open5e.com/v1/conditions/?limit=50&document__slug=wotc-srd';
const CACHE_KEY = 'atumba-conditions-cache';

let conditions = [];

// ── Markdown parser (same as spellBrowser) ─────────────────

function parseMarkdown(text) {
  if (!text) return '';
  return text
    .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*(.+?)\*\*/g,     '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g,         '<em>$1</em>')
    .replace(/\n\n/g,              '</p><p>')
    .replace(/\n/g,                '<br/>')
    .replace(/^/,                  '<p>')
    .replace(/$/,                  '</p>');
}

// ── Fetch ─────────────────────────────────────────────────

async function fetchConditions() {
  const cached = sessionStorage.getItem(CACHE_KEY);
  if (cached) {
    try { return JSON.parse(cached); } catch {}
  }
  const res  = await fetch(API_URL);
  const data = await res.json();
  const results = (data.results || []).sort((a, b) => a.name.localeCompare(b.name));
  sessionStorage.setItem(CACHE_KEY, JSON.stringify(results));
  return results;
}

// ── Render ────────────────────────────────────────────────

function renderConditions(container, query) {
  const filtered = query
    ? conditions.filter(c => c.name.toLowerCase().includes(query.toLowerCase()))
    : conditions;

  container.innerHTML = '';

  if (filtered.length === 0) {
    container.innerHTML = '<div class="mb-empty">No conditions found.</div>';
    return;
  }

  filtered.forEach(c => {
    const card = document.createElement('div');
    card.className = 'cond-card';
    card.innerHTML = `
      <div class="cond-header" data-name="${c.name}">
        <span class="cond-name">${c.name}</span>
        <span class="cond-chevron">▼</span>
      </div>
      <div class="cond-body">
        <div class="cond-desc">${parseMarkdown(c.desc)}</div>
      </div>
    `;

    const header = card.querySelector('.cond-header');
    const body   = card.querySelector('.cond-body');

    // Start collapsed
    body.style.display = 'none';

    header.addEventListener('click', () => {
      const isOpen = body.style.display !== 'none';
      body.style.display = isOpen ? 'none' : 'block';
      header.querySelector('.cond-chevron').textContent = isOpen ? '▼' : '▲';
    });

    container.appendChild(card);
  });
}

// ── Init ──────────────────────────────────────────────────

export function initConditionReference(container) {
  container.innerHTML = `
    <div class="cond-module">
      <input class="gm-input cond-search" type="text" placeholder="Search conditions..." />
      <div class="cond-list" id="cond-list">
        <div class="mb-loading">Loading conditions...</div>
      </div>
    </div>
  `;

  const searchInput = container.querySelector('.cond-search');
  const listEl      = container.querySelector('#cond-list');

  fetchConditions()
    .then(results => {
      conditions = results;
      renderConditions(listEl, '');
    })
    .catch(err => {
      listEl.innerHTML = '<div class="mb-empty">Failed to load conditions.<br>Check your connection.</div>';
      console.error('Condition fetch error:', err);
    });

  searchInput.addEventListener('input', () => {
    renderConditions(listEl, searchInput.value);
  });
}