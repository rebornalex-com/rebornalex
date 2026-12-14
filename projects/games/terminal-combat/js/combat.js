// ─────────────────────────────────────────────────────────────
//  combat.js
//  The combat engine. Handles the full fight loop:
//    startCombat → playerAct → enemyTurn → repeat → endCombat
//
//  Turn order each round:
//    1. Player picks an action (buttons or keyboard)
//    2. Player action resolves (damage, effects, costs)
//    3. Enemy action resolves (from last turn's telegraph)
//    4. Status effects tick on both sides
//    5. Stamina partially restores
//    6. Next enemy action is telegraphed
//    7. New turn begins
// ─────────────────────────────────────────────────────────────


// ── Combat flags ──────────────────────────────────────────────
// These track temporary mid-combat states that last one or a
// few turns. Reset at the start of each new combat.

let hasRestedThisFight = false; // reset each combat; enforces one-rest-per-fight rule

let combatFlags = {
  // Player state
  playerGuaranteedHit:  false,  // shadow_step: next hit cannot miss
  playerDodging:        false,  // dodge: attempt to evade this turn
  playerBlocking:       false,  // block: halve incoming damage this turn
  playerManaShield:     false,  // mana_shield / null_ward: absorb next hit
  playerBerserkActive:  false,  // berserk ring: +50% damage, can't defend
  playerBerserkTurns:   0,      // turns of berserk remaining
  playerVanished:       false,  // vanish: next attack guaranteed hit + 2x damage
  playerDamageBuff:     0,      // warcry: turns of +25% damage remaining
  playerDamageBuffed:   false,  // warcry active flag
  potionDamageBonus:    0,      // elixir of might: bonus multiplier (consumed on use)
  voidDraughtActive:    false,  // void draught: next spell fizzles

  // Enemy state
  enemyAccuracyDebuffed:false,  // feint: enemy may miss this turn
  enemyDamageDebuffed:  false,  // taunt/debuff: enemy deals less damage
  enemyBuffed:          false,  // warcry: enemy deals bonus damage next hit
  enemyAttackedLastTurn:false,  // riposte/parry: tracks if enemy attacked last turn

  waitingForPlayer:     true,   // false while enemy turn is resolving
};


// ── Start & end combat ────────────────────────────────────────

function startCombat() {
  const floor  = gameState.player.floor;
  const enemy  = spawnEnemy(floor);

  gameState.combat.active     = true;
  gameState.combat.enemy      = enemy;
  gameState.combat.turnNumber = 1;
  gameState.combat.playerTurn = true;
  gameState.combat.lastAction = null;
  gameState.combat.combo      = 0;
  gameState.phase             = 'combat';

  // Reset all flags for a fresh fight
  resetCombatFlags();
  hasRestedThisFight = false;

  // Restore stamina fully at the start of each fight
  gameState.player.stamina = getEffectiveMaxStamina();
  refreshStatDisplay();

  // Show the enemy panel
  refreshEnemyDisplay(enemy);

  // Write the encounter opening to the terminal
  logSeparator();

  // Milestone bosses get a dramatic intro — function handles its own button build
  if (enemy.isMilestone) {
    showMilestoneIntro(enemy);
    return;
  }

  if (enemy.isBoss) {
    sfx.boss();
    logLine('<span class="red">★ ★ ★  BOSS ENCOUNTER  ★ ★ ★</span>');
    logLine('');
  }
  logLine(`A <span class="red">${enemy.name}</span> ${enemy.isBoss ? 'blocks your path!' : 'appears!'}`);
  logLine(`<span class="dim">${enemy.description}</span>`);
  logLine('');
  logLine(`<span class="dim">&#8618; It looks like it's planning to <span class="white">${enemy.nextAction.name}</span>.</span>`);
  logLine('');

  // Build action buttons for this turn
  buildActionButtons(getAvailableActions());
}

// Called when combat ends — either victory or death.
function endCombat(victory) {
  gameState.combat.active = false;
  const enemy = gameState.combat.enemy;

  if (victory) {
    gameState.phase = 'loot';
    recordKill();

    // XP — halved per fight to offset having 2-3 fights per floor
    gainXP(Math.floor(enemy.xpReward * 0.5));
    logLine('');
    logLine(`<span class="green">Victory!</span> You defeated the ${enemy.name}.`);
    logLine(`Gained <span class="cyan">${enemy.xpReward} XP</span>.`);

    // Gold and loot
    const gold = rollGold(enemy);
    if (gold > 0) {
      addGold(gold);
      logLine(`Found <span class="amber">${gold} gold</span>.`);
    }

    const drops = rollLoot(enemy);
    if (drops.length > 0) {
      logLine('');
      for (const itemId of drops) {
        logLine(addToInventory(itemId));
      }
    }

    // Always update combatsOnFloor before any early returns so explore buttons work
    if (enemy.isBoss) {
      gameState.combat.combatsOnFloor = gameState.combat.combatsToAdvance;
    } else {
      gameState.combat.combatsOnFloor += 1;
    }

    // Milestone boss: print dying words slowly, then show explore buttons
    if (enemy.isMilestone) {
      showMilestoneLore(enemy);
      return; // showMilestoneLore handles explore buttons when done
    }

    // End of current content message after floor 21 boss — appended to normal flow
    if (enemy.isBoss && gameState.player.floor >= 21) {
      logLine('');
      logLine('<span class="dimmer">════════════════════════════════════════════</span>');
      logLine('<span class="amber">You have reached the end of current content.</span>');
      logLine('<span class="dim">The dungeon continues, but its secrets run deeper than this version knows.</span>');
      logLine('<span class="dim">More floors, bosses and lore are in development. Thank you for playing.</span>');
      logLine('<span class="dimmer">════════════════════════════════════════════</span>');
    }

    // Partial stamina restore after fight
    restoreStamina(Math.floor(getEffectiveMaxStamina() * 0.5));

    // Iron tincture stat restoration is handled by tickStatusEffects in player.js

    // Track boss kills for shop scaling
    if (enemy.isBoss) gameState.player.bossesDefeated += 1;

    // Update the floor combat counter NOW — before any early returns.
    // This must happen before the levelup check so that showCorrectExploreButtons()
    // sees the right value when called from handleLevelUpAction.

    refreshEnemyDisplay(null);
    logLine('');
    logSeparator();

    // Check for levelup BEFORE overwriting the phase.
    // gainXP() sets phase to 'levelup' if the threshold was crossed.
    // combatsOnFloor is already updated above, so showCorrectExploreButtons()
    // will show the right buttons once the player picks their stat.
    if (gameState.phase === 'levelup') {
      showLevelUpButtons();
      return;
    }

    gameState.phase = 'exploring';

    // Show post-fight buttons based on floor progress.
    if (enemy.isBoss) {
      logLine('<span class="amber">The path forward is open.</span>');
      logLine('');
      if (!tryTriggerEvent(true)) showExploreButtons();
    } else {
      const done      = gameState.combat.combatsOnFloor;
      const needed    = gameState.combat.combatsToAdvance;
      const remaining = needed - done;

      if (remaining <= 0) {
        logLine('<span class="dim">The way forward is clear.</span>');
        logLine('');
        if (!tryTriggerEvent(false)) showExploreButtons();
      } else {
        logLine(
          `<span class="dim">You sense ${remaining} more encounter${remaining > 1 ? 's' : ''} ` +
          `before the path forward opens. (${done}/${needed})</span>`
        );
        logLine('');
        showMidFloorButtons();
      }
    }

  } else {
    // Player died
    gameState.phase = 'dead';
    sfx.death();
    refreshEnemyDisplay(null);

    // Save run to leaderboard before showing death screen
    const savedEntry = saveRun();
    showDeathScreen(savedEntry);
  }
}


// ── Player action ─────────────────────────────────────────────

// Called when the player clicks a button or presses a key.
// actionId: the id string from the action object.
function playerAct(actionId) {
  if (!combatFlags.waitingForPlayer) return;
  if (gameState.phase !== 'combat')  return;

  // Potion submenu — all handled before the action lookup since these
  // IDs don't exist in getAvailableActions()
  if (actionId === 'open_potions') { showPotionSubmenu(0); return; }
  if (actionId === 'potion_next')  { showPotionSubmenu(potionSubmenuPage + 1); return; }
  if (actionId === 'potion_prev')  { showPotionSubmenu(Math.max(0, potionSubmenuPage - 1)); return; }
  if (actionId === 'potion_close') {
    logLine('<span class="dim">You put the potions away.</span>');
    buildActionButtons(getAvailableActions());
    return;
  }
  if (actionId.startsWith('use_alch_')) {
    const potionId = actionId.replace('use_alch_', '');
    sfx.heal();
    resolveAlchemistPotion(potionId);
    refreshPotionDisplay();
    combatFlags.waitingForPlayer = false;
    disableActionButtons();
    gameState.combat.lastAction = { tags: ['consumable'] };
    const enemy_ = gameState.combat.enemy;
    if (enemy_ && enemy_.hp > 0) {
      if (enemy_.hp <= 0) { endCombat(true); return; }
      setTimeout(() => enemyTurn(enemy_), 600);
    } else {
      endCombat(true);
    }
    return;
  }

  if (actionId.startsWith('use_consumable_')) {
    const potionId = actionId.replace('use_consumable_', '');
    const potion   = consumePotion(potionId);
    if (!potion) {
      logLine('<span class="dim">That potion is gone.</span>');
      buildActionButtons(getAvailableActions());
      return;
    }
    sfx.heal();
    resolvePotion(potion);
    refreshPotionDisplay();
    // Potion use costs the player's turn — proceed to enemy turn
    combatFlags.waitingForPlayer = false;
    disableActionButtons();
    gameState.combat.lastAction = { tags: ['consumable'] };
    const enemy_ = gameState.combat.enemy;
    if (enemy_ && enemy_.hp > 0) {
      setTimeout(() => enemyTurn(enemy_), 600);
    }
    return;
  }

  const enemy   = gameState.combat.enemy;
  const actions = getAvailableActions();
  const action  = actions.find(a => a.id === actionId);
  if (!action) return;

  // Check the player can afford it
  if (action.staminaCost > 0 && gameState.player.stamina < action.staminaCost) {
    logLine(`<span class="dim">Not enough stamina for ${action.name}.</span>`);
    return;
  }
  if (action.manaCost > 0 && gameState.player.mana < action.manaCost) {
    logLine(`<span class="dim">Not enough mana for ${action.name}.</span>`);
    return;
  }

  // Check berserk restriction — can't defend while berserk
  if (combatFlags.playerBerserkActive && action.tags.includes('defend')) {
    logLine(`<span class="red">You are berserk — you cannot defend!</span>`);
    return;
  }

  // Lock input while resolving
  combatFlags.waitingForPlayer = false;
  disableActionButtons();

  logSeparator();
  logLine(`<span class="dim">Turn ${gameState.combat.turnNumber}</span>`);
  logLine('');

  // Spend resources
  if (action.staminaCost > 0) spendStamina(action.staminaCost);
  if (action.manaCost    > 0) spendMana(action.manaCost);

  // Resolve the player's chosen action
  resolvePlayerAction(action, enemy);

  // Store for reactive enemy AI and combo tracking
  gameState.combat.lastAction = action;

  // Check if enemy died from player action
  if (enemy.hp <= 0) {
    sfx.enemyDeath();
    endCombat(true);
    return;
  }

  // Short pause then run the enemy's turn
  setTimeout(() => enemyTurn(enemy), 600);
}


