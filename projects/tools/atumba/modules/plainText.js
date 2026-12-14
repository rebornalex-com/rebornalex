// modules/plainText.js

export function initPlainText(container, instanceId = 'default') {
  const STORAGE_KEY = `atumba-notes-${instanceId}`;
  container.innerHTML = `
    <div class="notes-module">

      <!-- Toolbar -->
      <div class="notes-toolbar">
        <button class="notes-fmt-btn" data-cmd="bold"      title="Bold (Ctrl+B)"><b>B</b></button>
        <button class="notes-fmt-btn" data-cmd="italic"    title="Italic (Ctrl+I)"><i>I</i></button>
        <button class="notes-fmt-btn" data-cmd="underline" title="Underline (Ctrl+U)"><u>U</u></button>
        <div class="notes-toolbar-sep"></div>
        <button class="gm-btn gm-btn-secondary notes-export-btn" id="notes-export">⬇ EXPORT</button>
        <button class="gm-btn gm-btn-secondary notes-clear-btn"  id="notes-clear">✕ CLEAR</button>
      </div>

      <!-- Editor -->
      <div
        class="notes-editor"
        id="notes-editor"
        contenteditable="true"
        spellcheck="true"
        data-placeholder="Write your notes here..."
      ></div>

      <p class="notes-hint gm-label">Notes are saved automatically in your browser.</p>

    </div>
  `;

  const editor    = container.querySelector('#notes-editor');
  const exportBtn = container.querySelector('#notes-export');
  const clearBtn  = container.querySelector('#notes-clear');
  const fmtBtns   = container.querySelectorAll('.notes-fmt-btn');

  // ── Restore from localStorage ──
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) editor.innerHTML = saved;

  // ── Save on every input ──
  editor.addEventListener('input', () => {
    localStorage.setItem(STORAGE_KEY, editor.innerHTML);
    updateToolbarState();
  });

  // ── Format buttons ──
  fmtBtns.forEach(btn => {
    // Prevent editor losing focus when clicking toolbar
    btn.addEventListener('mousedown', e => e.preventDefault());

    btn.addEventListener('click', () => {
      document.execCommand(btn.dataset.cmd, false, null);
      editor.focus();
      updateToolbarState();
      localStorage.setItem(STORAGE_KEY, editor.innerHTML);
    });
  });

  // ── Update toolbar active state based on cursor/selection ──
  function updateToolbarState() {
    fmtBtns.forEach(btn => {
      const active = document.queryCommandState(btn.dataset.cmd);
      btn.classList.toggle('active', active);
    });
  }

  editor.addEventListener('keyup',   updateToolbarState);
  editor.addEventListener('mouseup', updateToolbarState);
  editor.addEventListener('focus',   updateToolbarState);

  // ── Export as .txt ──
  exportBtn.addEventListener('click', () => {
    // Walk the DOM to convert HTML formatting to plain text with basic markers
    const plain = htmlToPlainText(editor);
    const blob = new Blob([plain], { type: 'text/plain' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = 'atumba-notes.txt';
    a.click();
    URL.revokeObjectURL(url);
  });

  // ── Clear ──
  clearBtn.addEventListener('click', () => {
    if (!confirm('Clear all notes? This cannot be undone.')) return;
    editor.innerHTML = '';
    localStorage.removeItem(STORAGE_KEY);
  });
}

// ── Converts contenteditable HTML to readable plain text ──
function htmlToPlainText(editor) {
  // Clone so we don't mutate the live editor
  const clone = editor.cloneNode(true);

  // Replace <br> and block elements with newlines
  clone.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
  clone.querySelectorAll('p, div').forEach(el => {
    el.prepend('\n');
  });

  return clone.textContent.trimStart();
}