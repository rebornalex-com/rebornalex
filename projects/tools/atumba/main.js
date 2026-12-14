// main.js

import { initDiceRoller }        from './modules/diceRoller.js';
import { initInitiativeTracker } from './modules/initiativeTracker.js';
import { initPlainText }         from './modules/plainText.js';
import { initMonsterBrowser }    from './modules/monsterBrowser.js';
import { initSpellBrowser }      from './modules/spellBrowser.js';
import { initTimer }             from './modules/timer.js';
import { initConditionReference } from './modules/conditionReference.js';

// ── Module registry ───────────────────────────────────────

const MODULE_REGISTRY = {
  dice:       { label: 'Dice Roller',        init: initDiceRoller },
  initiative: { label: 'Initiative Tracker', init: initInitiativeTracker },
  notes:      { label: 'Notes',             init: initPlainText },
  monsters:   { label: 'Monster Browser',   init: initMonsterBrowser },
  spells:     { label: 'Spell Browser',     init: initSpellBrowser },
  timer:      { label: 'Timer',             init: initTimer },
  conditions: { label: 'Conditions',        init: initConditionReference },
};

const LAYOUT_KEY = 'atumba-layout';

const DEFAULT_LAYOUT = [
  { type: 'dice',       instanceId: 'dice-default' },
  { type: 'initiative', instanceId: 'initiative-default' },
  { type: 'notes',      instanceId: 'notes-default' },
];

// ── Layout persistence ────────────────────────────────────

function saveLayout() {
  const grid   = document.getElementById('moduleGrid');
  const layout = [...grid.querySelectorAll('.module')].map(el => ({
    type:       el.dataset.moduleType,
    instanceId: el.dataset.instanceId,
  }));
  localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout));
}

function loadLayout() {
  try {
    const raw = localStorage.getItem(LAYOUT_KEY);
    return raw ? JSON.parse(raw) : DEFAULT_LAYOUT;
  } catch {
    return DEFAULT_LAYOUT;
  }
}

// ── Drag state ────────────────────────────────────────────

const dragState = { dragged: null };

function clearDropIndicators() {
  document.querySelectorAll('.module').forEach(m => {
    m.classList.remove('drop-before', 'drop-after');
  });
}

// ── Create module element ─────────────────────────────────

function createModule(type, instanceId) {
  const def = MODULE_REGISTRY[type];
  if (!def) return null;

  const section = document.createElement('section');
  section.className          = 'module';
  section.dataset.moduleType = type;
  section.dataset.instanceId = instanceId;

  section.innerHTML = `
    <div class="module-header">
      <span class="module-drag-handle" draggable="true" title="Drag to reorder">⠿</span>
      <span class="module-title">${def.label}</span>
      <div class="module-header-btns">
        <button class="module-toggle" aria-label="Toggle module">▼</button>
        <button class="module-remove" aria-label="Remove module" title="Remove module">✕</button>
      </div>
    </div>
    <div class="module-body"></div>
  `;

  // ── Collapse ──
  section.querySelector('.module-toggle').addEventListener('click', () => {
    section.classList.toggle('collapsed');
    saveLayout();
  });

  // ── Remove ──
  section.querySelector('.module-remove').addEventListener('click', () => {
    if (!confirm(`Remove this ${def.label} module?`)) return;
    section.remove();
    saveLayout();
  });

  // ── Drag: handle is the ⠿ span ──
  const handle = section.querySelector('.module-drag-handle');

  handle.addEventListener('dragstart', e => {
    dragState.dragged = section;
    e.dataTransfer.effectAllowed = 'move';
    // Required for Firefox — without this, drag won't fire in FF
    e.dataTransfer.setData('text/plain', instanceId);
    setTimeout(() => section.classList.add('dragging'), 0);
  });

  section.addEventListener('dragend', () => {
    section.classList.remove('dragging');
    clearDropIndicators();
    dragState.dragged = null;
    saveLayout();
  });

  section.addEventListener('dragover', e => {
    e.preventDefault();
    if (!dragState.dragged || dragState.dragged === section) return;
    e.dataTransfer.dropEffect = 'move';
    const rect = section.getBoundingClientRect();
    clearDropIndicators();
    section.classList.add(e.clientY < rect.top + rect.height / 2 ? 'drop-before' : 'drop-after');
  });

  section.addEventListener('dragleave', e => {
    if (!section.contains(e.relatedTarget)) {
      section.classList.remove('drop-before', 'drop-after');
    }
  });

  section.addEventListener('drop', e => {
    e.preventDefault();
    if (!dragState.dragged || dragState.dragged === section) return;
    const grid = document.getElementById('moduleGrid');
    const rect = section.getBoundingClientRect();
    if (e.clientY < rect.top + rect.height / 2) {
      grid.insertBefore(dragState.dragged, section);
    } else {
      grid.insertBefore(dragState.dragged, section.nextSibling);
    }
    clearDropIndicators();
    saveLayout();
  });

  // ── Init content ──
  def.init(section.querySelector('.module-body'), instanceId);

  return section;
}

// ── Header add buttons ────────────────────────────────────

function initAddButtons() {
  const container = document.getElementById('add-module-options');

  Object.entries(MODULE_REGISTRY).forEach(([type, def]) => {
    const btn = document.createElement('button');
    btn.className   = 'gm-btn gm-btn-secondary add-module-opt-btn';
    btn.textContent = '+ ' + def.label;
    btn.addEventListener('click', () => {
      const instanceId = `${type}-${Date.now()}`;
      const grid       = document.getElementById('moduleGrid');
      const mod        = createModule(type, instanceId);
      if (mod) {
        grid.appendChild(mod);
        mod.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      saveLayout();
    });
    container.appendChild(btn);
  });
}

// ── Boot ──────────────────────────────────────────────────

function boot() {
  const grid   = document.getElementById('moduleGrid');
  const layout = loadLayout();

  layout.forEach(({ type, instanceId }) => {
    const mod = createModule(type, instanceId);
    if (mod) grid.appendChild(mod);
  });

  initAddButtons();
}

boot();