// ── Resolve player actions ────────────────────────────────────

function resolvePlayerAction(action, enemy) {
  switch (action.id) {

    case 'slash': {
      const dmg = calcPhysicalDamage(gameState.player.strength, 9, action.tags);
      const hit = applyDamageToEnemy(enemy, dmg, action.tags);
      logLine(`You slash with your weapon. <span class="green">${hit} damage</span>.`);
      break;
    }

    case 'heavy_blow': {
      const dmg = calcPhysicalDamage(gameState.player.strength, 14, action.tags);
      const hit = applyDamageToEnemy(enemy, dmg, action.tags);
      logLine(`You wind up and deliver a crushing blow. <span class="green">${hit} damage</span>.`);
      if (Math.random() < 0.25) {
        addEnemyStatus(enemy, { name: 'Stunned', type: 'stun', duration: 1, value: 0, colour: 'amber' });
        logLine(`<span class="amber">The ${enemy.name} is stunned!</span>`);
      }
      break;
    }

    case 'quick_stab': {
      // Hits twice — each hit scales with DEX as well as STR
      const dexBonus = Math.floor(getEffectiveDexterity() * 0.2);
      const dmg1 = calcPhysicalDamage(gameState.player.strength, 5 + dexBonus, action.tags);
      const dmg2 = calcPhysicalDamage(gameState.player.strength, 5 + dexBonus, action.tags);
      const hit1 = applyDamageToEnemy(enemy, dmg1, action.tags);
      const hit2 = enemy.hp > 0 ? applyDamageToEnemy(enemy, dmg2, action.tags) : 0;
      logLine(`You stab twice in rapid succession. <span class="green">${hit1}</span> + <span class="green">${hit2} damage</span>.`);
      break;
    }

    case 'riposte': {
      // Full damage only if the enemy actually attacked last turn
      // We track this via a flag set during enemyTurn
      const didCounter = combatFlags.enemyAttackedLastTurn || false;
      const base = didCounter ? 18 : 5;
      const dmg  = calcPhysicalDamage(gameState.player.strength, base, action.tags);
      const hit  = applyDamageToEnemy(enemy, dmg, action.tags);
      if (didCounter) {
        logLine(`You read their attack and counter perfectly. <span class="green">${hit} damage</span>!`);
      } else {
        logLine(`<span class="dim">No attack to counter — a weak strike instead.</span> <span class="green">${hit} damage</span>.`);
      }
      break;
    }

    case 'feint': {
      combatFlags.enemyAccuracyDebuffed = true;
      logLine(`You fake out the ${enemy.name}. <span class="cyan">It may miss next turn.</span>`);
      break;
    }

    case 'silver_strike': {
      // Deals bonus damage against magical enemies (intelligence > 0)
      const isMagical = gameState.combat.enemy.intelligence > 0;
      const base      = isMagical ? 14 : 8;
      const dmg       = calcPhysicalDamage(gameState.player.strength, base, action.tags);
      const hit       = applyDamageToEnemy(enemy, dmg, action.tags);
      if (isMagical) {
        logLine(`Your silver blade burns against the ${enemy.name}. <span class="green">${hit} damage</span>!`);
      } else {
        logLine(`You strike precisely with your silver blade. <span class="green">${hit} damage</span>.`);
      }
      break;
    }

    case 'shadow_step': {
      combatFlags.playerGuaranteedHit = true;
      logLine(`You melt into shadow. <span class="cyan">Your next attack cannot miss.</span>`);
      break;
    }

    case 'arcane_bolt': {
      sfx.magic();
      const dmg = calcMagicDamage(getEffectiveIntelligence(), 11);
      const hit = applyDamageToEnemy(enemy, dmg, action.tags);
      logLine(`You launch an arcane bolt. <span class="cyan">${hit} damage</span>.`);
      break;
    }

    case 'fireball': {
      sfx.magic();
      const dmg = calcMagicDamage(getEffectiveIntelligence(), 10);
      const hit = applyDamageToEnemy(enemy, dmg, action.tags);
      addEnemyStatus(enemy, { name: 'Burning', type: 'dot', duration: 2, value: 4, colour: 'red' });
      logLine(`You hurl a fireball. <span class="red">${hit} damage</span>. The ${enemy.name} is <span class="red">Burning</span>!`);
      break;
    }

    case 'mana_drain': {
      const drained = Math.floor(3 + getEffectiveIntelligence() * 0.3);
      restoreMana(drained);
      const dmg = calcMagicDamage(getEffectiveIntelligence(), 4);
      const hit = applyDamageToEnemy(enemy, dmg, action.tags);
      logLine(`You drain magical energy from the ${enemy.name}. <span class="cyan">${hit} damage</span>. Restored <span class="cyan">${drained} mana</span>.`);
      break;
    }

    case 'dodge': {
      combatFlags.playerDodging = true;
      logLine(`You ready yourself to dodge. <span class="cyan">Evasion chance increased this turn.</span>`);
      break;
    }

    case 'block': {
      combatFlags.playerBlocking = true;
      logLine(`You raise your guard. <span class="cyan">Incoming damage halved this turn.</span>`);
      break;
    }

    case 'mana_shield': {
      combatFlags.playerManaShield = true;
      logLine(`A barrier of mana forms around you. <span class="cyan">The next hit will be absorbed.</span>`);
      break;
    }

    case 'apply_salve': {
      const healed = playerHeal(12 + Math.floor(getEffectiveIntelligence() * 0.5));
      sfx.heal();
      logLine(`You apply the salve. Recovered <span class="green">${healed} HP</span>.`);
      break;
    }

    case 'meditate': {
      const restored = 4 + Math.floor(getEffectiveIntelligence() * 0.4);
      restoreMana(restored);
      logLine(`You clear your mind. Restored <span class="cyan">${restored} mana</span>.`);
      break;
    }

    case 'berserk': {
      combatFlags.playerBerserkActive = true;
      combatFlags.playerBerserkTurns  = 3; // +1 to offset activation turn
      logLine(`<span class="red">Rage takes over. +50% damage — but you cannot defend!</span>`);
      break;
    }

    case 'taunt': {
      combatFlags.enemyDamageDebuffed = true;
      logLine(`You taunt the ${enemy.name} into a reckless assault. <span class="cyan">Its damage is reduced next turn.</span>`);
      break;
    }

    case 'rest': {
      const restored = 4 + Math.floor(getEffectiveStrength() * 0.3);
      restoreStamina(restored);
      logLine(`You catch your breath. Restored <span class="amber">${restored} stamina</span>.`);
      break;
    }

    case 'whirlwind': {
      const dmg = calcPhysicalDamage(gameState.player.strength, 16, action.tags);
      const hit = applyDamageToEnemy(enemy, dmg, action.tags);
      logLine(`You spin with your weapon in a devastating arc. <span class="green">${hit} damage</span>.`);
      if (Math.random() < 0.40) {
        addEnemyStatus(enemy, { name: 'Stunned', type: 'stun', duration: 1, value: 0, colour: 'amber' });
        logLine(`<span class="amber">The force of the blow stuns the ${enemy.name}!</span>`);
      }
      break;
    }

    case 'frost_bolt': {
      const dmg = calcMagicDamage(getEffectiveIntelligence(), 9);
      const hit = applyDamageToEnemy(enemy, dmg, action.tags);
      combatFlags.enemyDamageDebuffed = true;
      logLine(`A shard of ice strikes the ${enemy.name}. <span class="cyan">${hit} damage</span>. <span class="dim">They are chilled — next attack weakened.</span>`);
      break;
    }

    case 'ice_lance': {
      // Pierces armour entirely — pure magic burst
      const dmg = Math.floor(6 + getEffectiveIntelligence() * 1.4 + (combatFlags.playerBerserkActive ? 1.5 : 1));
      enemy.hp  = Math.max(0, enemy.hp - dmg);
      refreshEnemyDisplay(enemy);
      logLine(`A lance of pure ice skewers the ${enemy.name}. <span class="cyan">${dmg} damage</span> <span class="dim">(ignores armour)</span>.`);
      break;
    }

    case 'vampiric_strike_player': {
      const dmg    = calcPhysicalDamage(gameState.player.strength, 8, action.tags);
      const hit    = applyDamageToEnemy(enemy, dmg, action.tags);
      const healed = playerHeal(Math.max(1, Math.floor(hit * 0.5)));
      logLine(`You drain the ${enemy.name}'s life force. <span class="green">${hit} damage</span>. You recover <span class="green">${healed} HP</span>.`);
      break;
    }

    case 'devastate': {
      const dmg = calcPhysicalDamage(getEffectiveStrength(), 18, action.tags);
      const hit = applyDamageToEnemy(enemy, dmg, action.tags);
      addEnemyStatus(enemy, { name: 'Stunned', type: 'stun', duration: 1, value: 0, colour: 'amber' });
      logLine(`You bring the hammer down. The ground shakes. <span class="green">${hit} damage</span>.`);
      logLine(`<span class="amber">The ${enemy.name} is stunned!</span>`);
      break;
    }

    case 'tome_blast': {
      const dmg = calcMagicDamage(getEffectiveIntelligence(), 14);
      const hit = applyDamageToEnemy(enemy, dmg, action.tags);
      logLine(`The tome releases a burst of compressed knowledge. <span class="cyan">${hit} damage</span>.`);
      break;
    }

    case 'shield_slam_player': {
      const dmg = calcPhysicalDamage(gameState.player.strength, 10, action.tags);
      const hit = applyDamageToEnemy(enemy, dmg, action.tags);
      logLine(`You drive your shield forward. <span class="green">${hit} damage</span>.`);
      if (Math.random() < 0.35) {
        addEnemyStatus(enemy, { name: 'Stunned', type: 'stun', duration: 1, value: 0, colour: 'amber' });
        logLine(`<span class="amber">The ${enemy.name} is stunned!</span>`);
      }
      break;
    }

    case 'warcry_player': {
      combatFlags.playerDamageBuffed = true;
      combatFlags.playerDamageBuff   = (combatFlags.playerDamageBuff || 0) + 3; // +1 to offset activation turn
      logLine(`<span class="amber">You let out a battle cry. Damage +25% for 2 turns.</span>`);
      break;
    }

    case 'soul_leech': {
      // Magic damage then steal one enemy DoT
      const dmg = calcMagicDamage(getEffectiveIntelligence(), 6);
      const hit = applyDamageToEnemy(enemy, dmg, action.tags);
      logLine(`The Lich's Phylactery reaches into the ${enemy.name}. <span class="cyan">${hit} damage</span>.`);
      const dotEffect = enemy.statusEffects.find(e => e.type === 'dot');
      if (dotEffect) {
        enemy.statusEffects = enemy.statusEffects.filter(e => e !== dotEffect);
        addStatusEffect({ ...dotEffect });
        logLine(`<span class="cyan">You steal the ${dotEffect.name} and turn it back on the ${enemy.name}.</span>`);
        addEnemyStatus(enemy, { ...dotEffect });
      } else {
        logLine(`<span class="dim">No status to steal. The leech still bites.</span>`);
      }
      break;
    }

    case 'rally': {
      restoreStamina(10);
      const wasWeakened = playerHasEffect('Weakened');
      if (wasWeakened) {
        gameState.player.statusEffects = gameState.player.statusEffects.filter(e => e.name !== 'Weakened');
        refreshStatusDisplay();
        logLine(`<span class="amber">You rally. 10 stamina restored. Weakened cleansed.</span>`);
      } else {
        logLine(`<span class="amber">You rally. 10 stamina restored.</span>`);
      }
      break;
    }

    case 'vanish': {
      combatFlags.playerVanished = true;
      logLine(`<span class="dim">You melt into the shadow. Your next attack will hit true and deal double damage.</span>`);
      break;
    }

    case 'parry': {
      if (!combatFlags.enemyAttackedLastTurn) {
        logLine(`<span class="dim">The ${enemy.name} didn't attack last turn. Nothing to parry.</span>`);
        break;
      }
      combatFlags.playerBlocking = true;
      const counterDmg = Math.floor(getEffectiveDexterity() * 0.6);
      const counterHit = applyDamageToEnemy(enemy, counterDmg, ['physical', 'quick']);
      logLine(`<span class="cyan">You parry the blow and counter-strike. <span class="green">${counterHit} damage</span>.</span>`);
      break;
    }

    case 'brutalize': {
      // Ignores all enemy armour — calculated directly without armour mitigation
      const base = 10 + getEffectiveStrength();
      const hit  = applyDamageToEnemy(enemy, base, ['physical', 'piercing']);
      logLine(`You drive your gauntlet through the ${enemy.name}'s defences. <span class="green">${hit} damage</span> <span class="dim">(armour ignored)</span>.`);
      break;
    }

    case 'venomous_strike': {
      const dmg = calcPhysicalDamage(getEffectiveDexterity(), 8, action.tags);
      const hit = applyDamageToEnemy(enemy, dmg, action.tags);
      addEnemyStatus(enemy, { name: 'Poisoned', type: 'dot', duration: 4, value: 4, colour: 'green' });
      logLine(`The Venom Fang finds its mark. <span class="green">${hit} damage</span>. The ${enemy.name} is <span class="green">Poisoned</span> (4 damage for 4 turns).`);
      break;
    }

    case 'reap': {
      const dmg    = calcPhysicalDamage(getEffectiveStrength(), 14, action.tags);
      const hit    = applyDamageToEnemy(enemy, dmg, action.tags);
      const healed = playerHeal(Math.max(1, Math.floor(hit * 0.12)));
      logLine(`The Soulreaper drinks deep. <span class="green">${hit} damage</span>. You recover <span class="green">${healed} HP</span>.`);
      break;
    }

    case 'overload': {
      const manaSpent = gameState.player.mana;
      if (manaSpent === 0) {
        logLine(`<span class="dim">No mana to overload with.</span>`);
        break;
      }
      const dmg = Math.floor(manaSpent * 1.5);
      const hit = applyDamageToEnemy(enemy, dmg, action.tags);
      gameState.player.mana = 0;
      refreshStatDisplay();
      logLine(`The Void Catalyst screams. <span class="cyan">${hit} damage</span> <span class="dim">(${manaSpent} mana consumed)</span>. Your mind is empty.`);
      break;
    }

    case 'void_slash': {
      // Scales with INT but deals physical damage — armour applies but magic resistance doesn't
      const dmg = calcPhysicalDamage(getEffectiveIntelligence(), 8, action.tags);
      const hit = applyDamageToEnemy(enemy, dmg, action.tags);
      logLine(`The void edge cuts through. <span class="green">${hit} damage</span>.`);
      break;
    }

    case 'void_surge': {
      // Scales with both INT and STR — true hybrid
      const intPart = getEffectiveIntelligence() * 0.7;
      const strPart = getEffectiveStrength()      * 0.3;
      const base    = Math.floor(6 + intPart + strPart);
      const hit     = applyDamageToEnemy(enemy, base, action.tags);
      logLine(`Void energy erupts from the blade. <span class="cyan">${hit} damage</span>.`);
      break;
    }

    case 'unravel': {
      const effects = gameState.player.statusEffects.filter(e => e.type === 'dot');
      if (effects.length === 0) {
        logLine(`<span class="dim">No status effects to unravel.</span>`);
        break;
      }
      // Take the first DoT effect, remove it, deal its remaining damage to enemy
      const effect = effects[0];
      const totalDmg = effect.value * effect.duration;
      gameState.player.statusEffects = gameState.player.statusEffects.filter(e => e !== effect);
      refreshStatusDisplay();
      const hit = applyDamageToEnemy(enemy, totalDmg, ['magic']);
      logLine(`You unravel the <span class="${effect.colour}">${effect.name}</span> and redirect it. <span class="cyan">${hit} damage</span> to the ${enemy.name}.`);
      break;
    }

    case 'phantom_strike': {
      // Scales with whichever of STR or DEX is higher
      const bestStat = Math.max(getEffectiveStrength(), getEffectiveDexterity());
      const dmg      = calcPhysicalDamage(bestStat, 7, action.tags);
      const hit      = applyDamageToEnemy(enemy, dmg, action.tags);
      const healed   = playerHeal(Math.max(1, Math.floor(hit * 0.4)));
      logLine(`The Revenant Blade drinks deep. <span class="green">${hit} damage</span>. You recover <span class="green">${healed} HP</span>.`);
      break;
    }

    case 'null_ward': {
      combatFlags.playerManaShield = true;
      logLine(`A void barrier forms around you. <span class="cyan">The next hit will be absorbed and converted to mana.</span>`);
      break;
    }

    case 'fortify': {
      combatFlags.playerBlocking = true;
      const stRestored = Math.floor(4 + getEffectiveStrength() * 0.2);
      restoreStamina(stRestored);
      logLine(`You brace against the stone. <span class="cyan">Incoming damage halved this turn.</span> Restored <span class="amber">${stRestored} stamina</span>.`);
      break;
    }

    case 'soul_burst': {
      const missingHpRatio = 1 - (enemy.hp / enemy.maxHp);
      const bonusMult      = 1 + missingHpRatio; // up to 2x at 0 HP
      const base           = Math.floor((8 + getEffectiveIntelligence() * 0.8) * bonusMult);
      const hit            = applyDamageToEnemy(enemy, base, action.tags);
      const pct            = Math.round(missingHpRatio * 100);
      logLine(`Soul energy tears through the ${enemy.name}. <span class="cyan">${hit} damage</span> <span class="dim">(+${pct}% from missing HP)</span>.`);
      break;
    }

    default:
      // use_consumable_ is handled before the action lookup above
      logLine(`<span class="dim">Unknown action: ${action.id}</span>`);
  }

  // Update enemy display after player action
  refreshEnemyDisplay(enemy);
}


