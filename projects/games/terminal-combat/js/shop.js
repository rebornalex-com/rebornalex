// ─────────────────────────────────────────────────────────────
//  shop.js
//  The merchant. Sells shop-exclusive equipment and potions.
//  Stock is generated fresh each visit, scaled to how many
//  bosses the player has defeated.
//
//  POTIONS: go into gameState.player.consumables and can be
//  used in combat as a turn action (costs your turn).
//
//  EQUIPMENT: shop-only gear added to ITEMS so equipItem()
//  works normally. Goes to inventory on purchase.
// ─────────────────────────────────────────────────────────────


// ── Shop-exclusive equipment (merged into ITEMS on load) ──────

const SHOP_EQUIPMENT = {

  // ── Tier 0 — available from the start ────────────────────────

  healing_salve: {
    name: 'Healing Salve', slot: 'accessory', rarity: 'common',
    description: 'A small pot of restorative salve. Apply during combat to recover HP.',
    statBonus: {},
    actions: [
      { id:'apply_salve', name:'Apply Salve', description:'Apply healing salve to restore HP mid-combat.', staminaCost:6, manaCost:0, tags:['recover'] },
    ],
    shopTier: 0, price: 30,
  },

  arcane_charm: {
    name: 'Arcane Charm', slot: 'accessory', rarity: 'common',
    description: 'A small carved charm humming with faint magical energy.',
    statBonus: { intelligence: 1, maxMana: 4 },
    actions: [],
    shopTier: 0, price: 26,
  },

  iron_band: {
    name: 'Iron Band', slot: 'accessory', rarity: 'uncommon',
    description: 'A plain iron ring. It makes your strikes feel weightier.',
    statBonus: { strength: 2 },
    actions: [],
    shopTier: 0, price: 28,
  },

  swift_ring: {
    name: 'Swift Ring', slot: 'accessory', rarity: 'uncommon',
    description: 'A thin silver band etched with spirals. Light on the finger.',
    statBonus: { dexterity: 2 },
    actions: [],
    shopTier: 0, price: 28,
  },

  scholars_brooch: {
    name: "Scholar's Brooch", slot: 'accessory', rarity: 'uncommon',
    description: 'A brass clasp engraved with runes. Sharpens the mind.',
    statBonus: { intelligence: 2, maxMana: 4 },
    actions: [],
    shopTier: 0, price: 32,
  },

  padded_vest: {
    name: 'Padded Vest', slot: 'armour', rarity: 'common',
    description: 'Layers of quilted linen. Not glamorous. Functional.',
    statBonus: { armour: 2, maxHp: 8 },
    actions: [],
    shopTier: 0, price: 35,
  },

  // ── Tier 1 — available after 1 boss ──────────────────────────

  warriors_bracer: {
    name: "Warrior's Bracer", slot: 'accessory', rarity: 'uncommon',
    description: 'A wide leather cuff reinforced with iron studs.',
    statBonus: { strength: 3, maxStamina: 5 },
    actions: [],
    shopTier: 1, price: 55,
  },

  runic_armband: {
    name: 'Runic Armband', slot: 'accessory', rarity: 'uncommon',
    description: 'Silver wire wound into glyphs of power. Hums faintly.',
    statBonus: { intelligence: 3, maxMana: 6 },
    actions: [],
    shopTier: 1, price: 58,
  },

  silver_dagger: {
    name: 'Silver Dagger', slot: 'weapon', rarity: 'uncommon',
    description: 'Etched silver. Especially effective against unnatural things.',
    statBonus: { dexterity: 3 },
    actions: [
      { id:'quick_stab', name:'Quick Stab', description:'A rapid double thrust.', staminaCost:2, manaCost:0, tags:['physical','quick'] },
      { id:'feint',      name:'Feint',      description:'Fake out the enemy, reducing their accuracy.', staminaCost:3, manaCost:0, tags:['physical','debuff'] },
      { id:'silver_strike', name:'Silver Strike', description:'A precise silver strike. Deals bonus damage to magical enemies.', staminaCost:3, manaCost:0, tags:['physical','silver'] },
    ],
    shopTier: 1, price: 65,
  },

  tempered_shield: {
    name: 'Tempered Shield', slot: 'armour', rarity: 'uncommon',
    description: 'A small but solid shield. Strapped to the forearm.',
    statBonus: { armour: 5, maxHp: 12 },
    actions: [
      { id:'block', name:'Block', description:'Raise your shield. Halves incoming damage this turn.', staminaCost:2, manaCost:0, tags:['defend','heavy'] },
    ],
    shopTier: 1, price: 68,
  },

  // ── Tier 2 — available after 2 bosses ────────────────────────

  ring_of_endurance: {
    name: 'Ring of Endurance', slot: 'accessory', rarity: 'rare',
    description: 'An unadorned band of dark metal. It feels impossibly dense.',
    statBonus: { maxHp: 15, maxStamina: 5, maxMana: 5 },
    actions: [],
    shopTier: 2, price: 85,
  },

  enchanted_sword: {
    name: 'Enchanted Sword', slot: 'weapon', rarity: 'rare',
    description: 'A blade with a faint blue sheen. Balances strength and speed.',
    statBonus: { strength: 3, dexterity: 2 },
    actions: [
      { id:'slash',   name:'Slash',   description:'A clean sword strike.',                                               staminaCost:2, manaCost:0, tags:['physical'] },
      { id:'riposte', name:'Riposte', description:'Counter an attack. More powerful if used after taking damage.', staminaCost:3, manaCost:0, tags:['physical','counter'] },
    ],
    shopTier: 2, price: 90,
  },

  invokers_pendant: {
    name: "Invoker's Pendant", slot: 'accessory', rarity: 'rare',
    description: 'A teardrop of pale crystal. The air around it is cold.',
    statBonus: { intelligence: 4, maxMana: 12 },
    actions: [
      { id:'meditate', name:'Meditate', description:'Concentrate and recover a significant amount of mana.', staminaCost:0, manaCost:0, tags:['recover'] },
    ],
    shopTier: 2, price: 95,
  },

  // ── Tier 3 — available after 3 bosses ────────────────────────

  deepstone_armour: {
    name: 'Deepstone Armour', slot: 'armour', rarity: 'rare',
    description: 'Forged from rock pulled out of the deepest part of the dungeon. It has never seen sunlight.',
    statBonus: { armour: 6, maxHp: 18, dexterity: -1 },
    actions: [
      { id:'fortify', name:'Fortify', description:'Brace yourself. Block incoming damage and restore stamina at the same time.', staminaCost:1, manaCost:0, tags:['defend','heavy'] },
    ],
    shopTier: 3, price: 105,
  },

  soul_shard: {
    name: 'Soul Shard', slot: 'accessory', rarity: 'rare',
    description: 'A splinter of crystallised soul. Something else was using it before you.',
    statBonus: { intelligence: 3, maxMana: 8 },
    actions: [
      { id:'soul_burst', name:'Soul Burst', description:'Release a burst of soul energy. Deals more damage the lower the enemy HP.', staminaCost:0, manaCost:6, tags:['magic'] },
    ],
    shopTier: 3, price: 100,
  },

  ring_of_power: {
    name: 'Ring of Power', slot: 'accessory', rarity: 'rare',
    description: 'Old gold, set with a cloudy gem. Radiates quiet authority.',
    statBonus: { strength: 3, dexterity: 3 },
    actions: [],
    shopTier: 3, price: 110,
  },

  // ── Tier 4 — available after 4 bosses ────────────────────────

  voidshard_staff: {
    name: 'Voidshard Staff', slot: 'weapon', rarity: 'rare',
    description: 'A staff carved from compressed void. It hums at a frequency that hurts to hear.',
    statBonus: { intelligence: 7, maxMana: 12 },
    actions: [
      { id:'arcane_bolt', name:'Arcane Bolt', description:'A bolt of raw magical energy. Scales with Intelligence.', staminaCost:0, manaCost:3, tags:['magic'] },
      { id:'void_surge',  name:'Void Surge',  description:'Channel void energy. Magic damage scaling with INT and STR.', staminaCost:2, manaCost:5, tags:['magic'] },
      { id:'mana_drain',  name:'Mana Drain',  description:'Siphon magical energy from the enemy, restoring mana.', staminaCost:1, manaCost:0, tags:['magic','drain'] },
    ],
    shopTier: 4, price: 140,
  },

  berserkers_gauntlets: {
    name: "Berserker's Gauntlets", slot: 'accessory', rarity: 'rare',
    description: 'Iron gauntlets that make everything feel like a nail. Including armour.',
    statBonus: { strength: 4, dexterity: 2 },
    actions: [
      { id:'brutalize', name:'Brutalize', description:'A savage strike that ignores all enemy armour. Scales with Strength.', staminaCost:5, manaCost:0, tags:['physical'] },
    ],
    shopTier: 4, price: 125,
  },

  hollow_crown: {
    name: 'Hollow Crown', slot: 'accessory', rarity: 'rare',
    description: 'A crown with nothing inside it. Somehow it still confers authority.',
    statBonus: { dexterity: 2, intelligence: 2 },
    actions: [
      { id:'unravel', name:'Unravel', description:'Remove one of your status effects and deal its remaining damage to the enemy.', staminaCost:2, manaCost:3, tags:['magic'] },
    ],
    shopTier: 4, price: 130,
  },

  deepstone_gauntlets: {
    name: 'Deepstone Gauntlets', slot: 'accessory', rarity: 'rare',
    description: 'Gauntlets of compressed deep-rock. Your strikes carry more weight.',
    statBonus: { strength: 3, armour: 3 },
    actions: [],
    shopTier: 4, price: 120,
  },

  archmage_talisman: {
    name: 'Archmage Talisman', slot: 'accessory', rarity: 'rare',
    description: 'A heavy medallion of layered silver and copper. Still warm.',
    statBonus: { intelligence: 5, maxMana: 15 },
    actions: [
      { id:'meditate', name:'Meditate', description:'Recover a large amount of mana in one focused breath.', staminaCost:0, manaCost:0, tags:['recover'] },
    ],
    shopTier: 3, price: 115,
  },

};

