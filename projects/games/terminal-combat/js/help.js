// ─────────────────────────────────────────────────────────────
//  help.js
//  Help panel with two collapsible sections:
//  1. Current Equipment — what you're wearing right now
//  2. Action Reference — every action in the game
//  Toggle with the ? key.
// ─────────────────────────────────────────────────────────────

let helpOpen = false;

function toggleHelp() {
  helpOpen = !helpOpen;
  const panel = document.getElementById('help-panel');
  panel.classList.toggle('hidden', !helpOpen);
  if (helpOpen) buildHelpPanel();
}

function toggleHelpSection(id) {
  const body    = document.getElementById(id);
  const chevron = document.getElementById('hchevron-' + id);
  if (!body) return;
  const collapsed = body.classList.toggle('collapsed');
  if (chevron) chevron.textContent = collapsed ? '▸' : '▾';
}


// ── Section 1: Current Equipment ─────────────────────────────

function buildEquipmentSection() {
  const container = document.getElementById('help-equip-content');
  if (!container) return;
  container.innerHTML = '';

  const eq = gameState.player.equipment;
  const slots = ['weapon', 'armour', 'accessory'];
  let anyEquipped = false;

  for (const slot of slots) {
    const item = eq[slot];
    if (!item) continue;
    anyEquipped = true;

    const rarityColour = { common: '', uncommon: 'cyan', rare: 'amber', cursed: 'red' }[item.rarity] || 'white';

    const heading = document.createElement('div');
    heading.className = 'help-category';
    heading.innerHTML = `<span class="dim">${slot.toUpperCase()}</span>  <span class="${rarityColour}">${item.name}</span>`;
    container.appendChild(heading);

    // Stat bonuses
    if (item.statBonus && Object.keys(item.statBonus).length > 0) {
      const bonusDiv = document.createElement('div');
      bonusDiv.className = 'help-desc';
      const bonuses = Object.entries(item.statBonus)
        .map(([k, v]) => {
          const colour = v > 0 ? 'green' : 'red';
          return `<span class="${colour}">${v > 0 ? '+' : ''}${v} ${k}</span>`;
        })
        .join('  ');
      bonusDiv.innerHTML = bonuses;
      container.appendChild(bonusDiv);
    }

    // Description
    if (item.description) {
      const descDiv = document.createElement('div');
      descDiv.className = 'help-source';
      descDiv.textContent = item.description;
      container.appendChild(descDiv);
    }

    // Actions
    if (item.actions && item.actions.length > 0) {
      for (const action of item.actions) {
        const costs = [];
        if (action.staminaCost > 0) costs.push(`${action.staminaCost} Stamina`);
        if (action.manaCost    > 0) costs.push(`${action.manaCost} Mana`);
        const costStr = costs.length > 0 ? costs.join(', ') : 'Free';

        const actionDiv = document.createElement('div');
        actionDiv.className = 'help-entry';
        actionDiv.innerHTML =
          `<div class="help-entry-header">` +
            `<span class="help-name">${action.name}</span>` +
            `<span class="help-cost">${costStr}</span>` +
          `</div>` +
          `<div class="help-desc">${action.description}</div>`;
        container.appendChild(actionDiv);
      }
    }

    // Cursed warning
    if (item.cursed) {
      const curseDiv = document.createElement('div');
      curseDiv.className = 'help-desc';
      curseDiv.innerHTML = '<span class="red">Cursed item — check description carefully.</span>';
      container.appendChild(curseDiv);
    }
  }

  if (!anyEquipped) {
    const empty = document.createElement('div');
    empty.className = 'help-desc';
    empty.textContent = 'Nothing equipped.';
    container.appendChild(empty);
  }
}


// ── Section 2: Action Reference ───────────────────────────────

