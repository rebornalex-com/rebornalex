// ─────────────────────────────────────────────────────────────
//  main.js
//  Entry point. Runs when the page loads.
//  Responsibilities:
//    - Start / restart the game
//    - Listen for keyboard input and route it to the right handler
//    - Register the service worker for offline / PWA support
// ─────────────────────────────────────────────────────────────


// ── Boot ──────────────────────────────────────────────────────

// Wait for the page's HTML to fully load before doing anything.
document.addEventListener('DOMContentLoaded', () => {
  registerServiceWorker();
  showTitleScreen();
});


// ── Title screen ──────────────────────────────────────────────

function showTitleScreen() {
  gameState.phase = 'menu';

  // The welcome text is already in the HTML — just wire up the button
  buildActionButtons([
    { id: 'start_game',  name: 'Start Game',  key: 'Enter', staminaCost: 0, manaCost: 0, tags: [] },
    { id: 'leaderboard', name: 'Leaderboard', key: 'L',     staminaCost: 0, manaCost: 0, tags: [] },
  ]);
}


// ── Start & restart ───────────────────────────────────────────

function startGame() {
  // Clear the terminal output
  const output = document.getElementById('terminal-output');
  if (output) output.innerHTML = '';

  // Reset player to starting state
  initPlayer();

  // Start on floor 1
  advanceFloor();

  logLine('The dungeon yawns before you. There is no going back.');
  logLine('');

  // Generate shop stock for floor 1
  generateShopStock(0);

  // Give the player their starting armour immediately
  for (const l of equipItem('tattered_rags')) logLine(l);
  logLine('');

  // Let the player choose their starting weapon before first combat
  showWeaponChoice();
}

function showWeaponChoice() {
  gameState.phase = 'exploring'; // use explore routing so buttons work

  logLine('<span class="amber">Choose your weapon, traveller. This will define your path.</span>');
  logLine('');
  logLine('  <span class="dim">Q.</span> <span class="white">Rusty Sword</span>  <span class="dim">— Strength build. Reliable strikes, heavy blows.</span>');
  logLine('  <span class="dim">W.</span> <span class="white">Bone Dagger</span>  <span class="dim">— Dexterity build. Fast attacks, feints, evasion.</span>');
  logLine('  <span class="dim">E.</span> <span class="white">Gnarled Staff</span> <span class="dim">— Intelligence build. Arcane bolts, mana drain, spellcasting.</span>');
  logLine('');

  buildActionButtons([
    { id: 'choose_sword',  name: 'Rusty Sword',   key: 'Q', staminaCost: 0, manaCost: 0, tags: [] },
    { id: 'choose_dagger', name: 'Bone Dagger',   key: 'W', staminaCost: 0, manaCost: 0, tags: [] },
    { id: 'choose_staff',  name: 'Gnarled Staff', key: 'E', staminaCost: 0, manaCost: 0, tags: [] },
  ]);
}

function restartGame() {
  // Clear any lingering combat state
  gameState.combat.active = false;
  gameState.combat.enemy  = null;
  refreshEnemyDisplay(null);

  // Go back to the title screen
  const output = document.getElementById('terminal-output');
  if (output) {
    output.innerHTML = '';
  }

  logLine('<span class="dim">The dungeon forgets you. A new descent begins.</span>');
  logLine('');

  showTitleScreen();
}


// ── Keyboard input ────────────────────────────────────────────

// A single keydown listener handles all input across every phase.
// It finds which buttons are currently on screen and matches
// the pressed key against their data-key attribute.
// This means keyboard shortcuts always stay in sync with whatever
// buttons are visible — no separate key maps to maintain.

document.addEventListener('keydown', (e) => {
  // Don't process game keys while the debug prompt is open
  if (debugPromptOpen) return;

  // ? toggles the help panel
  if (e.key === '?') {
    e.preventDefault();
    toggleHelp();
    return;
  }

  // Backtick opens the debug code prompt
  if (e.key === '`') {
    e.preventDefault();
    openDebugPrompt();
    return;
  }

  // Ignore keypresses with modifier keys (ctrl+R to refresh, etc.)
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  const key = e.key === ' ' ? 'Space' : e.key;

  // Find a visible button whose shortcut matches the pressed key
  const buttons = document.querySelectorAll('.action-btn:not([disabled])');
  let matched   = null;

  for (const btn of buttons) {
    if (btn.dataset.key && btn.dataset.key.toLowerCase() === key.toLowerCase()) {
      matched = btn;
      break;
    }
  }

  if (!matched) return;

  // Briefly highlight the matched button so the player can see it fired
  matched.classList.add('selected');
  setTimeout(() => matched.classList.remove('selected'), 200);

  // Prevent the default browser behaviour (e.g. space scrolling the page)
  e.preventDefault();

  // Route to the right handler based on the current game phase
  const actionId = matched.dataset.id;
  routeAction(actionId);
});


// ── Action routing ────────────────────────────────────────────