// Merge shop equipment into the global ITEMS object so equipItem() works
Object.assign(ITEMS, SHOP_EQUIPMENT);


// ── Potion definitions ────────────────────────────────────────
// Potions go into gameState.player.consumables, not inventory.
// Each has a key for the combat action bar and an effect object.

const POTIONS = {

  health_potion: {
    id: 'health_potion', shopTier: 0, price: 18,
    name: 'Health Potion',
    description: 'Restore 30 HP. Costs your turn.',
    actionName: 'Health Potion',
    effect: { type: 'heal', value: 30 },
  },

  large_health_potion: {
    id: 'large_health_potion', shopTier: 1, price: 35,
    name: 'Large Health Potion',
    description: 'Restore 65 HP. Costs your turn.',
    actionName: 'Health Potion',
    effect: { type: 'heal', value: 65 },
  },

  mana_potion: {
    id: 'mana_potion', shopTier: 0, price: 22,
    name: 'Mana Potion',
    description: 'Restore 25 mana. Costs your turn.',
    actionName: 'Mana Potion',
    effect: { type: 'mana', value: 25 },
  },

  stamina_tonic: {
    id: 'stamina_tonic', shopTier: 0, price: 20,
    name: 'Stamina Tonic',
    description: 'Restore 20 stamina. Costs your turn.',
    actionName: 'Stamina Tonic',
    effect: { type: 'stamina', value: 20 },
  },

  antidote: {
    id: 'antidote', shopTier: 1, price: 25,
    name: 'Antidote',
    description: 'Clear all damage-over-time effects instantly.',
    actionName: 'Antidote',
    effect: { type: 'cleanse' },
  },

  elixir_of_might: {
    id: 'elixir_of_might', shopTier: 1, price: 48,
    name: 'Elixir of Might',
    description: 'Your next attack deals +80% damage.',
    actionName: 'Elixir of Might',
    effect: { type: 'damage_buff', value: 0.8 },
  },

  barrier_flask: {
    id: 'barrier_flask', shopTier: 2, price: 50,
    name: 'Barrier Flask',
    description: 'Absorb the next hit entirely. Like a one-use mana shield.',
    actionName: 'Barrier Flask',
    effect: { type: 'shield' },
  },

  grand_health_potion: {
    id: 'grand_health_potion', shopTier: 3, price: 55,
    name: 'Grand Health Potion',
    description: 'Restore 120 HP. Costs your turn.',
    actionName: 'Grand Health Potion',
    effect: { type: 'heal', value: 120 },
  },

  rejuvenation_potion: {
    id: 'rejuvenation_potion', shopTier: 2, price: 42,
    name: 'Rejuvenation Potion',
    description: 'Recover 20 HP at the start of each of your next 3 turns.',
    actionName: 'Rejuvenation',
    effect: { type: 'hot', value: 20, duration: 3 },
  },

  flask_of_fire: {
    id: 'flask_of_fire', shopTier: 1, price: 30,
    name: 'Flask of Fire',
    description: 'Hurl at an enemy. Deals fire damage and applies Burning for 2 turns.',
    actionName: 'Flask of Fire',
    effect: { type: 'offensive', subtype: 'fire' },
  },

  smoke_bomb: {
    id: 'smoke_bomb', shopTier: 1, price: 25,
    name: 'Smoke Bomb',
    description: 'Blind the enemy for 2 turns, reducing their chance to hit.',
    actionName: 'Smoke Bomb',
    effect: { type: 'offensive', subtype: 'smoke' },
  },

  vial_of_acid: {
    id: 'vial_of_acid', shopTier: 2, price: 28,
    name: 'Vial of Acid',
    description: 'Reduces enemy armour by 4 for 3 turns. Synergises with physical builds.',
    actionName: 'Vial of Acid',
    effect: { type: 'offensive', subtype: 'acid' },
  },

  thunderstone: {
    id: 'thunderstone', shopTier: 2, price: 35,
    name: 'Thunderstone',
    description: 'Deals magic damage and has a 50% chance to stun for 1 turn.',
    actionName: 'Thunderstone',
    effect: { type: 'offensive', subtype: 'thunder' },
  },

  soul_grenade: {
    id: 'soul_grenade', shopTier: 3, price: 40,
    name: 'Soul Grenade',
    description: 'Deals magic damage scaling with enemy missing HP. Best used as a finisher.',
    actionName: 'Soul Grenade',
    effect: { type: 'offensive', subtype: 'soul' },
  },

};


