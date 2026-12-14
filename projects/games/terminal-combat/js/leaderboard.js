// ─────────────────────────────────────────────────────────────
//  leaderboard.js
//  Handles saving, loading, and displaying run history.
//  Stores all runs in localStorage under 'terminalCombat_runs'.
//  Runs played after opening the debug panel are saved but
//  marked and excluded from best-run calculations.
// ─────────────────────────────────────────────────────────────

const LEADERBOARD_KEY = 'terminalCombat_runs';

// ── Save a run ────────────────────────────────────────────────

function saveRun() {
  const p = gameState.player;

  // Determine starting weapon from equipped weapon name
  const weaponName = p.equipment.weapon ? p.equipment.weapon.name : 'None';

  const entry = {
    date:           new Date().toLocaleDateString('en-GB'),
    playerName:     gameState.playerName || 'Adventurer',
    floor:          p.floor,
    kills:          p.kills,
    bossesDefeated: p.bossesDefeated,
    gold:           p.gold,
    level:          p.level,
    startingWeapon: weaponName,
    debugUsed:      sessionDebugUsed,
  };

  const runs = loadRuns();
  runs.unshift(entry); // newest first

  try {
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(runs));
  } catch (e) {
    console.warn('Leaderboard save failed:', e);
  }

  return entry;
}

// ── Load runs ─────────────────────────────────────────────────

function loadRuns() {
  try {
    const raw = localStorage.getItem(LEADERBOARD_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

// ── Clear leaderboard ─────────────────────────────────────────

function clearLeaderboard() {
  localStorage.removeItem(LEADERBOARD_KEY);
}

// ── Best legitimate run ───────────────────────────────────────

// Returns the highest floor reached across non-debug runs.
function getBestFloor() {
  const runs = loadRuns().filter(r => !r.debugUsed);
  if (runs.length === 0) return null;
  return Math.max(...runs.map(r => r.floor));
}

// Returns where a given run ranks among legitimate runs (1-indexed).
function getRunRank(entry) {
  if (entry.debugUsed) return null;
  const legit = loadRuns()
    .filter(r => !r.debugUsed)
    .sort((a, b) => b.floor - a.floor);
  const idx = legit.findIndex(
    r => r.date === entry.date && r.floor === entry.floor && r.kills === entry.kills
  );
  return idx === -1 ? null : idx + 1;
}


// ── Leaderboard screen ────────────────────────────────────────

let leaderboardConfirmClear = false; // two-step clear confirmation

function showLeaderboard() {
  gameState.phase = 'leaderboard';

  const runs = loadRuns();

  // Clear terminal and render
  const output = document.getElementById('terminal-output');
  if (output) output.innerHTML = '';

  logLine('<span class="dim">╔══════════════════════════════════════════╗</span>');
  logLine('<span class="dim">║           PERSONAL LEADERBOARD           ║</span>');
  logLine('<span class="dim">╚══════════════════════════════════════════╝</span>');
  logLine('');

  if (runs.length === 0) {
    logLine('<span class="dim">No runs recorded yet. Complete a run to appear here.</span>');
    logLine('');
  } else {
    // Sort by floor descending (debug runs mixed in, just dimmed)
    const sorted = [...runs].sort((a, b) => b.floor - a.floor);

    // Header
    logLine(
      `<span class="dim">` +
      `${'#'.padEnd(4)}` +
      `${'Name'.padEnd(16)}` +
      `${'Floor'.padEnd(7)}` +
      `${'Kills'.padEnd(7)}` +
      `${'Bosses'.padEnd(8)}` +
      `${'Gold'.padEnd(7)}` +
      `${'Lvl'.padEnd(5)}` +
      `Date` +
      `</span>`
    );
    logLine('<span class="dimmer">────────────────────────────────────────────</span>');

    let legitRank = 0;
    sorted.forEach((run, i) => {
      const isDebug   = run.debugUsed;
      if (!isDebug) legitRank++;

      const rankStr   = isDebug ? '⚠'.padEnd(4) : String(legitRank).padEnd(4);
      const nameStr   = (run.playerName || 'Adventurer').slice(0,14).padEnd(16);
      const floorStr  = String(run.floor).padEnd(7);
      const killsStr  = String(run.kills).padEnd(7);
      const bossStr   = String(run.bossesDefeated).padEnd(8);
      const goldStr   = String(run.gold + 'g').padEnd(7);
      const levelStr  = String(run.level).padEnd(5);
      const dateStr   = run.date || '—';

      const colour    = isDebug ? 'dimmer' : (legitRank === 1 && !isDebug ? 'amber' : '');
      const prefix    = colour ? `<span class="${colour}">` : '';
      const suffix    = colour ? '</span>' : '';

      logLine(
        `${prefix}${rankStr}${escapeTerminalText(nameStr)}${floorStr}${killsStr}${bossStr}${goldStr}${levelStr}${dateStr}${suffix}`
      );
    });

    logLine('');

    // Summary line
    const legit = runs.filter(r => !r.debugUsed);
    if (legit.length > 0) {
      const best = Math.max(...legit.map(r => r.floor));
      logLine(
        `<span class="dim">` +
        `${legit.length} run${legit.length !== 1 ? 's' : ''} recorded.  ` +
        `Best floor: <span class="amber">${best}</span>` +
        (runs.some(r => r.debugUsed) ? `  <span class="dimmer">⚠ = debug session, excluded from ranking</span>` : '') +
        `</span>`
      );
    }
    logLine('');
  }

  buildLeaderboardButtons(runs.length > 0);
}

function buildLeaderboardButtons(hasRuns) {
  const buttons = [
    { id: 'lb_back', name: 'Back', key: 'X', staminaCost: 0, manaCost: 0, tags: [] },
  ];

  if (hasRuns) {
    buttons.push({
      id: 'lb_copy_best', name: 'Copy Best Run', key: 'S',
      staminaCost: 0, manaCost: 0, tags: [],
    });
    if (leaderboardConfirmClear) {
      buttons.push({
        id: 'lb_confirm_clear', name: 'Confirm Clear', key: 'C',
        staminaCost: 0, manaCost: 0, tags: [],
      });
      buttons.push({
        id: 'lb_cancel_clear', name: 'Cancel', key: 'Z',
        staminaCost: 0, manaCost: 0, tags: [],
      });
    } else {
      buttons.push({
        id: 'lb_clear', name: 'Clear History', key: 'C',
        staminaCost: 0, manaCost: 0, tags: [],
      });
    }
  }

  buildActionButtons(buttons);
}