// ─────────────────────────────────────────────────────────────
//  events.js
//  Random events that can occur between floor fights.
//  Triggered from combat.js after clearing a floor.
//
//  TRIGGER PROBABILITY (checked in shouldTriggerEvent):
//    Base:            15%
//    HP below 40%:    35%
//    HP below 20%:    50%
//    Boss floor:       0% (never before a boss)
//    Post-boss floor: 100% (guaranteed after every boss)
// ─────────────────────────────────────────────────────────────

// ── Trigger logic ─────────────────────────────────────────────

function shouldTriggerEvent(floor, justDefeatedBoss) {
  // Always trigger after a boss
  if (justDefeatedBoss) return true;

  // Never trigger on a boss floor
  if (isBossFloor(floor + 1)) return false;

  const p     = gameState.player;
  const ratio = p.hp / getEffectiveMaxHp();
  let chance  = 0.15;
  if (ratio < 0.20) chance = 0.50;
  else if (ratio < 0.40) chance = 0.35;

  return Math.random() < chance;
}

// Called from showExploreButtons when a floor is cleared.
// Returns true if an event was triggered (caller should not show
// normal explore buttons yet — event handles its own buttons).
function tryTriggerEvent(justDefeatedBoss) {
  if (!shouldTriggerEvent(gameState.player.floor, justDefeatedBoss)) return false;

  const event = pickEvent();
  showEvent(event);
  return true;
}

// Pick a random event, weighted equally.
function pickEvent() {
  const events = [
    'dead_adventurer',
    'healer',
    'witch',
    'alchemist',
    'shrine',
    'gambler',
  ];
  return events[Math.floor(Math.random() * events.length)];
}


// ── Event router ──────────────────────────────────────────────

function showEvent(eventId) {
  gameState.phase = 'event';
  gameState.currentEvent = eventId;

  logLine('');
  logSeparator();

  switch (eventId) {
    case 'dead_adventurer': showDeadAdventurer(); break;
    case 'healer':          showHealer();         break;
    case 'witch':           showWitch();          break;
    case 'alchemist':       showAlchemist();      break;
    case 'shrine':          showShrine();         break;
    case 'gambler':         showGambler();        break;
    default:
      gameState.phase = 'exploring';
      showCorrectExploreButtons();
  }
}

function closeEvent() {
  gameState.currentEvent = null;
  gameState.phase = 'exploring';
  if (typeof refreshPotionDisplay === 'function') refreshPotionDisplay();
  logLine('');
  showCorrectExploreButtons();
}


// ── Dead Adventurer ───────────────────────────────────────────

const ADVENTURER_TYPES = [
  { title: 'a warrior', desc: 'Heavy armour. A broken sword still in hand.' },
  { title: 'a mage',    desc: 'Robes singed at the edges. A cracked staff nearby.' },
  { title: 'a rogue',   desc: 'Light leathers. Three empty knife sheaths.' },
  { title: 'a knight',  desc: 'Full plate, dented beyond repair. A closed visor.' },
  { title: 'a ranger',  desc: 'Travelling clothes. A quiver with two bolts left.' },
];

function showDeadAdventurer() {
  const type = ADVENTURER_TYPES[Math.floor(Math.random() * ADVENTURER_TYPES.length)];
  logLine(`You find the body of <span class="dim">${type.title}</span>.`);
  logLine(`<span class="dim">${type.desc}</span>`);
  logLine('<span class="dim">Their pack looks like it still has something in it.</span>');
  logLine('');

  buildActionButtons([
    { id:'event_loot_body', name:'Search the body', key:'1', staminaCost:0, manaCost:0, tags:[] },
    { id:'event_skip',      name:'Leave it',        key:'X', staminaCost:0, manaCost:0, tags:[] },
  ]);
}

