// ─────────────────────────────────────────────────────────────
//  player.js
//  All functions for reading and modifying the player.
//  Handles stats, levelling, equipment bonuses, status effects,
//  and keeping the sidebar display in sync.
// ─────────────────────────────────────────────────────────────


// ── Initialisation ───────────────────────────────────────────

// Called once when a new game starts.
// Resets the player back to default starting values.
function initPlayer() {
  const p = gameState.player;

  p.level           = 1;
  p.xp              = 0;
  p.xpToLevel       = 100;

  p.hp              = 50;
  p.maxHp           = 50;

  p.stamina         = 20;
  p.maxStamina      = 20;

  p.mana            = 15;
  p.maxMana         = 15;

  p.strength        = 5;
  p.dexterity       = 5;
  p.intelligence    = 5;

  p.attributePoints = 0;

  p.equipment       = { weapon: null, armour: null, accessory: null };
  p.statusEffects   = [];
  p.inventory       = [];
  p.consumables          = [];
  p.alchemistPotions     = [];
  p.bossesDefeated       = 0;
  p.ironTinctureFightsLeft = 0;

  p.kills           = 0;
  p.gold            = 0;
  p.floor           = 0;

  refreshStatDisplay();
  refreshEquipmentDisplay();
  refreshStatusDisplay();
  if (typeof refreshPotionDisplay === 'function') refreshPotionDisplay();
}


// ── Effective stats (base + equipment bonuses) ───────────────

// Always use these functions in combat calculations instead of
// reading raw stats directly — equipment modifiers are included.

function getEffectiveStrength() {
  return gameState.player.strength + getEquipmentBonus('strength');
}

function getEffectiveDexterity() {
  // Thousand-Tonne Hammer suppresses DEX entirely while equipped
  const weapon = gameState.player.equipment.weapon;
  if (weapon && weapon.name === 'Thousand-Tonne Hammer') return 0;
  return gameState.player.dexterity + getEquipmentBonus('dexterity');
}

function getEffectiveIntelligence() {
  return gameState.player.intelligence + getEquipmentBonus('intelligence');
}

function getEffectiveMaxHp() {
  return gameState.player.maxHp + getEquipmentBonus('maxHp');
}

function getEffectiveMaxStamina() {
  return gameState.player.maxStamina + getEquipmentBonus('maxStamina');
}

function getEffectiveMaxMana() {
  return gameState.player.maxMana + getEquipmentBonus('maxMana');
}

// Returns the sum of a given stat bonus across all equipped items.
// Items that don't have the bonus just return 0 for that stat.
function getEquipmentBonus(stat) {
  const eq = gameState.player.equipment;
  let bonus = 0;
  for (const slot of Object.values(eq)) {
    if (slot && slot.statBonus && slot.statBonus[stat]) {
      bonus += slot.statBonus[stat];
    }
  }
  // Iron Tincture temporary armour bonus from alchemist potion
  if (stat === 'armour' && typeof getIronTinctureArmour === 'function') {
    bonus += getIronTinctureArmour();
  }
  return bonus;
}


// ── Health ───────────────────────────────────────────────────

// Deals damage to the player. Returns the actual damage taken.
// Checks for armour mitigation automatically.
function playerTakeDamage(amount) {
  const mitigation = getEquipmentBonus('armour') || 0;
  const actual     = Math.max(1, amount - mitigation); // always at least 1
  gameState.player.hp = Math.max(0, gameState.player.hp - actual);
  refreshStatDisplay();
  return actual;
}

// Restores HP up to the effective max.
// Returns the actual amount healed (may be less if near full).
function playerHeal(amount) {
  const p      = gameState.player;
  const maxHp  = getEffectiveMaxHp();
  const before = p.hp;
  p.hp         = Math.min(maxHp, p.hp + amount);
  refreshStatDisplay();
  return p.hp - before;
}

// Returns true if the player has 0 HP.
function playerIsDead() {
  return gameState.player.hp <= 0;
}


// ── Stamina ──────────────────────────────────────────────────