// ── Potion submenu ───────────────────────────────────────────
// A paged submenu shown during combat when the player opens potions.
// Selecting a potion uses it and costs the player's turn.
// Closing returns to the main action bar without spending a turn.

const POTIONS_PER_PAGE = 8;
let potionSubmenuPage  = 0;

function showPotionSubmenu(page) {
  potionSubmenuPage = page;
  // Combine regular consumables with alchemist potions
  const alchPotions = (gameState.player.alchemistPotions || []).map(p => ({
    id:         p.id,
    name:       p.name,
    quantity:   p.quantity || 1,
    description:p.description,
    isAlch:     true,
  }));
  const consumables = [
    ...gameState.player.consumables,
    ...alchPotions,
  ];
  const total       = consumables.length;
  const maxPage     = Math.max(0, Math.floor((total - 1) / POTIONS_PER_PAGE));
  const start       = page * POTIONS_PER_PAGE;
  const pageItems   = consumables.slice(start, start + POTIONS_PER_PAGE);

  logLine('');
  logLine(
    `<span class="dim">── Potions` +
    (maxPage > 0 ? ` (page ${page + 1}/${maxPage + 1})` : '') +
    ` — select to use, [0] to cancel ──</span>`
  );

  pageItems.forEach((c, i) => {
    const qty = (c.quantity || 1) > 1 ? ` <span class="dim">×${c.quantity}</span>` : '';
    logLine(`  <span class="dim">${i + 1}.</span> <span class="cyan">${c.name}</span>${qty}  <span class="dim">${c.description}</span>`);
  });

  logLine('');

  // Build buttons
  const buttons = pageItems.map((c, i) => ({
    id:          c.isAlch ? `use_alch_${c.id}` : `use_consumable_${c.id}`,
    name:        c.name,
    key:         String(i + 1),
    staminaCost: 0, manaCost: 0, tags: ['consumable'],
  }));

  if (page > 0) {
    buttons.push({ id:'potion_prev', name:'Prev', key:'Q', staminaCost:0, manaCost:0, tags:[] });
  }
  if (page < maxPage) {
    buttons.push({ id:'potion_next', name:'Next', key:'E', staminaCost:0, manaCost:0, tags:[] });
  }
  buttons.push({ id:'potion_close', name:'Cancel', key:'0', staminaCost:0, manaCost:0, tags:[] });

  buildActionButtons(buttons);
}


