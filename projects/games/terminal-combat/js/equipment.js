// ─────────────────────────────────────────────────────────────
//  equipment.js
//  Defines every item in the game, and handles equipping,
//  unequipping, and how items modify stats and unlock actions.
//
//  HOW EQUIPMENT WORKS:
//  Each item lives in one of three slots: weapon, armour, accessory.
//  Items can do two things:
//    1. statBonus  — passively modifies the player's stats
//    2. actions    — adds new combat actions while the item is equipped
//
//  This is how the classless system works: a staff + high INT
//  gives you spells; a sword + high STR gives you power attacks;
//  a dagger + high DEX gives you speed moves. The player's build
//  emerges from what they equip and how they level up.
// ─────────────────────────────────────────────────────────────


// ── Item definitions ─────────────────────────────────────────
//
// Each item has:
//   name        — display name
//   slot        — 'weapon', 'armour', or 'accessory'
//   rarity      — 'common', 'uncommon', 'rare'
//   description — shown when the item is found
//   statBonus   — object of stat modifiers (all optional)
//                 valid keys: strength, dexterity, intelligence,
//                             maxHp, maxStamina, maxMana, armour
//   actions     — array of combat actions unlocked by this item
//                 (see action structure below)
//
// Action structure:
//   id          — unique string identifier (used in combat logic)
//   name        — display name on the button
//   key         — keyboard shortcut letter (single character)
//   description — shown in combat log on use
//   staminaCost — stamina spent to use (0 if none)
//   manaCost    — mana spent to use (0 if none)
//   tags        — array of strings for combat.js to use
//                 e.g. 'physical', 'magic', 'defend', 'quick'

