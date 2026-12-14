// ─────────────────────────────────────────────────────────────
//  enemies.js  (expanded)
//  FLOOR LAYOUT:
//    Floors 1–2:  Tier 1   Floors 3,6,9,12: BOSSES
//    Floors 4–5:  Tier 2   Floors 7–8:  Tier 3
//    Floors 10–11: Tier 4  Floor 13+:   Tier 5
// ─────────────────────────────────────────────────────────────

const ENEMY_ACTIONS = {
  basic_strike:    { id:'basic_strike',    name:'strike',          description:'strikes at you',                                damage:6,  effect:null, tags:['physical'] },
  heavy_blow:      { id:'heavy_blow',      name:'heavy blow',      description:'winds up and delivers a crushing blow',         damage:12, effect:null, tags:['physical','heavy'] },
  quick_swipe:     { id:'quick_swipe',     name:'quick swipe',     description:'swipes at you too fast to track',               damage:4,  effect:null, tags:['physical','quick'] },
  double_swipe:    { id:'double_swipe',    name:'double swipe',    description:'slashes twice in rapid succession',             damage:4,  effect:null, tags:['physical','quick','double'] },
  guard:           { id:'guard',           name:'guard',           description:'raises its defences',                           damage:0,  effect:null, tags:['defend'] },
  claw_rake:       { id:'claw_rake',       name:'claw rake',       description:'rakes its claws across you',                    damage:5,  effect:{name:'Bleeding',  type:'dot',  duration:2, value:3, colour:'red'},   tags:['physical','dot'] },
  venomous_bite:   { id:'venomous_bite',   name:'venomous bite',   description:'sinks its fangs into you',                      damage:4,  effect:{name:'Poisoned',  type:'dot',  duration:3, value:2, colour:'green'}, tags:['physical','dot'] },
  arcane_bolt:     { id:'arcane_bolt',     name:'arcane bolt',     description:'launches a bolt of raw magic',                  damage:8,  effect:null, tags:['magic'] },
  drain_life:      { id:'drain_life',      name:'life drain',      description:'channels necrotic energy, draining your life',  damage:7,  effect:null, tags:['magic','drain'] },
  warcry:          { id:'warcry',          name:'warcry',          description:'lets out a savage warcry, bolstering itself',   damage:0,  effect:null, tags:['buff'] },
  charge:          { id:'charge',          name:'charge',          description:'charges forward with reckless force',           damage:14, effect:null, tags:['physical','heavy','charge'] },
  shield_bash:     { id:'shield_bash',     name:'shield bash',     description:'slams its shield into you',                     damage:7,  effect:{name:'Dazed',     type:'stun', duration:1, value:0, colour:'amber'}, tags:['physical','heavy'] },
  vampiric_strike: { id:'vampiric_strike', name:'vampiric strike', description:'drives its fangs in and drinks deep',           damage:9,  effect:null, tags:['physical','drain'] },
  necrotic_burst:  { id:'necrotic_burst',  name:'necrotic burst',  description:'releases a pulse of death-energy',              damage:14, effect:{name:'Weakened',  type:'debuff',duration:2, value:0, colour:'amber'}, tags:['magic'] },
  summon_bats:     { id:'summon_bats',     name:'summon bats',     description:'calls a swarm of bats to blind you',            damage:2,  effect:{name:'Blinded',   type:'debuff',duration:2, value:0, colour:'amber'}, tags:['magic','debuff'] },
  infernal_slash:  { id:'infernal_slash',  name:'infernal slash',  description:'carves through you with a blade wreathed in hellfire', damage:10, effect:{name:'Burning', type:'dot', duration:2, value:4, colour:'red'}, tags:['physical','fire','dot'] },

  ancient_drain:   { id:'ancient_drain',  name:'ancient drain', description:'channels the dungeon itself to sap your magical reserves', damage:6, effect:{name:'Drained', type:'mana_drain_burst', duration:0, value:18, colour:'cyan'}, tags:['magic','debuff'] },
  ancient_grip:    { id:'ancient_grip',   name:'ancient grip',   description:'seizes you in a grip older than stone',                 damage:8,  effect:{name:'Bound',      type:'stun',   duration:1, value:0, colour:'amber'}, tags:['physical','heavy'] },
  void_pulse:      { id:'void_pulse',      name:'void pulse',      description:'releases a pulse that tears at your magical reserves',    damage:7,  effect:{name:'Mana Drain', type:'debuff', duration:2, value:3, colour:'cyan'},  tags:['magic','debuff'] },
  shield_slam:     { id:'shield_slam',     name:'shield slam',     description:'drives its shield into you with crushing force',          damage:9,  effect:{name:'Stunned',    type:'stun',   duration:1, value:0, colour:'amber'}, tags:['physical','heavy'] },
  erratic_strike:  { id:'erratic_strike',  name:'erratic strike',  description:'lashes out with no discernible pattern',                  damage:11, effect:null, tags:['physical'] },
  do_nothing:      { id:'do_nothing',      name:'stillness',       description:'stands motionless. Watching.',                            damage:0,  effect:null, tags:['defend'] },
  empty_decree:    { id:'empty_decree',    name:'empty decree',    description:'raises a hand. The air thickens. Your stamina falters.',  damage:0,  effect:{name:'Sapped',     type:'debuff', duration:2, value:0, colour:'amber'}, tags:['debuff'] },
  devour:          { id:'devour',           name:'devour',           description:'consumes a piece of you. Permanently.',                       damage:10, effect:{name:'Devoured',   type:'devour', duration:0, value:5,  colour:'red'},   tags:['physical','heavy'] },
};

