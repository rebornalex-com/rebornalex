// ─────────────────────────────────────────────────────────────
//  audio.js
//  Minimal sound effects using the Web Audio API directly.
//  No library needed — keeps the project self-contained.
//
//  All sounds are synthesised procedurally so there are no
//  audio files to host or cache.
//
//  Call sfx.hit(), sfx.miss(), etc. from combat.js.
// ─────────────────────────────────────────────────────────────

const sfx = (() => {
  let ctx = null;

  // Lazily create AudioContext on first use (browser policy requires
  // audio context to be created after a user gesture)
  function getCtx() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    return ctx;
  }

  // Core synth: play a tone with an envelope
  function tone(freq, type, attack, sustain, release, gainVal = 0.18) {
    try {
      const c   = getCtx();
      const osc = c.createOscillator();
      const env = c.createGain();

      osc.connect(env);
      env.connect(c.destination);

      osc.type      = type;
      osc.frequency.setValueAtTime(freq, c.currentTime);

      env.gain.setValueAtTime(0, c.currentTime);
      env.gain.linearRampToValueAtTime(gainVal, c.currentTime + attack);
      env.gain.setValueAtTime(gainVal, c.currentTime + attack + sustain);
      env.gain.linearRampToValueAtTime(0, c.currentTime + attack + sustain + release);

      osc.start(c.currentTime);
      osc.stop(c.currentTime + attack + sustain + release + 0.01);
    } catch (_) {}
  }

  // Noise burst for impacts
  function noise(duration, gainVal = 0.12) {
    try {
      const c      = getCtx();
      const buf    = c.createBuffer(1, c.sampleRate * duration, c.sampleRate);
      const data   = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

      const src = c.createBufferSource();
      const env = c.createGain();
      const fil = c.createBiquadFilter();

      src.buffer = buf;
      fil.type   = 'bandpass';
      fil.frequency.value = 800;

      src.connect(fil);
      fil.connect(env);
      env.connect(c.destination);

      env.gain.setValueAtTime(gainVal, c.currentTime);
      env.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);

      src.start(c.currentTime);
    } catch (_) {}
  }

  return {
    // Player lands a hit
    hit() {
      noise(0.06, 0.14);
      tone(180, 'square', 0.005, 0.03, 0.08, 0.10);
    },

    // Critical hit
    crit() {
      noise(0.05, 0.18);
      tone(260, 'square', 0.005, 0.04, 0.10, 0.14);
      setTimeout(() => tone(320, 'square', 0.005, 0.03, 0.08, 0.10), 60);
    },

    // Player takes damage
    hurt() {
      noise(0.08, 0.16);
      tone(100, 'sawtooth', 0.005, 0.04, 0.12, 0.12);
    },

    // Player dies
    death() {
      tone(200, 'sawtooth', 0.01, 0.1, 0.3, 0.15);
      setTimeout(() => tone(150, 'sawtooth', 0.01, 0.1, 0.4, 0.12), 200);
      setTimeout(() => tone(100, 'sawtooth', 0.01, 0.2, 0.6, 0.10), 450);
    },

    // Magic cast
    magic() {
      tone(520, 'sine', 0.01, 0.05, 0.15, 0.12);
      tone(780, 'sine', 0.01, 0.03, 0.10, 0.08);
    },

    // Heal / potion use
    heal() {
      tone(440, 'sine', 0.01, 0.05, 0.12, 0.10);
      setTimeout(() => tone(550, 'sine', 0.01, 0.05, 0.12, 0.10), 80);
      setTimeout(() => tone(660, 'sine', 0.01, 0.05, 0.15, 0.10), 160);
    },

    // Level up
    levelUp() {
      const notes = [330, 415, 494, 659];
      notes.forEach((f, i) =>
        setTimeout(() => tone(f, 'square', 0.01, 0.06, 0.12, 0.12), i * 80)
      );
    },

    // Boss encounter
    boss() {
      tone(80,  'sawtooth', 0.02, 0.2, 0.4, 0.15);
      setTimeout(() => tone(70, 'sawtooth', 0.02, 0.2, 0.5, 0.12), 300);
      noise(0.3, 0.08);
    },

    // Enemy dies
    enemyDeath() {
      noise(0.1, 0.14);
      tone(120, 'square', 0.005, 0.05, 0.15, 0.08);
    },

    // Menu / button confirm
    confirm() {
      tone(330, 'square', 0.005, 0.02, 0.06, 0.08);
    },

    // Equip item
    equip() {
      tone(280, 'square', 0.005, 0.03, 0.08, 0.09);
      setTimeout(() => tone(350, 'square', 0.005, 0.02, 0.06, 0.08), 70);
    },

    // Purchase
    purchase() {
      tone(440, 'sine', 0.005, 0.03, 0.08, 0.09);
      setTimeout(() => tone(550, 'sine', 0.005, 0.02, 0.06, 0.08), 60);
    },

    // Miss / dodge
    miss() {
      tone(200, 'sine', 0.005, 0.02, 0.06, 0.06);
    },
  };
})();