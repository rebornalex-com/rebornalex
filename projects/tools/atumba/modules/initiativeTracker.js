// modules/initiativeTracker.js

const CONDITIONS = [
  'Blinded', 'Charmed', 'Frightened', 'Grappled',
  'Incapacitated', 'Invisible', 'Paralyzed', 'Poisoned',
  'Prone', 'Restrained', 'Stunned', 'Unconscious'
];

const STORAGE_KEY_PREFIX = 'atumba-initiative';

export function initInitiativeTracker(container, instanceId = 'default') {
let combatants = [];
let currentTurn = 0;
let round = 1;
let nextId = 1;

// ── Storage ───────────────────────────────────────────────

function saveState(key) {
  const data = {
    combatants: combatants.map(c => ({
      ...c,
      conditions: [...c.conditions],
    })),
    currentTurn,
    round,
    nextId,
  };
  localStorage.setItem(key, JSON.stringify(data));
}

function loadState(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return;
    const data = JSON.parse(raw);
    combatants  = data.combatants.map(c => ({
      ...c,
      conditions: new Set(c.conditions),
    }));
    currentTurn = data.currentTurn ?? 0;
    round       = data.round       ?? 1;
    nextId      = data.nextId      ?? 1;
  } catch (e) {
    console.warn('Failed to restore initiative state:', e);
  }
}

// ── Helpers ──────────────────────────────────────────────

function sortCombatants() {
  combatants.sort((a, b) => b.initiative - a.initiative);
}

function activeCombatant() {
  return combatants[currentTurn] ?? null;
}

// ── Render ────────────────────────────────────────────────

function render(root, storageKey) {
  saveState(storageKey);
  const list = root.querySelector('#init-list');
  const roundDisplay = root.querySelector('#init-round');
  const turnDisplay  = root.querySelector('#init-turn-name');

  roundDisplay.textContent = `ROUND ${round}`;

  if (combatants.length === 0) {
    turnDisplay.textContent = '—';
    list.innerHTML = '<p class="placeholder">No combatants yet.</p>';
    return;
  }

  const active = activeCombatant();
  turnDisplay.textContent = active ? active.name.toUpperCase() : '—';

  list.innerHTML = '';
  combatants.forEach((c, index) => {
    const isActive  = index === currentTurn;
    const isDefeated = c.hp !== null && c.hp <= 0;

    const row = document.createElement('div');
    row.className = `init-row ${isActive ? 'init-active' : ''} ${isDefeated ? 'init-defeated' : ''}`;
    row.dataset.id = c.id;

    // HP section
    const hpSection = c.maxHp !== null ? `
      <div class="init-hp">
        <button class="gm-btn gm-btn-secondary init-hp-btn" data-action="dec" data-id="${c.id}">−</button>
        <span class="init-hp-display ${isDefeated ? 'init-hp-zero' : ''}" data-id="${c.id}" title="Click to edit">${c.hp}/${c.maxHp}</span>
        <button class="gm-btn gm-btn-secondary init-hp-btn" data-action="inc" data-id="${c.id}">+</button>
      </div>
    ` : '<div class="init-hp init-hp-none">—</div>';

    // Conditions
    const conditionTags = CONDITIONS.map(cond => `
      <button
        class="init-condition-tag ${c.conditions.has(cond) ? 'active' : ''}"
        data-condition="${cond}"
        data-id="${c.id}"
        title="${cond}"
      >${cond.slice(0, 3).toUpperCase()}</button>
    `).join('');

    row.innerHTML = `
      <div class="init-row-main">
        <div class="init-initiative-badge">${c.initiative}</div>
        <div class="init-name"></div>
        ${hpSection}
        <button class="gm-btn gm-btn-secondary init-remove-btn" data-id="${c.id}" title="Remove">✕</button>
      </div>
      <div class="init-conditions">${conditionTags}</div>
    `;

    row.querySelector('.init-name').textContent = c.name;
    list.appendChild(row);
  });

  // HP buttons
  list.querySelectorAll('.init-hp-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id     = parseInt(btn.dataset.id);
      const action = btn.dataset.action;
      const c = combatants.find(x => x.id === id);
      if (!c) return;
      if (action === 'inc') c.hp = Math.min(c.maxHp, c.hp + 1);
      if (action === 'dec') c.hp = Math.max(0, c.hp - 1);
      render(root, storageKey);
    });
  });

  // Click HP display to edit inline
  list.querySelectorAll('.init-hp-display').forEach(span => {
    span.addEventListener('click', () => {
      const id = parseInt(span.dataset.id);
      const c  = combatants.find(x => x.id === id);
      if (!c) return;

      const input = document.createElement('input');
      input.type      = 'number';
      input.className = 'gm-input init-hp-edit-input';
      input.value     = c.hp;
      input.min       = 0;
      input.max       = c.maxHp;
      span.replaceWith(input);
      input.focus();
      input.select();

      function commit() {
        const val = parseInt(input.value);
        if (!isNaN(val)) c.hp = Math.min(c.maxHp, Math.max(0, val));
        render(root, storageKey);
      }

      input.addEventListener('blur', commit);
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter') commit();
        if (e.key === 'Escape') render(root, storageKey);
      });
    });
  });

  // Condition tags
  list.querySelectorAll('.init-condition-tag').forEach(btn => {
    btn.addEventListener('click', () => {
      const id   = parseInt(btn.dataset.id);
      const cond = btn.dataset.condition;
      const c = combatants.find(x => x.id === id);
      if (!c) return;
      c.conditions.has(cond) ? c.conditions.delete(cond) : c.conditions.add(cond);
      render(root, storageKey);
    });
  });

  // Remove buttons
  list.querySelectorAll('.init-remove-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id  = parseInt(btn.dataset.id);
      const idx = combatants.findIndex(x => x.id === id);
      combatants.splice(idx, 1);
      if (currentTurn >= combatants.length && combatants.length > 0) {
        currentTurn = 0;
      }
      render(root, storageKey);
    });
  });
}