const ENEMIES = {

  // TIER 1 — Floors 1–2
  goblin:     { name:'Goblin',           tier:1, description:'A small, wiry creature with sharp teeth and sharper instincts.',             stats:{hp:22,strength:3,dexterity:4,armour:0},              xpReward:20,  goldReward:{min:2,max:6},   lootTable:[{itemId:'bone_dagger',chance:0.25},{itemId:'lucky_coin',chance:0.20},{itemId:'tattered_rags',chance:0.15}], pattern:'sequential', actions:['basic_strike','quick_swipe','basic_strike','guard'],    openingMove:'quick_swipe' },
  skeleton:   { name:'Skeleton Warrior', tier:1, description:'Animated bones clad in rusted armour. Empty sockets fix you with hollow intent.', stats:{hp:28,strength:4,dexterity:2,armour:2},         xpReward:25,  goldReward:{min:1,max:4},   lootTable:[{itemId:'rusty_sword',chance:0.30},{itemId:'tattered_rags',chance:0.20}],                                        pattern:'sequential', actions:['heavy_blow','guard','basic_strike','guard'],             openingMove:'basic_strike' },
  giant_rat:  { name:'Giant Rat',        tier:1, description:'The size of a dog, with yellowed incisors and diseased breath.',              stats:{hp:18,strength:2,dexterity:5,armour:0},              xpReward:15,  goldReward:{min:0,max:2},   lootTable:[{itemId:'stamina_charm',chance:0.15},{itemId:'arcane_charm',chance:0.10}],                                                                              pattern:'random',     actions:['quick_swipe','quick_swipe','venomous_bite','double_swipe'],openingMove:'quick_swipe' },

  // TIER 2 — Floors 4–5
  orc_brute:    { name:'Orc Brute',    tier:2, description:"A wall of muscle and bad intentions. It doesn't dodge — it doesn't need to.", stats:{hp:40,strength:6,dexterity:1,armour:2},              xpReward:55,  goldReward:{min:5,max:12},  lootTable:[{itemId:'iron_sword',chance:0.20},{itemId:'chain_shirt',chance:0.15},{itemId:'berserker_ring',chance:0.10}],      pattern:'sequential', actions:['basic_strike','heavy_blow','basic_strike','warcry','charge'],openingMove:'basic_strike' },
  cave_spider:  { name:'Cave Spider',  tier:2, description:'Eight eyes glitter in the dark. It moves in silence, then all at once.',       stats:{hp:30,strength:3,dexterity:7,armour:0},              xpReward:45,  goldReward:{min:2,max:6},   lootTable:[{itemId:'shadow_dagger',chance:0.12},{itemId:'leather_vest',chance:0.20}],                                         pattern:'reactive',   actions:['quick_swipe','double_swipe','venomous_bite','claw_rake'],  openingMove:'quick_swipe' },
  dark_cultist: { name:'Dark Cultist', tier:2, description:'Robed and raving. Whatever they worship, it has clearly answered.',            stats:{hp:35,strength:3,dexterity:3,intelligence:6,armour:1},xpReward:50,  goldReward:{min:6,max:14},  lootTable:[{itemId:'gnarled_staff',chance:0.25},{itemId:'arcane_charm',chance:0.25},{itemId:'mage_robes',chance:0.15},{itemId:'focus_crystal',chance:0.15}],     pattern:'sequential', actions:['arcane_bolt','basic_strike','drain_life','arcane_bolt'],  openingMove:'arcane_bolt' },

  // TIER 3 — Floors 7–8
  troll:       { name:'Cave Troll',   tier:3, description:'Ancient and immense. Stone-skinned. It regards you with cold hunger.',            stats:{hp:42,strength:9,dexterity:1,intelligence:0,armour:4},              xpReward:100, goldReward:{min:10,max:25}, lootTable:[{itemId:'plate_armour',chance:0.12},{itemId:'healing_salve',chance:0.25},{itemId:'berserker_ring',chance:0.15}],  pattern:'sequential', actions:['basic_strike','basic_strike','guard','charge','heavy_blow'], openingMove:'basic_strike' },
  wraith:      { name:'Wraith',       tier:3, description:'A thing of shadow and stolen years. Cold radiates from it like a wound.',          stats:{hp:55,strength:5,dexterity:6,intelligence:8,armour:0}, xpReward:110, goldReward:{min:12,max:28}, lootTable:[{itemId:'ember_staff',chance:0.12},{itemId:'shadow_dagger',chance:0.12},{itemId:'focus_crystal',chance:0.20}],   pattern:'reactive',   actions:['arcane_bolt','drain_life','claw_rake','arcane_bolt'],       openingMove:'arcane_bolt' },
  flesh_golem: { name:'Flesh Golem',  tier:3, description:"Stitched from a dozen bodies. It shouldn't move. It moves anyway.",              stats:{hp:55,strength:8,dexterity:2,intelligence:0,armour:3},              xpReward:115, goldReward:{min:10,max:22}, lootTable:[{itemId:'scale_mail',chance:0.20},{itemId:'plate_armour',chance:0.10},{itemId:'healing_salve',chance:0.25},{itemId:'chain_shirt',chance:0.18}],    pattern:'sequential', actions:['heavy_blow','heavy_blow','guard','heavy_blow','warcry'],    openingMove:'heavy_blow' },

  // TIER 4 — Floors 10–11
  vampire:     { name:'Vampire',       tier:4, description:"Pale and elegant. Its eyes haven't blinked once.",                              stats:{hp:55,strength:6,dexterity:9,intelligence:5,armour:2},xpReward:160, goldReward:{min:18,max:35}, lootTable:[{itemId:'venom_fang',chance:0.20},{itemId:'shadow_dagger',chance:0.12},{itemId:'vampiric_fang',chance:0.25},{itemId:'mage_robes',chance:0.10}],    pattern:'reactive',   actions:['quick_swipe','vampiric_strike','double_swipe','drain_life'], openingMove:'quick_swipe' },
  blood_knight:{ name:'Blood Knight',  tier:4, description:'Encased in dark iron. The armour seems to breathe.',                            stats:{hp:46,strength:7,dexterity:2,armour:4},             xpReward:175, goldReward:{min:20,max:40}, lootTable:[{itemId:'scale_mail',chance:0.22},{itemId:'plate_armour',chance:0.15},{itemId:'war_axe',chance:0.18},{itemId:'berserker_ring',chance:0.12}],        pattern:'sequential', actions:['heavy_blow','shield_bash','basic_strike','warcry','charge','guard'],  openingMove:'heavy_blow' },
  void_stalker:{ name:'Void Stalker',  tier:4, description:'It exists between blinks. You can never quite look directly at it.',            stats:{hp:42,strength:7,dexterity:10,armour:1},             xpReward:165, goldReward:{min:16,max:32}, lootTable:[{itemId:'venom_fang',chance:0.18},{itemId:'duelists_coat',chance:0.20},{itemId:'shadow_weave',chance:0.15},{itemId:'swift_boots',chance:0.15},{itemId:'lucky_coin',chance:0.12}],     pattern:'reactive',   actions:['double_swipe','quick_swipe','claw_rake','double_swipe'],    openingMove:'double_swipe' },

  // TIER 7 — Floors 19-20
  stone_warden: {
    name:'Stone Warden', tier:7,
    description:'Older than Aldarvek. Cruder. It does not guard anything in particular. It simply does not move for things it finds unworthy.',
    stats:{hp:90,strength:13,dexterity:1,intelligence:0,armour:10},
    xpReward:360, goldReward:{min:42,max:70},
    lootTable:[
      { itemId:'deepstone_armour', chance:0.25 },
      { itemId:'corrupted_plate',  chance:0.15 },
      { itemId:'war_axe',          chance:0.10 },
    ],
    pattern:'sequential',
    actions:['basic_strike','heavy_blow','guard','charge','heavy_blow','guard'],
    openingMove:'basic_strike',
  },

  abyss_crawler: {
    name:'Abyss Crawler', tier:7,
    description:'It came up from below. You do not want to know what is below. It moves like it has too many joints.',
    stats:{hp:72,strength:8,dexterity:14,intelligence:3,armour:2},
    xpReward:340, goldReward:{min:38,max:65},
    lootTable:[
      { itemId:'shadow_weave', chance:0.25 },
      { itemId:'venom_fang',   chance:0.22 },
      { itemId:'swift_boots',  chance:0.12 },
      { itemId:'lucky_coin',   chance:0.10 },
    ],
    pattern:'random',
    actions:['venomous_bite','claw_rake','double_swipe','quick_swipe','venomous_bite','claw_rake'],
    openingMove:'venomous_bite',
  },

  void_wraith: {
    name:'Void Wraith', tier:7,
    description:'There is not much of it that exists in the physical sense. What does exist is very focused on you.',
    stats:{hp:58,strength:2,dexterity:6,intelligence:16,armour:0},
    xpReward:320, goldReward:{min:35,max:60},
    lootTable:[
      { itemId:'void_catalyst', chance:0.20 },
      { itemId:'void_mantle',   chance:0.18 },
      { itemId:'frost_wand',    chance:0.12 },
    ],
    pattern:'reactive',
    actions:['arcane_bolt','void_pulse','drain_life','arcane_bolt','necrotic_burst'],
    openingMove:'arcane_bolt',
  },

  // TIER 6 — Floors 16-17
  corrupted_sentinel: {
    name:'Corrupted Sentinel', tier:6,
    description:'It was carved to guard. Something in the deep has remade it into something that only knows how to destroy.',
    stats:{hp:100,strength:11,dexterity:1,armour:9},
    xpReward:300, goldReward:{min:35,max:60},
    lootTable:[
      { itemId:'corrupted_plate', chance:0.30 },
      { itemId:'plate_armour',    chance:0.12 },
      { itemId:'war_axe',         chance:0.10 },
    ],
    pattern:'aggressive',
    actions:['basic_strike','heavy_blow','shield_slam','charge','heavy_blow'],
    openingMove:'basic_strike',
  },

  hollow_knight: {
    name:'Hollow Knight', tier:6,
    description:'The armour moves. Nothing inside makes it do so. The visor is dark. There is no sound of breathing.',
    stats:{hp:80,strength:9,dexterity:4,armour:5},
    xpReward:280, goldReward:{min:30,max:55},
    lootTable:[
      { itemId:'void_edge',      chance:0.15 },
      { itemId:'chain_shirt',    chance:0.20 },
      { itemId:'berserker_ring', chance:0.12 },
    ],
    pattern:'random',
    actions:['basic_strike','erratic_strike','do_nothing','double_swipe','charge','erratic_strike','heavy_blow'],
    openingMove:'basic_strike',
  },

  voidtouched_mage: {
    name:'Voidtouched Mage', tier:6,
    description:'They came down here to study. At some point the studying stopped and something else began.',
    stats:{hp:48,strength:6,dexterity:12,intelligence:4,armour:1},
    xpReward:290, goldReward:{min:32,max:58},
    lootTable:[
      { itemId:'void_edge',      chance:0.20 },
      { itemId:'void_mantle',    chance:0.18 },
      { itemId:'frost_wand',     chance:0.12 },
      { itemId:'focus_crystal',  chance:0.15 },
    ],
    pattern:'reactive',
    actions:['arcane_bolt','void_pulse','arcane_bolt','drain_life','void_pulse'],
    openingMove:'arcane_bolt',
  },

  // TIER 5 — Floor 13+
  dungeon_revenant: {
    name:'Dungeon Revenant', tier:5,
    description:'It wears the armour of an adventurer. The name on the breastplate has been scratched out. It moves like it remembers being alive.',
    stats:{hp:85,strength:10,dexterity:8,intelligence:3,armour:3},
    xpReward:240, goldReward:{min:28,max:50},
    lootTable:[
      { itemId:'soulreaper',     chance:0.20 },
      { itemId:'revenant_blade', chance:0.28 },
      { itemId:'shadow_dagger',  chance:0.10 },
      { itemId:'vampiric_fang',  chance:0.10 },
    ],
    pattern:'reactive',
    actions:['basic_strike','double_swipe','claw_rake','vampiric_strike','quick_swipe'],
    openingMove:'basic_strike',
  },

  death_knight:  { name:'Death Knight',   tier:5, description:'Whatever it was before, it is something worse now.',                         stats:{hp:80, strength:9, dexterity:5,intelligence:7,armour:4},xpReward:250, goldReward:{min:30,max:55}, lootTable:[{itemId:'soulreaper',chance:0.22},{itemId:'war_axe',chance:0.12},{itemId:'plate_armour',chance:0.10},{itemId:'vampiric_fang',chance:0.15},{itemId:'ember_staff',chance:0.08}],  pattern:'sequential', actions:['heavy_blow','necrotic_burst','basic_strike','infernal_slash','drain_life'],     openingMove:'basic_strike' },
  ancient_horror:{ name:'Ancient Horror', tier:5, description:'It has no name. No origin. It simply is, and it wants you gone.',            stats:{hp:78,strength:10,dexterity:5,intelligence:4,armour:4},xpReward:270, goldReward:{min:32,max:60}, lootTable:[{itemId:'void_catalyst',chance:0.22},{itemId:'shadow_dagger',chance:0.10},{itemId:'frost_wand',chance:0.12},{itemId:'void_mantle',chance:0.18},{itemId:'focus_crystal',chance:0.15},{itemId:'mana_stone',chance:0.12}], pattern:'random',     actions:['arcane_bolt','claw_rake','necrotic_burst','double_swipe','summon_bats','drain_life'],openingMove:'arcane_bolt' },
  lich_knight:   { name:'Lich Knight',    tier:5, description:'The bones of a champion, raised and armoured for eternity.',                 stats:{hp:75,strength:8,dexterity:4,intelligence:11,armour:3},xpReward:290,goldReward:{min:35,max:65}, lootTable:[{itemId:'void_catalyst',chance:0.20},{itemId:'ember_staff',chance:0.12},{itemId:'void_mantle',chance:0.15},{itemId:'mage_robes',chance:0.12},{itemId:'mana_stone',chance:0.18},{itemId:'plate_armour',chance:0.08}],  pattern:'sequential', actions:['necrotic_burst','heavy_blow','drain_life','arcane_bolt','shield_bash','necrotic_burst'],openingMove:'necrotic_burst' },

};