// ── Shop stock ────────────────────────────────────────────────

let currentShopStock = [];

// Generates a fresh stock of 5 items for this shop visit.
// Mix: 2-3 potions and 2-3 equipment pieces, scaled to tier.
function generateShopStock(bossesDefeated) {
  const tier = Math.min(bossesDefeated, 5);

  const availablePotions = Object.values(POTIONS)
    .filter(p => p.shopTier <= tier);
  const availableEquip = Object.entries(SHOP_EQUIPMENT)
    .filter(([, e]) => e.shopTier <= tier)
    .map(([id, e]) => ({ id, ...e }));

  // Add cursed items to the shop pool from tier 3+
  const cursedShopIds = ['ring_of_karma','thousand_tonne_hammer','hollow_phylactery','cursed_tome'];
  if (tier >= 3) {
    for (const id of cursedShopIds) {
      const item = ITEMS[id];
      if (item) availableEquip.push({ id, ...item, price: { ring_of_karma:20, thousand_tonne_hammer:25, hollow_phylactery:22, cursed_tome:18 }[id] || 20 });
    }
  }

  const shuffle = arr => arr.sort(() => Math.random() - 0.5);

  // Early shops (tier 0-1) always stock at least one health potion
  // and have more potions overall so players can survive boss fights.
  const potionSlots = tier <= 1 ? 3 : 2;
  const equipSlots  = tier <= 1 ? 2 : 3;

  let potionPicks = [];
  if (tier <= 1) {
    // Guarantee a health or large health potion is always present
    const healthPotions = availablePotions.filter(p =>
      p.id === 'health_potion' || p.id === 'large_health_potion'
    );
    const others = shuffle(availablePotions.filter(p =>
      p.id !== 'health_potion' && p.id !== 'large_health_potion'
    ));
    const guaranteed = healthPotions[Math.floor(Math.random() * healthPotions.length)];
    potionPicks = guaranteed
      ? [guaranteed, ...others].slice(0, potionSlots)
      : shuffle([...availablePotions]).slice(0, potionSlots);
  } else {
    potionPicks = shuffle([...availablePotions]).slice(0, potionSlots);
  }

  const equipPicks = shuffle([...availableEquip]).slice(0, equipSlots);
  currentShopStock = shuffle([...potionPicks, ...equipPicks]);
}