// ── Potion resolution ─────────────────────────────────────────

function resolvePotion(potion) {
  const ef = potion.effect;
  switch (ef.type) {

    case 'heal': {
      sfx.heal();
      const healed = playerHeal(ef.value);
      logLine(`You drink the <span class="cyan">${potion.name}</span>. Recovered <span class="green">${healed} HP</span>.`);
      break;
    }

    case 'mana': {
      restoreMana(ef.value);
      logLine(`You drink the <span class="cyan">${potion.name}</span>. Restored <span class="cyan">${ef.value} mana</span>.`);
      break;
    }

    case 'stamina': {
      restoreStamina(ef.value);
      logLine(`You drink the <span class="cyan">${potion.name}</span>. Restored <span class="amber">${ef.value} stamina</span>.`);
      break;
    }

    case 'cleanse': {
      const effects = gameState.player.statusEffects.filter(e => e.type === 'dot');
      gameState.player.statusEffects = gameState.player.statusEffects.filter(e => e.type !== 'dot');
      refreshStatusDisplay();
      logLine(`You drink the <span class="cyan">${potion.name}</span>. <span class="green">${effects.length > 0 ? 'Ailments cleansed.' : 'Nothing to cleanse.'}</span>`);
      break;
    }

    case 'damage_buff': {
      // Stored in combatFlags — applied on next physical hit
      combatFlags.potionDamageBonus = (combatFlags.potionDamageBonus || 0) + ef.value;
      logLine(`You drink the <span class="cyan">${potion.name}</span>. <span class="amber">Next attack deals +${Math.round(ef.value * 100)}% damage!</span>`);
      break;
    }

    case 'shield': {
      combatFlags.playerManaShield = true;
      logLine(`You drink the <span class="cyan">${potion.name}</span>. <span class="cyan">A barrier absorbs your next hit.</span>`);
      break;
    }

    case 'hot': {
      addStatusEffect({ name: 'Regenerating', type: 'hot', duration: ef.duration, value: ef.value, colour: 'green' });
      logLine(`You drink the <span class="cyan">${potion.name}</span>. <span class="green">You will regenerate ${ef.value} HP for ${ef.duration} turns.</span>`);
      break;
    }

    case 'offensive': {
      const enemy = gameState.combat.enemy;
      if (!enemy) { logLine('<span class="dim">Nothing to throw it at.</span>'); break; }
      resolveOffensiveConsumable(potion, enemy);
      break;
    }
  }
}

// ── Offensive consumable resolution ───────────────────────────

function resolveOffensiveConsumable(potion, enemy) {
  const ef    = potion.effect;
  const floor = gameState.player.floor;

  switch (ef.subtype) {

    case 'fire': {
      const dmg = Math.floor(15 + floor * 2);
      const hit = applyDamageToEnemy(enemy, dmg, ['magic']);
      addEnemyStatus(enemy, { name: 'Burning', type: 'dot', duration: 2, value: 4, colour: 'red' });
      logLine(`You hurl the <span class="red">Flask of Fire</span>. <span class="red">${hit} fire damage</span>. The ${enemy.name} is <span class="red">Burning!</span>`);
      break;
    }

    case 'smoke': {
      addEnemyStatus(enemy, { name: 'Blinded', type: 'debuff', duration: 2, value: 0, colour: 'amber' });
      combatFlags.enemyAccuracyDebuffed = true;
      logLine(`You throw the <span class="dim">Smoke Bomb</span>. The ${enemy.name} is <span class="amber">Blinded for 2 turns</span>. Their accuracy is reduced.`);
      break;
    }

    case 'acid': {
      // Reduce enemy armour temporarily
      const originalArmour = enemy.armour;
      enemy.armour = Math.max(0, enemy.armour - 4);
      addEnemyStatus(enemy, { name: 'Corroded', type: 'debuff', duration: 3, value: 0, colour: 'green' });
      // Store the reduction so it can be restored
      enemy.acidArmourReduction = (enemy.acidArmourReduction || 0) + Math.min(4, originalArmour);
      logLine(`You hurl the <span class="green">Vial of Acid</span>. The ${enemy.name}'s armour dissolves. <span class="green">-4 armour for 3 turns.</span>`);
      refreshEnemyDisplay(enemy);
      break;
    }

    case 'thunder': {
      const dmg = calcMagicDamage(getEffectiveIntelligence(), 10);
      const hit = applyDamageToEnemy(enemy, dmg, ['magic']);
      logLine(`You smash the <span class="amber">Thunderstone</span>. <span class="cyan">${hit} magic damage</span>.`);
      if (Math.random() < 0.5) {
        addEnemyStatus(enemy, { name: 'Stunned', type: 'stun', duration: 1, value: 0, colour: 'amber' });
        logLine(`<span class="amber">The ${enemy.name} is stunned!</span>`);
      }
      break;
    }

    case 'soul': {
      const missingHpRatio = 1 - (enemy.hp / enemy.maxHp);
      const base = Math.floor((10 + getEffectiveIntelligence()) * (1 + missingHpRatio));
      const hit  = applyDamageToEnemy(enemy, base, ['magic']);
      const pct  = Math.round(missingHpRatio * 100);
      logLine(`You throw the <span class="amber">Soul Grenade</span>. <span class="cyan">${hit} damage</span> <span class="dim">(+${pct}% from enemy's missing HP)</span>.`);
      break;
    }

    case 'cursed_vial': {
      // Damage = max HP - current HP (uses effective max so it scales with gear)
      const missingHp = getEffectiveMaxHp() - gameState.player.hp;
      const dmg = Math.max(1, missingHp);
      const hit = applyDamageToEnemy(enemy, dmg, ['magic']);
      logLine(`You hurl the <span class="red">Cursed Vial</span>. <span class="red">${hit} damage</span> <span class="dim">(your pain, redirected)</span>.`);
      break;
    }

    default:
      logLine(`<span class="dim">Nothing happens.</span>`);
  }

  // Don't call endCombat here — the calling flow (playerAct -> use_consumable path)
  // checks enemy.hp after resolvePotion returns and handles endCombat correctly.
}


// ── Enemy turn ────────────────────────────────────────────────