const BOSSES = [
  { name:'Goblin Warchief', isBoss:true, bossIndex:0, description:'Crowned with the bones of its enemies. The smaller goblins scatter at its approach.',   stats:{hp:75, strength:6, dexterity:5, armour:2},              xpReward:90,  goldReward:{min:12,max:20}, lootTable:[{itemId:'warchiefs_talisman',chance:1.00},{itemId:'iron_sword',chance:0.40},{itemId:'iron_dagger',chance:0.40},{itemId:'iron_banded_staff',chance:0.40},{itemId:'leather_vest',chance:0.50}],                               pattern:'sequential', actions:['quick_swipe','warcry','double_swipe','charge','basic_strike','heavy_blow'],          openingMove:'warcry' },
  { name:'Stone Golem',     isBoss:true, bossIndex:1, description:'Carved by ancient hands and left to wait. It has been waiting for a thousand years.',    stats:{hp:80,strength:5,dexterity:1, armour:4},              xpReward:180, goldReward:{min:20,max:35}, lootTable:[{itemId:'golems_core',chance:1.00},{itemId:'war_axe',chance:0.55},{itemId:'chain_shirt',chance:0.50},{itemId:'healing_salve',chance:0.40}],                                   pattern:'sequential', actions:['heavy_blow','basic_strike','heavy_blow','charge','guard','heavy_blow'],          openingMove:'heavy_blow' },
  { name:'The Lich',        isBoss:true, bossIndex:2, description:'Death given purpose. It has walked this dungeon since before you were born.',            stats:{hp:110,strength:5, dexterity:4, intelligence:15,armour:2},xpReward:260, goldReward:{min:28,max:50}, lootTable:[{itemId:'lichs_phylactery',chance:1.00},{itemId:'frost_wand',chance:0.40},{itemId:'mage_robes',chance:0.50},{itemId:'focus_crystal',chance:0.45},{itemId:'mana_stone',chance:0.40}], pattern:'sequential', actions:['arcane_bolt','drain_life','necrotic_burst','arcane_bolt','summon_bats','drain_life'],  openingMove:'arcane_bolt' },
  { name:'Dragon Knight',   isBoss:true, bossIndex:3, description:'Part knight, part something older and far worse. The ground cracks beneath its step.',  stats:{hp:110,strength:8, dexterity:6, intelligence:7, armour:5}, xpReward:400, goldReward:{min:45,max:80}, lootTable:[{itemId:'knights_sigil',chance:1.00},{itemId:'war_axe',chance:0.50},{itemId:'plate_armour',chance:0.50},{itemId:'vampiric_fang',chance:0.30},{itemId:'ember_staff',chance:0.25}],  pattern:'sequential', actions:['basic_strike','heavy_blow','infernal_slash','warcry','basic_strike','charge','guard'],  openingMove:'basic_strike' },
,

  // Floor 21 — Boss 8
  {
    name:'The First Hunger', isBoss:true, bossIndex:7,
    description:'The dungeon does not just contain things. It feeds on them. This is what that looks like when it is paying attention to you specifically.',
    stats:{hp:115,strength:10,dexterity:4,armour:6},
    xpReward:600, goldReward:{min:70,max:110},
    lootTable:[
      { itemId:'primordial_shard', chance:1.00 },
      { itemId:'corrupted_plate',  chance:0.50 },
      { itemId:'soulreaper',       chance:0.35 },
    ],
    pattern:'sequential',
    actions:['basic_strike','devour','heavy_blow','charge','devour','heavy_blow','basic_strike','guard'],
    openingMove:'basic_strike',
  },

  // Floor 18 — Boss 6
  {
    name:'The Hollow King', isBoss:true, bossIndex:5,
    description:'A throne that stands and walks. Whatever sat in it is long gone. The dungeon fills the absence with intent.',
    stats:{hp:120,strength:9,dexterity:3,armour:7},
    xpReward:520, goldReward:{min:60,max:95},
    lootTable:[
      { itemId:'hollow_crown',    chance:1.00 },
      { itemId:'corrupted_plate', chance:0.60 },
      { itemId:'deepstone_armour',chance:0.40 },
    ],
    pattern:'sequential',
    actions:['basic_strike','heavy_blow','empty_decree','shield_slam','basic_strike','charge','empty_decree','guard'],
    openingMove:'basic_strike',
  },

  // Floor 15 — Milestone Boss
  {
    name:'Aldarvek, the Warden', isBoss:true, isMilestone:true, bossIndex:4,
    description:'It has stood on this floor since before the dungeon had a name. It does not hate you. It simply will not let you pass.',
    stats:{hp:110,strength:8,dexterity:3,armour:6},
    xpReward:500, goldReward:{min:55,max:90},
    lootTable:[
      { itemId:'wardens_fragment', chance:1.00 },
      { itemId:'plate_armour',     chance:0.50 },
      { itemId:'ember_staff',      chance:0.30 },
    ],
    pattern:'sequential',
    actions:['basic_strike','ancient_drain','heavy_blow','ancient_grip','guard','charge','ancient_drain','heavy_blow','guard'],
    openingMove:'basic_strike',
  },

];