// ── Init ──────────────────────────────────────────────────

  const storageKey = `${STORAGE_KEY_PREFIX}-${instanceId}`;
  container.innerHTML = `
    <div class="init-tracker">

      <!-- Add combatant form -->
      <label class="gm-label">ADD COMBATANT</label>
      <div class="init-add-form">
        <input id="init-name"       class="gm-input init-input-name"  type="text"   placeholder="Name" />
        <input id="init-initiative" class="gm-input init-input-small" type="number" placeholder="Init" />
        <input id="init-hp"         class="gm-input init-input-small" type="number" placeholder="HP" min="1" />
        <button class="gm-btn" id="init-add-btn">+ ADD</button>
      </div>
      <p class="init-hp-hint gm-label">HP is optional — leave blank for players or if you prefer not to track</p>

      <hr class="gm-divider" />

      <!-- Combat controls -->
      <div class="init-controls">
        <div class="init-round-block">
          <div class="init-round-label" id="init-round">ROUND 1</div>
          <div class="init-turn-name" id="init-turn-name">—</div>
        </div>
        <div class="init-control-btns">
          <button class="gm-btn" id="init-next-btn">NEXT TURN ▶</button>
          <button class="gm-btn gm-btn-secondary" id="init-reset-btn">RESET</button>
        </div>
      </div>

      <hr class="gm-divider" />

      <!-- Combatant list -->
      <div class="init-list" id="init-list">
        <p class="placeholder">No combatants yet.</p>
      </div>

    </div>
  `;

  const nameInput       = container.querySelector('#init-name');
  const initiativeInput = container.querySelector('#init-initiative');
  const hpInput         = container.querySelector('#init-hp');
  const addBtn          = container.querySelector('#init-add-btn');
  const nextBtn         = container.querySelector('#init-next-btn');
  const resetBtn        = container.querySelector('#init-reset-btn');
  const root            = container.querySelector('.init-tracker');

  // ── Restore saved state ──
  loadState(storageKey);
  // ── Add combatant ──
  function addCombatant() {
    const name = nameInput.value.trim();
    const init = parseInt(initiativeInput.value);
    const hp   = hpInput.value !== '' ? parseInt(hpInput.value) : null;

    if (!name || isNaN(init)) {
      if (!name) nameInput.focus();
      else initiativeInput.focus();
      return;
    }

    combatants.push({
      id: nextId++,
      name,
      initiative: init,
      hp: hp,
      maxHp: hp,
      conditions: new Set(),
    });

    sortCombatants();
    // Keep current turn pointing at the same combatant after re-sort
    const active = combatants[currentTurn];
    if (active) currentTurn = combatants.findIndex(c => c.id === active.id);

    nameInput.value       = '';
    initiativeInput.value = '';
    hpInput.value         = '';
    nameInput.focus();

    render(root, storageKey);
  }

  addBtn.addEventListener('click', addCombatant);
  [nameInput, initiativeInput, hpInput].forEach(input => {
    input.addEventListener('keydown', e => { if (e.key === 'Enter') addCombatant(); });
  });

  // ── Next turn ──
  nextBtn.addEventListener('click', () => {
    if (combatants.length === 0) return;
    currentTurn = (currentTurn + 1) % combatants.length;
    if (currentTurn === 0) round++;
    render(root, storageKey);
  });

  // ── Reset ──
  resetBtn.addEventListener('click', () => {
    if (!confirm('Reset all combat? This will clear all combatants.')) return;
    combatants  = [];
    currentTurn = 0;
    round       = 1;
    nextId      = 1;
    localStorage.removeItem(storageKey);
    render(root, storageKey);
  });

  render(root, storageKey);
}