const ITEMS = {

  // ════════════════════════════════════════
  //  WEAPONS
  // ════════════════════════════════════════

  rusty_sword: {
    name:        'Rusty Sword',
    slot:        'weapon',
    rarity:      'common',
    description: 'A battered blade. Reliable, if unimpressive.',
    statBonus: {
      strength: 1,
    },
    actions: [
      {
        id:          'slash',
        name:        'Slash',
        description: 'A basic sword strike.',
        staminaCost: 2,
        manaCost:    0,
        tags:        ['physical'],
      },
      {
        id:          'heavy_blow',
        name:        'Heavy Blow',
        description: 'A slow, powerful strike that deals bonus damage.',
        staminaCost: 5,
        manaCost:    0,
        tags:        ['physical', 'heavy'],
      },
    ],
  },

  iron_sword: {
    name:        'Iron Sword',
    slot:        'weapon',
    rarity:      'uncommon',
    description: 'A well-balanced blade. More damage, more reach.',
    statBonus: {
      strength: 3,
    },
    actions: [
      {
        id:          'slash',
        name:        'Slash',
        description: 'A solid sword strike.',
        staminaCost: 2,
        manaCost:    0,
        tags:        ['physical'],
      },
      {
        id:          'riposte',
        name:        'Riposte',
        description: 'Counter an incoming blow. Deals damage only if you were attacked last turn.',
        staminaCost: 3,
        manaCost:    0,
        tags:        ['physical', 'counter'],
      },
    ],
  },

  iron_dagger: {
    name:        'Iron Dagger',
    slot:        'weapon',
    rarity:      'uncommon',
    description: 'A short, sharp blade of decent iron. Quick and reliable.',
    statBonus: {
      dexterity: 2,
    },
    actions: [
      {
        id:          'quick_stab',
        name:        'Quick Stab',
        description: 'A rapid double thrust.',
        staminaCost: 2,
        manaCost:    0,
        tags:        ['physical', 'quick'],
      },
      {
        id:          'feint',
        name:        'Feint',
        description: 'Fake out the enemy, reducing their accuracy next turn.',
        staminaCost: 3,
        manaCost:    0,
        tags:        ['physical', 'debuff'],
      },
    ],
  },

  iron_banded_staff: {
    name:        'Iron-banded Staff',
    slot:        'weapon',
    rarity:      'uncommon',
    description: 'A sturdy wooden staff reinforced with iron bands. Channels magic reliably.',
    statBonus: {
      intelligence: 2,
      maxMana:      5,
    },
    actions: [
      {
        id:          'arcane_bolt',
        name:        'Arcane Bolt',
        description: 'A bolt of raw magical energy. Scales with Intelligence.',
        staminaCost: 0,
        manaCost:    3,
        tags:        ['magic'],
      },
      {
        id:          'mana_drain',
        name:        'Mana Drain',
        description: 'Siphon magical energy from the enemy, restoring your mana.',
        staminaCost: 1,
        manaCost:    0,
        tags:        ['magic', 'drain'],
      },
    ],
  },

  bone_dagger: {
    name:        'Bone Dagger',
    slot:        'weapon',
    rarity:      'common',
    description: 'A crude but sharp blade carved from bone. Fast.',
    statBonus: {
      dexterity: 1,
    },
    actions: [
      {
        id:          'quick_stab',
        name:        'Quick Stab',
        description: 'A rapid thrust. Hits twice at low damage.',
        staminaCost: 2,
        manaCost:    0,
        tags:        ['physical', 'quick'],
      },
      {
        id:          'feint',
        name:        'Feint',
        description: 'Fake out the enemy. Reduces their accuracy next turn.',
        staminaCost: 3,
        manaCost:    0,
        tags:        ['physical', 'debuff'],
      },
    ],
  },

  shadow_dagger: {
    name:        "Shadow Dagger",
    slot:        'weapon',
    rarity:      'rare',
    description: 'Barely visible in the dark. Strikes from unexpected angles.',
    statBonus: {
      dexterity:   4,
      intelligence: 1,
    },
    actions: [
      {
        id:          'quick_stab',
        name:        'Quick Stab',
        description: 'A rapid dual thrust.',
        staminaCost: 2,
        manaCost:    0,
        tags:        ['physical', 'quick'],
      },
      {
        id:          'feint',
        name:        'Feint',
        description: 'Fake out the enemy. Reduces their accuracy next turn.',
        staminaCost: 3,
        manaCost:    0,
        tags:        ['physical', 'debuff'],
      },
      {
        id:          'shadow_step',
        name:        'Shadow Step',
        description: 'Vanish and reappear behind the enemy. Guarantees the next hit.',
        staminaCost: 2,
        manaCost:    3,
        tags:        ['magic', 'quick', 'buff'],
      },
    ],
  },

  gnarled_staff: {
    name:        'Gnarled Staff',
    slot:        'weapon',
    rarity:      'common',
    description: 'A twisted wooden staff that hums faintly with stored energy.',
    statBonus: {
      intelligence: 1,
      maxMana:      4,
    },
    actions: [
      {
        id:          'arcane_bolt',
        name:        'Arcane Bolt',
        description: 'A bolt of raw magical energy. Scales with Intelligence.',
        staminaCost: 0,
        manaCost:    3,
        tags:        ['magic'],
      },
      {
        id:          'mana_drain',
        name:        'Mana Drain',
        description: 'Siphon magical energy from the enemy, restoring your mana.',
        staminaCost: 1,
        manaCost:    0,
        tags:        ['magic', 'drain'],
      },
    ],
  },

  ember_staff: {
    name:        'Ember Staff',
    slot:        'weapon',
    rarity:      'rare',
    description: 'Warm to the touch. The tip glows like a dying coal.',
    statBonus: {
      intelligence: 4,
      maxMana:      8,
    },
    actions: [
      {
        id:          'arcane_bolt',
        name:        'Arcane Bolt',
        description: 'A bolt of raw magical energy.',
        staminaCost: 0,
        manaCost:    3,
        tags:        ['magic'],
      },
      {
        id:          'fireball',
        name:        'Fireball',
        description: 'A burning projectile that applies Burning for 2 turns.',
        staminaCost: 0,
        manaCost:    6,
        tags:        ['magic', 'fire', 'dot'],
      },
      {
        id:          'mana_drain',
        name:        'Mana Drain',
        description: 'Siphon magical energy from the enemy.',
        staminaCost: 1,
        manaCost:    0,
        tags:        ['magic', 'drain'],
      },
    ],
  },


  // ════════════════════════════════════════
  //  ARMOUR
  // ════════════════════════════════════════

  tattered_rags: {
    name:        'Tattered Rags',
    slot:        'armour',
    rarity:      'common',
    description: 'Barely counts as armour. But it\'s something.',
    statBonus: {
      armour: 1,
    },
    actions: [],
  },

  leather_vest: {
    name:        'Leather Vest',
    slot:        'armour',
    rarity:      'common',
    description: 'Supple leather, cured and stitched. Decent protection without slowing you down.',
    statBonus: {
      armour:       2,
      maxStamina:   3,
    },
    actions: [
      {
        id:          'dodge',
        name:        'Dodge',
        description: 'Attempt to evade the next attack entirely. Success depends on Dexterity.',
        staminaCost: 3,
        manaCost:    0,
        tags:        ['defend', 'quick'],
      },
    ],
  },

  chain_shirt: {
    name:        'Chain Shirt',
    slot:        'armour',
    rarity:      'uncommon',
    description: 'Interlocking rings of iron. Heavy, but reassuring.',
    statBonus: {
      armour:   4,
      maxHp:    10,
      dexterity: -1,  // penalties are allowed too
    },
    actions: [
      {
        id:          'block',
        name:        'Block',
        description: 'Raise your guard. Reduces incoming damage by half this turn.',
        staminaCost: 2,
        manaCost:    0,
        tags:        ['defend', 'heavy'],
      },
    ],
  },

  plate_armour: {
    name:        'Plate Armour',
    slot:        'armour',
    rarity:      'rare',
    description: 'Forged steel. A fortress you wear.',
    statBonus: {
      armour:    7,
      maxHp:     20,
      strength:  1,
      dexterity: -2,
    },
    actions: [
      {
        id:          'block',
        name:        'Block',
        description: 'Raise your guard. Sharply reduces incoming damage this turn.',
        staminaCost: 2,
        manaCost:    0,
        tags:        ['defend', 'heavy'],
      },
      {
        id:          'taunt',
        name:        'Taunt',
        description: 'Provoke the enemy into a reckless attack, lowering their damage next turn.',
        staminaCost: 1,
        manaCost:    0,
        tags:        ['debuff'],
      },
    ],
  },

  mage_robes: {
    name:        'Mage Robes',
    slot:        'armour',
    rarity:      'uncommon',
    description: 'Woven with minor wards. Offers little physical protection but bolsters magic.',
    statBonus: {
      intelligence: 2,
      maxMana:      6,
      armour:       1,
    },
    actions: [
      {
        id:          'mana_shield',
        name:        'Mana Shield',
        description: 'Convert mana into a magical barrier, absorbing the next hit.',
        staminaCost: 0,
        manaCost:    4,
        tags:        ['defend', 'magic'],
      },
    ],
  },


  // ════════════════════════════════════════
  //  ACCESSORIES
  // ════════════════════════════════════════

  arcane_charm: {
    name:        'Arcane Charm',
    slot:        'accessory',
    rarity:      'common',
    description: 'A small carved charm humming with faint magical energy.',
    statBonus:   { intelligence: 1, maxMana: 4 },
    actions:     [],
  },

  lucky_coin: {
    name:        'Lucky Coin',
    slot:        'accessory',
    rarity:      'common',
    description: 'Worn smooth by handling. You feel slightly fortunate.',
    statBonus: {
      dexterity: 1,
    },
    actions: [],
  },

  stamina_charm: {
    name:        'Stamina Charm',
    slot:        'accessory',
    rarity:      'common',
    description: 'A rough-cut gem strung on leather. You feel less winded.',
    statBonus: {
      maxStamina: 5,
    },
    actions: [],
  },

  healing_salve: {
    name:        'Healing Salve',
    slot:        'accessory',
    rarity:      'uncommon',
    description: 'A pot of thick green paste. Smells awful, heals well.',
    statBonus: {
      maxHp: 8,
    },
    actions: [
      {
        id:          'apply_salve',
        name:        'Apply Salve',
        description: 'Use the salve to recover a small amount of HP mid-combat.',
        staminaCost: 6,
        manaCost:    0,
        tags:        ['heal'],
      },
    ],
  },

  berserker_ring: {
    name:        "Berserker's Ring",
    slot:        'accessory',
    rarity:      'rare',
    description: 'Carved bone set in crude iron. Rage hums through it.',
    statBonus: {
      strength:   3,
      maxStamina: 5,
      armour:    -1,
    },
    actions: [
      {
        id:          'berserk',
        name:        'Berserk',
        description: 'Enter a rage. +50% damage but you cannot defend for 2 turns.',
        staminaCost: 4,
        manaCost:    0,
        tags:        ['physical', 'buff'],
      },
    ],
  },

  focus_crystal: {
    name:        'Focus Crystal',
    slot:        'accessory',
    rarity:      'uncommon',
    description: 'A pale blue shard that hums against your palm.',
    statBonus: {
      intelligence: 2,
      maxMana:      5,
    },
    actions: [
      {
        id:          'meditate',
        name:        'Meditate',
        description: 'Spend a turn focusing to restore mana.',
        staminaCost: 0,
        manaCost:    0,
        tags:        ['recover'],
      },
    ],
  },

  // ── Cursed items ──────────────────────────────────────────────

  ring_of_karma: {
    name:        'Ring of Karma',
    slot:        'accessory',
    rarity:      'cursed',
    description: 'A plain band of tarnished gold. What you give, you receive.',
    statBonus:   {},
    actions:     [],
    cursed:      true,
  },

  thousand_tonne_hammer: {
    name:        'Thousand-Tonne Hammer',
    slot:        'weapon',
    rarity:      'cursed',
    description: 'You can barely lift it. Your footwork disappears entirely.',
    statBonus:   { strength: 4 },
    actions: [
      {
        id:          'devastate',
        name:        'Devastate',
        key:         '',
        description: 'A crushing blow that always stuns. Slow, but devastating.',
        staminaCost: 6, manaCost: 0, tags: ['physical', 'heavy'],
      },
    ],
    cursed: true,
  },

  hollow_phylactery: {
    name:        'Hollow Phylactery',
    slot:        'accessory',
    rarity:      'cursed',
    description: 'A sealed vessel of dark glass. It keeps you standing. Nothing more.',
    statBonus:   { maxHp: 20 },
    actions:     [],
    cursed:      true,
  },

  cursed_tome: {
    name:        'Cursed Tome',
    slot:        'weapon',
    rarity:      'cursed',
    description: 'The pages rewrite themselves. Knowledge has a price.',
    statBonus:   { intelligence: 5, maxMana: 20 },
    actions: [
      {
        id:          'arcane_bolt',
        name:        'Arcane Bolt',
        key:         '',
        description: 'A bolt of raw magical energy. Scales with Intelligence.',
        staminaCost: 0, manaCost: 3, tags: ['magic'],
      },
      {
        id:          'tome_blast',
        name:        'Tome Blast',
        key:         '',
        description: 'Release stored knowledge as force. High magic damage.',
        staminaCost: 0, manaCost: 7, tags: ['magic'],
      },
      {
        id:          'mana_drain',
        name:        'Mana Drain',
        key:         '',
        description: 'Siphon magical energy from the enemy, restoring your mana.',
        staminaCost: 1, manaCost: 0, tags: ['magic', 'drain'],
      },
    ],
    cursed: true,
  },

  blood_ring: {
    name:        'Blood Ring',
    slot:        'accessory',
    rarity:      'cursed',
    description: 'Still warm. You are not the first to wear it.',
    statBonus:   {},
    actions:     [],
    cursed:      true,
  },

  // ── Unique boss drops ────────────────────────────────────────

  warchiefs_talisman: {
    name:        "Warchief's Talisman",
    slot:        'accessory', rarity: 'rare',
    description: 'A crude carved bone on a leather cord. Still warm.',
    statBonus:   { strength: 2, dexterity: 2 },
    actions: [
      { id:'warcry_player', name:'Warcry', key:'', description:'Let out a battle cry. Your damage increases by 25% for 2 turns.', staminaCost:3, manaCost:0, tags:['buff'] },
    ],
  },

  golems_core: {
    name:        "Golem's Core",
    slot:        'accessory', rarity: 'rare',
    description: "A warm stone sphere from the Golem's chest. It pulses faintly.",
    statBonus:   { armour: 3, maxHp: 10 },
    actions:     [],
  },

  lichs_phylactery: {
    name:        "Lich's Phylactery",
    slot:        'accessory', rarity: 'rare',
    description: "A small soul vessel the Lich used to anchor itself. Now it anchors you.",
    statBonus:   { intelligence: 4, maxMana: 8 },
    actions: [
      { id:'soul_leech', name:'Soul Leech', key:'', description:'Deal magic damage and steal one active enemy DoT, turning it back on them.', staminaCost:2, manaCost:4, tags:['magic','drain'] },
    ],
  },

  knights_sigil: {
    name:        "Knight's Sigil",
    slot:        'accessory', rarity: 'rare',
    description: "A cracked insignia from the Dragon Knight's armour. The crack happened when you killed him.",
    statBonus:   { strength: 3, armour: 2 },
    actions: [
      { id:'rally', name:'Rally', key:'', description:'Restore 10 stamina and cleanse Weakened if active.', staminaCost:0, manaCost:0, tags:['recover'] },
    ],
  },

  // ── DEX armour ────────────────────────────────────────────────

  shadow_weave: {
    name:        'Shadow Weave',
    slot:        'armour', rarity: 'rare',
    description: 'Layered dark cloth, supple and light. It moves when you move.',
    statBonus:   { dexterity: 2, armour: 1 },
    actions: [
      { id:'dodge',  name:'Dodge',  key:'', description:'Attempt to evade the next attack. Success scales with Dexterity.', staminaCost:2, manaCost:0, tags:['defend','quick'] },
      { id:'vanish', name:'Vanish', key:'', description:'Melt into the shadow. Your next attack is guaranteed to hit and deals double damage.', staminaCost:4, manaCost:0, tags:['buff','quick'] },
    ],
  },

  duelists_coat: {
    name:        "Duelist's Coat",
    slot:        'armour', rarity: 'uncommon',
    description: "A long reinforced coat. The previous owner knew how to fight.",
    statBonus:   { dexterity: 1, armour: 3 },
    actions: [
      { id:'parry', name:'Parry', key:'', description:'If the enemy attacked last turn, block incoming damage and deal a DEX-scaling counter-hit.', staminaCost:2, manaCost:0, tags:['defend','quick'] },
    ],
  },

  // ── Tier 7 content expansion ─────────────────────────────────

  primordial_shard: {
    name:        'Primordial Shard',
    slot:        'accessory',
    rarity:      'rare',
    description: 'A fragment of something that predates the dungeon. It resonates with every part of you equally.',
    statBonus:   { strength: 3, dexterity: 3, intelligence: 3 },
    actions:     [],
  },

  // ── Tier 6 content expansion ─────────────────────────────────

  corrupted_plate: {
    name:        'Corrupted Plate',
    slot:        'armour',
    rarity:      'rare',
    description: 'Heavy armour pulled from a Sentinel. The corruption has fused into the metal. It makes you stronger and slower at once.',
    statBonus: { armour: 8, maxHp: 25, dexterity: -2 },
    actions: [
      {
        id:          'shield_slam_player',
        name:        'Shield Slam',
        key:         '',
        description: 'Drive your shield forward. Deals damage and may stun.',
        staminaCost: 4, manaCost: 0, tags: ['physical', 'heavy'],
      },
    ],
  },

  void_edge: {
    name:        'Void Edge',
    slot:        'weapon',
    rarity:      'rare',
    description: 'A blade that hums with contained void energy. It cuts like a sword and hits like a spell.',
    statBonus: { strength: 2, intelligence: 3 },
    actions: [
      {
        id:          'void_slash',
        name:        'Void Slash',
        key:         '',
        description: 'A strike that scales with Intelligence but deals physical damage. Ignores magic resistance.',
        staminaCost: 3, manaCost: 2, tags: ['physical'],
      },
      {
        id:          'void_surge',
        name:        'Void Surge',
        key:         '',
        description: 'Channel void energy into a powerful burst. Magic damage that scales with both INT and STR.',
        staminaCost: 2, manaCost: 5, tags: ['magic'],
      },
    ],
  },

  // ── Tier 5 weapons ───────────────────────────────────────────

  venom_fang: {
    name:        'Venom Fang',
    slot:        'weapon',
    rarity:      'rare',
    description: 'A long, curved blade of dark bone. The edge weeps something dark.',
    statBonus: { dexterity: 6 },
    actions: [
      { id:'quick_stab',      name:'Quick Stab',       key:'', description:'A rapid double thrust. Scales with Dexterity.',                    staminaCost:2, manaCost:0, tags:['physical','quick'] },
      { id:'venomous_strike', name:'Venomous Strike',  key:'', description:'A precise strike that injects deep poison. Longer and stronger than standard poison.', staminaCost:4, manaCost:0, tags:['physical','dot'] },
      { id:'feint',           name:'Feint',             key:'', description:'Fake out the enemy, reducing their accuracy next turn.',           staminaCost:3, manaCost:0, tags:['physical','debuff'] },
    ],
  },

  soulreaper: {
    name:        'Soulreaper',
    slot:        'weapon',
    rarity:      'rare',
    description: 'A heavy curved blade. It drinks what it spills.',
    statBonus: { strength: 5 },
    actions: [
      { id:'slash', name:'Slash', key:'', description:'A broad, powerful cut.',                                                                  staminaCost:2, manaCost:0, tags:['physical'] },
      { id:'reap',  name:'Reap',  key:'', description:'A heavy strike that heals you for 30% of damage dealt. Scales with Strength.',            staminaCost:5, manaCost:0, tags:['physical','drain'] },
    ],
  },

  void_catalyst: {
    name:        'Void Catalyst',
    slot:        'weapon',
    rarity:      'rare',
    description: 'A focusing crystal on a dark chain. It amplifies everything that passes through it.',
    statBonus: { intelligence: 6, maxMana: 10 },
    actions: [
      { id:'arcane_bolt', name:'Arcane Bolt',  key:'', description:'A bolt of raw magical energy. Scales with Intelligence.',                  staminaCost:0, manaCost:3,  tags:['magic'] },
      { id:'mana_drain',  name:'Mana Drain',   key:'', description:'Siphon magical energy from the enemy, restoring your mana.',               staminaCost:1, manaCost:0,  tags:['magic','drain'] },
      { id:'overload',    name:'Overload',      key:'', description:'Dump all remaining mana into one massive blast. Damage scales with mana spent. Sets mana to 0.', staminaCost:0, manaCost:0, tags:['magic'] },
    ],
  },

  // ── Tier 5 content expansion ─────────────────────────────────

  revenant_blade: {
    name:        'Revenant Blade',
    slot:        'weapon',
    rarity:      'rare',
    description: 'A longsword belonging to someone who came this far before you. The edge still holds.',
    statBonus: { strength: 2, dexterity: 2 },
    actions: [
      {
        id:          'slash',
        name:        'Slash',
        description: 'A measured strike that draws on your strongest attribute.',
        staminaCost: 2, manaCost: 0, tags: ['physical'],
      },
      {
        id:          'phantom_strike',
        name:        'Phantom Strike',
        description: 'A swift draining blow. Heals you for a portion of damage dealt. Scales with your highest stat.',
        staminaCost: 4, manaCost: 0, tags: ['physical', 'drain', 'quick'],
      },
    ],
  },

  void_mantle: {
    name:        'Void Mantle',
    slot:        'armour',
    rarity:      'rare',
    description: 'Robes woven from something that predates fabric. Cold to the touch.',
    statBonus: { intelligence: 3, maxMana: 10, armour: 2 },
    actions: [
      {
        id:          'null_ward',
        name:        'Null Ward',
        description: 'Raise a void barrier. Absorbs the next hit and converts damage taken into mana.',
        staminaCost: 0, manaCost: 5, tags: ['defend', 'magic'],
      },
    ],
  },

  wardens_fragment: {
    name:        "Warden's Fragment",
    slot:        'accessory',
    rarity:      'rare',
    description: "A shard of Aldarvek. It radiates a dull ancient warmth. It should not exist outside him.",
    statBonus: { armour: 4, maxHp: 20, strength: 1 },
    actions: [],
  },

};


