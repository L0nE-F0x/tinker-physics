import { PROPS, GROUPS, TIPS } from './props.js';

/**
 * Builds the DOM overlay: prop palette (left), toolbar (bottom), top hint /
 * level banner, goal toast, level-select screen and win modal. Returns a
 * controller object the rest of the app drives.
 */
export function buildUI(actions) {
  // ---- Palette ----------------------------------------------------------
  const palette = el('div', 'palette');
  const header = el('div', 'palette__header');
  header.innerHTML =
    '<div class="palette__title">🧰 Tinker</div>' +
    '<div class="palette__sub">Drag pieces in, then press Action</div>';
  palette.appendChild(header);

  const scroll = el('div', 'palette__scroll');
  palette.appendChild(scroll);

  const toolEls = new Map();
  const groupBlocks = [];
  for (const group of GROUPS) {
    const label = el('div', 'palette__group-label');
    label.textContent = group;
    scroll.appendChild(label);
    const grid = el('div', 'palette__grid');
    const keys = [];
    for (const [key, def] of Object.entries(PROPS)) {
      if (def.group !== group) continue;
      const t = el('button', 'tool');
      t.innerHTML =
        `<span class="tool__icon">${def.icon}</span>` +
        `<span class="tool__name">${def.name}</span>` +
        `<span class="tool__count">0</span>`;
      t.setAttribute('data-tiptitle', `${def.icon} ${def.name}`);
      t.setAttribute('data-tip', TIPS[key] || '');
      t.addEventListener('click', () => actions.onPick(key));
      grid.appendChild(t);
      toolEls.set(key, t);
      keys.push(key);
    }
    scroll.appendChild(grid);
    groupBlocks.push({ label, grid, keys });
  }
  document.body.appendChild(palette);

  // ---- Toolbar ----------------------------------------------------------
  const toolbar = el('div', 'toolbar');
  const btnAction = btn('btn btn--go', '▶', 'Action');
  const btnReset = btn('btn', '↺', 'Reset');
  const btnRotate = btn('btn', '⟳', 'Rotate');
  const btnDelete = btn('btn btn--danger', '🗑', 'Delete');
  const btnLevels = btn('btn', '📚', 'Puzzles');
  const btnClear = btn('btn', '🧹', 'Clear');
  const btnMute = btn('btn', '🔊', 'Sound');

  btnAction.setAttribute('data-tip', 'Run the simulation and watch your contraption go. Press again to stop.');
  btnReset.setAttribute('data-tip', 'Stop and go back to building (keeps your layout).');
  btnRotate.setAttribute('data-tip', 'Rotate the selected piece. Or use the scroll wheel / [ ] keys.');
  btnDelete.setAttribute('data-tip', 'Delete the selected piece. Or press the Delete key.');
  btnLevels.setAttribute('data-tip', 'Browse puzzle challenges, or jump into free play.');
  btnClear.setAttribute('data-tip', 'Remove all the pieces you added.');
  btnMute.setAttribute('data-tip', 'Turn the sound effects on or off.');

  const grav = el('label', 'field');
  grav.innerHTML = 'Gravity ';
  grav.setAttribute('data-tip', 'How strongly gravity pulls everything down.');
  const gravInput = el('input');
  gravInput.type = 'range';
  gravInput.min = '4';
  gravInput.max = '30';
  gravInput.step = '0.5';
  gravInput.value = '16';
  grav.appendChild(gravInput);

  toolbar.append(btnAction, btnReset, divider(), btnRotate, btnDelete, divider(), grav, divider(), btnLevels, btnClear, btnMute);
  document.body.appendChild(toolbar);

  // ---- Hint, banner, toast ---------------------------------------------
  const hint = el('div', 'hint');
  document.body.appendChild(hint);

  const banner = el('div', 'banner');
  banner.innerHTML =
    '<div class="banner__main"><span class="banner__name"></span>' +
    '<span class="banner__goal"></span></div>' +
    '<div class="banner__right"><span class="banner__count"></span>' +
    '<button class="banner__btn banner__hint" data-tip="Show one way to solve this puzzle.">💡 Hint</button>' +
    '<button class="banner__btn banner__exit" data-tip="Leave the puzzle and build whatever you like.">✕ Free Play</button></div>';
  document.body.appendChild(banner);

  const toast = el('div', 'toast');
  document.body.appendChild(toast);

  // ---- Level select + win modal (created lazily) ------------------------
  const overlay = el('div', 'overlay');
  document.body.appendChild(overlay);

  // ---- wiring -----------------------------------------------------------
  btnAction.addEventListener('click', () => actions.onAction());
  btnReset.addEventListener('click', () => actions.onReset());
  btnRotate.addEventListener('click', () => actions.onRotate());
  btnDelete.addEventListener('click', () => actions.onDelete());
  btnLevels.addEventListener('click', () => actions.onOpenLevels());
  btnClear.addEventListener('click', () => actions.onClear());
  btnMute.addEventListener('click', () => {
    const isMuted = actions.onMute();
    btnMute.querySelector('.btn__icon').textContent = isMuted ? '🔇' : '🔊';
    btnMute.querySelector('.btn__label').textContent = isMuted ? 'Muted' : 'Sound';
  });
  gravInput.addEventListener('input', () => actions.onGravity(-parseFloat(gravInput.value)));
  banner.querySelector('.banner__hint').addEventListener('click', () => actions.onHint());
  banner.querySelector('.banner__exit').addEventListener('click', () => actions.onFreePlay());

  let toastTimer = null;

  const ui = {
    setBrush(key) {
      for (const [k, t] of toolEls) t.classList.toggle('active', k === key);
    },
    setRunning(running) {
      btnAction.querySelector('.btn__label').textContent = running ? 'Stop' : 'Action';
      btnAction.querySelector('.btn__icon').textContent = running ? '⏹' : '▶';
      btnAction.classList.toggle('btn--go', !running);
      btnAction.classList.toggle('btn--stop', running);
      palette.style.opacity = running ? 0.45 : 1;
      palette.style.pointerEvents = running ? 'none' : 'auto';
      btnRotate.disabled = btnDelete.disabled = running;
      [btnRotate, btnDelete].forEach((b) => (b.style.opacity = running ? 0.4 : 1));
    },
    setSelected(obj) {
      const on = !!obj;
      [btnRotate, btnDelete].forEach((b) => (b.style.opacity = on ? 1 : 0.4));
    },
    setHint(html) {
      hint.innerHTML = html;
    },
    showHint(on) {
      hint.style.display = on ? '' : 'none';
    },

    /** map = Map(key->count) for puzzle mode, or null for free sandbox. */
    setInventory(map) {
      const puzzle = !!map;
      for (const grp of groupBlocks) {
        let anyVisible = false;
        for (const key of grp.keys) {
          const t = toolEls.get(key);
          const show = !puzzle || map.has(key);
          t.style.display = show ? '' : 'none';
          if (show) anyVisible = true;
          const badge = t.querySelector('.tool__count');
          if (puzzle && map.has(key)) {
            const n = map.get(key);
            badge.textContent = n;
            badge.style.display = '';
            t.classList.toggle('tool--empty', n <= 0);
          } else {
            badge.style.display = 'none';
            t.classList.remove('tool--empty');
          }
        }
        grp.label.style.display = anyVisible ? '' : 'none';
        grp.grid.style.display = anyVisible ? '' : 'none';
      }
    },

    showBanner(level, used) {
      banner.classList.add('show');
      banner.querySelector('.banner__name').textContent = level.name;
      banner.querySelector('.banner__goal').textContent = level.goalText;
      ui.updateBanner(used, level.par);
    },
    updateBanner(used, par) {
      banner.querySelector('.banner__count').textContent = `Pieces: ${used}${par != null ? ' · par ' + par : ''}`;
    },
    hideBanner() {
      banner.classList.remove('show');
    },

    toast(msg) {
      toast.textContent = msg;
      toast.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
    },

    // ---- level select screen -------------------------------------------
    openLevelSelect(levels, solvedSet, onPick) {
      overlay.innerHTML = '';
      const card = el('div', 'modal modal--levels');
      card.innerHTML = '<h2>Choose a Puzzle</h2><p class="modal__sub">…or jump into free play and just tinker.</p>';
      const grid = el('div', 'levelgrid');

      const free = el('button', 'levelcard levelcard--free');
      free.innerHTML = '<div class="levelcard__icon">🧰</div><div class="levelcard__name">Free Play</div><div class="levelcard__blurb">Unlimited pieces, no rules.</div>';
      free.addEventListener('click', () => onPick('sandbox'));
      grid.appendChild(free);

      levels.forEach((lv, i) => {
        const c = el('button', 'levelcard');
        const solved = solvedSet.has(lv.id);
        c.innerHTML =
          `<div class="levelcard__no">Puzzle ${i + 1}${solved ? ' <span class="levelcard__check">✓</span>' : ''}</div>` +
          `<div class="levelcard__name">${lv.name}</div>` +
          `<div class="levelcard__blurb">${lv.blurb}</div>` +
          `<div class="levelcard__par">🎯 par ${lv.par}</div>`;
        c.addEventListener('click', () => onPick(lv.id));
        grid.appendChild(c);
      });
      card.appendChild(grid);
      const close = el('button', 'modal__close');
      close.textContent = '✕';
      close.addEventListener('click', () => ui.closeOverlay());
      card.appendChild(close);
      overlay.appendChild(card);
      overlay.classList.add('show');
    },

    showWin({ used, par, hasNext }, handlers) {
      overlay.innerHTML = '';
      const stars = used <= par ? 3 : used <= par + 2 ? 2 : 1;
      const card = el('div', 'modal modal--win');
      card.innerHTML =
        '<div class="win__burst">🎉</div>' +
        '<h2>Solved!</h2>' +
        `<div class="win__stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>` +
        `<p class="modal__sub">You used <b>${used}</b> piece${used === 1 ? '' : 's'} (par ${par}).</p>`;
      const row = el('div', 'modal__buttons');
      if (hasNext) row.appendChild(modalBtn('Next ▶', 'primary', handlers.onNext));
      row.appendChild(modalBtn('Retry', '', handlers.onRetry));
      row.appendChild(modalBtn('Puzzles', '', handlers.onLevels));
      row.appendChild(modalBtn('Free Play', '', handlers.onFreePlay));
      card.appendChild(row);
      overlay.appendChild(card);
      overlay.classList.add('show');
    },

    closeOverlay() {
      overlay.classList.remove('show');
      overlay.innerHTML = '';
    }
  };

  ui.setSelected(null);
  ui.setInventory(null);
  initTooltips();
  return ui;
}