function resolveDeadAdventurer() {
  if (Math.random() < 0.20) {
    // Trap
    const dmg = Math.max(5, gameState.player.floor * 3);
    playerTakeDamage(dmg);
    gameState.player.hp = Math.max(1, gameState.player.hp);
    refreshStatDisplay();
    logLine(`<span class="red">It's a trap. Something snaps and drives into your hand.</span>`);
    logLine(`<span class="red">You take ${dmg} damage.</span>`);
    logLine('<span class="dim">There\'s nothing useful here.</span>');
  } else {
    // Loot — pick from tier-appropriate pool
    const floor    = gameState.player.floor;
    const tier     = getFloorTier(floor);
    const tierEnemies = Object.values(ENEMIES).filter(e => e.tier === tier);
    const allDrops = tierEnemies.flatMap(e => e.lootTable.map(d => d.itemId));
    const unique   = [...new Set(allDrops)];


    // Cursed items only appear from floor 7+ (tier 3+), chance scales with depth
    // Offensive consumables can also appear on dead adventurers (from floor 4+)
    const offensivePotionIds = ['flask_of_fire','smoke_bomb','vial_of_acid','thunderstone','soul_grenade'];
    if (tier >= 2 && Math.random() < 0.25) {
      const pid = offensivePotionIds[Math.floor(Math.random() * offensivePotionIds.length)];
      const pot = POTIONS[pid];
      if (pot) {
        addConsumable(pid);
        refreshPotionDisplay();
        logLine(`You find a <span class="cyan">${pot.name}</span> in their pack.`);
        logLine('<span class="dim">They won\'t be needing it anymore.</span>');
        logLine('');
        closeEvent();
        return;
      }
    }

    const cursedKeys = ['ring_of_karma','thousand_tonne_hammer','hollow_phylactery','cursed_tome','blood_ring'];
    const pool = [...unique];
    const cursedChance = tier >= 5 ? 0.40 : tier >= 4 ? 0.30 : tier >= 3 ? 0.20 : 0;
    if (cursedChance > 0 && Math.random() < cursedChance) {
      pool.push(cursedKeys[Math.floor(Math.random() * cursedKeys.length)]);
    }

    if (pool.length > 0) {
      const itemId = pool[Math.floor(Math.random() * pool.length)];
      const item   = ITEMS[itemId];
      if (item) {
        gameState.player.inventory.push(item);
        const colour = { common:'', uncommon:'cyan', rare:'amber', cursed:'red' }[item.rarity] || '';
        const tag    = item.cursed ? ' <span class="dim">[cursed]</span>' : '';
        logLine(`You find <span class="${colour}">${item.name}</span>${tag} in their pack.`);
        logLine('<span class="dim">They won\'t be needing it anymore.</span>');
      } else {
        logLine(`<span class="dim">Nothing of use.</span>`);
      }
    } else {
      logLine(`<span class="dim">Nothing of use.</span>`);
    }
  }

  logLine('');
  closeEvent();
}


// ── Healer ────────────────────────────────────────────────────

function showHealer() {
  const floor       = gameState.player.floor;
  const fullPrice   = floor * 10;
  const partPrice   = Math.floor(floor * 5);
  const p           = gameState.player;
  const canFull     = p.gold >= fullPrice;
  const canPart     = p.gold >= partPrice;

  logLine('<span class="amber">Sister Maren</span> has made camp in an alcove.');
  logLine('<span class="dim">She tends a small fire. She looks up without surprise.</span>');
  logLine(`<span class="dim">"I\'ve been here a while. I\'ll be here a while longer."</span>`);
  logLine('');
  logLine(`<span class="dim">Full restore:   <span class="${canFull ? 'amber' : 'red'}">${fullPrice}g</span>`);
  logLine(`<span class="dim">Partial heal:   <span class="${canPart ? 'amber' : 'red'}">${partPrice}g</span>  <span class="dimmer">(restores 40% HP)</span>`);
  logLine('');

  const buttons = [];
  if (canFull) buttons.push({ id:'event_heal_full',    name:`Full Restore (${fullPrice}g)`,  key:'1', staminaCost:0, manaCost:0, tags:[] });
  if (canPart) buttons.push({ id:'event_heal_partial', name:`Partial Heal (${partPrice}g)`,  key:'2', staminaCost:0, manaCost:0, tags:[] });
  buttons.push(           { id:'event_skip',           name:'Leave',                          key:'X', staminaCost:0, manaCost:0, tags:[] });

  buildActionButtons(buttons);
}