// Sends an action ID to the right handler for the current phase.
function routeAction(actionId) {
  switch (gameState.phase) {

    case 'menu':
      if (actionId === 'start_game')  showNamePrompt();
      if (actionId === 'leaderboard') { leaderboardConfirmClear = false; showLeaderboard(); }
      break;

    case 'leaderboard':
      if (actionId === 'lb_back')         { gameState.phase = 'menu'; showTitleScreen(); }
      if (actionId === 'lb_copy_best')    {
        const legit = loadRuns().filter(r => !r.debugUsed);
        if (legit.length) copyRunToClipboard(legit.sort((a,b) => b.floor - a.floor)[0]);
      }
      if (actionId === 'lb_clear')        { leaderboardConfirmClear = true; showLeaderboard(); }
      if (actionId === 'lb_confirm_clear'){ clearLeaderboard(); showLeaderboard(); }
      if (actionId === 'lb_cancel_clear') { leaderboardConfirmClear = false; showLeaderboard(); }
      break;

    case 'combat':
      if (actionId === 'restart') {
        restartGame();
      } else {
        playerAct(actionId);
      }
      break;

    case 'exploring':
      if (actionId === 'restart') {
        restartGame();
      } else {
        handleExploreAction(actionId);
      }
      break;

    case 'levelup':
      handleLevelUpAction(actionId);
      break;

    case 'event':
      handleEventAction(actionId);
      break;

    case 'dead':
      if (actionId === 'restart')     restartGame();
      if (actionId === 'leaderboard') { leaderboardConfirmClear = false; showLeaderboard(); }
      if (actionId === 'copy_run')    { const runs = loadRuns(); if (runs.length) copyRunToClipboard(runs[0]); }
      break;
  }
}


// ── Service worker (PWA / offline support) ────────────────────

// ── Debug code prompt ────────────────────────────────────────

let debugPromptOpen  = false;
let debugUnlocked    = false; // stays true once correct code is entered
let sessionDebugUsed = false; // set true when debug panel actually opens — disqualifies runs

function openDebugPrompt() {
  // Already unlocked — just toggle the panel directly
  if (debugUnlocked) {
    sessionDebugUsed = true; // mark session as debug-used when panel opens
    toggleDebug();
    return;
  }

  // If debug already open, close it
  if (debugOpen) {
    toggleDebug();
    return;
  }

  // Toggle prompt open/closed
  if (debugPromptOpen) {
    closeDebugPrompt();
    return;
  }

  debugPromptOpen = true;

  const overlay = document.getElementById('debug-prompt-overlay');
  const input   = document.getElementById('debug-prompt-input');
  overlay.classList.remove('hidden');
  input.value = '';
  input.focus();
}

function closeDebugPrompt() {
  debugPromptOpen = false;
  document.getElementById('debug-prompt-overlay').classList.add('hidden');
}

function submitDebugCode() {
  const val = document.getElementById('debug-prompt-input').value;
  closeDebugPrompt();
  if (val.toLowerCase() === 'terminal') {
    debugUnlocked    = true;
    sessionDebugUsed = true;
    toggleDebug();
  }
  // Wrong code — silently do nothing
}


// ── Player name prompt ───────────────────────────────────────

function showNamePrompt() {
  const overlay = document.getElementById('name-prompt-overlay');
  const input   = document.getElementById('name-prompt-input');
  overlay.classList.remove('hidden');
  input.value = '';
  input.focus();
}

function submitPlayerName() {
  const input = document.getElementById('name-prompt-input');
  const name  = input.value.trim();
  gameState.playerName = name.length > 0 ? name : 'Adventurer';
  document.getElementById('name-prompt-overlay').classList.add('hidden');
  startGame();
}


// ── Run share text ────────────────────────────────────────────

function buildShareText(entry) {
  const name    = entry.playerName || 'Adventurer';
  const title   = entry.floor < 15  ? 'Barely a Scratch on the Stone'
                : entry.floor < 30  ? 'Swallowed by the Dark'
                : entry.floor < 45  ? 'Lost to the Depths'
                : entry.floor < 60  ? 'A Worthy Descent'
                :                     'A Legend, Forgotten';

  const allBosses = [
    'Goblin Warchief','Stone Golem','The Lich','Dragon Knight',
    'Aldarvek, the Warden','The Hollow King','The First Hunger',
  ];
  const bossLine = allBosses
    .slice(0, entry.bossesDefeated)
    .map(b => `${b} ✓`)
    .join('  ');

  return [
    `Terminal Combat`,
    `${name} — Floor ${entry.floor} — ${title}`,
    `Kills: ${entry.kills}  Bosses: ${entry.bossesDefeated}  Gold: ${entry.gold}g`,
    bossLine || 'No bosses defeated',
    ``,
    `Play free: https://visualalex.itch.io/terminal-combat`,
  ].join('\n');
}

async function copyRunToClipboard(entry) {
  const text = buildShareText(entry);
  try {
    await navigator.clipboard.writeText(text);
    logLine('<span class="dim">Run summary copied to clipboard.</span>');
  } catch (e) {
    logLine('<span class="dim">Could not copy — try selecting and copying manually.</span>');
  }
}


// ── Theme toggle ──────────────────────────────────────────────

function toggleTheme() {
  const isLight = document.body.classList.toggle('light-theme');
  localStorage.setItem('terminalCombat_theme', isLight ? 'light' : 'dark');
  document.getElementById('theme-toggle').textContent = isLight ? '☾' : '☀';
}

function applyStoredTheme() {
  const stored = localStorage.getItem('terminalCombat_theme');
  if (stored === 'light') {
    document.body.classList.add('light-theme');
    const btn = document.getElementById('theme-toggle');
    if (btn) btn.textContent = '☾';
  }
}

document.addEventListener('DOMContentLoaded', applyStoredTheme);


function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('service-worker.js')
      .then(() => console.log('Service worker registered.'))
      .catch(err => console.warn('Service worker registration failed:', err));
  }
}