// ── Spawning ──────────────────────────────────────────────────

function isBossFloor(floor)     { return floor % 3 === 0; }
function isMilestoneFloor(floor) { return floor % 15 === 0; }

function spawnEnemy(floor) {
  if (isBossFloor(floor)) return spawnBoss(floor);
  const tier = getFloorTier(floor);
  const pool = Object.values(ENEMIES).filter(e => e.tier === tier);
  const base = pool[Math.floor(Math.random() * pool.length)];
  return createEnemyInstance(base, floor);
}

// Maps every boss floor to a specific boss entry by bossIndex.
// Milestone floors use the isMilestone array separately.
// Add new entries here as content expands.
const BOSS_FLOOR_MAP = {
   3: 0,   // Goblin Warchief
   6: 1,   // Stone Golem
   9: 2,   // The Lich
  12: 3,   // Dragon Knight
  18: 5,   // The Hollow King  (15 is milestone — Aldarvek)
  21: 7,   // The First Hunger
};

function spawnBoss(floor) {
  // Milestone floors get their own pool
  if (isMilestoneFloor(floor)) {
    const milestoneIndex  = Math.floor(floor / 15) - 1;
    const milestoneBosses = BOSSES.filter(b => b.isMilestone);
    const base = milestoneBosses[Math.min(milestoneIndex, milestoneBosses.length - 1)];
    return createEnemyInstance(base, floor);
  }

  // Regular bosses — look up by floor, fall back to last known boss
  const regularBosses = BOSSES.filter(b => !b.isMilestone);
  const bossIndex     = BOSS_FLOOR_MAP[floor];

  let base;
  if (bossIndex !== undefined) {
    base = regularBosses.find(b => b.bossIndex === bossIndex);
  }
  // If no explicit mapping (future floors), cycle through regular bosses scaled
  if (!base) {
    const fallbackIdx = Math.floor(floor / 3) % regularBosses.length;
    base = regularBosses[fallbackIdx];
  }

  return createEnemyInstance(base, floor);
}

