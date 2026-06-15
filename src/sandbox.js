import * as THREE from 'three';
import { RAPIER } from './physics.js';
import { PROPS } from './props.js';
import { FireSystem } from './fire.js';
import { Sfx, playSfx } from './sound.js';
import { enableBloom } from './scene.js';
import { floorTexture, woodTexture } from './textures.js';

const FIXED_DT = 1 / 120;

// Build-area bounds (world units). Everything lives on the z = 0 plane.
export const STAGE = {
  halfW: 12.5,
  halfH: 7.5,
  floorTop: -6.6,
  depth: 1.0
};

let nextId = 1;

/**
 * Owns the world of placed objects and switches between EDIT (frozen, you
 * arrange things) and RUN (Rapier simulates everything).
 */
export class Sandbox {
  constructor(ctx) {
    this.scene = ctx.scene;
    this.camera = ctx.camera;
    this.gravity = ctx.gravity;
    this.onGoal = ctx.onGoal || (() => {});
    this.onWin = ctx.onWin || (() => {});
    this.onInventory = ctx.onInventory || (() => {});

    this.objects = [];
    this.decor = []; // run-time cosmetic meshes (fulcrums…)
    this.world = null;
    this.running = false;
    this.selected = null;
    this._acc = 0;

    // puzzle state
    this.mode = 'sandbox'; // 'sandbox' | 'puzzle'
    this.level = null;
    this.inventory = null; // Map(key -> remaining), null in sandbox
    this.solved = false;

    this.buildStageVisuals();
  }

