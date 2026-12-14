// modules/timer.js

export function initTimer(container) {
  let elapsed    = 0;   // milliseconds
  let startedAt  = null;
  let intervalId = null;

  container.innerHTML = `
    <div class="timer-module">
      <div class="timer-display" id="timer-display">00:00:00</div>
      <div class="timer-controls">
        <button class="gm-btn timer-btn" id="timer-start">START</button>
        <button class="gm-btn gm-btn-secondary timer-btn" id="timer-pause" disabled>PAUSE</button>
        <button class="gm-btn gm-btn-secondary timer-btn" id="timer-clear">CLEAR</button>
      </div>
    </div>
  `;

  const display    = container.querySelector('#timer-display');
  const startBtn   = container.querySelector('#timer-start');
  const pauseBtn   = container.querySelector('#timer-pause');
  const clearBtn   = container.querySelector('#timer-clear');

  // ── Helpers ──

  function format(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    return [h, m, s].map(n => String(n).padStart(2, '0')).join(':');
  }

  function tick() {
    display.textContent = format(elapsed + (Date.now() - startedAt));
  }

  function setRunning(running) {
    startBtn.disabled = running;
    pauseBtn.disabled = !running;
    display.classList.toggle('timer-running', running);
  }

  // ── Controls ──

  startBtn.addEventListener('click', () => {
    startedAt  = Date.now();
    intervalId = setInterval(tick, 100);
    setRunning(true);
  });

  pauseBtn.addEventListener('click', () => {
    elapsed += Date.now() - startedAt;
    clearInterval(intervalId);
    setRunning(false);
  });

  clearBtn.addEventListener('click', () => {
    clearInterval(intervalId);
    elapsed   = 0;
    startedAt = null;
    display.textContent = '00:00:00';
    setRunning(false);
  });
}