/** Lightweight hover tooltips for any element with a data-tip attribute. */
function initTooltips() {
  const tip = el('div', 'tooltip');
  document.body.appendChild(tip);
  let cur = null;
  const place = (target) => {
    const r = target.getBoundingClientRect();
    const tr = tip.getBoundingClientRect();
    let left = r.left + r.width / 2 - tr.width / 2;
    let top = r.top - tr.height - 10;
    if (top < 8) top = r.bottom + 10; // flip below if no room above
    left = Math.max(8, Math.min(left, window.innerWidth - tr.width - 8));
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
  };
  const show = (target) => {
    const body = target.getAttribute('data-tip');
    if (!body) return;
    const title = target.getAttribute('data-tiptitle');
    tip.innerHTML = (title ? `<div class="tooltip__title">${title}</div>` : '') + `<div class="tooltip__body">${body}</div>`;
    tip.classList.add('show');
    place(target);
    cur = target;
  };
  const hide = () => {
    tip.classList.remove('show');
    cur = null;
  };
  document.body.addEventListener('pointerover', (e) => {
    const t = e.target.closest && e.target.closest('[data-tip]');
    if (t && t !== cur) show(t);
  });
  document.body.addEventListener('pointerout', (e) => {
    const t = e.target.closest && e.target.closest('[data-tip]');
    if (t && (!e.relatedTarget || !t.contains(e.relatedTarget))) hide();
  });
  document.body.addEventListener('pointerdown', hide, true);
  window.addEventListener('blur', hide);
}

