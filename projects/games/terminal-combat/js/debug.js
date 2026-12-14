// ─────────────────────────────────────────────────────────────
//  debug.js
//  Developer cheat panel. Toggle with the backtick key (`).
//  Password: "terminal" (case-insensitive).
//  Dynamically reads from ITEMS and POTIONS so any future
//  additions appear here automatically.
// ─────────────────────────────────────────────────────────────

let debugOpen = false;

// ── Collapsible sections ──────────────────────────────────────

function toggleDebugSection(id) {
  const body    = document.getElementById(id);
  const chevron = document.getElementById('chevron-' + id);
  if (!body) return;
  const collapsed = body.classList.toggle('collapsed');
  if (chevron) chevron.textContent = collapsed ? '▸' : '▾';
}


function toggleDebug() {
  debugOpen = !debugOpen;
  const panel = document.getElementById('debug-panel');
  if (debugOpen) {
    panel.classList.remove('hidden');
    populateDebugPanel();
  } else {
    panel.classList.add('hidden');
  }
}


// ── Populate the full panel ───────────────────────────────────

function populateDebugPanel() {
  populateDebugItems();
  populateDebugPotions();
  populateFloorDropdown();
}

function populateFloorDropdown() {
  const select = document.getElementById('debug-floor-input');
  if (!select || select.children.length > 1) return; // already populated

  for (let i = 1; i <= 200; i++) {
    const opt   = document.createElement('option');
    opt.value   = i;
    const label = i % 15 === 0 ? `Floor ${i}  ★ Milestone`
                : i % 3  === 0 ? `Floor ${i}  ⚔ Boss`
                :                `Floor ${i}`;
    opt.textContent = label;
    select.appendChild(opt);
  }
}


// ── Equipment section ─────────────────────────────────────────

function populateDebugItems() {
  const container = document.getElementById('debug-items');
  container.innerHTML = '';

  const groups = { weapon: [], armour: [], accessory: [] };
  for (const [id, item] of Object.entries(ITEMS)) {
    if (groups[item.slot]) groups[item.slot].push({ id, item });
  }

  for (const [slot, entries] of Object.entries(groups)) {
    if (entries.length === 0) continue;

    const heading = document.createElement('div');
    heading.className = 'debug-group-title';
    heading.textContent = slot.toUpperCase();
    container.appendChild(heading);

    for (const { id, item } of entries) {
      const btn = document.createElement('button');
      btn.className = 'debug-item-btn';
      const rarityClass = { common: '', uncommon: 'cyan', rare: 'amber', cursed: 'red' }[item.rarity] || '';
      btn.innerHTML =
        `<span class="${rarityClass || 'white'}">${item.name}</span>` +
        `<span class="dim"> ${item.rarity}</span>`;
      btn.addEventListener('click', () => {
        const msg = addToInventory(id);
        logLine(`<span class="dim">[debug]</span> ${msg}`);
      });
      container.appendChild(btn);
    }
  }
}


// ── Potions section ───────────────────────────────────────────

function populateDebugPotions() {
  const container = document.getElementById('debug-potions');
  container.innerHTML = '';

  // Regular shop potions
  const shopHeading = document.createElement('div');
  shopHeading.className = 'debug-group-title';
  shopHeading.style.padding = '4px 0 2px';
  shopHeading.textContent = 'SHOP POTIONS';
  container.appendChild(shopHeading);

  for (const [id, potion] of Object.entries(POTIONS)) {
    const btn = document.createElement('button');
    btn.className = 'debug-item-btn';
    btn.innerHTML =
      `<span class="cyan">${potion.name}</span>` +
      `<span class="dim">  ${potion.price}g</span>`;
    btn.addEventListener('click', () => {
      addConsumable(id);
      refreshPotionDisplay();
      logLine(`<span class="dim">[debug] Added ${potion.name}.</span>`);
      if (typeof refreshPotionDisplay === 'function') refreshPotionDisplay();
    });
    container.appendChild(btn);
  }

  // Alchemist potions
  const alchHeading = document.createElement('div');
  alchHeading.className = 'debug-group-title';
  alchHeading.style.padding = '8px 0 2px';
  alchHeading.textContent = 'ALCHEMIST POTIONS';
  container.appendChild(alchHeading);

  for (const potion of ALCHEMIST_POTIONS) {
    const btn = document.createElement('button');
    btn.className = 'debug-item-btn';
    btn.innerHTML =
      `<span class="${potion.colour}">${potion.name}</span>` +
      `<span class="dim">  ${potion.price}g</span>`;
    btn.addEventListener('click', () => {
      if (!gameState.player.alchemistPotions) gameState.player.alchemistPotions = [];
      const existing = gameState.player.alchemistPotions.find(p => p.id === potion.id);
      if (existing) {
        existing.quantity = (existing.quantity || 1) + 1;
      } else {
        // Deep copy the potion so effect object isn't shared
        gameState.player.alchemistPotions.push(JSON.parse(JSON.stringify(potion)));
        gameState.player.alchemistPotions[gameState.player.alchemistPotions.length - 1].quantity = 1;
      }
      logLine(`<span class="dim">[debug] Added ${potion.name}.</span>`);
      refreshPotionDisplay();
    });
    container.appendChild(btn);
  }
}