function resolveHealer(full) {
  // Hollow Phylactery blocks Sister Maren's healing
  const phylactery = Object.values(gameState.player.equipment).find(e => e && e.name === 'Hollow Phylactery');
  if (phylactery) {
    logLine('<span class="dim">Sister Maren reaches for you, then stops.</span>');
    logLine('<span class="red">"Something in that vessel will not let me help you. I am sorry."</span>');
    closeEvent();
    return;
  }
  const floor     = gameState.player.floor;
  const fullPrice = floor * 10;
  const partPrice = Math.floor(floor * 5);

  if (full) {
    if (gameState.player.gold < fullPrice) { closeEvent(); return; }
    gameState.player.gold -= fullPrice;
    gameState.player.hp      = getEffectiveMaxHp();
    gameState.player.stamina = getEffectiveMaxStamina();
    gameState.player.mana    = getEffectiveMaxMana();
    refreshStatDisplay();
    logLine('<span class="dim">"Rest now. The dark will wait."</span>');
    logLine(`<span class="green">Fully restored.</span> Paid <span class="amber">${fullPrice}g</span>.`);
  } else {
    if (gameState.player.gold < partPrice) { closeEvent(); return; }
    gameState.player.gold -= partPrice;
    const healed = playerHeal(Math.floor(getEffectiveMaxHp() * 0.4));
    refreshStatDisplay();
    logLine('<span class="dim">"It\'s not much, but it\'ll keep you moving."</span>');
    logLine(`Recovered <span class="green">${healed} HP</span>. Paid <span class="amber">${partPrice}g</span>.`);
  }

  logLine('');
  closeEvent();
}


// ── Witch ─────────────────────────────────────────────────────

function showWitch() {
  logLine('A figure crouches in the dark ahead. She does not look up.');
  logLine('<span class="dim">The Pale Woman. You\'ve heard the name from other travellers.</span>');
  logLine('<span class="dim">She trades in potential. The price is pain.</span>');
  logLine('');

  const hpCost = Math.max(1, Math.floor(gameState.player.hp / 2));
  logLine(`<span class="dim">"A permanent boost. One of your attributes. I choose which.</span>`);
  logLine(`<span class="dim">The cost is half of what you have left."</span>`);
  logLine('');
  logLine(`<span class="dim">Cost: <span class="red">${hpCost} HP</span>  |  Your current HP: <span class="${gameState.player.hp <= hpCost * 1.2 ? 'red' : 'green'}">${gameState.player.hp}</span></span>`);
  logLine('');

  buildActionButtons([
    { id:'event_witch_accept', name:'Accept the bargain', key:'1', staminaCost:0, manaCost:0, tags:[] },
    { id:'event_skip',         name:'Walk away',          key:'X', staminaCost:0, manaCost:0, tags:[] },
  ]);
}

function resolveWitch() {
  const hpCost = Math.max(1, Math.floor(gameState.player.hp / 2));
  // Never reduce below 1 HP
  gameState.player.hp = Math.max(1, gameState.player.hp - hpCost);

  const stats   = ['strength', 'dexterity', 'intelligence'];
  const stat    = stats[Math.floor(Math.random() * stats.length)];
  const label   = stat.charAt(0).toUpperCase() + stat.slice(1);

  gameState.player[stat] += 2;
  refreshStatDisplay();

  logLine(`<span class="red">She takes what she is owed.</span>`);
  logLine('');
  logLine(`<span class="amber">${label} permanently increased by 2.</span>`);
  logLine(`<span class="dim">She was already gone before you felt it.</span>`);
  logLine('');
  closeEvent();
}


// ── Alchemist ─────────────────────────────────────────────────

const ALCHEMIST_POTIONS = [
  {
    id:          'berserkers_brew',
    name:        "Berserker's Brew",
    price:       35,
    description: '+100% physical damage for 3 turns. Cannot use defensive actions.',
    colour:      'red',
    effect:      { type: 'berserker_brew', duration: 3 },
  },
  {
    id:          'bloodmend',
    name:        'Bloodmend',
    price:       30,
    description: 'Restore 80 HP. Take 15 damage at the start of your next 3 turns.',
    colour:      'green',
    effect:      { type: 'bloodmend' },
  },
  {
    id:          'iron_tincture',
    name:        'Iron Tincture',
    price:       28,
    description: '+5 armour for 3 fights. -3 STR, DEX and INT for those fights.',
    colour:      'cyan',
    effect:      { type: 'iron_tincture', duration: 4 }, // +1 to offset activation turn
  },
  {
    id:          'void_draught',
    name:        'Void Draught',
    price:       25,
    description: 'Restore 40 mana. Your next spell deals 0 damage.',
    colour:      'cyan',
    effect:      { type: 'void_draught' },
  },

  {
    id:          'cursed_vial',
    name:        'Cursed Vial',
    price:       30,
    description: 'Deals damage equal to your missing HP (max HP minus current HP). The lower you are, the harder it hits.',
    colour:      'red',
    effect:      { type: 'offensive', subtype: 'cursed_vial' },
  },
];