const HELP_ACTIONS = {

  'Universal': [
    { name:'Rest', cost:'Free', description:'Catch your breath. Restores stamina each turn.', source:'Always' },
  ],

  'Swords & Axes': [
    { name:'Slash',       cost:'2 Stamina', description:'A reliable sword or axe strike. Good all-purpose damage.',                                  source:'Rusty Sword, Iron Sword, War Axe, Enchanted Sword, Revenant Blade, Soulreaper' },
    { name:'Heavy Blow',  cost:'5 Stamina', description:'A slow, powerful strike. Deals high damage with a chance to stun.',                          source:'Rusty Sword' },
    { name:'Riposte',     cost:'3 Stamina', description:'Counter an incoming blow. Full damage only if the enemy attacked last turn.',                source:'Iron Sword, Enchanted Sword' },
    { name:'Whirlwind',   cost:'7 Stamina', description:'Spin with the axe. High damage, chance to stun.',                                            source:'War Axe' },
    { name:'Devastate',    cost:'6 Stamina', description:'A crushing blow that always has a chance to stun the enemy.',                              source:'Thousand-Tonne Hammer' },
    { name:'Reap',          cost:'5 Stamina',         description:'A heavy strike that heals you for 30% of damage dealt. Scales with Strength.',     source:'Soulreaper' },
    { name:'Void Slash',    cost:'3 Stamina, 2 Mana', description:'Scales with Intelligence but deals physical damage. Bypasses magic resistance.',        source:'Void Edge' },
    { name:'Void Surge',    cost:'2 Stamina, 5 Mana', description:'A hybrid burst scaling with both INT and STR. Deals magic damage.',                     source:'Void Edge' },
  ],

  'Daggers': [
    { name:'Quick Stab',    cost:'2 Stamina',       description:'A rapid thrust that hits twice at lower damage each.',                               source:'Bone Dagger, Iron Dagger, Shadow Dagger, Silver Dagger, Venom Fang' },
    { name:'Feint',         cost:'3 Stamina',       description:'Fake out the enemy, reducing their chance to hit next turn.',                        source:'Bone Dagger, Iron Dagger, Shadow Dagger, Silver Dagger, Venom Fang' },
    { name:'Shadow Step',   cost:'2 Stamina, 3 Mana', description:'Vanish and reappear behind the enemy. Your next attack cannot miss.',             source:'Shadow Dagger' },
    { name:'Silver Strike',    cost:'3 Stamina', description:'A precise silver strike dealing bonus damage against magical enemies.',             source:'Silver Dagger' },
    { name:'Venomous Strike',  cost:'4 Stamina', description:'A precise strike applying strong poison — 4 damage per turn for 4 turns.',              source:'Venom Fang' },
  ],

  'Staves & Wands': [
    { name:'Arcane Bolt',  cost:'3 Mana',    description:'A bolt of raw magical energy. Scales with Intelligence. Ignores physical armour.',          source:'Gnarled Staff, Iron-banded Staff, Ember Staff, Frost Wand, Cursed Tome, Void Catalyst' },
    { name:'Mana Drain',   cost:'1 Stamina', description:'Siphon energy from the enemy. Deals magic damage and restores your mana.',                  source:'Gnarled Staff, Iron-banded Staff, Ember Staff, Cursed Tome, Void Catalyst' },
    { name:'Fireball',     cost:'6 Mana',    description:'A burning projectile. High damage and applies Burning (DoT) for 2 turns.',                  source:'Ember Staff' },
    { name:'Frost Bolt',   cost:'5 Mana',    description:'A shard of ice that deals magic damage and weakens the enemy\'s next attack.',              source:'Frost Wand' },
    { name:'Ice Lance',    cost:'8 Mana',    description:'A piercing lance of pure ice. High magic damage that fully ignores armour.',                source:'Frost Wand' },
    { name:'Tome Blast',   cost:'7 Mana',    description:'Release stored knowledge as force. High magic damage.',                                     source:'Cursed Tome' },
    { name:'Overload',     cost:'Free',       description:'Dump all remaining mana into one massive magic blast. Damage = mana spent × 1.5. Sets mana to 0.', source:'Void Catalyst' },
  ],

  'Armour Abilities': [
    { name:'Dodge',        cost:'2–3 Stamina', description:'Attempt to evade the next attack entirely. Success scales with Dexterity.',               source:'Leather Vest (D), Swift Boots (W)' },
    { name:'Block',        cost:'2 Stamina',   description:'Raise your guard. Incoming damage is halved this turn.',                                   source:'Chain Shirt, Plate Armour, Scale Mail, Tempered Shield, Corrupted Plate' },
    { name:'Mana Shield',  cost:'4 Mana',      description:'Convert mana into a magical barrier that fully absorbs the next hit.',                    source:'Mage Robes' },
    { name:'Null Ward',    cost:'10 Stamina',  description:'Raise a void barrier. Absorbs the next hit and converts damage taken to mana.',           source:'Void Mantle' },
    { name:'Fortify',      cost:'1 Stamina',   description:'Block incoming damage and restore stamina at the same time.',                             source:'Deepstone Armour' },
    { name:'Shield Slam',  cost:'2-4 Stamina', description:'Drive your shield forward. Deals damage, chance to stun. Cost varies by armour.',          source:'Plate Armour (2 stamina), Corrupted Plate (4 stamina)' },
    { name:'Taunt',        cost:'1 Stamina',   description:'Provoke the enemy into a reckless assault, reducing their damage next turn.',             source:'Plate Armour' },
  ],

  'Accessories': [
    { name:'Apply Salve',    cost:'6 Stamina',         description:'Apply healing salve to recover HP mid-combat.',                                   source:'Healing Salve' },
    { name:'Berserk',        cost:'4 Stamina',         description:'Enter a rage. +50% damage for 2 turns but you cannot defend.',                    source:"Berserker's Ring" },
    { name:'Meditate',       cost:'Free',               description:'Focus your mind to recover a significant amount of mana.',                        source:"Focus Crystal, Mana Stone, Invoker's Pendant, Archmage Talisman" },
    { name:'Drain Strike',   cost:'6 Stamina',         description:'Strike and drain life. Heals you for half the damage dealt.',                     source:'Vampiric Fang' },
    { name:'Brutalize',      cost:'5 Stamina',         description:'A savage strike that completely ignores enemy armour. Scales with Strength.',      source:"Berserker's Gauntlets" },
    { name:'Soul Burst',     cost:'6 Mana',            description:'Release soul energy. Up to double damage the lower the enemy HP.',                source:'Soul Shard' },
    { name:'Unravel',        cost:'2 Stamina, 3 Mana', description:'Remove a DoT status effect and deal its remaining damage to the enemy instead.', source:'Hollow Crown' },
    { name:'Phantom Strike', cost:'4 Stamina',         description:'A draining blow healing 40% of damage dealt. Scales with highest of STR or DEX.',source:'Revenant Blade' },
  ],

  'Potions (press 9 in combat)': [
    { name:'Health Potion',       cost:'Your turn', description:'Restore 30 HP instantly.',                                                           source:'Shop' },
    { name:'Large Health Potion', cost:'Your turn', description:'Restore 65 HP instantly.',                                                           source:'Shop (Tier 1+)' },
    { name:'Grand Health Potion', cost:'Your turn', description:'Restore 120 HP instantly.',                                                          source:'Shop (Tier 3+)' },
    { name:'Mana Potion',         cost:'Your turn', description:'Restore 25 mana instantly.',                                                         source:'Shop' },
    { name:'Stamina Tonic',       cost:'Your turn', description:'Restore 20 stamina instantly.',                                                      source:'Shop' },
    { name:'Antidote',            cost:'Your turn', description:'Immediately cleanse all damage-over-time effects.',                                  source:'Shop (Tier 1+)' },
    { name:'Elixir of Might',     cost:'Your turn', description:'Your next physical attack deals +80% damage.',                                       source:'Shop (Tier 1+)' },
    { name:'Barrier Flask',       cost:'Your turn', description:'Creates a one-use barrier that fully absorbs your next hit.',                        source:'Shop (Tier 2+)' },
    { name:'Rejuvenation Potion', cost:'Your turn', description:'Regenerate 20 HP at the start of each of your next 3 turns.',                       source:'Shop (Tier 2+)' },
  ],

  'Offensive Consumables (shop)': [
    { name:'Flask of Fire',  cost:'Your turn', description:'Deals fire magic damage scaling with floor depth and applies Burning for 2 turns.',        source:'Shop (Tier 1+), Dead Adventurer' },
    { name:'Smoke Bomb',     cost:'Your turn', description:'Blinds the enemy for 2 turns, reducing their accuracy.',                                   source:'Shop (Tier 1+), Dead Adventurer' },
    { name:'Vial of Acid',   cost:'Your turn', description:'Reduces enemy armour by 4 for 3 turns. Synergises with physical builds.',                  source:'Shop (Tier 2+), Dead Adventurer' },
    { name:'Thunderstone',   cost:'Your turn', description:'Deals magic damage and has a 30% chance to stun for 1 turn.',                              source:'Shop (Tier 2+), Dead Adventurer' },
    { name:'Soul Grenade',   cost:'Your turn', description:'Deals magic damage scaling with enemy missing HP. Up to double at near death.',            source:'Shop (Tier 3+), Dead Adventurer' },
  ],

  'Alchemist Potions (from events)': [
    { name:"Berserker's Brew", cost:'Your turn', description:'+100% physical damage for 3 turns. Cannot use defensive actions for those turns.',      source:'Cressida the Alchemist' },
    { name:'Bloodmend',        cost:'Your turn', description:'Restore 80 HP instantly. Take 15 damage per turn for 3 turns after.',                   source:'Cressida the Alchemist' },
    { name:'Iron Tincture',    cost:'Your turn', description:'+5 armour for 3 turns. -3 STR, DEX and INT for those turns.',                           source:'Cressida the Alchemist' },
    { name:'Void Draught',     cost:'Your turn', description:'Restore 40 mana. Your next spell deals 0 damage.',                                      source:'Cressida the Alchemist' },
    { name:'Cursed Vial',      cost:'Your turn', description:'Deals damage equal to your missing HP (max HP minus current HP). Scales with your gear.',  source:'Cressida the Alchemist' },
  ],

  'Status Effects': [
    { name:'Bleeding / Poisoned / Burning / Cursed', cost:'', description:'Damage over time — lose HP each turn until it expires. Stacks with other effects.', source:'Enemy attacks, Flask of Fire, Shrine' },
    { name:'Stunned / Bound', cost:'', description:'30% chance to skip a turn. Stunned can affect enemies, Bound is applied by Aldarvek.',  source:'Heavy Blow, Whirlwind, Devastate, enemy abilities' },
    { name:'Weakened',        cost:'', description:'Reduces damage output of the afflicted party.',                                           source:'Enemy attacks' },
    { name:'Blinded',         cost:'', description:"Reduces accuracy. Applied by Feint and Smoke Bomb among others.",                        source:'Feint, Smoke Bomb, enemy attacks' },
    { name:'Sapped',          cost:'', description:'Reduces your stamina regeneration per turn.',                                             source:'The Hollow King' },
    { name:'Mana Drain',      cost:'', description:'Drains mana each turn for its duration.',                                                 source:'Voidtouched Mage, Aldarvek' },
    { name:'Bloodburn',       cost:'', description:'Lose 15 HP per turn. Side effect of Bloodmend.',                                          source:'Bloodmend' },
    { name:'Iron Tincture',   cost:'', description:'+5 armour, -3 to all stats for 3 turns.',                                                 source:'Iron Tincture potion' },
    { name:'Regenerating',    cost:'', description:'Recover HP at the start of your turn.',                                                   source:'Rejuvenation Potion' },
  ],

};