function getFloorTier(floor) {
  if (floor <= 2)  return 1;
  if (floor <= 5)  return 2;
  if (floor <= 8)  return 3;
  if (floor <= 11) return 4;
  if (floor <= 14) return 5;
  if (floor <= 17) return 6;
  if (floor <= 20) return 7;
  return 7;
}

function createEnemyInstance(base, floor) {
  const isBoss        = base.isBoss || false;
  const scalingFactor = 1 + (floor - 1) * 0.10;
  return {
    name:          base.name,
    description:   base.description,
    isBoss,
    isMilestone:   base.isMilestone || false,
    hp:            Math.floor(base.stats.hp * scalingFactor),
    maxHp:         Math.floor(base.stats.hp * scalingFactor),
    strength:      base.stats.strength + Math.floor(floor / 4),
    dexterity:     base.stats.dexterity,
    intelligence:  base.stats.intelligence || 0,
    armour:        base.stats.armour,
    xpReward:      Math.floor(base.xpReward * scalingFactor),
    goldReward:    base.goldReward,
    lootTable:     base.lootTable,
    pattern:       base.pattern,
    actionIds:     base.actions,
    actionIndex:   0,
    buffed:        false,
    nextAction:    ENEMY_ACTIONS[base.openingMove],
    statusEffects: [],
    guarding:      false,
  };
}