// ── Equip & unequip ──────────────────────────────────────────

// Equips an item to the player. If something is already in that slot,
// it is returned to the inventory first.
// itemId: a key from the ITEMS object above (e.g. 'rusty_sword')
// Returns an array of log strings to print to the terminal.
function equipItem(itemId) {
  const item = ITEMS[itemId];
  if (!item) return [`<span class="red">Unknown item: ${itemId}</span>`];

  const p    = gameState.player;
  const slot = item.slot;
  const log  = [];

  // Unequip whatever is currently in that slot
  if (p.equipment[slot]) {
    const old = p.equipment[slot];
    p.inventory.push(old);
    log.push(`<span class="dim">Unequipped ${old.name}.</span>`);
  }

  // Equip the new item (remove from inventory if it was there)
  const invIndex = p.inventory.indexOf(item);
  if (invIndex !== -1) p.inventory.splice(invIndex, 1);

  p.equipment[slot] = item;
  if (typeof sfx !== 'undefined') sfx.equip();

  if (item.cursed) {
    log.push(`Equipped <span class="red">${item.name}</span>.`);
    log.push(`<span class="red">A dark energy settles over you.</span>`);
  } else {
    log.push(`Equipped <span class="amber">${item.name}</span>.`);
  }

  // If the item raises maxHp/maxMana/maxStamina, reflect that immediately
  if (item.statBonus) {
    if (item.statBonus.maxHp)      p.hp      = Math.min(p.hp,      getEffectiveMaxHp());
    if (item.statBonus.maxMana)    p.mana    = Math.min(p.mana,    getEffectiveMaxMana());
    if (item.statBonus.maxStamina) p.stamina = Math.min(p.stamina, getEffectiveMaxStamina());
  }

  refreshStatDisplay();
  refreshEquipmentDisplay();
  if (typeof buildEquipmentSection === 'function') buildEquipmentSection();

  return log;
}

