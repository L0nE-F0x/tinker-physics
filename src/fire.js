import * as THREE from 'three';
import { RAPIER } from './physics.js';
import { Sfx } from './sound.js';
import { enableBloom } from './scene.js';

/**
 * The fire system: lets flames ignite flammable pieces, fire travel along a
 * fuse, and a burnt rope release whatever it was holding.
 *
 * A piece opts in with a `fire` descriptor in props.js:
 *   fire: {
 *     source: true,                  // permanent heat (a lit candle)
 *     burnTime: 1.2,                 // seconds each node burns
 *     nodes(obj) { return [ { x, y, seg?, neighbors? } ] },  // LOCAL points
 *     onBurnt(obj, env) { ... }      // fired when a node finishes burning
 *   }
 *
 * Each "node" is a flammable point. Sources continuously ignite nearby nodes
 * on OTHER pieces; when a node finishes burning it ignites its in-piece
 * `neighbors` (so fire travels a fuse) and any nearby node on other pieces
 * (so a burning fuse can light the next thing).
 */

const CROSS_RADIUS = 0.9; // how close a flame must be to ignite another piece

export class FireSystem {
  constructor({ scene, world }) {
    this.scene = scene;
    this.world = world;
    this.nodes = [];
    this.flames = [];
    this.active = false;
    this._t = 0;
  }

  build(objects) {
    this.nodes = [];
    for (const obj of objects) {
      const fdef = obj.def.fire;
      if (!fdef || !obj.body) continue;
      const local = fdef.nodes ? fdef.nodes(obj) || [] : [];
      const created = [];
      for (const ln of local) {
        const w = toWorld(obj, ln.x, ln.y);
        const node = {
          obj,
          x: w.x,
          y: w.y,
          state: fdef.source ? 'source' : 'unlit',
          t: 0,
          burnTime: fdef.burnTime ?? 1.2,
          onBurnt: fdef.onBurnt || null,
          segMesh:
            ln.seg != null && obj.mesh.userData.segments ? obj.mesh.userData.segments[ln.seg] : null,
          neighborIdx: ln.neighbors || [],
          neighbors: [],
          flameMesh: null
        };
        created.push(node);
        this.nodes.push(node);
      }
      for (let i = 0; i < created.length; i++) {
        created[i].neighbors = created[i].neighborIdx.map((j) => created[j]).filter(Boolean);
      }
    }
    this.active = this.nodes.length > 0;
  }

  ignite(node) {
    if (node.state === 'unlit') {
      node.state = 'burning';
      node.t = node.burnTime;
    }
  }

  update(dt) {
    if (!this.active) return;

    // Sources continuously ignite nearby nodes on other pieces.
    for (const s of this.nodes) {
      if (s.state !== 'source') continue;
      for (const n of this.nodes) {
        if (n.state !== 'unlit' || n.obj === s.obj) continue;
        if (dist2(s, n) < CROSS_RADIUS * CROSS_RADIUS) this.ignite(n);
      }
    }

    // Advance burning nodes.
    for (const n of this.nodes) {
      if (n.state !== 'burning') continue;
      n.t -= dt;
      if (n.t <= 0) this.burnOut(n);
    }

    this.updateFlames(dt);
  }

  burnOut(node) {
    node.state = 'burnt';
    if (node.segMesh) node.segMesh.visible = false;
    if (node.onBurnt) {
      node.onBurnt(node.obj, {
        R: RAPIER,
        world: this.world,
        body: node.obj.body,
        scene: this.scene
      });
    }
    for (const nb of node.neighbors) this.ignite(nb);
    for (const n of this.nodes) {
      if (n.state !== 'unlit' || n.obj === node.obj) continue;
      if (dist2(node, n) < CROSS_RADIUS * CROSS_RADIUS) this.ignite(n);
    }
  }

  updateFlames(dt) {
    this._t += dt;
    let anyBurning = false;
    for (const n of this.nodes) {
      if (n.state === 'burning') {
        anyBurning = true;
        if (!n.flameMesh) {
          n.flameMesh = makeFlameMesh();
          n.flameMesh.position.set(n.x, n.y, 0.25);
          enableBloom(n.flameMesh);
          this.scene.add(n.flameMesh);
          this.flames.push(n.flameMesh);
        }
        const k = 1 + Math.sin(this._t * 22 + n.x * 3) * 0.2;
        n.flameMesh.scale.set(0.9, k, 0.9);
        n.flameMesh.rotation.z = Math.sin(this._t * 14 + n.y) * 0.12;
      } else if (n.flameMesh) {
        this.scene.remove(n.flameMesh);
        n.flameMesh = null;
      }
    }
    // crackle while anything burns (throttled)
    this._crackle = (this._crackle || 0) + dt;
    if (anyBurning && this._crackle > 0.11) {
      this._crackle = 0;
      Sfx.fuse();
    }
  }

  clear() {
    for (const f of this.flames) this.scene.remove(f);
    this.flames = [];
    this.nodes = [];
    this.active = false;
  }
}

function toWorld(obj, lx, ly) {
  const c = Math.cos(obj.rot);
  const s = Math.sin(obj.rot);
  return { x: obj.x + lx * c - ly * s, y: obj.y + lx * s + ly * c };
}
function dist2(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

/** A little two-layer flame (unlit/basic so it stays bright and blooms). */
export function makeFlameMesh(scale = 1) {
  const g = new THREE.Group();
  const outer = new THREE.Mesh(
    new THREE.ConeGeometry(0.14 * scale, 0.42 * scale, 12),
    new THREE.MeshBasicMaterial({ color: 0xff7b1a })
  );
  outer.position.y = 0.21 * scale;
  const inner = new THREE.Mesh(
    new THREE.ConeGeometry(0.07 * scale, 0.26 * scale, 12),
    new THREE.MeshBasicMaterial({ color: 0xffe24a })
  );
  inner.position.y = 0.17 * scale;
  g.add(outer, inner);
  return g;
}
