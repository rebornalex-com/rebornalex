// modules/monsterBrowser.js

const API_URL   = 'https://api.open5e.com/v1/monsters/?limit=400&document__slug=wotc-srd&ordering=name';
const CACHE_KEY = 'atumba-monsters-cache';

let allMonsters  = [];
let filteredList = [];

// ── Helpers ───────────────────────────────────────────────

function mod(score) {
  const m = Math.floor((score - 10) / 2);
  return (m >= 0 ? '+' : '') + m;
}

function crToXP(cr) {
  const table = {
    '0':10,'1/8':25,'1/4':50,'1/2':100,'1':200,'2':450,'3':700,
    '4':1100,'5':1800,'6':2300,'7':2900,'8':3900,'9':5000,'10':5900,
    '11':7200,'12':8400,'13':10000,'14':11500,'15':13000,'16':15000,
    '17':18000,'18':20000,'19':22000,'20':25000,'21':33000,'22':41000,
    '23':50000,'24':62000,'30':155000,
  };
  return table[String(cr)] ? table[String(cr)].toLocaleString() + ' XP' : '—';
}

function safeStr(val) {
  if (!val) return '';
  if (typeof val === 'string') return val.trim();
  if (Array.isArray(val)) return val.map(v => typeof v === 'object' ? v.name : v).join(', ');
  if (typeof val === 'object') {
    return Object.entries(val)
      .map(([k, v]) => `${k.charAt(0).toUpperCase() + k.slice(1)} ${v >= 0 ? '+' : ''}${v}`)
      .join(', ');
  }
  return String(val);
}

function parseSpeed(speed) {
  if (!speed) return '—';
  if (typeof speed === 'string') return speed;
  return Object.entries(speed)
    .filter(([k, v]) => v && k !== 'hover')
    .map(([k, v]) => `${k} ${v} ft.`)
    .join(', ') || '—';
}

function parseSaves(m) {
  const abilities = ['strength','dexterity','constitution','intelligence','wisdom','charisma'];
  const abbr      = { strength:'STR', dexterity:'DEX', constitution:'CON', intelligence:'INT', wisdom:'WIS', charisma:'CHA' };
  const saves = abilities
    .filter(a => m[`${a}_save`] !== null && m[`${a}_save`] !== undefined && m[`${a}_save`] !== '')
    .map(a => {
      const val = m[`${a}_save`];
      return `${abbr[a]} ${val >= 0 ? '+' : ''}${val}`;
    });
  return saves.length ? saves.join(', ') : '';
}

// ── Fetch ─────────────────────────────────────────────────

async function fetchMonsters() {
  const cached = sessionStorage.getItem(CACHE_KEY);
  if (cached) {
    try { return JSON.parse(cached); } catch {}
  }
  const res  = await fetch(API_URL);
  const data = await res.json();
  const monsters = data.results || [];
  sessionStorage.setItem(CACHE_KEY, JSON.stringify(monsters));
  return monsters;
}

// ── Render list ───────────────────────────────────────────

function renderList(listEl, query, onSelect) {
  filteredList = query
    ? allMonsters.filter(m => m.name.toLowerCase().includes(query.toLowerCase()))
    : allMonsters;

  listEl.innerHTML = '';

  if (filteredList.length === 0) {
    listEl.innerHTML = '<div class="mb-empty">No monsters found.</div>';
    return;
  }

  filteredList.forEach(monster => {
    const item = document.createElement('div');
    item.className    = 'mb-list-item';
    item.textContent  = monster.name;
    item.addEventListener('click', () => {
      listEl.querySelectorAll('.mb-list-item').forEach(i => i.classList.remove('active'));
      item.classList.add('active');
      onSelect(monster);
    });
    listEl.appendChild(item);
  });
}

// ── Render statblock ──────────────────────────────────────