// Unequips an item from a slot and puts it in inventory.
// slot: 'weapon', 'armour', or 'accessory'
function unequipItem(slot) {
  const p   = gameState.player;
  const log = [];

  if (!p.equipment[slot]) {
    log.push(`<span class="dim">Nothing equipped in ${slot} slot.</span>`);
    return log;
  }

  const item = p.equipment[slot];
  p.inventory.push(item);
  p.equipment[slot] = null;

  log.push(`<span class="dim">Unequipped ${item.name}.</span>`);

  refreshStatDisplay();
  refreshEquipmentDisplay();

  return log;
}


// ── Action list: what can the player do this turn? ───────────

// ── Key assignment ────────────────────────────────────────────
// Non-consumable combat actions use keys 1-8 assigned dynamically by position.
// Potions live in a separate submenu (see showPotionSubmenu in combat.js).
//
// DESIGN CONSTRAINTS — do not exceed these per slot or key 8 will overflow:
//   Weapons:     max 3 actions
//   Armour:      max 2 actions
//   Accessories: max 2 actions
//   Universal:   1 (Rest only — Attack removed since a weapon is always equipped)
//   Total max:   8 actions, keys 1-8
const COMBAT_KEYS = ['1','2','3','4','5','6','7','8'];

// Collects all non-consumable combat actions and assigns keys 1-8.
// Potions are NOT included here — they live in the potion submenu.
function getAvailableActions() {
  const actions = [];

  // Rest — universal, always first
  actions.push({
    id: 'rest', name: 'Rest',
    description: 'Catch your breath. Restores some stamina.',
    staminaCost: 0, manaCost: 0, tags: ['recover'],
  });

  // Equipment actions — weapon (max 3), armour (max 2), accessory (max 2)
  const eq = gameState.player.equipment;
  for (const slot of Object.values(eq)) {
    if (slot && slot.actions) {
      for (const action of slot.actions) {
        if (!actions.find(a => a.id === action.id)) {
          actions.push({ ...action });
        }
      }
    }
  }

  // Assign keys 1-8 in order
  // If somehow more than 8 exist (design constraint violation), cap and warn
  if (actions.length > 8) {
    console.warn(`getAvailableActions: ${actions.length} actions exceed max of 8. Check item definitions.`);
    actions.length = 8;
  }
  actions.forEach((action, i) => {
    action.key = COMBAT_KEYS[i] || '?';
  });

  // Add potion submenu button if player has any potions (regular OR alchemist)
  const regularCount  = (gameState.player.consumables || []).reduce((sum, c) => sum + (c.quantity || 1), 0);
  const alchCount     = (gameState.player.alchemistPotions || []).reduce((sum, c) => sum + (c.quantity || 1), 0);
  const totalPotions  = regularCount + alchCount;
  if (totalPotions > 0) {
    actions.push({
      id:          'open_potions',
      name:        `Potions (${totalPotions})`,
      key:         '9',
      description: 'Open potion submenu.',
      staminaCost: 0, manaCost: 0, tags: ['consumable'],
    });
  }

  return actions;
}