// ── AI ────────────────────────────────────────────────────────

function getEnemyAction(enemy, playerLastAction) {
  const currentAction = enemy.nextAction;
  enemy.nextAction    = pickNextAction(enemy, playerLastAction);
  return currentAction;
}

function pickNextAction(enemy, playerLastAction) {
  const actions = enemy.actionIds.map(id => ENEMY_ACTIONS[id]);
  switch (enemy.pattern) {
    case 'sequential':
      enemy.actionIndex = (enemy.actionIndex + 1) % actions.length;
      return actions[enemy.actionIndex];
    case 'aggressive':
      return Math.random() < 0.70
        ? actions.reduce((best, a) => a.damage > best.damage ? a : best)
        : actions[Math.floor(Math.random() * actions.length)];
    case 'reactive':
      if (playerLastAction) {
        if (playerLastAction.tags && playerLastAction.tags.includes('defend')) {
          const quick = actions.find(a => a.tags.includes('quick'));
          if (quick) return quick;
        }
        if (playerLastAction.tags && playerLastAction.tags.includes('heavy')) {
          const defend = actions.find(a => a.tags.includes('defend'));
          if (defend) return defend;
        }
      }
      return actions[Math.floor(Math.random() * actions.length)];
    default:
      return actions[Math.floor(Math.random() * actions.length)];
  }
}