// ── Shop display ──────────────────────────────────────────────

const OSRIC_LINES = {
  early: [
    `"First time this deep? Don't let it show."`,
    `"I don't ask where the gold comes from. Don't tell me."`,
    `"Everything here is genuine. Mostly."`,
    `"Take your time. The dungeon isn't going anywhere."`,
  ],
  mid: [
    `"Still alive. Good. Dead customers are bad for business."`,
    `"I've sold to worse. And better. You're somewhere in the middle."`,
    `"Floor's getting darker. Prices stay the same. That's called integrity."`,
    `"I hear things down here. I sell what I hear. Today I'm selling equipment."`,
  ],
  deep: [
    `"Not many make it this far. I take that as a compliment to my wares."`,
    `"You've got that look. The one that means you've seen things."`,
    `"I've been this deep twice. Came back both times. Hopefully you will too."`,
    `"Take something good. The floor ahead doesn't forgive cheap equipment."`,
  ],
  deep_high: [
    `"You've outlasted three adventurers this week. Impressive, or unlucky. Hard to say."`,
    `"Still here. I respect that more than I let on."`,
    `"At this depth, everything I stock is either essential or desperate. Choose wisely."`,
    `"Below eighteen I don't go. Someone else handles that. You'll meet them."`,
  ],
};