function buildActionReference() {
  const container = document.getElementById('help-actions-content');
  if (!container) return;
  container.innerHTML = '';

  let catIndex = 0;
  for (const [category, entries] of Object.entries(HELP_ACTIONS)) {
    const catId = `help-cat-${catIndex++}`;

    // Collapsible category header
    const heading = document.createElement('div');
    heading.className = 'help-cat-header';
    heading.innerHTML =
      `<span>${category}</span>` +
      `<span class="debug-chevron" id="hcat-chevron-${catId}">▾</span>`;
    heading.onclick = () => {
      const body = document.getElementById(catId);
      const chev = document.getElementById(`hcat-chevron-${catId}`);
      const collapsed = body.classList.toggle('collapsed');
      chev.textContent = collapsed ? '▸' : '▾';
    };
    container.appendChild(heading);

    // Category body
    const body = document.createElement('div');
    body.id = catId;
    body.className = 'help-cat-body';

    for (const entry of entries) {
      const isStatus = category === 'Status Effects';
      const row = document.createElement('div');
      row.className = 'help-entry';
      row.innerHTML =
        `<div class="help-entry-header">` +
          `<span class="help-name">${entry.name}</span>` +
          (!isStatus && entry.cost ? `<span class="help-cost">${entry.cost}</span>` : '') +
        `</div>` +
        `<div class="help-desc">${entry.description}</div>` +
        (entry.source ? `<div class="help-source">From: ${entry.source}</div>` : '');
      body.appendChild(row);
    }

    container.appendChild(body);
  }
}


// ── Build full panel ──────────────────────────────────────────

function buildHelpPanel() {
  buildEquipmentSection();
  buildActionReference();
}

document.addEventListener('DOMContentLoaded', buildHelpPanel);