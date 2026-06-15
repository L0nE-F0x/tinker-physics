import './style.css';
import * as THREE from 'three';
import { initPhysics, DEFAULT_GRAVITY } from './physics.js';
import { createScene } from './scene.js';
import { Sandbox } from './sandbox.js';
import { Input } from './input.js';
import { buildUI, confetti } from './ui.js';
import { PROPS } from './props.js';
import { LEVELS, levelById, nextLevel } from './levels.js';
import { initAudio, setMuted, isMuted, Sfx } from './sound.js';

const HINTS = {
  edit: 'Pick a piece on the left → click the stage to place it. <kbd>scroll</kbd> or <kbd>[</kbd> <kbd>]</kbd> to rotate. Press <b>Action ▶</b> — or try <b>📚 Puzzles</b>',
  selected: 'Selected — drag to move, <kbd>scroll</kbd> to rotate, <kbd>Delete</kbd> to remove. <kbd>Esc</kbd> to deselect',
  placing: (n) => `Placing <b>${n}</b> — click to drop, <kbd>scroll</kbd> to rotate, <kbd>Esc</kbd> to stop`,
  running: 'Running! 🟢 Grab and fling pieces with the mouse. Press <b>Stop ⏹</b> to edit again'
};

const solved = new Set();

async function boot() {
  const canvas = document.getElementById('stage');
  await initPhysics();
  initAudio();
  const { renderer, scene, camera, render } = createScene(canvas);

  const sandbox = new Sandbox({
    scene,
    camera,
    gravity: DEFAULT_GRAVITY,
    onGoal: (msg) => {
      ui.toast(msg);
      confetti();
    },
    onWin: (payload) => {
      solved.add(payload.level.id);
      ui.showWin(
        { used: payload.used, par: payload.par, hasNext: !!nextLevel(payload.level.id) },
        {
          onNext: () => {
            const nx = nextLevel(payload.level.id);
            ui.closeOverlay();
            if (nx) loadPuzzle(nx.id);
          },
          onRetry: () => {
            ui.closeOverlay();
            stop();
            sandbox.resetLevel();
          },
          onLevels: () => {
            ui.closeOverlay();
            openLevels();
          },
          onFreePlay: () => {
            ui.closeOverlay();
            enterFreePlay();
          }
        }
      );
    },
    onInventory: () => {
      ui.setInventory(sandbox.inventory);
      if (sandbox.mode === 'puzzle' && sandbox.level) {
        ui.updateBanner(sandbox.piecesUsed(), sandbox.level.par);
      }
    }
  });

  const input = new Input(canvas, camera, sandbox, {
    onBrush: (key) => {
      ui.setBrush(key);
      if (sandbox.mode === 'sandbox') ui.setHint(key ? HINTS.placing(PROPS[key].name) : HINTS.edit);
    },
    onSelect: (obj) => {
      ui.setSelected(obj);
      if (sandbox.mode === 'sandbox' && !sandbox.running) ui.setHint(obj ? HINTS.selected : HINTS.edit);
    },
    onPlace: (obj) => {
      if (!obj) {
        ui.toast('No more of those left');
        return;
      }
      Sfx.place();
      if (sandbox.mode === 'puzzle' && input.brush && sandbox.inventoryLeft(input.brush) <= 0) {
        input.clearBrush();
      }
    }
  });

  const ui = buildUI({
    onPick: (key) => {
      if (sandbox.running) return;
      if (sandbox.mode === 'puzzle' && sandbox.inventoryLeft(key) <= 0 && input.brush !== key) {
        ui.toast('No more of those left');
        return;
      }
      if (input.brush === key) input.clearBrush();
      else input.setBrush(key);
    },
    onAction: () => (sandbox.running ? stop() : start()),
    onReset: () => stop(),
    onRotate: () => input.rotateSelected(1),
    onDelete: () => input.deleteSelected(),
    onClear: () => {
      if (sandbox.mode === 'puzzle') sandbox.resetLevel();
      else {
        sandbox.clearObjects();
        ui.setHint(HINTS.edit);
      }
      ui.setRunning(false);
    },
    onGravity: (g) => sandbox.setGravity(g),
    onMute: () => {
      setMuted(!isMuted());
      return isMuted();
    },
    onOpenLevels: () => openLevels(),
    onHint: () => {
      if (!sandbox.level) return;
      stop();
      sandbox.resetLevel();
      for (const p of sandbox.level.solution || []) {
        sandbox.addObject(p.key, p.x, p.y, p.rot || 0);
      }
      ui.toast('💡 Here is one solution…');
      start();
    },
    onFreePlay: () => enterFreePlay()
  });

  // ---- mode helpers -----------------------------------------------------
  function start() {
    input.clearBrush();
    sandbox.start();
    ui.setRunning(true);
    if (sandbox.mode === 'sandbox') ui.setHint(HINTS.running);
  }
  function stop() {
    sandbox.stop();
    ui.setRunning(false);
    if (sandbox.mode === 'sandbox') ui.setHint(HINTS.edit);
  }
  function enterFreePlay() {
    sandbox.stop();
    sandbox.loadSandbox();
    seedDemo(sandbox);
    ui.hideBanner();
    ui.showHint(true);
    ui.setHint(HINTS.edit);
    ui.setRunning(false);
    ui.setBrush(null);
  }
  function loadPuzzle(id) {
    const lv = levelById(id);
    if (!lv) return;
    sandbox.stop();
    sandbox.loadLevel(lv);
    ui.showHint(false);
    ui.showBanner(lv, sandbox.piecesUsed());
    ui.setInventory(sandbox.inventory);
    ui.setRunning(false);
    ui.setBrush(null);
    ui.toast(`Puzzle: ${lv.name}`);
  }
  function openLevels() {
    stop();
    ui.openLevelSelect(LEVELS, solved, (id) => {
      ui.closeOverlay();
      if (id === 'sandbox') enterFreePlay();
      else loadPuzzle(id);
    });
  }

  // ---- start in free play with a demo ----------------------------------
  sandbox.loadSandbox();
  seedDemo(sandbox);
  ui.setInventory(null);
  ui.setRunning(false);
  ui.setHint(HINTS.edit);
  document.getElementById('loading')?.classList.add('hidden');

  // ---- render loop ------------------------------------------------------
  const clock = new THREE.Clock();
  function frame() {
    if (!window.__renderPaused) {
      const dt = clock.getDelta();
      const elapsed = clock.getElapsedTime();
      sandbox.update(dt, elapsed);
      render();
    }
    requestAnimationFrame(frame);
  }
  frame();

  window.__sandbox = sandbox;
}

function seedDemo(sb) {
  sb.addObject('trampoline', -9.5, -5.2);
  sb.addObject('bouncy', -9.5, 2.5);
  sb.addObject('ramp', -4.6, -5.4);
  sb.addObject('bowling', -5.8, -1.5);
  sb.addObject('domino', -1.6, -5.85);
  sb.addObject('domino', -0.8, -5.85);
  sb.addObject('domino', 0.0, -5.85);
  sb.addObject('domino', 0.8, -5.85);
  sb.addObject('seesaw', 4.6, -5.6);
  sb.addObject('crate', 3.3, -4.7);
  sb.addObject('steelball', 5.9, 2.5);
  sb.addObject('bell', 9.6, -2.6);
  sb.addObject('basket', 9.6, -6.0);
}

boot();
