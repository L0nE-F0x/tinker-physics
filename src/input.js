import * as THREE from 'three';
import { PROPS } from './props.js';
import { STAGE } from './sandbox.js';

/**
 * All pointer + keyboard interaction.
 *
 * EDIT mode:
 *   - a "brush" (chosen prop) shows a ghost preview; click places it
 *   - with no brush, click selects an object and drags it; wheel / [ ] rotate
 * RUN mode:
 *   - grab a moving object and fling it around
 */
export class Input {
  constructor(canvas, camera, sandbox, hooks = {}) {
    this.canvas = canvas;
    this.camera = camera;
    this.sandbox = sandbox;
    this.hooks = hooks;

    this.ray = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    this.hit = new THREE.Vector3();

    this.brush = null; // prop key being placed
    this.brushRot = 0;
    this.ghost = null;

    this.drag = null; // { obj, dx, dy } in edit mode
    this.grab = null; // { obj } in run mode
    this.snap = false;

    canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    canvas.addEventListener('pointermove', (e) => this.onMove(e));
    window.addEventListener('pointerup', (e) => this.onUp(e));
    canvas.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this.onKey(e));
  }

  // ---- brush ------------------------------------------------------------
  setBrush(key) {
    if (this.sandbox.running) return;
    this.clearGhost();
    this.brush = key;
    this.sandbox.deselect();
    this.hooks.onBrush?.(key);
    if (key) {
      this.ghost = PROPS[key].make();
      this.ghost.rotation.z = this.brushRot;
      makeGhost(this.ghost);
      this.sandbox.scene.add(this.ghost);
    }
  }
  clearBrush() {
    this.brush = null;
    this.clearGhost();
    this.hooks.onBrush?.(null);
  }
  clearGhost() {
    if (this.ghost) {
      this.sandbox.scene.remove(this.ghost);
      this.ghost = null;
    }
  }

  // ---- pointer math -----------------------------------------------------
  updatePlanePoint(e) {
    const r = this.canvas.getBoundingClientRect();
    this.ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    this.ndc.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    this.ray.setFromCamera(this.ndc, this.camera);
    this.ray.ray.intersectPlane(this.plane, this.hit);
    return this.hit;
  }
  pickObject() {
    this.ray.setFromCamera(this.ndc, this.camera);
    const hits = this.ray.intersectObjects(this.sandbox.pickableMeshes(), true);
    if (!hits.length) return null;
    return this.sandbox.objectFromHit(hits[0].object);
  }
  clampX(x) {
    return Math.max(-STAGE.halfW + 0.4, Math.min(STAGE.halfW - 0.4, x));
  }
  clampY(y) {
    return Math.max(STAGE.floorTop - 0.3, Math.min(STAGE.halfH + 4, y));
  }
  maybeSnap(v) {
    return this.snap ? Math.round(v * 2) / 2 : v;
  }

  // ---- events -----------------------------------------------------------
  onDown(e) {
    const p = this.updatePlanePoint(e);

    if (this.sandbox.running) {
      // grab & fling only in free-play sandbox (keeps puzzles fair)
      if (this.sandbox.mode !== 'sandbox') return;
      const obj = this.pickObject();
      if (obj && obj.body && obj.def.body === 'dynamic') this.grab = { obj };
      return;
    }

    if (this.brush) {
      const x = this.clampX(this.maybeSnap(p.x));
      const y = this.clampY(this.maybeSnap(p.y));
      const obj = this.sandbox.addObject(this.brush, x, y, this.brushRot);
      this.hooks.onPlace?.(obj);
      return;
    }

    const obj = this.pickObject();
    if (obj && !obj.locked) {
      this.sandbox.select(obj);
      this.drag = { obj, dx: obj.x - p.x, dy: obj.y - p.y };
      this.hooks.onSelect?.(obj);
    } else {
      this.sandbox.deselect();
      this.hooks.onSelect?.(null);
    }
  }

  onMove(e) {
    const p = this.updatePlanePoint(e);

    if (this.ghost) {
      this.ghost.position.set(this.clampX(this.maybeSnap(p.x)), this.clampY(this.maybeSnap(p.y)), 0);
      this.ghost.rotation.z = this.brushRot;
    }

    if (this.drag && !this.sandbox.running) {
      const x = this.maybeSnap(p.x + this.drag.dx);
      const y = this.maybeSnap(p.y + this.drag.dy);
      this.sandbox.setTransform(this.drag.obj, x, y);
      this.hooks.onSelect?.(this.drag.obj);
    }

    if (this.grab && this.sandbox.running && this.grab.obj.body) {
      const b = this.grab.obj.body;
      const pos = b.translation();
      const k = 14;
      b.setLinvel(
        { x: clampMag((p.x - pos.x) * k, 40), y: clampMag((p.y - pos.y) * k, 40), z: 0 },
        true
      );
    }
  }

  onUp() {
    this.drag = null;
    this.grab = null;
  }

  onWheel(e) {
    if (this.sandbox.running) return;
    if (this.brush || this.sandbox.selected) {
      e.preventDefault();
      const step = (Math.PI / 12) * Math.sign(e.deltaY);
      if (this.brush) {
        this.brushRot += step;
      } else if (this.sandbox.selected) {
        const o = this.sandbox.selected;
        this.sandbox.setTransform(o, o.x, o.y, o.rot + step);
        this.hooks.onSelect?.(o);
      }
    }
  }

  rotateSelected(dir = 1) {
    const o = this.sandbox.selected;
    if (!o || this.sandbox.running) return;
    this.sandbox.setTransform(o, o.x, o.y, o.rot + (Math.PI / 12) * dir);
    this.hooks.onSelect?.(o);
  }
  deleteSelected() {
    if (this.sandbox.selected && !this.sandbox.running) {
      this.sandbox.removeObject(this.sandbox.selected);
      this.hooks.onSelect?.(null);
    }
  }

  onKey(e) {
    if (e.key === 'Escape') {
      if (this.brush) this.clearBrush();
      else this.sandbox.deselect();
      this.hooks.onSelect?.(null);
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      this.deleteSelected();
    } else if (e.key === '[' || e.key === ',') {
      this.rotateSelected(1);
    } else if (e.key === ']' || e.key === '.') {
      this.rotateSelected(-1);
    } else if (e.key === 'r' || e.key === 'R') {
      this.rotateSelected(1);
    }
  }
}

function makeGhost(mesh) {
  mesh.traverse((c) => {
    if (c.isMesh) {
      c.castShadow = false;
      c.receiveShadow = false;
      const mats = Array.isArray(c.material) ? c.material : [c.material];
      for (const m of mats) {
        if (!m) continue;
        m.transparent = true;
        m.opacity = 0.5;
        m.depthWrite = false;
      }
    }
  });
}
function clampMag(v, max) {
  return Math.max(-max, Math.min(max, v));
}