  // ---- Static stage (floor / walls / backdrop) --------------------------
  buildStageVisuals() {
    const g = new THREE.Group();
    this.scene.add(g);

    // Back panel — soft radial spotlight gradient for depth/focus
    const back = new THREE.Mesh(
      new THREE.PlaneGeometry(STAGE.halfW * 2 + 10, STAGE.halfH * 2 + 12),
      new THREE.MeshStandardMaterial({ map: makeBackTexture(), roughness: 1 })
    );
    back.position.set(0, 0, -1.6);
    back.receiveShadow = true;
    g.add(back);

    // Faint blueprint grid on the back panel
    const grid = new THREE.GridHelper(STAGE.halfW * 2, 25, 0x3a4a78, 0x232c4a);
    grid.rotation.x = Math.PI / 2;
    grid.position.set(0, 0, -1.45);
    grid.material.opacity = 0.18;
    grid.material.transparent = true;
    g.add(grid);

    // Floor — wood planks
    const floorH = 1.2;
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x9c7748, roughness: 0.85, map: floorTexture(10) });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(STAGE.halfW * 2 + 1.0, floorH, STAGE.depth * 2 + 0.6), floorMat);
    floor.position.set(0, STAGE.floorTop - floorH / 2, 0);
    floor.receiveShadow = true;
    floor.castShadow = true;
    g.add(floor);

    // Side walls — dark wood frame
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 0.8, map: woodTexture(true) });
    const wallH = STAGE.halfH * 2 + 2;
    const mkWall = (x) => {
      const w = new THREE.Mesh(new THREE.BoxGeometry(1.0, wallH, STAGE.depth * 2 + 0.6), wallMat);
      w.position.set(x, STAGE.floorTop + wallH / 2 - 0.6, 0);
      w.receiveShadow = true;
      w.castShadow = true;
      g.add(w);
    };
    mkWall(-STAGE.halfW - 0.5);
    mkWall(STAGE.halfW + 0.5);

    this.stageGroup = g;
  }

  buildStageBodies() {
    const R = RAPIER;
    const floorH = 1.2;
    // Floor
    const fb = this.world.createRigidBody(
      R.RigidBodyDesc.fixed().setTranslation(0, STAGE.floorTop - floorH / 2, 0)
    );
    this.world.createCollider(
      R.ColliderDesc.cuboid(STAGE.halfW + 0.5, floorH / 2, STAGE.depth + 0.3)
        .setFriction(0.7)
        .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS),
      fb
    );
    // Walls
    const wallH = STAGE.halfH * 2 + 2;
    const mkWall = (x) => {
      const b = this.world.createRigidBody(
        R.RigidBodyDesc.fixed().setTranslation(x, STAGE.floorTop + wallH / 2 - 0.6, 0)
      );
      this.world.createCollider(R.ColliderDesc.cuboid(0.5, wallH / 2, STAGE.depth + 0.3), b);
    };
    mkWall(-STAGE.halfW - 0.5);
    mkWall(STAGE.halfW + 0.5);
  }

  // ---- Object management (EDIT mode) ------------------------------------
  addObject(key, x, y, rot = 0, opts = {}) {
    const def = PROPS[key];
    if (!def) return null;
    // Enforce the puzzle inventory unless this is a level's own fixed piece.
    if (this.mode === 'puzzle' && !opts.ignoreInventory && this.inventory) {
      const left = this.inventory.get(key) || 0;
      if (left <= 0) return null;
      this.inventory.set(key, left - 1);
    }
    const mesh = def.make();
    mesh.position.set(x, y, 0);
    mesh.rotation.z = rot;
    const obj = { id: nextId++, key, def, mesh, x, y, rot, locked: !!opts.locked };
    mesh.userData.obj = obj;
    mesh.traverse((c) => (c.userData.obj = obj));
    if (def.glow) enableBloom(mesh); // only flagged pieces bloom
    this.scene.add(mesh);
    this.objects.push(obj);
    // notify AFTER push so piecesUsed() is accurate (skip level's own pieces)
    if (this.mode === 'puzzle' && !opts.ignoreInventory) this.notifyInventory();
    return obj;
  }

  removeObject(obj, force = false) {
    if (!obj) return;
    if (obj.locked && !force) return; // can't delete level pieces
    if (this.selected === obj) this.deselect();
    const refund = !force && this.mode === 'puzzle' && this.inventory && this.inventory.has(obj.key);
    if (refund) this.inventory.set(obj.key, (this.inventory.get(obj.key) || 0) + 1);
    this.scene.remove(obj.mesh);
    disposeMesh(obj.mesh);
    this.objects = this.objects.filter((o) => o !== obj);
    // notify AFTER removal so piecesUsed() is accurate
    if (refund) this.notifyInventory();
  }

  clearObjects() {
    if (this.running) this.stop();
    for (const o of [...this.objects]) this.removeObject(o, true);
  }

  // ---- Levels / modes ---------------------------------------------------
  loadLevel(level) {
    this.clearObjects();
    this.mode = 'puzzle';
    this.level = level;
    this.solved = false;
    this.inventory = new Map(level.inventory.map((i) => [i.key, i.count]));
    for (const f of level.fixed) {
      this.addObject(f.key, f.x, f.y, f.rot || 0, { locked: true, ignoreInventory: true });
    }
    this.notifyInventory();
  }

  loadSandbox() {
    this.clearObjects();
    this.mode = 'sandbox';
    this.level = null;
    this.inventory = null;
    this.solved = false;
    this.notifyInventory();
  }

  /** Remove the player's pieces and refill the inventory (retry a puzzle). */
  resetLevel() {
    if (this.running) this.stop();
    if (!this.level) return;
    for (const o of [...this.objects]) {
      if (!o.locked) this.removeObject(o, true);
    }
    this.solved = false;
    this.inventory = new Map(this.level.inventory.map((i) => [i.key, i.count]));
    this.notifyInventory();
  }

  inventoryLeft(key) {
    if (this.mode !== 'puzzle' || !this.inventory) return Infinity;
    return this.inventory.get(key) || 0;
  }
  piecesUsed() {
    return this.objects.filter((o) => !o.locked).length;
  }
  notifyInventory() {
    this.onInventory(this.inventory, this);
  }

  handleGoal(msg) {
    Sfx.ding();
    this.onGoal(msg);
    if (this.mode === 'puzzle' && !this.solved) {
      this.solved = true;
      Sfx.win();
      this.onWin({ level: this.level, used: this.piecesUsed(), par: this.level.par });
    }
  }

  setTransform(obj, x, y, rot) {
    obj.x = clamp(x, -STAGE.halfW + 0.4, STAGE.halfW - 0.4);
    obj.y = clamp(y, STAGE.floorTop - 0.5, STAGE.halfH + 4);
    if (rot !== undefined) obj.rot = rot;
    obj.mesh.position.set(obj.x, obj.y, 0);
    obj.mesh.rotation.z = obj.rot;
  }

  // ---- Selection --------------------------------------------------------
  select(obj) {
    if (this.selected === obj) return;
    this.deselect();
    this.selected = obj;
    if (obj) setHighlight(obj.mesh, true);
  }
  deselect() {
    if (this.selected) setHighlight(this.selected.mesh, false);
    this.selected = null;
  }

  objectFromHit(o3d) {
    let n = o3d;
    while (n) {
      if (n.userData && n.userData.obj) return n.userData.obj;
      n = n.parent;
    }
    return null;
  }

  pickableMeshes() {
    return this.objects.map((o) => o.mesh);
  }

  // ---- RUN mode ---------------------------------------------------------
  start() {
    if (this.running || this.objects.length === 0) return;
    this.deselect();
    const R = RAPIER;
    this.world = new R.World({ x: 0, y: this.gravity, z: 0 });
    this.world.timestep = FIXED_DT;
    this.buildStageBodies();

    const addDecor = (m) => {
      this.scene.add(m);
      this.decor.push(m);
    };

    for (const obj of this.objects) {
      const def = obj.def;
      const desc =
        def.body === 'dynamic'
          ? R.RigidBodyDesc.dynamic()
          : def.body === 'kinematic'
            ? R.RigidBodyDesc.kinematicPositionBased()
            : R.RigidBodyDesc.fixed();
      desc.setTranslation(obj.x, obj.y, 0);
      desc.setRotation(qZ(obj.rot));
      if (def.linearDamping) desc.setLinearDamping(def.linearDamping);
      if (def.angularDamping) desc.setAngularDamping(def.angularDamping);
      if (def.noSleep) desc.setCanSleep(false);
      const body = this.world.createRigidBody(desc);
      if (def.body === 'dynamic') {
        // Plane-lock free bodies to the z=0 build plane. Revolute-jointed
        // bodies (freeBody) must NOT be locked — the lock fights the joint and
        // freezes the swing; the joint itself keeps them in-plane.
        if (!def.freeBody) {
          body.setEnabledTranslations(true, true, false, false);
          body.setEnabledRotations(false, false, true, false);
        }
        if (def.ccd) body.enableCcd(true);
      }
      for (const cdesc of def.collider(R)) {
        if (cdesc) {
          cdesc.setActiveEvents(R.ActiveEvents.COLLISION_EVENTS);
          this.world.createCollider(cdesc, body);
        }
      }
      obj.body = body;
      obj.ctx = null; // behavior state, lazily created
      obj.extra = []; // extra synced {mesh, body} pairs (cradle, chain…)
      if (def.attach) {
        const registerBody = (m, b) => {
          this.scene.add(m);
          obj.extra.push({ mesh: m, body: b });
        };
        def.attach({
          R,
          world: this.world,
          body,
          mesh: obj.mesh,
          x: obj.x,
          y: obj.y,
          rot: obj.rot,
          scene: this.scene,
          addDecor,
          registerBody
        });
      }
    }

    this.fire = new FireSystem({ scene: this.scene, world: this.world });
    this.fire.build(this.objects);

    this.eventQueue = new RAPIER.EventQueue(true);
    this.signals = { power: false }; // shared bus for switches → gates

    this.running = true;
    this._acc = 0;
  }

  stop() {
    this.running = false;
    if (this.fire) {
      this.fire.clear();
      this.fire = null;
    }
    // restore meshes (incl. visuals that fire may have changed)
    for (const obj of this.objects) {
      obj.mesh.position.set(obj.x, obj.y, 0);
      obj.mesh.rotation.set(0, 0, obj.rot);
      restoreVisuals(obj.mesh);
      if (obj.extra) {
        for (const e of obj.extra) {
          this.scene.remove(e.mesh);
          disposeMesh(e.mesh);
        }
        obj.extra = null;
      }
      obj.body = null;
      obj.ctx = null;
    }
    for (const m of this.decor) {
      this.scene.remove(m);
      disposeMesh(m);
    }
    this.decor = [];
    if (this.eventQueue) {
      this.eventQueue.free?.();
      this.eventQueue = null;
    }
    if (this.world) {
      this.world.free?.();
      this.world = null;
    }
  }

  setGravity(g) {
    this.gravity = g;
    if (this.world) {
      try {
        this.world.gravity = { x: 0, y: g, z: 0 };
      } catch {
        /* applies on next run */
      }
    }
  }

  // ---- Per-frame update -------------------------------------------------
  update(dt, elapsed) {
    if (this.running && this.world) {
      this._acc += Math.min(dt, 0.05);
      this._impactBudget = 5; // cap collision sounds per frame
      let steps = 0;
      while (this._acc >= FIXED_DT && steps < 6) {
        this.resetUserForces(); // addForce accumulates across steps otherwise
        this.runBehaviors(elapsed);
        this.world.step(this.eventQueue);
        this.handleImpacts();
        this.fire?.update(FIXED_DT);
        this._acc -= FIXED_DT;
        steps++;
      }
      // sync meshes to physics
      for (const obj of this.objects) {
        if (obj.body) {
          const t = obj.body.translation();
          const r = obj.body.rotation();
          obj.mesh.position.set(t.x, t.y, t.z);
          obj.mesh.quaternion.set(r.x, r.y, r.z, r.w);
        }
        if (obj.extra) {
          for (const e of obj.extra) {
            const t = e.body.translation();
            const r = e.body.rotation();
            e.mesh.position.set(t.x, t.y, t.z);
            e.mesh.quaternion.set(r.x, r.y, r.z, r.w);
          }
        }
      }
    }
    // cosmetic animation (always)
    for (const obj of this.objects) {
      if (obj.def.animate) obj.def.animate(obj.mesh, elapsed, this.running);
    }
  }

  /** Clear per-step user forces so addForce() in behaviors doesn't pile up. */
  resetUserForces() {
    for (const obj of this.objects) {
      if (obj.body && obj.body.isDynamic()) {
        obj.body.resetForces(false);
        obj.body.resetTorques(false);
      }
      if (obj.extra) {
        for (const e of obj.extra) {
          if (e.body.isDynamic()) {
            e.body.resetForces(false);
            e.body.resetTorques(false);
          }
        }
      }
    }
  }

  /** Play scaled thuds for collisions that started this step. */
  handleImpacts() {
    if (!this.eventQueue) return;
    this.eventQueue.drainCollisionEvents((h1, h2, started) => {
      if (!started || this._impactBudget <= 0) return;
      const c1 = this.world.getCollider(h1);
      const c2 = this.world.getCollider(h2);
      if (!c1 || !c2) return;
      const b1 = c1.parent();
      const b2 = c2.parent();
      const v1 = b1 ? b1.linvel() : { x: 0, y: 0 };
      const v2 = b2 ? b2.linvel() : { x: 0, y: 0 };
      const rel = Math.hypot(v1.x - v2.x, v1.y - v2.y);
      if (rel < 2.2) return; // ignore resting jitter
      Sfx.impact(Math.min(1, (rel - 2) / 12));
      this._impactBudget--;
    });
  }

  behaviorCtx(obj, elapsed) {
    if (!obj.ctx) obj.ctx = {};
    const ctx = obj.ctx;
    ctx.self = obj.body;
    ctx.mesh = obj.mesh;
    ctx.bodies = this.objects;
    ctx.world = this.world;
    ctx.RAPIER = RAPIER;
    ctx.R = RAPIER;
    ctx.dt = FIXED_DT;
    ctx.gravity = this.gravity;
    ctx.time = elapsed;
    ctx.signals = this.signals;
    ctx.trigger = (msg) => this.handleGoal(msg);
    ctx.sfx = (name, arg) => playSfx(name, arg);
    return ctx;
  }

  runBehaviors(elapsed) {
    // Pre-pass: switches (sense) set the shared signal bus before gates read it.
    this.signals.power = false;
    for (const obj of this.objects) {
      if (obj.def.sense) obj.def.sense(this.behaviorCtx(obj, elapsed));
    }
    for (const obj of this.objects) {
      if (obj.def.behavior) obj.def.behavior(this.behaviorCtx(obj, elapsed));
    }
  }
}

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------
function qZ(rot) {
  return { x: 0, y: 0, z: Math.sin(rot / 2), w: Math.cos(rot / 2) };
}
function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function setHighlight(mesh, on) {
  mesh.traverse((c) => {
    if (!c.isMesh) return;
    const mats = Array.isArray(c.material) ? c.material : [c.material];
    for (const m of mats) {
      if (!m) continue;
      if (on) {
        if (m.userData._oe === undefined) {
          m.userData._oe = m.emissive ? m.emissive.getHex() : 0x000000;
          m.userData._oi = m.emissiveIntensity ?? 1;
        }
        if (m.emissive) {
          m.emissive.setHex(0x2a6cff);
          m.emissiveIntensity = 0.6;
        }
      } else if (m.userData._oe !== undefined) {
        if (m.emissive) {
          m.emissive.setHex(m.userData._oe);
          m.emissiveIntensity = m.userData._oi;
        }
        delete m.userData._oe;
        delete m.userData._oi;
      }
    }
  });
}

/** Soft radial backdrop (lit centre, dark edges) for depth and focus. */
function makeBackTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#0d1120';
  x.fillRect(0, 0, 512, 512);
  const g = x.createRadialGradient(256, 235, 30, 256, 256, 370);
  g.addColorStop(0, '#27314d');
  g.addColorStop(0.6, '#161d31');
  g.addColorStop(1, '#0b0f1c');
  x.fillStyle = g;
  x.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Undo any visibility changes that run-mode made (burnt rope/fuse, previews). */
function restoreVisuals(mesh) {
  if (mesh.userData.rope) mesh.userData.rope.visible = true;
  if (mesh.userData.segments) for (const s of mesh.userData.segments) (s.visible = true);
  if (mesh.userData.preview) mesh.userData.preview.visible = true;
}

function disposeMesh(mesh) {
  mesh.traverse((c) => {
    if (c.geometry) c.geometry.dispose();
    if (c.material) {
      const mats = Array.isArray(c.material) ? c.material : [c.material];
      mats.forEach((m) => m && m.dispose());
    }
  });
}