// Spends stamina. Returns false if there isn't enough (action blocked).
function spendStamina(amount) {
  if (gameState.player.stamina < amount) return false;
  gameState.player.stamina -= amount;
  refreshStatDisplay();
  return true;
}

// Restores stamina at the start of each turn (or from items).
function restoreStamina(amount) {
  const max = getEffectiveMaxStamina();
  gameState.player.stamina = Math.min(max, gameState.player.stamina + amount);
  refreshStatDisplay();
}


// ── Mana ─────────────────────────────────────────────────────

// Spends mana. Returns false if there isn't enough (action blocked).
function spendMana(amount) {
  if (gameState.player.mana < amount) return false;
  gameState.player.mana -= amount;
  refreshStatDisplay();
  return true;
}

// Restores mana (from items, resting, passive regeneration).
function restoreMana(amount) {
  const max = getEffectiveMaxMana();
  gameState.player.mana = Math.min(max, gameState.player.mana + amount);
  refreshStatDisplay();
}


// ── Experience & levelling ───────────────────────────────────

// Awards XP. Triggers a level-up if the threshold is crossed.
function gainXP(amount) {
  const p = gameState.player;
  p.xp += amount;
  if (p.xp >= p.xpToLevel) {
    levelUp();
  }
}

// Handles all the stat changes that happen on level up.
// Sets the game to 'levelup' phase so the player can choose a stat.
function levelUp() {
  const p = gameState.player;

  p.level    += 1;
  p.xp       -= p.xpToLevel;
  p.xpToLevel = Math.floor(p.xpToLevel * 1.4);

  // Milestone level every 5 — award 2 points instead of 1
  const isMilestone = p.level % 5 === 0;
  p.attributePoints += isMilestone ? 2 : 1;

  // Base resource gains — scaled by stat in spendAttributePoint
  // Small base so all builds get something regardless of choice
  p.maxHp      += 4;
  p.maxStamina += 1;
  p.maxMana    += 1;

  // Fully restore resources on level up
  p.hp      = getEffectiveMaxHp();
  p.stamina = getEffectiveMaxStamina();
  p.mana    = getEffectiveMaxMana();

  refreshStatDisplay();
  gameState.phase = 'levelup';
  if (typeof sfx !== 'undefined') sfx.levelUp();
}

// Spends an attribute point to raise a stat by 1.
// Called from the UI when the player picks a stat.
function spendAttributePoint(stat) {
  const p = gameState.player;
  if (p.attributePoints < 1) return false;
  if (!['strength', 'dexterity', 'intelligence'].includes(stat)) return false;

  p[stat]           += 1;
  p.attributePoints -= 1;

  // Stat-specific resource bonuses — each build grows differently
  if (stat === 'strength') {
    p.maxHp      += 8;  // warriors get tankier
    p.maxStamina += 1;
    p.mana = Math.min(p.mana, getEffectiveMaxMana());
  } else if (stat === 'dexterity') {
    p.maxHp      += 2;  // rogues get more action economy
    p.maxStamina += 3;
    p.stamina = Math.min(p.stamina + 3, getEffectiveMaxStamina());
  } else if (stat === 'intelligence') {
    p.maxHp   += 2;     // mages get deeper spell pool
    p.maxMana += 4;     // stacks with the +2 below for a total of +6 per INT level
    p.mana    = Math.min(p.mana + 4, getEffectiveMaxMana());
  }

  // HP restore to new max (so level up always feels good)
  p.hp = Math.min(p.hp + (stat === 'strength' ? 8 : 2), getEffectiveMaxHp());

  refreshStatDisplay();
  return true;
}


// ── Status effects ───────────────────────────────────────────

// Adds a status effect to the player.
// effect: { name, type, duration, value, colour }
// Types: 'dot' (damage over time), 'hot' (heal over time),
//        'stun' (skip turn), 'buff', 'debuff'
function addStatusEffect(effect) {
  // Don't stack duplicates — refresh duration instead
  const existing = gameState.player.statusEffects.find(e => e.name === effect.name);
  if (existing) {
    existing.duration = effect.duration;
  } else {
    gameState.player.statusEffects.push({ ...effect });
  }
  refreshStatusDisplay();
}