let alchemistStock = [];

function showAlchemist() {
  // Pick 3 random potions for this visit
  if (alchemistStock.length === 0) {
    alchemistStock = [...ALCHEMIST_POTIONS]
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
  }

  logLine('<span class="amber">Cressida the Alchemist</span> has spread her wares across a flat stone.');
  logLine('<span class="dim">The vials bubble with things that have no right to exist.</span>');
  logLine(`<span class="dim">"Unique stock. You won\'t find these elsewhere."</span>`);
  logLine('');

  alchemistStock.forEach((p, i) => {
    const canAfford = gameState.player.gold >= p.price;
    logLine(
      `  <span class="dim">${i + 1}.</span> <span class="${p.colour}">${p.name}</span>  ` +
      `<span class="${canAfford ? 'amber' : 'red'}">${p.price}g</span>`
    );
    logLine(`     <span class="dim">${p.description}</span>`);
  });

  logLine('');

  const buttons = alchemistStock.map((p, i) => ({
    id:          `event_alch_buy_${i}`,
    name:        `${p.name} (${p.price}g)`,
    key:         String(i + 1),
    staminaCost: 0, manaCost: 0, tags: [],
  }));
  buttons.push({ id:'event_skip', name:'Leave', key:'X', staminaCost:0, manaCost:0, tags:[] });
  buildActionButtons(buttons);
}

function resolveAlchemistBuy(index) {
  const potion = alchemistStock[index];
  if (!potion) { closeEvent(); return; }

  if (gameState.player.gold < potion.price) {
    logLine(`<span class="red">You can\'t afford that.</span>`);
    showAlchemist();
    return;
  }

  gameState.player.gold -= potion.price;
  refreshStatDisplay();

  // Add to alchemist stash, stacking if already present
  if (!gameState.player.alchemistPotions) gameState.player.alchemistPotions = [];
  const existingAlch = gameState.player.alchemistPotions.find(p => p.id === potion.id);
  if (existingAlch) {
    existingAlch.quantity = (existingAlch.quantity || 1) + 1;
  } else {
    gameState.player.alchemistPotions.push(Object.assign({}, potion, { effect: Object.assign({}, potion.effect), quantity: 1 }));
  }

  logLine(`Purchased <span class="${potion.colour}">${potion.name}</span>.`);
  logLine('<span class="dim">It goes in your pack. Handle with care.</span>');
  if (typeof refreshPotionDisplay === 'function') refreshPotionDisplay();
  logLine('');

  // Remove from stock
  alchemistStock.splice(index, 1);

  if (alchemistStock.length > 0) {
    showAlchemist();
  } else {
    logLine('<span class="dim">Cressida packs up her remaining stock.</span>');
    alchemistStock = [];
    closeEvent();
  }
}


// ── Shrine ────────────────────────────────────────────────────

function showShrine() {
  logLine('An altar of dark stone blocks the passage.');
  logLine('<span class="dim">The carvings are older than anything in this dungeon.</span>');
  logLine('<span class="dim">It radiates something that is not quite warmth.</span>');
  logLine('');

  buildActionButtons([
    { id:'event_shrine_pray', name:'Pray at the altar', key:'1', staminaCost:0, manaCost:0, tags:[] },
    { id:'event_skip',        name:'Walk past',         key:'X', staminaCost:0, manaCost:0, tags:[] },
  ]);
}