// ── Display: keep equipment sidebar in sync ──────────────────

function refreshEquipmentDisplay() {
  const eq = gameState.player.equipment;

  setEquipText('equip-weapon',    eq.weapon);
  setEquipText('equip-armour',    eq.armour);
  setEquipText('equip-accessory', eq.accessory);
}

function setEquipText(id, item) {
  const el = document.getElementById(id);
  if (!el) return;

  if (!item) {
    el.className  = 'stat-val dim';
    el.textContent = 'None';
    return;
  }

  const colour = { common: '', uncommon: 'cyan', rare: 'amber', cursed: 'red' }[item.rarity] || '';
  el.className  = `stat-val ${colour}`;
  el.textContent = item.name;
}


// ── Loot: picking up items found in the world ────────────────

// Adds an item to the player's inventory.
// Returns a log string to print.
function addToInventory(itemId) {
  const item = ITEMS[itemId];
  if (!item) return `<span class="red">Unknown item: ${itemId}</span>`;
  gameState.player.inventory.push(item);
  return `Found <span class="amber">${item.name}</span>. Added to inventory.`;
}

// Returns the player's full inventory as a readable list of strings.
function getInventoryList() {
  const inv = gameState.player.inventory;
  if (inv.length === 0) return ['<span class="dim">Inventory is empty.</span>'];
  return inv.map((item, i) => {
    const colour = { common: '', uncommon: 'cyan', rare: 'amber', cursed: 'red' }[item.rarity] || '';
    return `  ${i + 1}. <span class="${colour}">${item.name}</span> <span class="dim">(${item.slot})</span>`;
  });
}