// Called at the start of each player turn.
// Ticks down durations and applies ongoing effects.
// Returns a log of what happened (array of strings).
function tickStatusEffects() {
  const p    = gameState.player;
  const log  = [];
  const next = [];

  for (const effect of p.statusEffects) {
    if (effect.type === 'dot') {
      const dmg = playerTakeDamage(effect.value);
      log.push(`${effect.name}: you take <span class="red">${dmg} damage</span>.`);
    }
    if (effect.type === 'hot') {
      const healed = playerHeal(effect.value);
      log.push(`${effect.name}: you recover <span class="green">${healed} HP</span>.`);
    }
    if (effect.type === 'debuff' && effect.name === 'Mana Drain') {
      const drained = Math.min(gameState.player.mana, effect.value);
      gameState.player.mana = Math.max(0, gameState.player.mana - drained);
      refreshStatDisplay();
      log.push(`<span class="cyan">Mana Drain: ${drained} mana lost.</span>`);
    }

    effect.duration -= 1;
    if (effect.duration > 0) {
      next.push(effect);
    } else {
      log.push(`<span class="dim">${effect.name} has worn off.</span>`);
      // Iron Tincture expiry — restore the stat penalties
      if (effect.name === 'Iron Tincture') {
        gameState.player.strength     += 3;
        gameState.player.dexterity    += 3;
        gameState.player.intelligence += 3;
        refreshStatDisplay();
        log.push('<span class="dim">Your attributes return to normal.</span>');
      }
    }
  }

  p.statusEffects = next;
  refreshStatusDisplay();
  return log;
}

// Returns true if the player currently has a given status effect.
function playerHasEffect(name) {
  return gameState.player.statusEffects.some(e => e.name === name);
}

// Clears all status effects (e.g. after combat ends).
function clearStatusEffects() {
  gameState.player.statusEffects = [];
  refreshStatusDisplay();
}


// ── Floor & kill tracking ────────────────────────────────────

function advanceFloor() {
  gameState.player.floor += 1;
  refreshStatDisplay();
}

function recordKill() {
  gameState.player.kills += 1;
  refreshStatDisplay();
}

function addGold(amount) {
  gameState.player.gold += amount;
  refreshStatDisplay();
}


// ── Display: keep sidebar in sync ────────────────────────────

// Called any time a player stat changes.
// Updates every stat element in the HTML sidebar.
function refreshStatDisplay() {
  const p = gameState.player;

  setText('stat-level',   p.level);
  setText('stat-hp',      p.hp);
  setText('stat-stamina', p.stamina);
  setText('stat-mana',    p.mana);

  setText('stat-str', p.strength     + bonusString('strength'));
  setText('stat-dex', p.dexterity    + bonusString('dexterity'));
  setText('stat-int', p.intelligence + bonusString('intelligence'));

  setText('stat-floor', p.floor > 0 ? p.floor : '—');
  setText('stat-kills', p.kills);
  setText('stat-gold',  p.gold);

  // Colour HP based on how low it is
  const hpEl = document.getElementById('stat-hp');
  if (hpEl) {
    const ratio = p.hp / getEffectiveMaxHp();
    hpEl.className = 'stat-val ' + (ratio > 0.5 ? 'green' : ratio > 0.25 ? 'amber' : 'red');
  }
}

// Returns a "+N" string if there's an equipment bonus, else "".
function bonusString(stat) {
  const bonus = getEquipmentBonus(stat);
  if (bonus > 0) return ` <span class="green small">(+${bonus})</span>`;
  if (bonus < 0) return ` <span class="red small">(${bonus})</span>`;
  return '';
}

// Updates the status effects section in the sidebar.
function refreshStatusDisplay() {
  const el = document.getElementById('status-effects');
  if (!el) return;

  const effects = gameState.player.statusEffects;
  if (effects.length === 0) {
    el.innerHTML = '<span class="green small">Healthy</span>';
    return;
  }

  el.innerHTML = effects.map(e => {
    const colour = e.colour || 'amber';
    return `<span class="${colour} small">${e.name} (${e.duration})</span>`;
  }).join('');
}

// Tiny helper — sets innerHTML of an element by id safely.
function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = value;
}