// ── Enemy status effects ──────────────────────────────────────

function addEnemyStatus(enemy, effect) {
  const existing = enemy.statusEffects.find(e => e.name === effect.name);
  if (existing) { existing.duration = effect.duration; }
  else { enemy.statusEffects.push({ ...effect }); }
}

function tickEnemyStatusEffects(enemy) {
  const log = [], next = [];
  for (const effect of enemy.statusEffects) {
    if (effect.type === 'dot') {
      enemy.hp = Math.max(0, enemy.hp - effect.value);
      log.push(`<span class="dim">${enemy.name} — ${effect.name}: <span class="red">${effect.value} damage</span>.</span>`);
    }
    effect.duration -= 1;
    if (effect.duration > 0) { next.push(effect); }
    else {
      log.push(`<span class="dim">${effect.name} on ${enemy.name} fades.</span>`);
      // Restore acid-reduced armour when Corroded expires
      if (effect.name === 'Corroded' && enemy.acidArmourReduction) {
        enemy.armour += enemy.acidArmourReduction;
        enemy.acidArmourReduction = 0;
        log.push(`<span class="dim">The ${enemy.name}'s armour reforms.</span>`);
      }
    }
  }
  enemy.statusEffects = next;
  return log;
}

// ── Display ───────────────────────────────────────────────────