function enemyTurn(enemy) {
  logLine('');

  // Check stun BEFORE ticking — duration:1 stuns would be removed by tick before the check ran
  const stunnedIndex = enemy.statusEffects.findIndex(e => e.type === 'stun');
  if (stunnedIndex !== -1) {
    enemy.statusEffects[stunnedIndex].duration -= 1;
    if (enemy.statusEffects[stunnedIndex].duration <= 0) {
      enemy.statusEffects.splice(stunnedIndex, 1);
    }
    // 50% chance to skip the enemy's turn
    if (Math.random() < 0.3) {
      logLine(`<span class="amber">The ${enemy.name} is stunned and fails to act!</span>`);
      const stunEffectLogs = tickEnemyStatusEffects(enemy);
      for (const l of stunEffectLogs) logLine(l);
      if (enemy.hp <= 0) {
        sfx.enemyDeath();
        logLine(`<span class="dim">The ${enemy.name} succumbs to their wounds.</span>`);
        endCombat(true);
        return;
      }
      afterEnemyTurn(enemy);
      return;
    } else {
      logLine(`<span class="dim">The ${enemy.name} shakes off the stun and acts!</span>`);
    }
  }

  // Tick enemy status effects
  const effectLogs = tickEnemyStatusEffects(enemy);
  for (const l of effectLogs) logLine(l);

  // Check if DoT killed the enemy
  if (enemy.hp <= 0) {
    sfx.enemyDeath();
    logLine(`<span class="dim">The ${enemy.name} succumbs to their wounds.</span>`);
    endCombat(true);
    return;
  }

  // Reset attack flag before anything — covers stun/warcry/guard early returns.
  // It is only set back to true below if the enemy actually lands an attack.
  combatFlags.enemyAttackedLastTurn = false;

  // Get the enemy's action (this also sets the next telegraph)
  const action = getEnemyAction(enemy, gameState.combat.lastAction);

  // Handle enemy warcry (buff)
  if (action.tags.includes('buff') && action.id === 'warcry') {
    combatFlags.enemyBuffed = true;
    logLine(`The ${enemy.name} ${action.description}.`);
    logLine(`<span class="red">It looks stronger...</span>`);
    afterEnemyTurn(enemy);
    return;
  }

  // Handle do_nothing — enemy skips their turn
  if (action.id === 'do_nothing') {
    logLine(`The ${enemy.name} ${action.description}.`);
    logLine(`<span class="dim">It seems distracted. An opening.</span>`);
    afterEnemyTurn(enemy);
    return;
  }

  // Handle enemy guard (defend)
  if (action.tags.includes('defend')) {
    logLine(`The ${enemy.name} ${action.description}.`);
    logLine(`<span class="dim">It braces for your next attack.</span>`);
    // Flag used in next player turn to halve damage
    enemy.guarding = true;
    afterEnemyTurn(enemy);
    return;
  }

  // Enemy attacks — mark that they attempted an attack (for riposte)
  combatFlags.enemyAttackedLastTurn = true;

  // Check if it hits
  const missChance = combatFlags.enemyAccuracyDebuffed ? 0.45 : 0;
  combatFlags.enemyAccuracyDebuffed = false; // consumed

  if (Math.random() < missChance) {
    sfx.miss();
    logLine(`The ${enemy.name} ${action.description} — <span class="green">but misses!</span>`);
    afterEnemyTurn(enemy);
    return;
  }

  // Calculate enemy damage
  let damage = calcEnemyDamage(enemy, action);

  // Warcry bonus
  if (combatFlags.enemyBuffed && !action.tags.includes('defend')) {
    damage = Math.floor(damage * 1.4);
    combatFlags.enemyBuffed = false;
    logLine(`<span class="red">The ${enemy.name} attacks with savage force!</span>`);
  } else {
    logLine(`The ${enemy.name} ${action.description}.`);
  }

  // Cursed Tome — physical damage also drains mana
  const eqWeapon = gameState.player.equipment.weapon;
  if (eqWeapon && eqWeapon.name === 'Cursed Tome' && !action.tags.includes('magic')) {
    // Applied after damage is calculated
  }

  // Apply taunt/debuff
  if (combatFlags.enemyDamageDebuffed) {
    damage = Math.floor(damage * 0.6);
    combatFlags.enemyDamageDebuffed = false;
  }

  // Resolve player defences
  damage = resolvePlayerDefence(damage, action);

  // If damage wasn't completely blocked, apply it
  if (damage > 0) {
    const actual = playerTakeDamage(damage);
    sfx.hurt();
    logLine(`You take <span class="red">${actual} damage</span>.`);
    // Cursed Tome — physical damage drains mana equal to damage taken
    const tome = gameState.player.equipment.weapon;
    if (tome && tome.name === 'Cursed Tome' && !action.tags.includes('magic')) {
      const drained = Math.min(gameState.player.mana, actual);
      if (drained > 0) {
        gameState.player.mana -= drained;
        refreshStatDisplay();
        logLine(`<span class="cyan">The Cursed Tome drinks your pain. ${drained} mana lost.</span>`);
      }
    }
  }

  // Apply any enemy action status effect to the player
  if (action.effect && damage > 0) {
    if (action.effect.type === 'devour') {
      // Permanently reduce max HP
      const reduction = action.effect.value;
      gameState.player.maxHp = Math.max(10, gameState.player.maxHp - reduction);
      gameState.player.hp    = Math.min(gameState.player.hp, getEffectiveMaxHp());
      refreshStatDisplay();
      logLine(`<span class="red">The First Hunger takes something from you permanently. Max HP reduced by ${reduction}.</span>`);
    } else if (action.effect.type === 'mana_drain_burst') {
      // Ancient Drain — instant mana removal, not a persistent DoT
      const drained = Math.min(gameState.player.mana, action.effect.value);
      gameState.player.mana = Math.max(0, gameState.player.mana - drained);
      refreshStatDisplay();
      if (drained > 0) {
        logLine(`<span class="cyan">The Warden drinks your power. <span class="white">${drained} mana</span> torn away.</span>`);
      } else {
        logLine(`<span class="dim">The Warden reaches for your power — but finds nothing.</span>`);
      }
    } else {
      addStatusEffect(action.effect);
      logLine(`<span class="${action.effect.colour || 'amber'}">You are afflicted with ${action.effect.name}!</span>`);
    }
  }

  // Drain life: heal enemy for half damage dealt
  if (action.tags.includes('drain') && damage > 0) {
    const healed = Math.floor(damage / 2);
    enemy.hp = Math.min(enemy.maxHp, enemy.hp + healed);
    logLine(`<span class="dim">The ${enemy.name} absorbs ${healed} HP from you.</span>`);
    refreshEnemyDisplay(enemy);
  }

  // Double hit
  if (action.tags.includes('double') && damage > 0) {
    const dmg2   = resolvePlayerDefence(calcEnemyDamage(enemy, action), action);
    if (dmg2 > 0) {
      const act2 = playerTakeDamage(dmg2);
      logLine(`The ${enemy.name} strikes again. <span class="red">${act2} damage</span>.`);
    }
  }

  // Check if player died
  if (playerIsDead()) {
    endCombat(false);
    return;
  }

  afterEnemyTurn(enemy);
}


// ── After enemy turn: cleanup and next turn prep ──────────────

function afterEnemyTurn(enemy) {
  // Tick player status effects
  const effectLogs = tickStatusEffects();
  for (const l of effectLogs) logLine(l);

  if (playerIsDead()) {
    endCombat(false);
    return;
  }

  // Partial stamina restore each turn — halved if player is Sapped
  const isSapped = playerHasEffect('Sapped');
  restoreStamina(isSapped ? 1 : 3);

  // Reset single-turn defence flags
  combatFlags.playerDodging   = false;
  combatFlags.playerBlocking  = false;
  combatFlags.playerManaShield = false;

  // Tick warcry duration
  if (combatFlags.playerDamageBuff > 0) {
    combatFlags.playerDamageBuff -= 1;
    if (combatFlags.playerDamageBuff <= 0) {
      combatFlags.playerDamageBuffed = false;
      logLine(`<span class="dim">Your battle rage fades.</span>`);
    }
  }

  // Tick berserk duration
  if (combatFlags.playerBerserkActive) {
    combatFlags.playerBerserkTurns -= 1;
    if (combatFlags.playerBerserkTurns <= 0) {
      combatFlags.playerBerserkActive = false;
      logLine(`<span class="dim">Your rage subsides.</span>`);
    }
  }

  // Clear enemy guard each turn
  enemy.guarding = false;

  // Advance turn counter
  gameState.combat.turnNumber += 1;

  // Show next telegraph
  logLine('');
  logLine(`<span class="dim">&#8618; The ${enemy.name} looks like it's planning to <span class="white">${enemy.nextAction.name}</span>.</span>`);
  logLine('');

  // Refresh enemy panel here to guarantee it matches the terminal telegraph —
  // earlier calls to refreshEnemyDisplay inside applyDamageToEnemy may have
  // run before nextAction was updated by getEnemyAction, causing a mismatch.
  refreshEnemyDisplay(enemy);

  // Re-enable player input
  combatFlags.waitingForPlayer = true;
  buildActionButtons(getAvailableActions());

  // Scroll terminal to bottom
  scrollTerminal();
}


// ── Damage calculations ───────────────────────────────────────

// Physical damage: base + strength scaling + crit chance from DEX
function calcPhysicalDamage(strength, baseDamage, tags) {
  let dmg = baseDamage + Math.floor(strength * 0.8);

  // Guaranteed hit from shadow_step skips miss chance
  // Crit: DEX gives a small crit chance
  const critChance = getEffectiveDexterity() * 0.03; // 3% per DEX point
  if (combatFlags.playerGuaranteedHit || Math.random() < critChance) {
    dmg = Math.floor(dmg * 1.5);
    sfx.crit();
    logLine(`<span class="amber">Critical hit!</span>`);
    combatFlags.playerGuaranteedHit = false;
  }

  // Berserk bonus
  if (combatFlags.playerBerserkActive) {
    dmg = Math.floor(dmg * 1.5);
  }

  // Warcry buff (+25% damage for N turns)
  if (combatFlags.playerDamageBuff > 0) {
    dmg = Math.floor(dmg * 1.25);
  }

  // Elixir of Might bonus (consumed on use)
  if (combatFlags.potionDamageBonus) {
    dmg = Math.floor(dmg * (1 + combatFlags.potionDamageBonus));
    combatFlags.potionDamageBonus = 0;
    logLine(`<span class="amber">The elixir surges — devastating blow!</span>`);
  }

  return dmg;
}

// Magic damage: base + intelligence scaling, ignores physical armour
function calcMagicDamage(intelligence, baseDamage) {
  // Void Draught: next spell fizzles
  if (combatFlags.voidDraughtActive) {
    combatFlags.voidDraughtActive = false;
    logLine('<span class="dim">The void draught absorbs the spell. It fizzles.</span>');
    return 0;
  }

  let dmg = baseDamage + Math.floor(intelligence * 1.0);

  if (combatFlags.playerBerserkActive) {
    dmg = Math.floor(dmg * 1.5);
  }

  return dmg;
}

// Enemy damage: base action damage + enemy strength scaling
function calcEnemyDamage(enemy, action) {
  return action.damage + Math.floor(enemy.strength * 0.7);
}