// ---- tiny DOM helpers -----------------------------------------------------
function el(tag, cls) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  return e;
}
function btn(cls, icon, label) {
  const b = el('button', cls);
  b.innerHTML = `<span class="btn__icon">${icon}</span><span class="btn__label">${label}</span>`;
  return b;
}
function modalBtn(label, kind, fn) {
  const b = el('button', 'mbtn' + (kind ? ' mbtn--' + kind : ''));
  b.textContent = label;
  b.addEventListener('click', fn);
  return b;
}
function divider() {
  return el('div', 'toolbar__divider');
}

/** Confetti burst for reaching a goal. */
export function confetti() {
  const colors = ['#5ad1ff', '#8b5cff', '#3ddc84', '#ffcf52', '#ff6b6b'];
  for (let i = 0; i < 90; i++) {
    const c = document.createElement('div');
    const size = 6 + Math.random() * 8;
    Object.assign(c.style, {
      position: 'fixed',
      left: 50 + (Math.random() * 40 - 20) + '%',
      top: '40%',
      width: size + 'px',
      height: size * 0.5 + 'px',
      background: colors[(Math.random() * colors.length) | 0],
      borderRadius: '2px',
      zIndex: 80,
      pointerEvents: 'none',
      transform: `rotate(${Math.random() * 360}deg)`
    });
    document.body.appendChild(c);
    const dx = (Math.random() * 2 - 1) * 420;
    const dy = 320 + Math.random() * 520;
    const rot = Math.random() * 720 - 360;
    c.animate(
      [
        { transform: c.style.transform, opacity: 1 },
        { transform: `translate(${dx}px, ${dy}px) rotate(${rot}deg)`, opacity: 0 }
      ],
      { duration: 1500 + Math.random() * 1100, easing: 'cubic-bezier(.2,.6,.3,1)' }
    ).onfinish = () => c.remove();
  }
}
