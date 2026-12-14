// modules/spellBrowser.js

const API_URL   = 'https://api.open5e.com/v1/spells/?limit=500&document__slug=wotc-srd&ordering=name';
const CACHE_KEY = 'atumba-spells-cache';

const CLASSES = ['Bard','Cleric','Druid','Paladin','Ranger','Sorcerer','Warlock','Wizard'];

let allSpells     = [];
let filteredList  = [];

// ── Helpers ───────────────────────────────────────────────

function levelLabel(level) {
  if (level === 0) return 'Cantrip';
  const suffix = ['th','st','nd','rd'];
  const v = level % 100;
  return level + (suffix[(v - 20) % 10] || suffix[v] || suffix[0]) + ' Level';
}

function spellSubtitle(spell) {
  const school = spell.school ?? '';
  if (spell.level_int === 0) return `${school} Cantrip`;
  return `${levelLabel(spell.level_int)} ${school}`;
}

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

function formatComponents(spell) {
  const parts = [];
  if (spell.components) parts.push(spell.components);
  if (spell.material)   parts.push(`(${spell.material})`);
  return parts.join(' ') || '—';
}

// ── Fetch ─────────────────────────────────────────────────

async function fetchSpells() {
  const cached = sessionStorage.getItem(CACHE_KEY);
  if (cached) {
    try { return JSON.parse(cached); } catch {}
  }
  const res  = await fetch(API_URL);
  const data = await res.json();
  const spells = data.results || [];
  sessionStorage.setItem(CACHE_KEY, JSON.stringify(spells));
  return spells;
}

// ── Filter ────────────────────────────────────────────────

function applyFilters(query, level, cls) {
  return allSpells.filter(s => {
    const matchName  = !query || s.name.toLowerCase().includes(query.toLowerCase());
    const matchLevel = level === 'all' || String(s.level_int) === level;
    const matchClass = cls   === 'all' || (s.dnd_class || '').toLowerCase().includes(cls.toLowerCase());
    return matchName && matchLevel && matchClass;
  });
}

// ── Render list ───────────────────────────────────────────

function renderList(listEl, query, level, cls, onSelect) {
  filteredList = applyFilters(query, level, cls);
  listEl.innerHTML = '';

  if (filteredList.length === 0) {
    listEl.innerHTML = '<div class="mb-empty">No spells found.</div>';
    return;
  }

  filteredList.forEach(spell => {
    const item = document.createElement('div');
    item.className = 'mb-list-item';
    item.innerHTML = `
      <span class="sb-list-spell-name">${spell.name}</span>
      <span class="sb-list-spell-level">${spell.level_int === 0 ? 'C' : spell.level_int}</span>
    `;
    item.addEventListener('click', () => {
      listEl.querySelectorAll('.mb-list-item').forEach(i => i.classList.remove('active'));
      item.classList.add('active');
      onSelect(spell);
    });
    listEl.appendChild(item);
  });
}

// ── Render spell card ─────────────────────────────────────

function renderSpell(el, s) {
  try {
    const concentration = s.concentration === 'yes' || s.concentration === true ? ' (Concentration)' : '';
    const ritual        = s.ritual        === 'yes' || s.ritual        === true ? ' (Ritual)'        : '';

    const props = [
      { label: 'Casting Time', val: s.casting_time ?? '—' },
      { label: 'Range',        val: s.range        ?? '—' },
      { label: 'Components',   val: formatComponents(s) },
      { label: 'Duration',     val: (s.duration ?? '—') + concentration },
    ].map(p => `
      <div class="sb-prop"><span class="sb-prop-label">${p.label}:</span> ${p.val}</div>
    `).join('');

    const higherLevel = s.higher_level ? `
      <div class="sb-divider"></div>
      <div class="sb-entry">
        <span class="sb-entry-name">At Higher Levels.</span> ${parseMarkdown(s.higher_level)}
      </div>
    ` : '';

    const classes = s.dnd_class ? `
      <div class="sb-divider"></div>
      <div class="sb-prop"><span class="sb-prop-label">Classes:</span> ${s.dnd_class}</div>
    ` : '';

    el.innerHTML = `
      <div class="statblock">

        <div class="sb-header">
          <div class="sb-name">${s.name}${ritual ? ' <span class="sb-tag">Ritual</span>' : ''}</div>
          <div class="sb-meta">${spellSubtitle(s)}</div>
        </div>

        <div class="sb-divider"></div>

        ${props}

        <div class="sb-divider"></div>

        <div class="sb-desc">${parseMarkdown(s.desc)}</div>

        ${higherLevel}
        ${classes}

      </div>
    `;
  } catch (err) {
    el.innerHTML = `<div class="mb-empty">Error rendering spell: ${err.message}</div>`;
    console.error('Spell render error:', err, s);
  }
}

// ── Init ──────────────────────────────────────────────────

export function initSpellBrowser(container) {
  container.innerHTML = `
    <div class="mb-module">

      <div class="sb-filters">
        <input class="gm-input sb-search" type="text" placeholder="Search spells..." />
        <select class="gm-input sb-filter-level">
          <option value="all">All Levels</option>
          <option value="0">Cantrip</option>
          ${[1,2,3,4,5,6,7,8,9].map(l => `<option value="${l}">${levelLabel(l)}</option>`).join('')}
        </select>
        <select class="gm-input sb-filter-class">
          <option value="all">All Classes</option>
          ${CLASSES.map(c => `<option value="${c}">${c}</option>`).join('')}
        </select>
      </div>

      <div class="mb-layout">
        <div class="mb-list-panel">
          <div class="mb-list">
            <div class="mb-loading">Loading spells...</div>
          </div>
        </div>
        <div class="mb-statblock-panel">
          <div class="mb-placeholder">Select a spell to view its details.</div>
        </div>
      </div>

    </div>
  `;

  const searchInput  = container.querySelector('.sb-search');
  const levelSelect  = container.querySelector('.sb-filter-level');
  const classSelect  = container.querySelector('.sb-filter-class');
  const listEl       = container.querySelector('.mb-list');
  const detailEl     = container.querySelector('.mb-statblock-panel');

  function refresh() {
    renderList(listEl, searchInput.value, levelSelect.value, classSelect.value, spell => renderSpell(detailEl, spell));
  }

  fetchSpells()
    .then(spells => {
      allSpells = spells;
      refresh();
    })
    .catch(err => {
      listEl.innerHTML = `<div class="mb-empty">Failed to load spells.<br>Check your connection.</div>`;
      console.error('Spell fetch error:', err);
    });

  searchInput.addEventListener('input',  refresh);
  levelSelect.addEventListener('change', refresh);
  classSelect.addEventListener('change', refresh);
}