// Applies damage to the enemy, accounting for their armour.
// Physical damage is reduced by armour; magic bypasses it.
// Returns the actual damage dealt.
function applyDamageToEnemy(enemy, damage, tags) {
  let actual = damage;

  // Armour reduces physical damage (not magic, not piercing)
  if (!tags.includes('magic') && !tags.includes('piercing')) {
    actual = Math.max(1, damage - enemy.armour);
  }

  // Ring of Karma — doubles damage dealt
  const karmaRing = gameState.player.equipment.accessory;
  if (karmaRing && karmaRing.name === 'Ring of Karma') {
    actual = actual * 2;
  }

  // Vanish — double damage on the next attack after vanishing
  if (combatFlags.playerVanished) {
    actual = actual * 2;
    combatFlags.playerVanished = false;
    logLine(`<span class="dim">You strike from the shadow.</span>`);
  }

  // Enemy guarding: halves incoming damage
  if (enemy.guarding) {
    actual = Math.max(1, Math.floor(actual * 0.5));
    logLine(`<span class="dim">The ${enemy.name} was guarding — damage reduced.</span>`);
    enemy.guarding = false;
  }

  enemy.hp = Math.max(0, enemy.hp - actual);
  sfx.hit();
  refreshEnemyDisplay(enemy);

  // Blood Ring — heal 3 HP on each physical hit landed
  if (actual > 0 && !tags.includes('magic')) {
    const ring = gameState.player.equipment.accessory;
    if (ring && ring.name === 'Blood Ring') playerHeal(3);
  }

  return actual;
}

// Resolves the player's active defences against incoming damage.
// Returns the damage that gets through (may be 0 if fully blocked).
function resolvePlayerDefence(damage, action) {
  // Mana shield / null ward: absorbs the hit
  if (combatFlags.playerManaShield) {
    // Check if this is a null ward (void mantle equipped)
    const hasVoidMantle = gameState.player.equipment.armour &&
                          gameState.player.equipment.armour.name === 'Void Mantle';
    if (hasVoidMantle) {
      // Null ward converts damage to mana instead of spending it
      const manaGained = Math.floor(damage * 0.4);
      restoreMana(manaGained);
      logLine(`<span class="cyan">Your void barrier absorbs the hit! Gained <span class="cyan">${manaGained} mana</span>.</span>`);
      return 0;
    }
    const manaCost = Math.ceil(damage * 0.6);
    if (gameState.player.mana >= manaCost) {
      spendMana(manaCost);
      logLine(`<span class="cyan">Your mana shield absorbs the hit! (${manaCost} mana spent)</span>`);
      return 0;
    } else {
      logLine(`<span class="red">Your mana shield shatters — not enough mana!</span>`);
    }
  }

  // Dodge: chance to evade based on DEX
  if (combatFlags.playerDodging) {
    const dodgeChance = 0.25 + (getEffectiveDexterity() * 0.04);
    if (Math.random() < dodgeChance) {
      logLine(`<span class="green">You dodge the attack!</span>`);
      return 0;
    } else {
      logLine(`<span class="dim">You couldn't quite dodge in time.</span>`);
    }
  }

  // Block: halves damage
  if (combatFlags.playerBlocking) {
    damage = Math.max(1, Math.floor(damage * 0.5));
    logLine(`<span class="cyan">You block, reducing the damage.</span>`);
  }

  // Ring of Karma — doubles damage received (after all mitigation)
  const acc = gameState.player.equipment.accessory;
  if (acc && acc.name === 'Ring of Karma') {
    damage = damage * 2;
    logLine(`<span class="red">The Ring of Karma returns what it is owed.</span>`);
  }

  return damage;
}

function resetCombatFlags() {
  combatFlags = {
    playerGuaranteedHit:   false,
    playerDodging:         false,
    playerBlocking:        false,
    playerManaShield:      false,
    playerBerserkActive:   false,
    playerBerserkTurns:    0,
    playerVanished:        false,
    playerDamageBuff:      0,
    playerDamageBuffed:    false,
    potionDamageBonus:     0,
    voidDraughtActive:     false,
    enemyAccuracyDebuffed: false,
    enemyDamageDebuffed:   false,
    enemyBuffed:           false,
    enemyAttackedLastTurn: false,
    waitingForPlayer:      true,
  };
}


// ── Building the action button bar ───────────────────────────

// Renders clickable + keyboard-driven action buttons.
// Called at the start of each player turn with fresh actions.
function buildActionButtons(actions) {
  const container = document.getElementById('action-buttons');
  if (!container) return;
  container.innerHTML = '';

  for (const action of actions) {
    const btn        = document.createElement('button');
    btn.className    = 'action-btn';
    btn.dataset.id   = action.id;
    btn.dataset.key  = action.key;

    // Dim the button if the player can't afford it
    const cantAfford =
      (action.staminaCost > 0 && gameState.player.stamina < action.staminaCost) ||
      (action.manaCost    > 0 && gameState.player.mana    < action.manaCost);

    if (cantAfford) btn.classList.add('disabled-cost');

    // Cost string
    const costs = [];
    if (action.staminaCost > 0) costs.push(`<span class="amber">-${action.staminaCost} ST</span>`);
    if (action.manaCost    > 0) costs.push(`<span class="cyan">-${action.manaCost} MN</span>`);
    const costStr = costs.length > 0 ? ` <span class="dim">${costs.join(' ')}</span>` : '';

    btn.innerHTML =
      `<span class="key-tag">${action.key}</span> ${action.name}${costStr}`;

    btn.addEventListener('click', () => routeAction(action.id));

    container.appendChild(btn);
  }
}

// Disables all action buttons while the enemy turn resolves.
function disableActionButtons() {
  const buttons = document.querySelectorAll('.action-btn');
  buttons.forEach(b => b.setAttribute('disabled', true));
}


// ── Explore phase buttons ─────────────────────────────────────

// Always call this after any mid-explore action (rest, inventory, level-up).
// It checks the floor counter and shows the right button set automatically.
function showCorrectExploreButtons() {
  const canAdvance = gameState.combat.combatsOnFloor >= gameState.combat.combatsToAdvance;
  if (canAdvance) {
    showExploreButtons();
  } else {
    showMidFloorButtons();
  }
}

// Shown when the floor is fully cleared — includes the Advance button.
function showExploreButtons() {
  buildActionButtons([
    { id: 'advance',   name: 'Advance',        key: 'A', staminaCost: 0, manaCost: 0, tags: [] },
    { id: 'rest_heal', name: 'Rest (heal)',     key: 'R', staminaCost: 0, manaCost: 0, tags: [] },
    { id: 'inventory', name: 'Inventory',       key: 'I', staminaCost: 0, manaCost: 0, tags: [] },
    { id: 'shop',      name: 'Shop',            key: 'S', staminaCost: 0, manaCost: 0, tags: [] },
  ]);
}

function handleExploreAction(actionId) {
  switch (actionId) {
    case 'advance':
      // Generate fresh shop stock for the new floor
      generateShopStock(gameState.player.bossesDefeated);

      // Reset fight counter and pick a new random requirement for the next floor.
      // Boss floors get combatsToAdvance = 1 (just the boss).
      // Normal floors get 2 or 3 fights at random.
      gameState.combat.combatsOnFloor   = 0;
      advanceFloor();
      gameState.combat.combatsToAdvance = isBossFloor(gameState.player.floor) ? 1
                                        : (Math.random() < 0.5 ? 2 : 3);
      logLine(
        `You descend to <span class="amber">floor ${gameState.player.floor}</span>.` +
        (isBossFloor(gameState.player.floor)
          ? ' <span class="red">A dark presence awaits...</span>'
          : ` <span class="dim">(${gameState.combat.combatsToAdvance} fights until the next descent)</span>`)
      );
      logLine('');
      startCombat();
      break;

    case 'next_fight':
      logLine('');
      startCombat();
      break;

    case 'rest_heal': {
      // Hollow Phylactery blocks natural healing
      const phylactery = [...Object.values(gameState.player.equipment)].find(e => e && e.name === 'Hollow Phylactery');
      if (phylactery) {
        logLine('<span class="red">The Hollow Phylactery will not allow it. Your wounds do not close naturally.</span>');
        showCorrectExploreButtons();
        break;
      }
      if (hasRestedThisFight) {
        logLine('<span class="amber">You are too restless to sleep again so soon.</span>');
        logLine('<span class="dim">You may only rest once between fights.</span>');
        showCorrectExploreButtons();
        break;
      }
      hasRestedThisFight = true;
      const healed = playerHeal(Math.floor(getEffectiveMaxHp() * 0.3));
      restoreMana(Math.floor(getEffectiveMaxMana() * 0.5));
      logLine(`You rest. Recovered <span class="green">${healed} HP</span> and some mana.`);
      logLine('<span class="dim">You feel you cannot rest again until your next fight.</span>');
      showCorrectExploreButtons();
      break;
    }

    case 'choose_sword':
    case 'choose_dagger':
    case 'choose_staff': {
      const weaponMap = {
        choose_sword:  'rusty_sword',
        choose_dagger: 'bone_dagger',
        choose_staff:  'gnarled_staff',
      };
      const weaponId = weaponMap[actionId];
      logLine('');
      for (const l of equipItem(weaponId)) logLine(l);

      logLine('');
      startCombat();
      break;
    }

    case 'shop':
      showShop();
      break;

    case 'inventory':
      currentInventoryPage = 0;  // always open on page 1
      inventorySellMode    = false;
      showInventoryScreen();
      break;

    case 'inv_next':
      currentInventoryPage += 1;
      showInventoryScreen();
      break;

    case 'inv_prev':
      currentInventoryPage = Math.max(0, currentInventoryPage - 1);
      showInventoryScreen();
      break;

    case 'inv_toggle_sell':
      inventorySellMode = !inventorySellMode;
      showInventoryScreen();
      break;

    case 'back':
      showCorrectExploreButtons();
      break;

    default:
      // Handle shop purchases
      if (actionId.startsWith('buy_')) {
        const idx = parseInt(actionId.replace('buy_', ''));
        handleShopBuy(idx);
        return;
      }

      // Handle sell actions from sell mode
      if (actionId.startsWith('sell_')) {
        const slotIndex = parseInt(actionId.replace('sell_', ''));
        const absIndex  = currentInventoryPage * ITEMS_PER_INV_PAGE + slotIndex;
        const item      = gameState.player.inventory[absIndex];
        if (!item) { showInventoryScreen(); return; }

        const price = getSellPrice(item);
        gameState.player.inventory.splice(absIndex, 1);
        addGold(price);
        logLine(`Sold <span class="amber">${item.name}</span> for <span class="amber">${price} gold</span>.`);
        refreshEquipmentDisplay();

        const maxPage = Math.max(0, Math.floor((gameState.player.inventory.length - 1) / ITEMS_PER_INV_PAGE));
        currentInventoryPage = Math.min(currentInventoryPage, maxPage);

        if (gameState.player.inventory.length > 0) {
          showInventoryScreen();
        } else {
          logLine('<span class="dim">Inventory is now empty.</span>');
          inventorySellMode = false;
          showCorrectExploreButtons();
        }
        return;
      }

      // Handle dynamic equip_N actions from the inventory screen.
      // The index is relative to the current page, so we offset by page.
      if (actionId.startsWith('equip_')) {
        const slotIndex = parseInt(actionId.replace('equip_', ''));
        const absIndex  = currentInventoryPage * ITEMS_PER_INV_PAGE + slotIndex;
        const item      = gameState.player.inventory[absIndex];
        if (!item) { showCorrectExploreButtons(); return; }

        const itemId = Object.keys(ITEMS).find(k => ITEMS[k] === item);
        if (!itemId) { showCorrectExploreButtons(); return; }

        logLine('');
        const logs = equipItem(itemId);
        for (const l of logs) logLine(l);
        logLine('');

        if (gameState.player.inventory.length > 0) {
          // Stay on same page, but clamp if we're now past the end
          const maxPage = Math.floor(
            (gameState.player.inventory.length - 1) / ITEMS_PER_INV_PAGE
          );
          currentInventoryPage = Math.min(currentInventoryPage, maxPage);
          showInventoryScreen();
        } else {
          logLine('<span class="dim">Inventory is now empty.</span>');
          showCorrectExploreButtons();
        }
      }
      break;
  }
}