function renderStatblock(el, m) {
  try {
    const ABILITIES = ['strength','dexterity','constitution','intelligence','wisdom','charisma'];
    const ABBR = { strength:'STR', dexterity:'DEX', constitution:'CON', intelligence:'INT', wisdom:'WIS', charisma:'CHA' };

    const abilityHTML = ABILITIES.map(a => `
      <div class="sb-ability">
        <div class="sb-ability-name">${ABBR[a]}</div>
        <div class="sb-ability-score">${m[a] ?? '—'}</div>
        <div class="sb-ability-mod">${m[a] != null ? mod(m[a]) : '—'}</div>
      </div>
    `).join('');

    // Optional property rows — only shown if they have content
    const props = [
      { label: 'Saving Throws',          val: parseSaves(m) },
      { label: 'Skills',                 val: safeStr(m.skills) },
      { label: 'Damage Vulnerabilities', val: safeStr(m.damage_vulnerabilities) },
      { label: 'Damage Resistances',     val: safeStr(m.damage_resistances) },
      { label: 'Damage Immunities',      val: safeStr(m.damage_immunities) },
      { label: 'Condition Immunities',   val: safeStr(m.condition_immunities) },
      { label: 'Senses',                 val: safeStr(m.senses) },
      { label: 'Languages',              val: safeStr(m.languages) || '—' },
    ];

    const propsHTML = props
      .filter(p => p.val && p.val !== '')
      .map(p => `<div class="sb-prop"><span class="sb-prop-label">${p.label}:</span> ${p.val}</div>`)
      .join('');

    const entriesHTML = (arr) => (arr || []).map(e => `
      <div class="sb-entry">
        <span class="sb-entry-name">${e.name}.</span> ${e.desc}
      </div>
    `).join('');

    const sectionHTML = (title, arr) => arr && arr.length ? `
      <div class="sb-divider"></div>
      <div class="sb-section-title">${title}</div>
      ${entriesHTML(arr)}
    ` : '';

    const subtype  = m.subtype ? ` (${m.subtype})` : '';
    const armorDesc = m.armor_desc ? ` (${m.armor_desc})` : '';

    el.innerHTML = `
      <div class="statblock">

        <div class="sb-header">
          <div class="sb-name">${m.name}</div>
          <div class="sb-meta">${m.size ?? ''} ${m.type ?? ''}${subtype}, ${m.alignment ?? ''}</div>
        </div>

        <div class="sb-divider"></div>

        <div class="sb-prop"><span class="sb-prop-label">Armour Class:</span> ${m.armor_class ?? '—'}${armorDesc}</div>
        <div class="sb-prop"><span class="sb-prop-label">Hit Points:</span> ${m.hit_points ?? '—'} (${m.hit_dice ?? '—'})</div>
        <div class="sb-prop"><span class="sb-prop-label">Speed:</span> ${parseSpeed(m.speed)}</div>

        <div class="sb-divider"></div>

        <div class="sb-abilities">${abilityHTML}</div>

        <div class="sb-divider"></div>

        ${propsHTML}
        <div class="sb-prop"><span class="sb-prop-label">Challenge:</span> ${m.challenge_rating ?? '—'} (${crToXP(m.challenge_rating)})</div>

        ${sectionHTML('Traits', m.special_abilities)}
        ${sectionHTML('Actions', m.actions)}
        ${sectionHTML('Reactions', m.reactions)}
        ${m.legendary_actions && m.legendary_actions.length ? `
          <div class="sb-divider"></div>
          <div class="sb-section-title">Legendary Actions</div>
          ${m.legendary_desc ? `<div class="sb-entry">${m.legendary_desc}</div>` : ''}
          ${entriesHTML(m.legendary_actions)}
        ` : ''}

      </div>
    `;
  } catch (err) {
    el.innerHTML = `<div class="mb-empty">Error rendering statblock: ${err.message}</div>`;
    console.error('Statblock render error:', err, m);
  }
}

// ── Init ──────────────────────────────────────────────────

export function initMonsterBrowser(container) {
  container.innerHTML = `
    <div class="mb-module">
      <input class="gm-input mb-search" type="text" placeholder="Search monsters..." />
      <div class="mb-layout">
        <div class="mb-list-panel">
          <div class="mb-list" id="mb-list-${Date.now()}">
            <div class="mb-loading">Loading monsters...</div>
          </div>
        </div>
        <div class="mb-statblock-panel">
          <div class="mb-placeholder">Select a monster to view its statblock.</div>
        </div>
      </div>
    </div>
  `;

  const searchInput  = container.querySelector('.mb-search');
  const listEl       = container.querySelector('.mb-list');
  const statblockEl  = container.querySelector('.mb-statblock-panel');

  function onSelect(monster) {
    renderStatblock(statblockEl, monster);
  }

  fetchMonsters()
    .then(monsters => {
      allMonsters = monsters;
      renderList(listEl, '', onSelect);
    })
    .catch(err => {
      listEl.innerHTML = `<div class="mb-empty">Failed to load monsters.<br>Check your connection.</div>`;
      console.error('Monster fetch error:', err);
    });

  searchInput.addEventListener('input', () => {
    renderList(listEl, searchInput.value, onSelect);
  });
}