const VAEL_LINES = [
  `"Osric sends his regards. He didn't say that, but I imagine he would."`,
  `"Most people who reach me don't come back. You look like you might be different. We'll see."`,
  `"I've been on this floor for longer than I care to measure. The stock stays fresh. Don't ask how."`,
  `"Take what you need. There's no point being precious about gold this deep."`,
];

function getMerchantInfo() {
  const floor = gameState.player.floor;
  if (floor >= 18) {
    return {
      name: 'Vael',
      line: VAEL_LINES[Math.floor(Math.random() * VAEL_LINES.length)],
    };
  }
  const pool = floor >= 15 ? OSRIC_LINES.deep_high
             : floor >= 10 ? OSRIC_LINES.deep
             : floor >= 6  ? OSRIC_LINES.mid
             :               OSRIC_LINES.early;
  return {
    name: 'Osric',
    line: pool[Math.floor(Math.random() * pool.length)],
  };
}


function showShop() {
  logLine('');
  const merchant = getMerchantInfo();
  logLine(`<span class="dim">── ${merchant.name.toUpperCase()}, TRAVELLING MERCHANT ─────────────────</span>`);
  logLine(`<span class="dim">${merchant.line}</span>`);
  logLine('');
  logLine(`<span class="dim">Your gold: <span class="amber">${gameState.player.gold}g</span></span>`);
  logLine('');

  currentShopStock.forEach((item, i) => {
    const isPotion  = !!item.effect;
    const canAfford = gameState.player.gold >= item.price;
    const colour    = isPotion ? 'cyan' : ({ common:'', uncommon:'cyan', rare:'amber', cursed:'red' }[item.rarity] || '');
    const costColour = canAfford ? 'amber' : 'red';
    const typeLabel  = isPotion ? '[potion]' : `[${item.slot}]`;

    // Stat/action summary instead of flavour text
    const statParts   = (!isPotion && item.statBonus)
      ? Object.entries(item.statBonus).map(([k,v]) => `${v>0?'+':''}${v} ${k}`).join('  ')
      : '';
    const actionNames = (!isPotion && item.actions && item.actions.length > 0)
      ? 'Actions: ' + item.actions.map(a => a.name).join(', ')
      : '';
    const summary = isPotion
      ? item.description
      : [statParts, actionNames].filter(Boolean).join('   ') || item.description;

    logLine(
      `  <span class="dim">${i + 1}.</span> <span class="${colour}">${item.name}</span>` +
      `  <span class="${costColour}">${item.price}g</span>` +
      `  <span class="dim">${typeLabel}</span>`
    );

    if (isPotion) {
      // Potions: show description
      if (summary) logLine(`     <span class="dim">${summary}</span>`);
    } else {
      // Equipment: show compare-to-equipped diff
      const compareLines = compareToEquipped(item);
      if (compareLines.length > 0) {
        for (const cl of compareLines) logLine(`     ${cl}`);
      } else if (summary) {
        logLine(`     <span class="dim">${summary}</span>`);
      }
    }
  });

  logLine('');

  const buttons = currentShopStock.map((item, i) => {
    const canAfford = gameState.player.gold >= item.price;
    return {
      id:          `buy_${i}`,
      name:        `${item.name} (${item.price}g)`,
      key:         String(i + 1),
      staminaCost: 0,
      manaCost:    0,
      tags:        [],
      disabled:    !canAfford,
    };
  });

  buttons.push({ id:'back', name:'Leave', key:'X', staminaCost:0, manaCost:0, tags:[] });
  buildActionButtons(buttons);
}