// ── Inventory screen (paginated) ──────────────────────────────

const ITEMS_PER_INV_PAGE = 8;
let   currentInventoryPage = 0;
let   inventorySellMode    = false;

// ── Compare to equipped ──────────────────────────────────────
// Returns an array of HTML strings showing stat diffs for an item
// against whatever is currently equipped in that slot.

function compareToEquipped(item) {
  const equipped = gameState.player.equipment[item.slot];
  const lines    = [];

  // Stat comparison
  const allStats = new Set([
    ...Object.keys(item.statBonus || {}),
    ...Object.keys((equipped && equipped.statBonus) || {}),
  ]);

  const statParts = [];
  for (const stat of allStats) {
    const newVal = (item.statBonus     && item.statBonus[stat])     || 0;
    const oldVal = (equipped && equipped.statBonus && equipped.statBonus[stat]) || 0;
    const diff   = newVal - oldVal;
    if (diff === 0 && oldVal === 0) continue;
    const colour  = diff > 0 ? 'green' : diff < 0 ? 'red' : 'dim';
    const diffStr = diff > 0 ? `(+${diff})` : diff < 0 ? `(${diff})` : `(=)`;
    statParts.push(`<span class="${colour}">${stat}: ${oldVal}→${newVal} ${diffStr}</span>`);
  }
  if (statParts.length > 0) lines.push(statParts.join('  '));

  // Actions gained/lost
  const newActions  = (item.actions     || []).map(a => a.name);
  const oldActions  = (equipped && equipped.actions || []).map(a => a.name);
  const gained = newActions.filter(a => !oldActions.includes(a));
  const lost   = oldActions.filter(a => !newActions.includes(a));
  const actionParts = [];
  if (gained.length) actionParts.push(`<span class="green">+${gained.join(', ')}</span>`);
  if (lost.length)   actionParts.push(`<span class="red">-${lost.join(', ')}</span>`);
  if (actionParts.length) lines.push(actionParts.join('  '));

  // Nothing equipped in slot yet — just show as gains
  if (!equipped && lines.length === 0) {
    const parts = Object.entries(item.statBonus || {})
      .map(([k,v]) => `<span class="green">${k}: +${v}</span>`);
    if (parts.length) lines.push(parts.join('  '));
    if (newActions.length) lines.push(`<span class="green">+${newActions.join(', ')}</span>`);
  }

  return lines;
}


function showInventoryScreen() {
  logLine('');

  const inv        = gameState.player.inventory;
  const total      = inv.length;
  const maxPage    = Math.max(0, Math.floor((total - 1) / ITEMS_PER_INV_PAGE));
  const page       = Math.min(currentInventoryPage, maxPage);
  const start      = page * ITEMS_PER_INV_PAGE;
  const pageItems  = inv.slice(start, start + ITEMS_PER_INV_PAGE);
  const totalPages = maxPage + 1;
  const selling    = inventorySellMode;

  const modeLabel = selling
    ? '<span class="red"> [SELL MODE]</span>'
    : '<span class="dim"> [EQUIP MODE]</span>';

  logLine(
    `<span class="dim">── Inventory` +
    (totalPages > 1 ? ` (page ${page + 1}/${totalPages})` : '') +
    `</span>${modeLabel}` +
    `<span class="dim"> ─────────────────────────</span>`
  );

  if (total === 0) {
    logLine('<span class="dim">Your inventory is empty.</span>');
    logLine('');
    inventorySellMode = false;
    showCorrectExploreButtons();
    return;
  }

  // List items with context for the current mode
  pageItems.forEach((item, i) => {
    const colour  = { common: '', uncommon: 'cyan', rare: 'amber', cursed: 'red' }[item.rarity] || '';
    const bonuses = item.statBonus
      ? Object.entries(item.statBonus)
          .map(([k, v]) => `${v > 0 ? '+' : ''}${v} ${k}`)
          .join(', ')
      : '';
    const actions = item.actions && item.actions.length > 0
      ? item.actions.map(a => a.name).join(', ')
      : null;

    const suffix = selling
      ? `  <span class="amber">${getSellPrice(item)}g</span>`
      : '';

    logLine(
      `  <span class="dim">${i + 1}.</span> <span class="${colour}">${item.name}</span>` +
      `  <span class="dim">[${item.slot}]</span>${suffix}`
    );

    // Compare to equipped — show in equip mode only
    if (!selling) {
      const compareLines = compareToEquipped(item);
      for (const cl of compareLines) {
        logLine(`     ${cl}`);
      }
    } else {
      // Sell mode: show stat summary instead
      if (bonuses) logLine(`     <span class="dim">${bonuses}</span>`);
    }
  });

  logLine('');

  if (!selling) {
    const eq       = gameState.player.equipment;
    const equipped = Object.entries(eq)
      .filter(([, item]) => item !== null)
      .map(([slot, item]) => `${slot}: <span class="amber">${item.name}</span>`)
      .join('   ');
    if (equipped) {
      logLine(`<span class="dim">Equipped — ${equipped}</span>`);
      logLine('');
    }
  }

  // Item buttons (equip or sell depending on mode)
  const buttons = pageItems.map((item, i) => ({
    id:          selling ? `sell_${i}` : `equip_${i}`,
    name:        selling ? `${item.name} (${getSellPrice(item)}g)` : item.name,
    key:         String(i + 1),
    staminaCost: 0, manaCost: 0, tags: [],
  }));

  // Sell mode toggle (Z — same key as Prev page, but only shown when not on page 2+)
  if (page === 0) {
    buttons.push({
      id:   'inv_toggle_sell',
      name: selling ? '← Equip Mode' : '⟷ Sell Mode',
      key:  'Z',
      staminaCost: 0, manaCost: 0, tags: [],
    });
  } else {
    buttons.push({ id:'inv_prev', name:'← Prev', key:'Z', staminaCost:0, manaCost:0, tags:[] });
  }

  if (page < maxPage) {
    buttons.push({ id:'inv_next', name:'Next →', key:'C', staminaCost:0, manaCost:0, tags:[] });
  }

  buttons.push({ id:'back', name:'Back', key:'X', staminaCost:0, manaCost:0, tags:[] });

  buildActionButtons(buttons);
}


// Returns the gold value when selling an item.
function getSellPrice(item) {
  // If the item was bought from the shop it has a price — sell for 40%
  if (item.price) return Math.max(1, Math.floor(item.price * 0.4));
  // Otherwise base it on rarity
  const byRarity = { common: 5, uncommon: 15, rare: 30, cursed: 30 };
  return byRarity[item.rarity] || 5;
}


// ── Milestone boss intros and lore ───────────────────────────

// Lore data keyed by boss name
const MILESTONE_LORE = {
  'Aldarvek, the Warden': {
    intro: [
      '<span class="dimmer">════════════════════════════════════════════</span>',
      '',
      '<span class="dim">The air changes on the 15th floor.</span>',
      '<span class="dim">Not colder. Not darker. Just wrong.</span>',
      '',
      '<span class="dim">Something has been watching you since floor one.</span>',
      '',
      '<span class="red">ALDARVEK, THE WARDEN stirs.</span>',
      '',
      '<span class="dimmer">════════════════════════════════════════════</span>',
      '',
    ],
    dying: [
      '',
      '<span class="dimmer">────────────────────────────────────────────</span>',
      '',
      '<span class="dim">Something shifts as the Warden falls.</span>',
      '<span class="dim">Not silence. The dungeon breathes out, as if relieved.</span>',
      '',
      '<span class="dim">A voice, without a mouth to speak it:</span>',
      '',
      '<span class="amber">"You were not supposed to get this far.</span>',
      '<span class="amber">None of them were. That was the point.</span>',
      '<span class="amber">Below this floor is not a dungeon anymore.</span>',
      '<span class="amber">It is a lock. And you have just become the key."</span>',
      '',
      '<span class="dim">The words dissolve. The way down opens.</span>',
      '',
      '<span class="dimmer">────────────────────────────────────────────</span>',
    ],
  },
};