function resolveShrine() {
  const floor     = gameState.player.floor;
  const isBlessing = Math.random() < 0.5;

  if (isBlessing) {
    const roll = Math.floor(Math.random() * 3);
    if (roll === 0) {
      // Full HP restore
      gameState.player.hp = getEffectiveMaxHp();
      refreshStatDisplay();
      logLine('<span class="dim">The stone is warm beneath your hands.</span>');
      logLine('<span class="green">Your wounds close. You are fully restored.</span>');
    } else if (roll === 1) {
      // Free stat point
      gameState.player.attributePoints += 1;
      logLine('<span class="dim">Something sharpens inside you.</span>');
      logLine('<span class="amber">You have gained a free attribute point.</span>');
      logLine('');
      closeEvent();
      // Show level up buttons to spend it
      gameState.phase = 'levelup';
      showLevelUpButtons();
      return;
    } else {
      // Gold
      const gold = floor * 15;
      addGold(gold);
      logLine('<span class="dim">An offering, returned.</span>');
      logLine(`<span class="amber">${gold} gold</span> rests at the base of the altar.`);
    }
  } else {
    const roll = Math.floor(Math.random() * 3);
    if (roll === 0) {
      // Lose gold
      const lost = Math.max(5, Math.floor(floor * 8));
      const actual = Math.min(gameState.player.gold, lost);
      gameState.player.gold = Math.max(0, gameState.player.gold - actual);
      refreshStatDisplay();
      logLine('<span class="dim">Something takes what it is owed.</span>');
      logLine(`<span class="red">You lose ${actual} gold.</span>`);
    } else if (roll === 1) {
      // Take damage
      const dmg = Math.max(5, floor * 4);
      playerTakeDamage(dmg);
      gameState.player.hp = Math.max(1, gameState.player.hp);
      refreshStatDisplay();
      logLine('<span class="dim">The altar rejects you.</span>');
      logLine(`<span class="red">You take ${dmg} damage.</span>`);
    } else {
      // DoT for next fight
      addStatusEffect({ name: 'Cursed', type: 'dot', duration: 3, value: 3, colour: 'amber' });
      logLine('<span class="dim">Something clings to you as you pull away.</span>');
      logLine('<span class="amber">You are Cursed for 3 turns.</span>');
    }
  }

  logLine('');
  closeEvent();
}


// ── Gambler ───────────────────────────────────────────────────

function showGambler() {
  const p    = gameState.player;
  const gold = p.gold;

  logLine('A hooded figure sits cross-legged in the passage.');
  logLine('<span class="dim">They flip a coin. Catch it. Don\'t look at it.</span>');
  logLine(`<span class="dim">"Simple game. You choose how much you believe in luck."</span>`);
  logLine('');
  logLine(`<span class="dim">Your gold: <span class="amber">${gold}g</span></span>`);
  logLine('');

  if (gold === 0) {
    logLine('<span class="dim">"Come back when you have something to wager."</span>');
    buildActionButtons([
      { id:'event_skip', name:'Walk away', key:'X', staminaCost:0, manaCost:0, tags:[] },
    ]);
    return;
  }

  const bet25  = Math.max(1, Math.floor(gold * 0.25));
  const bet50  = Math.max(1, Math.floor(gold * 0.50));
  const bet100 = gold;

  buildActionButtons([
    { id:'event_gamble_25',  name:`Bet ${bet25}g  (25%)`,  key:'1', staminaCost:0, manaCost:0, tags:[] },
    { id:'event_gamble_50',  name:`Bet ${bet50}g  (50%)`,  key:'2', staminaCost:0, manaCost:0, tags:[] },
    { id:'event_gamble_100', name:`Bet ${bet100}g (all)`,  key:'3', staminaCost:0, manaCost:0, tags:[] },
    { id:'event_skip',       name:'Walk away',              key:'X', staminaCost:0, manaCost:0, tags:[] },
  ]);
}

function resolveGamble(fraction) {
  const gold  = gameState.player.gold;
  const bet   = fraction === 1.0 ? gold : Math.max(1, Math.floor(gold * fraction));
  const win   = Math.random() < 0.5;

  if (win) {
    addGold(bet);
    logLine('<span class="dim">The coin catches the light. They nod once.</span>');
    logLine(`<span class="amber">You win ${bet}g.</span> Fortune favours the bold.`);
  } else {
    gameState.player.gold = Math.max(0, gameState.player.gold - bet);
    refreshStatDisplay();
    logLine('<span class="dim">The coin vanishes before you see it land.</span>');
    logLine(`<span class="red">You lose ${bet}g.</span> The figure is already gone.`);
  }

  logLine('');
  closeEvent();
}


// ── Alchemist potion use in combat ────────────────────────────