// ── Additional items (added in content expansion) ─────────────

Object.assign(ITEMS, {

  // ── Weapons ─────────────────────────────────────────────────

  war_axe: {
    name: 'War Axe', slot: 'weapon', rarity: 'rare',
    description: 'Heavy, unsubtle, effective. The blade is notched from use.',
    statBonus: { strength: 4 },
    actions: [
      { id:'slash',     name:'Slash',     key:'Q', description:'A solid axe strike.',                                    staminaCost:2, manaCost:0, tags:['physical'] },
      { id:'whirlwind', name:'Whirlwind', key:'E', description:'Spin with the axe. High damage and may stun the enemy.', staminaCost:7, manaCost:0, tags:['physical','heavy'] },
    ],
  },

  frost_wand: {
    name: 'Frost Wand', slot: 'weapon', rarity: 'rare',
    description: 'Cold to the touch. Frost crystals form in your breath when you hold it.',
    statBonus: { intelligence: 4, maxMana: 8 },
    actions: [
      { id:'arcane_bolt', name:'Arcane Bolt', key:'Q', description:'A bolt of magical energy.',                                        staminaCost:0, manaCost:3, tags:['magic'] },
      { id:'frost_bolt',  name:'Frost Bolt',  key:'E', description:'A shard of ice that chills the enemy, reducing their next attack.', staminaCost:0, manaCost:5, tags:['magic'] },
      { id:'ice_lance',   name:'Ice Lance',   key:'R', description:'A piercing lance of pure ice. High magic damage, ignores armour.', staminaCost:0, manaCost:8, tags:['magic','heavy'] },
    ],
  },

  // ── Armour ───────────────────────────────────────────────────

  scale_mail: {
    name: 'Scale Mail', slot: 'armour', rarity: 'uncommon',
    description: 'Overlapping scales of hardened leather and steel. A solid middle ground.',
    statBonus: { armour: 5, maxHp: 15 },
    actions: [
      { id:'block', name:'Block', key:'D', description:'Raise your guard. Reduces incoming damage by half this turn.', staminaCost:2, manaCost:0, tags:['defend','heavy'] },
    ],
  },

  // ── Accessories ───────────────────────────────────────────────

  vampiric_fang: {
    name: 'Vampiric Fang', slot: 'accessory', rarity: 'rare',
    description: 'A great curved tooth on a silver chain. Still warm.',
    statBonus: { strength: 1 },
    actions: [
      { id:'vampiric_strike_player', name:'Drain Strike', key:'V', description:'Strike and drain life. Heals you for half the damage dealt.', staminaCost:6, manaCost:0, tags:['physical','drain'] },
    ],
  },

  swift_boots: {
    name: 'Swift Boots', slot: 'accessory', rarity: 'uncommon',
    description: 'Light soles, supple leather. Your feet barely touch the ground.',
    statBonus: { dexterity: 3 },
    actions: [
      { id:'dodge', name:'Dodge', key:'W', description:'Attempt to evade the next attack entirely. Success scales with Dexterity.', staminaCost:2, manaCost:0, tags:['defend','quick'] },
    ],
  },

  mana_stone: {
    name: 'Mana Stone', slot: 'accessory', rarity: 'uncommon',
    description: 'A dense blue gem that pulses faintly. It hums against your palm.',
    statBonus: { intelligence: 2, maxMana: 10 },
    actions: [
      { id:'meditate', name:'Meditate', key:'M', description:'Spend a turn in focus, restoring a significant amount of mana.', staminaCost:0, manaCost:0, tags:['recover'] },
    ],
  },

});