// Called from handleExploreAction when a buy_N action fires.
function handleShopBuy(index) {
  const item = currentShopStock[index];
  if (!item) { showShop(); return; }

  if (gameState.player.gold < item.price) {
    logLine(`<span class="red">Not enough gold.</span> You need ${item.price}g.`);
    showShop();
    return;
  }

  // Deduct gold
  gameState.player.gold -= item.price;
  refreshStatDisplay();

  const isPotion = !!item.effect;

  if (isPotion) {
    // Add to consumables — stack if already owned
    addConsumable(item.id);
    sfx.purchase();
    logLine(`Purchased <span class="cyan">${item.name}</span>. Added to potions.`);
  } else {
    // Add to inventory
    gameState.player.inventory.push(ITEMS[item.id]);
    sfx.purchase();
    logLine(`Purchased <span class="amber">${item.name}</span>. Added to inventory.`);
  }

  // Remove from stock so it can't be bought again this visit
  currentShopStock.splice(index, 1);

  showShop();
}


// ── Consumable management ─────────────────────────────────────

// Adds a potion to the player's consumables (stacking duplicates).
function addConsumable(potionId) {
  const def = POTIONS[potionId];
  if (!def) return;

  const existing = gameState.player.consumables.find(c => c.id === potionId);
  if (existing) {
    existing.quantity = (existing.quantity || 1) + 1;
  } else {
    gameState.player.consumables.push({ ...def, quantity: 1 });
  }
  refreshPotionDisplay();
}

// Removes one use of a consumable. Deletes it from the array if depleted.
function consumePotion(potionId) {
  const idx = gameState.player.consumables.findIndex(c => c.id === potionId);
  if (idx === -1) return null;

  const potion = gameState.player.consumables[idx];
  potion.quantity = (potion.quantity || 1) - 1;
  if (potion.quantity <= 0) {
    gameState.player.consumables.splice(idx, 1);
  }
  refreshPotionDisplay();
  return potion;
}

// Keeps the sidebar potion section in sync whenever consumables change.
function refreshPotionDisplay() {
  const section = document.getElementById('potion-section');
  const list    = document.getElementById('potion-list');
  if (!section || !list) return;

  const regular    = gameState.player.consumables || [];
  const alch       = gameState.player.alchemistPotions || [];
  const allPotions = [...regular, ...alch];

  if (allPotions.length === 0) {
    section.classList.add('hidden');
    return;
  }

  section.classList.remove('hidden');
  list.innerHTML = allPotions.map(c => {
    const qty    = (c.quantity || 1) > 1 ? ` <span class="dim">×${c.quantity}</span>` : '';
    const colour = c.colour || 'cyan';
    return `<div class="stat-row">` +
           `<span class="stat-label ${colour}">${c.name}${qty}</span>` +
           `</div>`;
  }).join('');
}


// Returns combat action objects for every consumable the player holds.
// Added to the action bar in getAvailableActions().
function getConsumableActions() {
  const seen    = new Set();
  const actions = [];

  for (const c of gameState.player.consumables) {
    if (seen.has(c.key)) continue; // dedupe by key (e.g. two health potions = one button)
    seen.add(c.key);

    // Find the highest-value potion for this key slot to show in the button label
    const sameKey = gameState.player.consumables.filter(x => x.key === c.key);
    const total   = sameKey.reduce((sum, x) => sum + (x.quantity || 1), 0);
    const label   = sameKey.length === 1 ? c.actionName : 'Potion';

    actions.push({
      id:          `use_consumable_${c.id}`,
      name:        `${label} ×${total}`,
      key:         c.key,
      description: c.description,
      staminaCost: 0,
      manaCost:    0,
      tags:        ['consumable'],
    });
  }

  return actions;
}