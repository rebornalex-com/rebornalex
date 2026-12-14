// ─────────────────────────────────────────────────────────────
//  gameState.js
//  The single source of truth for everything happening in the
//  game. Every other file reads from and writes to this object.
//  Never store game data anywhere else.
// ─────────────────────────────────────────────────────────────

const gameState = {

  // ── Game phase ───────────────────────────────────────────────
  // Controls what the player can do and what buttons appear.
  // Possible values:
  //   'menu'      — title screen, nothing started yet
  //   'exploring' — between fights, choosing what to do
  //   'combat'    — actively in a fight
  //   'loot'      — choosing rewards after a fight
  //   'levelup'   — choosing a stat to increase
  //   'dead'      — game over
  phase: 'menu',
  currentEvent: null,
  playerName: 'Adventurer',

  // ── Player ───────────────────────────────────────────────────
  player: {

    // Core stats shown in the sidebar
    level:      1,
    xp:         0,
    xpToLevel:  100,      // increases each level

    hp:         50,
    maxHp:      50,

    stamina:    20,
    maxStamina: 20,

    mana:       15,
    maxMana:    15,

    // Attributes — affect combat calculations
    // Strength:     increases physical damage
    // Dexterity:    increases dodge chance and crit chance
    // Intelligence: increases spell damage and mana pool
    strength:     5,
    dexterity:    5,
    intelligence: 5,

    // Points awarded on level up — player spends these
    attributePoints: 0,

    // Equipment slots — each holds an item object or null
    equipment: {
      weapon:    null,
      armour:    null,
      accessory: null,
    },

    // Active status effects — array of effect objects
    // Each effect: { name, type, duration, value, colour }
    statusEffects: [],

    // Running totals for the sidebar
    kills: 0,
    gold:  0,
    floor: 0,

    // Items the player is carrying but not equipped
    inventory: [],

    // Potions and consumables bought from the shop
    // Each entry: { id, name, key, effect }
    consumables: [],

    // Number of bosses defeated — used to scale shop stock
    bossesDefeated: 0,
  },

  // ── Current combat ───────────────────────────────────────────
  // Populated when a fight begins, cleared when it ends.
  combat: {
    active:       false,
    enemy:        null,   // the current enemy object
    turnNumber:   0,
    playerTurn:   true,   // true = player acts, false = enemy acts
    lastAction:   null,   // what the player did last turn (for combos)
    combo:        0,      // consecutive successful actions

    // Multi-fight floor system
    // combatsOnFloor tracks how many fights the player has won on the current floor.
    // combatsToAdvance is randomly set to 2 or 3 when entering a new floor.
    // The Advance button only appears once combatsOnFloor >= combatsToAdvance.
    // Boss floors always set combatsToAdvance to 1 (just the boss, then advance).
    combatsOnFloor:    0,
    combatsToAdvance:  2,
  },

};