// Prints the milestone intro line by line with delays, then starts the fight
function showMilestoneIntro(enemy) {
  sfx.boss();
  const lore   = MILESTONE_LORE[enemy.name];
  const lines  = lore ? lore.intro : [
    '',
    `<span class="red">${enemy.name.toUpperCase()} awaits.</span>`,
    '',
  ];

  disableActionButtons();

  let i = 0;
  function printNext() {
    if (i < lines.length) {
      logLine(lines[i]);
      i++;
      setTimeout(printNext, i < 3 ? 400 : 300);
    } else {
      // Done — show enemy stats and start combat
      setTimeout(() => {
        logLine(`<span class="dim">${enemy.description}</span>`);
        logLine('');
        logLine(`<span class="dim">&#8618; It looks like it's planning to <span class="white">${enemy.nextAction.name}</span>.</span>`);
        logLine('');
        buildActionButtons(getAvailableActions());
      }, 400);
    }
  }
  printNext();
}

// Prints dying words lore after a milestone boss is defeated — line by line with delays
function showMilestoneLore(enemy) {
  const lore = MILESTONE_LORE[enemy.name];
  if (!lore) return;

  // Disable buttons while lore prints
  disableActionButtons();

  let i = 0;
  function printNext() {
    if (i < lore.dying.length) {
      logLine(lore.dying[i]);
      i++;
      setTimeout(printNext, 350);
    } else {
      // Re-enable explore buttons once lore finishes — must set phase to exploring first
      setTimeout(() => {
        gameState.phase = 'exploring';
        if (!tryTriggerEvent(true)) showCorrectExploreButtons();
      }, 500);
    }
  }
  printNext();
}


// ── Mid-floor buttons (more fights needed before advancing) ─────

// Shown after a win when the player hasn't yet cleared the floor.
// No Advance button — they must fight again first.
function showMidFloorButtons() {
  buildActionButtons([
    { id: 'next_fight', name: 'Next Fight', key: 'A', staminaCost: 0, manaCost: 0, tags: [] },
    { id: 'rest_heal',  name: 'Rest (heal)', key: 'R', staminaCost: 0, manaCost: 0, tags: [] },
    { id: 'inventory',  name: 'Inventory',   key: 'I', staminaCost: 0, manaCost: 0, tags: [] },
  ]);
}


// ── Level-up phase ────────────────────────────────────────────

function showLevelUpButtons() {
  logLine('');
  sfx.levelUp();

  const p           = gameState.player;
  const isMilestone = p.level % 5 === 0;
  const pointsLeft  = p.attributePoints;

  if (isMilestone && pointsLeft === 2) {
    logLine(`<span class="amber">★ Milestone Level ${p.level}! Two points to spend.</span>`);
  } else if (isMilestone && pointsLeft === 1) {
    logLine(`<span class="amber">★ Milestone Level ${p.level} — 1 point remaining.</span>`);
  } else {
    logLine(`<span class="amber">Level up! You are now level ${p.level}.</span>`);
  }

  logLine(`<span class="dim">Choose a stat to increase: <span class="white">${pointsLeft} point${pointsLeft !== 1 ? 's' : ''} remaining</span></span>`);
  logLine('<span class="dimmer">STR → +8 max HP   DEX → +3 max Stamina   INT → +4 max Mana</span>');
  buildActionButtons([
    { id: 'levelup_str', name: 'Strength +1',     key: 'Q', staminaCost: 0, manaCost: 0, tags: [] },
    { id: 'levelup_dex', name: 'Dexterity +1',    key: 'W', staminaCost: 0, manaCost: 0, tags: [] },
    { id: 'levelup_int', name: 'Intelligence +1', key: 'E', staminaCost: 0, manaCost: 0, tags: [] },
  ]);
}

function handleLevelUpAction(actionId) {
  const map = { levelup_str: 'strength', levelup_dex: 'dexterity', levelup_int: 'intelligence' };
  const stat = map[actionId];
  if (!stat) return;

  spendAttributePoint(stat);

  const bonusDesc = stat === 'strength'     ? '+8 max HP'
                  : stat === 'dexterity'    ? '+3 max Stamina'
                  :                           '+4 max Mana (+2 bonus)';
  logLine(`<span class="green">${stat.charAt(0).toUpperCase() + stat.slice(1)} +1.</span> <span class="dim">${bonusDesc}</span>`);

  // If milestone gave 2 points, stay in levelup phase for the second spend
  if (gameState.player.attributePoints > 0) {
    gameState.phase = 'levelup';
    showLevelUpButtons();
    return;
  }

  gameState.phase = 'exploring';
  refreshEnemyDisplay(null);
  logLine('');
  showCorrectExploreButtons();
}


// ── Death screen ─────────────────────────────────────────────

function showDeathScreen(savedEntry) {
  const p = gameState.player;

  // Death title based on milestone floors
  let title;
  if (p.floor < 15)       title = 'Barely a Scratch on the Stone';
  else if (p.floor < 30)  title = 'Swallowed by the Dark';
  else if (p.floor < 45)  title = 'Lost to the Depths';
  else if (p.floor < 60)  title = 'A Worthy Descent';
  else                    title = 'A Legend, Forgotten';

  const playerName = gameState.playerName || 'Adventurer';

  // Best equipment carried
  const eq = p.equipment;
  const gearLines = Object.entries(eq)
    .filter(([, item]) => item !== null)
    .map(([slot, item]) => {
      const colour = { common:'', uncommon:'cyan', rare:'amber', cursed:'red' }[item.rarity] || '';
      return `  <span class="dim">${slot}:</span>  <span class="${colour}">${item.name}</span>`;
    });

  // Boss kill order — listed in the order they are encountered by floor.
  // When adding a new boss, add its name here in floor order.
  // Floor:                3                6              9          12              15                 18
  const allBossesOrdered = [
    'Goblin Warchief', 'Stone Golem', 'The Lich', 'Dragon Knight', 'Aldarvek, the Warden', 'The Hollow King', 'The First Hunger',
  ];

  const bossLines = p.bossesDefeated > 0
    ? allBossesOrdered.slice(0, p.bossesDefeated)
        .map(n => `  <span class="dim">✓</span> <span class="red">${n}</span>`)
    : null;

  logLine('');
  logLine('<span class="dimmer">════════════════════════════════════════════</span>');
  logLine(`<span class="red">             YOU HAVE DIED</span>`);
  logLine('<span class="dimmer">════════════════════════════════════════════</span>');
  logLine('');
  logLine(`<span class="amber">  ${escapeTerminalText(playerName)} — ${title}</span>`);
  logLine('');
  logLine('<span class="dim">── Run Summary ──────────────────────────────</span>');
  logLine('');
  logLine(`  <span class="dim">Floor reached</span>    <span class="white">${p.floor}</span>`);
  logLine(`  <span class="dim">Enemies slain</span>    <span class="white">${p.kills}</span>`);
  logLine(`  <span class="dim">Bosses defeated</span>  <span class="white">${p.bossesDefeated}</span>`);
  logLine(`  <span class="dim">Gold collected</span>   <span class="amber">${p.gold}g</span>`);
  logLine(`  <span class="dim">Level reached</span>    <span class="white">${p.level}</span>`);
  logLine('');

  if (gearLines.length > 0) {
    logLine('<span class="dim">── Equipment Carried ────────────────────────</span>');
    logLine('');
    for (const l of gearLines) logLine(l);
    logLine('');
  }

  if (bossLines) {
    logLine('<span class="dim">── Bosses Slain ─────────────────────────────</span>');
    logLine('');
    for (const l of bossLines) logLine(l);
    logLine('');
  }

  logLine('<span class="dimmer">════════════════════════════════════════════</span>');
  logLine('');

  // Show leaderboard context
  if (savedEntry && savedEntry.debugUsed) {
    logLine('<span class="amber">⚠ Debug mode was active — this run is marked and excluded from rankings.</span>');
  } else if (savedEntry) {
    const rank    = getRunRank(savedEntry);
    const best    = getBestFloor();
    const isNewBest = best === savedEntry.floor && rank === 1;
    if (isNewBest && rank === 1) {
      logLine('<span class="amber">★ New personal best! Run saved to leaderboard.</span>');
    } else if (rank) {
      logLine(`<span class="dim">Run saved. Leaderboard rank: <span class="white">#${rank}</span>  Personal best: floor <span class="white">${best}</span></span>`);
    } else {
      logLine('<span class="dim">Run saved to leaderboard.</span>');
    }
  }
  logLine('');

  buildActionButtons([
    { id: 'restart',     name: 'Play Again',   key: 'Enter', staminaCost: 0, manaCost: 0, tags: [] },
    { id: 'leaderboard', name: 'Leaderboard',  key: 'L',     staminaCost: 0, manaCost: 0, tags: [] },
    { id: 'copy_run',    name: 'Copy Run',      key: 'C',     staminaCost: 0, manaCost: 0, tags: [] },
  ]);
}


// ── Terminal output helpers ───────────────────────────────────

function escapeTerminalText(value) {
  return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
}

function logLine(html = '') {
  const output = document.getElementById('terminal-output');
  if (!output) return;

  const line       = document.createElement('div');
  line.className   = 'output-line new';
  line.innerHTML   = html;
  output.appendChild(line);
  scrollTerminal();
}

function logSeparator() {
  logLine('<span class="dimmer">────────────────────────────────────────────</span>');
}

function scrollTerminal() {
  const output = document.getElementById('terminal-output');
  if (output) output.scrollTop = output.scrollHeight;
}