// ── Debug actions ─────────────────────────────────────────────

function debugLevelUp() {
  levelUp();
  logLine('<span class="dim">[debug] Forced level up.</span>');
  showLevelUpButtons();
  toggleDebug();
}

function debugFullRestore() {
  gameState.player.hp      = getEffectiveMaxHp();
  gameState.player.stamina = getEffectiveMaxStamina();
  gameState.player.mana    = getEffectiveMaxMana();
  refreshStatDisplay();
  logLine('<span class="dim">[debug] Full restore.</span>');
}

function debugAddGold() {
  addGold(100);
  logLine('<span class="dim">[debug] +100 gold.</span>');
}

function debugClearFloor() {
  gameState.combat.combatsOnFloor = gameState.combat.combatsToAdvance;
  logLine('<span class="dim">[debug] Floor marked as cleared.</span>');
  if (gameState.phase === 'exploring') showCorrectExploreButtons();
  toggleDebug();
}

function debugForceEvent(eventId) {
  if (gameState.phase !== 'exploring' && gameState.phase !== 'event') {
    logLine('<span class="dim">[debug] Events can only be forced while exploring.</span>');
    return;
  }
  gameState.phase = 'exploring'; // ensure correct phase
  logLine(`<span class="dim">[debug] Forcing event: ${eventId}</span>`);
  toggleDebug();
  showEvent(eventId);
}

function debugResetRest() {
  hasRestedThisFight = false;
  logLine('<span class="dim">[debug] Rest cooldown cleared.</span>');
}


// ── Stat boosts ───────────────────────────────────────────────

function debugBoostStat(stat, amount) {
  gameState.player[stat] += amount;
  // If boosting a max resource, also top up the current value
  if (stat === 'maxHp')      gameState.player.hp      = Math.min(gameState.player.hp      + amount, getEffectiveMaxHp());
  if (stat === 'maxStamina') gameState.player.stamina  = Math.min(gameState.player.stamina + amount, getEffectiveMaxStamina());
  if (stat === 'maxMana')    gameState.player.mana     = Math.min(gameState.player.mana    + amount, getEffectiveMaxMana());
  refreshStatDisplay();
  logLine(`<span class="dim">[debug] ${stat} +${amount} (now ${gameState.player[stat]}).</span>`);
}


// ── Floor skip ────────────────────────────────────────────────

function debugSkipToFloor() {
  const input  = document.getElementById('debug-floor-input');
  const target = parseInt(input.value);
  if (isNaN(target) || target < 1) {
    logLine('<span class="dim">[debug] Invalid floor number.</span>');
    return;
  }

  gameState.player.floor            = target - 1; // advanceFloor will +1
  gameState.combat.combatsOnFloor   = 0;
  gameState.combat.combatsToAdvance = isBossFloor(target) ? 1 : (Math.random() < 0.5 ? 2 : 3);

  // Generate fresh shop stock for the new floor
  generateShopStock(gameState.player.bossesDefeated);

  logLine(`<span class="dim">[debug] Jumping to floor ${target}.</span>`);
  refreshStatDisplay();

  // Advance to the target floor and start combat
  advanceFloor();

  if (gameState.phase === 'combat' || gameState.phase === 'exploring') {
    toggleDebug();
    startCombat();
  } else {
    toggleDebug();
  }
}