function refreshEnemyDisplay(enemy) {
  const block   = document.getElementById('enemy-block');
  const nameEl  = document.getElementById('enemy-name');
  const details = document.getElementById('enemy-details');
  const status  = document.getElementById('enemy-status');
  if (!enemy) { block.classList.add('hidden'); return; }

  block.classList.remove('hidden');
  nameEl.textContent = enemy.name + (enemy.isMilestone ? '  ✦' : enemy.isBoss ? '  ★' : '');

  const barLength = 20;
  const filled    = Math.round((enemy.hp / enemy.maxHp) * barLength);
  const hpColour  = enemy.hp / enemy.maxHp > 0.5 ? 'green' : enemy.hp / enemy.maxHp > 0.25 ? 'amber' : 'red';
  details.innerHTML = `HP: <span class="${hpColour}">${'█'.repeat(filled)}${'░'.repeat(barLength - filled)}</span> (${enemy.hp} / ${enemy.maxHp})`;

  let statusHtml = enemy.statusEffects
    .map(e => `<span class="${e.colour||'amber'} small">${e.name} (${e.duration})</span>`).join('  ');
  if (enemy.nextAction) {
    statusHtml += `<div class="dim" style="margin-top:4px;">&#8618; Planning: <span class="white">${enemy.nextAction.name}</span></div>`;
  }
  status.innerHTML = statusHtml;
}

// ── Loot ──────────────────────────────────────────────────────

function rollLoot(enemy) {
  return enemy.lootTable
    .filter(entry => Math.random() < entry.chance)
    .map(entry => entry.itemId);
}

function rollGold(enemy) {
  const { min, max } = enemy.goldReward;
  return Math.floor(Math.random() * (max - min + 1)) + min;
}