// Returns combat action objects for alchemist potions.
// Called from getAvailableActions in equipment.js — added separately
// from regular consumables since they have unique resolution logic.
function getAlchemistPotionActions() {
  const actions = [];
  const stash   = gameState.player.alchemistPotions;
  if (!stash || stash.length === 0) return actions;

  stash.forEach((p, i) => {
    actions.push({
      id:          `use_alch_${p.id}`,
      name:        `${p.name} ×${p.quantity || 1}`,
      key:         '',
      description: p.description,
      staminaCost: 0, manaCost: 0,
      tags:        ['consumable'],
    });
  });

  return actions;
}

function resolveAlchemistPotion(potionId) {
  const stash = gameState.player.alchemistPotions;
  if (!stash) return;

  const idx    = stash.findIndex(p => p.id === potionId);
  if (idx === -1) return;

  const potion = stash[idx];
  potion.quantity = (potion.quantity || 1) - 1;
  if (potion.quantity <= 0) stash.splice(idx, 1);

  switch (potion.effect.type) {
    case 'berserker_brew':
      combatFlags.playerBerserkActive = true;
      combatFlags.playerBerserkTurns  = 4; // +1 to offset activation turn
      logLine(`You drink the <span class="red">${potion.name}</span>. <span class="red">Rage floods through you. +100% damage for 3 turns. You cannot defend.</span>`);
      break;

    case 'bloodmend':
      playerHeal(80);
      addStatusEffect({ name: 'Bloodburn', type: 'dot', duration: 3, value: 15, colour: 'red' });
      logLine(`You drink the <span class="green">${potion.name}</span>. <span class="green">80 HP restored.</span> <span class="red">Bloodburn: 15 damage per turn for 3 turns.</span>`);
      break;

    case 'iron_tincture':
      gameState.player.ironTinctureFightsLeft = 3;
      gameState.player.strength    -= 3;
      gameState.player.dexterity   -= 3;
      gameState.player.intelligence -= 3;
      addStatusEffect({ name: 'Iron Tincture', type: 'buff', duration: 4, value: 0, colour: 'cyan' }); // +1 to offset activation turn
      refreshStatDisplay();
      logLine(`You drink the <span class="cyan">${potion.name}</span>. <span class="cyan">+5 armour for 3 fights.</span> <span class="dim">-3 STR, DEX, INT.</span>`);
      break;

    case 'void_draught':
      restoreMana(40);
      combatFlags.voidDraughtActive = true;
      logLine(`You drink the <span class="cyan">${potion.name}</span>. <span class="cyan">+40 mana.</span> <span class="dim">Your next spell will fizzle.</span>`);
      break;

    case 'offensive': {
      const offEnemy = gameState.combat.enemy;
      if (!offEnemy) { logLine('<span class="dim">Nothing to throw it at.</span>'); break; }
      resolveOffensiveConsumable(potion, offEnemy);
      break;
    }
  }
}

// ── Iron Tincture armour bonus ────────────────────────────────
// Added to getEquipmentBonus in equipment.js via this helper
function getIronTinctureArmour() {
  if (gameState.player.ironTinctureFightsLeft > 0) return 5;
  return 0;
}


// ── Event action router ───────────────────────────────────────

function handleEventAction(actionId) {
  switch (actionId) {
    // Dead adventurer
    case 'event_loot_body':     resolveDeadAdventurer();    break;

    // Healer
    case 'event_heal_full':     resolveHealer(true);        break;
    case 'event_heal_partial':  resolveHealer(false);       break;

    // Witch
    case 'event_witch_accept':  resolveWitch();             break;

    // Alchemist
    case 'event_alch_buy_0':    resolveAlchemistBuy(0);     break;
    case 'event_alch_buy_1':    resolveAlchemistBuy(1);     break;
    case 'event_alch_buy_2':    resolveAlchemistBuy(2);     break;

    // Shrine
    case 'event_shrine_pray':   resolveShrine();            break;

    // Gambler
    case 'event_gamble_25':     resolveGamble(0.25);        break;
    case 'event_gamble_50':     resolveGamble(0.50);        break;
    case 'event_gamble_100':    resolveGamble(1.0);         break;

    // Universal skip / close
    case 'event_skip':
      logLine('<span class="dim">You move on.</span>');
      alchemistStock = []; // reset if leaving alchemist
      closeEvent();
      break;

    default:
      closeEvent();
  }
}