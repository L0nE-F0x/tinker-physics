import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { makeFlameMesh } from './fire.js';
import { woodTexture, stoneTexture, noiseTexture } from './textures.js';

/**
 * The prop registry.
 *
 * Every buildable object is described once here. A prop knows how to:
 *   - make()      build its Three.js mesh (cosmetic)
 *   - collider()  describe its Rapier collider(s) (physics shape)
 *   - body        whether it is 'dynamic' (falls/moves) or 'fixed' (anchored)
 *   - attach()    optionally create joints / motors / decorative parts at run
 *   - behavior()  optionally apply forces each physics step (wind, buoyancy…)
 *   - animate()   optional cosmetic animation (spinning blades, scrolling belt)
 *
 * Adding a new toy is just adding one more entry to PROPS.
 */

// ---------------------------------------------------------------------------
// Material helpers — solid PBR colours that look great under the room env map.
// ---------------------------------------------------------------------------
const M = {
  wood: () =>
    new THREE.MeshStandardMaterial({
      color: 0xc69a64,
      roughness: 0.78,
      metalness: 0.0,
      map: woodTexture(false),
      roughnessMap: noiseTexture()
    }),
  woodDark: () =>
    new THREE.MeshStandardMaterial({
      color: 0x9a6b3e,
      roughness: 0.72,
      metalness: 0.0,
      map: woodTexture(true),
      roughnessMap: noiseTexture()
    }),
  stone: () =>
    new THREE.MeshStandardMaterial({
      color: 0x9aa0ad,
      roughness: 0.9,
      metalness: 0.0,
      map: stoneTexture(),
      roughnessMap: noiseTexture()
    }),
  steel: () => new THREE.MeshStandardMaterial({ color: 0xc9d2dc, roughness: 0.22, metalness: 1.0 }),
  darkMetal: () => new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.3, metalness: 0.9 }),
  rubber: (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.0 }),
  plastic: (c) =>
    new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.35, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.25 }),
  glass: () =>
    new THREE.MeshPhysicalMaterial({
      color: 0xcfe8ff,
      roughness: 0.05,
      metalness: 0,
      transmission: 0.9,
      thickness: 0.5,
      ior: 1.45
    }),
  gold: () =>
    new THREE.MeshStandardMaterial({
      color: 0xffcf52,
      roughness: 0.25,
      metalness: 1.0,
      emissive: 0x5a3d00,
      emissiveIntensity: 0.4
    }),
  belt: () => new THREE.MeshStandardMaterial({ color: 0x23262e, roughness: 0.9 })
};

// ---------------------------------------------------------------------------
// Mesh helpers
// ---------------------------------------------------------------------------
function rbox(w, h, d, mat) {
  const r = Math.min(0.09, Math.min(w, h, d) * 0.28);
  const geo = new RoundedBoxGeometry(w, h, d, 3, r);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
function ball(r, mat, seg = 32) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
function cyl(r, h, mat, axis = 'y') {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 28), mat);
  if (axis === 'z') mesh.rotation.x = Math.PI / 2;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// Box helper that returns a desc factory tied to half-extents.
const cuboid = (R, hx, hy, hz) => R.ColliderDesc.cuboid(hx, hy, hz);

// ---------------------------------------------------------------------------
// Behavior helpers
// ---------------------------------------------------------------------------
function rotateVec(q, x, y, z) {
  // rotate (x,y,z) by quaternion q
  const ix = q.w * x + q.y * z - q.z * y;
  const iy = q.w * y + q.z * x - q.x * z;
  const iz = q.w * z + q.x * y - q.y * x;
  const iw = -q.x * x - q.y * y - q.z * z;
  return {
    x: ix * q.w + iw * -q.x + iy * -q.z - iz * -q.y,
    y: iy * q.w + iw * -q.y + iz * -q.x - ix * -q.z,
    z: iz * q.w + iw * -q.z + ix * -q.y - iy * -q.x
  };
}

// ===========================================================================
// PROP DEFINITIONS
// ===========================================================================
export const PROPS = {
  // ----------------------------- BALLS -----------------------------------
  bowling: {
    name: 'Bowling Ball',
    icon: '🎳',
    group: 'Balls',
    body: 'dynamic',
    ccd: true,
    make: () => ball(0.5, new THREE.MeshStandardMaterial({ color: 0x141833, roughness: 0.18, metalness: 0.2 })),
    collider: (R) => [R.ColliderDesc.ball(0.5).setDensity(7).setRestitution(0.12).setFriction(0.5)]
  },
  marble: {
    name: 'Marble',
    icon: '🔮',
    group: 'Balls',
    body: 'dynamic',
    ccd: true,
    make: () => ball(0.28, M.glass()),
    collider: (R) => [R.ColliderDesc.ball(0.28).setDensity(2.6).setRestitution(0.45).setFriction(0.25)]
  },
  steelball: {
    name: 'Steel Ball',
    icon: '⚫',
    group: 'Balls',
    body: 'dynamic',
    ccd: true,
    magnetic: true,
    make: () => ball(0.34, M.steel()),
    collider: (R) => [R.ColliderDesc.ball(0.34).setDensity(8).setRestitution(0.45).setFriction(0.3)]
  },
  bouncy: {
    name: 'Bouncy Ball',
    icon: '🏀',
    group: 'Balls',
    body: 'dynamic',
    make: () => ball(0.55, M.rubber(0xff7a3c)),
    collider: (R) => [
      R.ColliderDesc.ball(0.55)
        .setDensity(0.5)
        .setRestitution(0.86)
        .setRestitutionCombineRule(R.CoefficientCombineRule.Max)
        .setFriction(0.5)
    ]
  },

  pingpong: {
    name: 'Ping-Pong',
    icon: '🏓',
    group: 'Balls',
    body: 'dynamic',
    ccd: true,
    make: () => ball(0.18, M.plastic(0xfff4d6), 24),
    collider: (R) => [
      R.ColliderDesc.ball(0.18)
        .setDensity(0.12)
        .setRestitution(0.9)
        .setRestitutionCombineRule(R.CoefficientCombineRule.Max)
        .setFriction(0.3)
    ]
  },
  cannonball: {
    name: 'Cannonball',
    icon: '💣',
    group: 'Balls',
    body: 'dynamic',
    ccd: true,
    magnetic: true,
    make: () => ball(0.62, new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.4, metalness: 0.7 })),
    collider: (R) => [R.ColliderDesc.ball(0.62).setDensity(13).setRestitution(0.1).setFriction(0.5)]
  },

  tennisball: {
    name: 'Tennis Ball',
    icon: '🎾',
    group: 'Balls',
    body: 'dynamic',
    make: () => ball(0.33, M.rubber(0xc8e64b)),
    collider: (R) => [
      R.ColliderDesc.ball(0.33)
        .setDensity(0.4)
        .setRestitution(0.72)
        .setRestitutionCombineRule(R.CoefficientCombineRule.Max)
        .setFriction(0.5)
    ]
  },
  beachball: {
    name: 'Beach Ball',
    icon: '🏐',
    group: 'Balls',
    body: 'dynamic',
    make: () => ball(0.85, M.plastic(0xffd23f)),
    collider: (R) => [R.ColliderDesc.ball(0.85).setDensity(0.05).setRestitution(0.55).setFriction(0.5)]
  },

  // ----------------------------- BLOCKS ----------------------------------
  crate: {
    name: 'Crate',
    icon: '📦',
    group: 'Blocks',
    body: 'dynamic',
    make: () => rbox(1.05, 1.05, 0.95, M.wood()),
    collider: (R) => [cuboid(R, 0.525, 0.525, 0.475).setDensity(0.6).setFriction(0.7).setRestitution(0.05)]
  },
  plank: {
    name: 'Plank',
    icon: '🪵',
    group: 'Blocks',
    body: 'dynamic',
    make: () => rbox(3.2, 0.3, 0.75, M.woodDark()),
    collider: (R) => [cuboid(R, 1.6, 0.15, 0.375).setDensity(0.55).setFriction(0.6)]
  },
  domino: {
    name: 'Domino',
    icon: '🁢',
    group: 'Blocks',
    body: 'dynamic',
    make: () => rbox(0.36, 1.5, 0.78, M.plastic(0xf4f6fb)),
    collider: (R) => [cuboid(R, 0.18, 0.75, 0.39).setDensity(1.1).setFriction(0.55).setRestitution(0.0)]
  },
  block: {
    name: 'Stone Block',
    icon: '🧱',
    group: 'Blocks',
    body: 'dynamic',
    make: () => rbox(1.3, 1.3, 1.05, M.stone()),
    collider: (R) => [cuboid(R, 0.65, 0.65, 0.525).setDensity(3.2).setFriction(0.8)]
  },

  wheel: {
    name: 'Wheel',
    icon: '🛞',
    group: 'Blocks',
    body: 'dynamic',
    magnetic: true,
    make: () => {
      const g = new THREE.Group();
      const tyre = cyl(0.6, 0.45, M.rubber(0x202227), 'z');
      const rim = cyl(0.42, 0.47, M.steel(), 'z');
      const hub = cyl(0.16, 0.5, M.darkMetal(), 'z');
      for (let i = 0; i < 3; i++) {
        const sp = rbox(0.8, 0.12, 0.42, M.steel());
        sp.rotation.z = (i / 3) * Math.PI;
        g.add(sp);
      }
      g.add(tyre, rim, hub);
      return g;
    },
    collider: (R) => [
      R.ColliderDesc.cylinder(0.225, 0.6).setRotation(qFromZ(Math.PI / 2)).setDensity(1.1).setFriction(0.9).setRestitution(0.1)
    ]
  },
  bowlingpin: {
    name: 'Bowling Pin',
    icon: '📍',
    group: 'Blocks',
    body: 'dynamic',
    make: () => {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.24, 1.15, 20),
        new THREE.MeshStandardMaterial({ color: 0xf6f6f6, roughness: 0.3 })
      );
      m.castShadow = true;
      m.receiveShadow = true;
      const stripe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 0.12, 20),
        new THREE.MeshStandardMaterial({ color: 0xd63d3d, roughness: 0.4 })
      );
      stripe.position.y = 0.32;
      const g = new THREE.Group();
      g.add(m, stripe);
      return g;
    },
    collider: (R) => [R.ColliderDesc.cylinder(0.575, 0.2).setDensity(0.4).setFriction(0.5).setRestitution(0.2)]
  },
  icecube: {
    name: 'Ice Cube',
    icon: '🧊',
    group: 'Blocks',
    body: 'dynamic',
    make: () =>
      rbox(
        0.9,
        0.9,
        0.9,
        new THREE.MeshPhysicalMaterial({
          color: 0xc2ecff,
          roughness: 0.04,
          metalness: 0,
          transmission: 0.85,
          thickness: 0.6,
          ior: 1.31
        })
      ),
    collider: (R) => [cuboid(R, 0.45, 0.45, 0.45).setDensity(0.9).setFriction(0.02).setRestitution(0.12)]
  },
  coin: {
    name: 'Coin',
    icon: '🪙',
    group: 'Blocks',
    body: 'dynamic',
    magnetic: true,
    make: () => cyl(0.42, 0.09, M.gold(), 'z'),
    collider: (R) => [
      R.ColliderDesc.cylinder(0.045, 0.42).setRotation(qFromZ(Math.PI / 2)).setDensity(2).setFriction(0.6).setRestitution(0.25)
    ]
  },

  barrel: {
    name: 'Barrel',
    icon: '🛢️',
    group: 'Blocks',
    body: 'dynamic',
    make: () => {
      const g = new THREE.Group();
      const body = cyl(0.5, 1.1, M.woodDark(), 'z');
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.05, 8, 22), M.darkMetal());
      r1.position.z = 0.32;
      const r2 = r1.clone();
      r2.position.z = -0.32;
      g.add(body, r1, r2);
      return g;
    },
    collider: (R) => [
      R.ColliderDesc.cylinder(0.55, 0.5).setRotation(qFromZ(Math.PI / 2)).setDensity(0.8).setFriction(0.7).setRestitution(0.1)
    ]
  },

  bucket: {
    name: 'Bucket',
    icon: '🪣',
    group: 'Blocks',
    body: 'dynamic',
    make: () => {
      const g = new THREE.Group();
      const mat = M.rubber(0x4a90d9);
      const floor = rbox(1.1, 0.18, 0.9, mat);
      floor.position.y = -0.5;
      const lw = rbox(0.16, 1.15, 0.9, mat);
      lw.position.set(-0.55, 0, 0);
      const rw = rbox(0.16, 1.15, 0.9, mat);
      rw.position.set(0.55, 0, 0);
      g.add(floor, lw, rw);
      return g;
    },
    collider: (R) => [
      cuboid(R, 0.55, 0.09, 0.45).setTranslation(0, -0.5, 0).setDensity(0.5).setFriction(0.7),
      cuboid(R, 0.08, 0.57, 0.45).setTranslation(-0.55, 0, 0).setDensity(0.5),
      cuboid(R, 0.08, 0.57, 0.45).setTranslation(0.55, 0, 0).setDensity(0.5)
    ]
  },

  // ---------------------------- STRUCTURE --------------------------------
  pillar: {
    name: 'Pillar',
    icon: '🏛️',
    group: 'Structure',
    body: 'fixed',
    make: () => rbox(0.7, 3.0, 1.1, M.stone()),
    collider: (R) => [cuboid(R, 0.35, 1.5, 0.55).setFriction(0.6)]
  },
  platform: {
    name: 'Platform',
    icon: '➖',
    group: 'Structure',
    body: 'fixed',
    make: () => rbox(4.2, 0.4, 1.1, M.woodDark()),
    collider: (R) => [cuboid(R, 2.1, 0.2, 0.55).setFriction(0.6)]
  },
  ramp: {
    name: 'Ramp',
    icon: '📐',
    group: 'Structure',
    body: 'fixed',
    make: () => makeWedge(1.7, 1.05, 0.6, M.woodDark()),
    collider: (R) => [wedgeCollider(R, 1.7, 1.05, 0.6).setFriction(0.5)]
  },
  peg: {
    name: 'Peg',
    icon: '🔘',
    group: 'Structure',
    body: 'fixed',
    make: () => cyl(0.22, 0.9, M.steel(), 'z'),
    collider: (R) => [R.ColliderDesc.ball(0.22).setRestitution(0.4).setFriction(0.3)]
  },

  chain: {
    name: 'Chain',
    icon: '⛓️',
    group: 'Structure',
    body: 'fixed',
    make: () => {
      const g = new THREE.Group();
      const anchor = rbox(0.5, 0.22, 0.4, M.darkMetal());
      const preview = new THREE.Group();
      const N = 7;
      const seg = 0.42;
      for (let i = 0; i < N; i++) {
        const link = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.06, 8, 16), M.steel());
        link.position.y = -0.55 - i * seg;
        link.rotation.x = (i % 2) * (Math.PI / 2);
        link.castShadow = true;
        preview.add(link);
      }
      g.add(anchor, preview);
      g.userData.preview = preview;
      return g;
    },
    collider: (R) => [cuboid(R, 0.25, 0.11, 0.2).setFriction(0.5)],
    attach(ctx) {
      const { R, world, body, x, y, registerBody } = ctx;
      const N = 7;
      const seg = 0.42;
      let prev = body;
      for (let i = 0; i < N; i++) {
        const ly = -0.55 - i * seg;
        const linkBody = dynBody(ctx, x, y + ly, { noSleep: true, angularDamping: 0.3 });
        world.createCollider(R.ColliderDesc.ball(0.14).setDensity(1.1).setFriction(0.6), linkBody);
        // Rope joint between body centres (no offset anchors) — links hang & swing.
        const len = i === 0 ? 0.55 : seg;
        const j = R.JointData.rope(len, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 });
        world.createImpulseJoint(j, prev, linkBody, true);
        const m = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.06, 8, 16), M.steel());
        m.rotation.x = (i % 2) * (Math.PI / 2);
        m.castShadow = true;
        registerBody(m, linkBody);
        prev = linkBody;
      }
    }
  },

  funnel: {
    name: 'Funnel',
    icon: '🔻',
    group: 'Structure',
    body: 'fixed',
    make: () => {
      const g = new THREE.Group();
      const mat = M.steel();
      const left = rbox(2.2, 0.24, 0.9, mat);
      left.position.set(-0.95, 0.7, 0);
      left.rotation.z = -0.62;
      const right = rbox(2.2, 0.24, 0.9, mat);
      right.position.set(0.95, 0.7, 0);
      right.rotation.z = 0.62;
      g.add(left, right);
      return g;
    },
    collider: (R) => [
      cuboid(R, 1.1, 0.12, 0.45).setTranslation(-0.95, 0.7, 0).setRotation(qZrot(-0.62)).setFriction(0.4),
      cuboid(R, 1.1, 0.12, 0.45).setTranslation(0.95, 0.7, 0).setRotation(qZrot(0.62)).setFriction(0.4)
    ]
  },
  bumper: {
    name: 'Bumper',
    icon: '🔴',
    group: 'Structure',
    body: 'fixed',
    glow: true,
    make: () => {
      const g = new THREE.Group();
      const b = cyl(0.5, 0.5, new THREE.MeshStandardMaterial({ color: 0xff3b6b, emissive: 0x7a1330, emissiveIntensity: 0.6, roughness: 0.4 }), 'z');
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.09, 12, 26), M.steel());
      g.add(b, ring);
      return g;
    },
    collider: (R) => [
      R.ColliderDesc.ball(0.52)
        .setRestitution(1.4) // pinball kick — adds energy
        .setRestitutionCombineRule(R.CoefficientCombineRule.Max)
        .setFriction(0.1)
    ]
  },
  halfpipe: {
    name: 'Curved Ramp',
    icon: '🛝',
    group: 'Structure',
    body: 'fixed',
    make: () => {
      const g = new THREE.Group();
      const mat = M.woodDark();
      const N = 9;
      const R = 3.0;
      for (let i = 0; i < N; i++) {
        const t = Math.PI + ((i + 0.5) / N) * (Math.PI / 2);
        const seg = rbox(0.62, 0.2, 0.95, mat);
        seg.position.set(R * Math.cos(t), R * Math.sin(t), 0);
        seg.rotation.z = t + Math.PI / 2;
        g.add(seg);
      }
      return g;
    },
    collider: (R) => {
      const out = [];
      const N = 9;
      const rad = 3.0;
      for (let i = 0; i < N; i++) {
        const t = Math.PI + ((i + 0.5) / N) * (Math.PI / 2);
        out.push(
          cuboid(R, 0.31, 0.1, 0.47).setTranslation(rad * Math.cos(t), rad * Math.sin(t), 0).setRotation(qZrot(t + Math.PI / 2)).setFriction(0.4)
        );
      }
      return out;
    }
  },

  // ---------------------------- MACHINES ---------------------------------
  seesaw: {
    name: 'See-Saw',
    icon: '⚖️',
    group: 'Machines',
    body: 'dynamic',
    freeBody: true,
    make: () => rbox(4.0, 0.26, 0.8, M.woodDark()),
    collider: (R) => [cuboid(R, 2.0, 0.13, 0.4).setDensity(0.5).setFriction(0.6)],
    attach(ctx) {
      const { R, world, body, x, y, scene, addDecor } = ctx;
      // Fixed pivot at the plank's centre.
      const anchor = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, y, 0));
      const j = R.JointData.revolute({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });
      world.createImpulseJoint(j, anchor, body, true);
      // Decorative fulcrum (cosmetic, doesn't rotate with the plank).
      const ful = makeWedge(0.55, 0.7, 0.45, M.darkMetal());
      ful.position.set(x - 0.0, y - 0.78, 0);
      ful.scale.x = -1; // symmetric-ish wedge
      addDecor(ful);
    }
  },
  pendulum: {
    name: 'Pendulum',
    icon: '🪝',
    group: 'Machines',
    body: 'dynamic',
    freeBody: true,
    angularDamping: 0.08,
    noSleep: true,
    make: () => {
      // Origin is the PIVOT (top). Rod hangs down to a heavy bob.
      const g = new THREE.Group();
      const L = 2.4;
      const rod = cyl(0.06, L, M.darkMetal());
      rod.position.y = -L / 2;
      const bob = ball(0.5, M.steel());
      bob.position.y = -L;
      const cap = ball(0.12, M.steel());
      g.add(rod, bob, cap);
      g.userData.L = L;
      return g;
    },
    collider: (R) => {
      const L = 2.4;
      return [
        R.ColliderDesc.ball(0.5).setTranslation(0, -L, 0).setDensity(6).setRestitution(0.2),
        R.ColliderDesc.cuboid(0.06, L / 2, 0.06).setTranslation(0, -L / 2, 0).setDensity(0.05)
      ];
    },
    attach(ctx) {
      const { R, world, body, x, y } = ctx;
      const anchor = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, y, 0));
      const j = R.JointData.revolute({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });
      world.createImpulseJoint(j, anchor, body, true);
    }
  },
  motor: {
    name: 'Motor Gear',
    icon: '⚙️',
    group: 'Machines',
    body: 'dynamic',
    freeBody: true,
    make: () => makeGear(0.95, M.darkMetal()),
    collider: (R) => [cogCollider(R, 0.95).setDensity(2).setFriction(0.9)],
    attach(ctx) {
      const { R, world, body, x, y } = ctx;
      const anchor = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, y, 0));
      const j = R.JointData.revolute({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });
      world.createImpulseJoint(j, anchor, body, true);
    },
    // Drive the spin directly each step (reliable, unlike a joint motor).
    behavior(ctx) {
      ctx.self.setAngvel({ x: 0, y: 0, z: 2.6 }, true);
    }
  },
  trampoline: {
    name: 'Trampoline',
    icon: '🛡️',
    group: 'Machines',
    body: 'fixed',
    make: () => {
      const g = new THREE.Group();
      const mat = M.rubber(0x32d27a);
      const matp = M.darkMetal();
      const pad = rbox(3.2, 0.22, 0.9, mat);
      const l = rbox(0.3, 0.9, 0.9, matp);
      l.position.set(-1.55, -0.5, 0);
      const r = rbox(0.3, 0.9, 0.9, matp);
      r.position.set(1.55, -0.5, 0);
      g.add(pad, l, r);
      return g;
    },
    collider: (R) => [
      R.ColliderDesc.cuboid(1.55, 0.11, 0.45)
        .setRestitution(0.95)
        .setRestitutionCombineRule(R.CoefficientCombineRule.Max)
        .setFriction(0.2)
    ]
  },
  fan: {
    name: 'Fan',
    icon: '🌀',
    group: 'Machines',
    body: 'fixed',
    make: () => {
      const g = new THREE.Group();
      const housing = cyl(0.85, 0.5, M.darkMetal(), 'z');
      const blades = makeBlades(0.7);
      blades.position.z = 0.28;
      g.add(housing, blades);
      g.userData.blades = blades;
      // Blows along local +Y by default (rotate the prop to aim it).
      g.userData.blowsUp = true;
      return g;
    },
    collider: (R) => [R.ColliderDesc.cylinder(0.25, 0.85).setRotation(qFromZ(Math.PI / 2)).setFriction(0.4)],
    animate(mesh, t, running) {
      const b = mesh.userData.blades;
      if (b) b.rotation.z -= running ? 0.6 : 0.02;
    },
    behavior(ctx) {
      const { self, bodies } = ctx;
      const q = self.rotation();
      const dir = rotateVec(q, 0, 1, 0); // world blow direction
      const p = self.translation();
      const reach = 7.0;
      const halfWidth = 1.4;
      const strength = 42;
      for (const o of bodies) {
        if (o.body === self || o.def.body === 'fixed') continue;
        const bp = o.body.translation();
        const rx = bp.x - p.x;
        const ry = bp.y - p.y;
        const along = rx * dir.x + ry * dir.y; // distance in blow direction
        if (along < 0.4 || along > reach) continue;
        const perp = Math.abs(rx * -dir.y + ry * dir.x);
        if (perp > halfWidth) continue;
        const falloff = 1 - along / reach;
        const f = strength * falloff * falloff;
        o.body.addForce({ x: dir.x * f, y: dir.y * f, z: 0 }, true);
      }
    }
  },
  conveyor: {
    name: 'Conveyor',
    icon: '🛗',
    group: 'Machines',
    body: 'fixed',
    make: () => {
      const g = new THREE.Group();
      const belt = rbox(4.0, 0.4, 1.0, M.belt());
      const rollerL = cyl(0.32, 1.05, M.steel(), 'z');
      rollerL.position.set(-1.85, 0, 0);
      const rollerR = cyl(0.32, 1.05, M.steel(), 'z');
      rollerR.position.set(1.85, 0, 0);
      g.add(belt, rollerL, rollerR);
      g.userData.rollers = [rollerL, rollerR];
      return g;
    },
    collider: (R) => [cuboid(R, 2.0, 0.2, 0.5).setFriction(0.9)],
    animate(mesh, t, running) {
      if (!running) return;
      for (const r of mesh.userData.rollers || []) r.rotation.z -= 0.25;
    },
    behavior(ctx) {
      const { self, bodies } = ctx;
      const q = self.rotation();
      const dirX = rotateVec(q, 1, 0, 0); // belt travel direction
      const dirY = rotateVec(q, 0, 1, 0); // belt up-normal
      const p = self.translation();
      const speed = 4.5;
      const halfLen = 2.0;
      for (const o of bodies) {
        if (o.def.body === 'fixed') continue;
        const bp = o.body.translation();
        const rx = bp.x - p.x;
        const ry = bp.y - p.y;
        const alongX = rx * dirX.x + ry * dirX.y;
        const alongY = rx * dirY.x + ry * dirY.y;
        if (Math.abs(alongX) > halfLen) continue;
        if (alongY < 0.15 || alongY > 1.1) continue; // sitting on the belt
        const lv = o.body.linvel();
        const curAlong = lv.x * dirX.x + lv.y * dirX.y;
        const delta = speed - curAlong;
        const m = o.body.mass();
        o.body.applyImpulse({ x: dirX.x * delta * m * 0.25, y: dirX.y * delta * m * 0.25, z: 0 }, true);
      }
    }
  },
  balloon: {
    name: 'Balloon',
    icon: '🎈',
    group: 'Machines',
    body: 'dynamic',
    linearDamping: 1.1,
    angularDamping: 0.8,
    make: () => {
      const g = new THREE.Group();
      const b = ball(0.6, M.rubber(0xff4d6d));
      b.scale.y = 1.18;
      const knot = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.18, 12), M.rubber(0xd6304f));
      knot.position.y = -0.72;
      knot.rotation.x = Math.PI;
      g.add(b, knot);
      return g;
    },
    collider: (R) => [R.ColliderDesc.ball(0.62).setDensity(0.08).setRestitution(0.4).setFriction(0.3)],
    behavior(ctx) {
      const { self, gravity, time } = ctx;
      const m = self.mass();
      const lift = -gravity * m * 1.18; // a touch more than weight → rises
      const sway = Math.sin(time * 3.0) * 0.2 * m; // gentle bob, no net drift
      self.addForce({ x: sway, y: lift, z: 0 }, true);
    }
  },

  gear: {
    name: 'Gear',
    icon: '🔩',
    group: 'Machines',
    body: 'dynamic',
    freeBody: true,
    make: () => makeGear(0.8, M.steel()),
    collider: (R) => [cogCollider(R, 0.8).setDensity(2).setFriction(0.95)],
    attach(ctx) {
      const { R, world, body, x, y } = ctx;
      const anchor = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, y, 0));
      const j = R.JointData.revolute({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });
      world.createImpulseJoint(j, anchor, body, true);
    }
  },
  spring: {
    name: 'Spring',
    icon: '➰',
    group: 'Machines',
    body: 'fixed',
    make: () => {
      const g = new THREE.Group();
      const travel = 1.2;
      const base = rbox(1.6, 0.3, 1.0, M.darkMetal());
      base.position.y = -0.15;
      const preview = new THREE.Group();
      const coil = makeCoil(0.55, travel, preview);
      const plate = rbox(1.7, 0.26, 1.05, M.rubber(0x3ddc84));
      plate.position.y = travel;
      preview.add(plate);
      g.add(base, preview);
      g.userData.preview = preview;
      return g;
    },
    collider: (R) => [cuboid(R, 0.8, 0.15, 0.5).setTranslation(0, -0.15, 0).setFriction(0.6)],
    attach(ctx) {
      const { R, world, body, x, y, mesh, registerBody, addDecor } = ctx;
      const travel = 1.2;
      const plat = dynBody(ctx, x, y + travel, { noSleep: true });
      world.createCollider(R.ColliderDesc.cuboid(0.85, 0.13, 0.52).setDensity(0.6).setFriction(0.7), plat);
      const params = R.JointData.prismatic({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
      params.limitsEnabled = true;
      params.limits = [0.12, travel + 0.4];
      world.createImpulseJoint(params, body, plat, true);
      // We drive the spring with a manual Hooke force in behavior() (reliable).
      mesh.userData.springPlat = plat;
      mesh.userData.springRestY = y + travel;
      const plate = rbox(1.7, 0.26, 1.05, M.rubber(0x3ddc84));
      registerBody(plate, plat);
      const coilGrp = new THREE.Group();
      makeCoil(0.55, travel, coilGrp);
      coilGrp.position.set(x, y, 0);
      addDecor(coilGrp);
    },
    behavior(ctx) {
      const plat = ctx.mesh.userData.springPlat;
      if (!plat) return;
      const restY = ctx.mesh.userData.springRestY;
      const cy = plat.translation().y;
      const vy = plat.linvel().y;
      const k = 300; // stiffness (Hooke's law!)
      const damp = 2.5;
      plat.addForce({ x: 0, y: k * (restY - cy) - damp * vy, z: 0 }, true);
    }
  },
  cannon: {
    name: 'Cannon',
    icon: '💥',
    group: 'Machines',
    body: 'fixed',
    make: () => {
      const g = new THREE.Group();
      const base = cyl(0.6, 0.6, M.steel(), 'z');
      const barrel = cyl(0.42, 1.9, M.darkMetal());
      barrel.position.y = 0.7;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 10, 20), M.steel());
      ring.position.y = 1.55;
      ring.rotation.x = Math.PI / 2;
      g.add(base, barrel, ring);
      return g;
    },
    collider: (R) => [cuboid(R, 0.45, 0.95, 0.45).setTranslation(0, 0.7, 0).setFriction(0.6)],
    behavior(ctx) {
      const { self, bodies, dt } = ctx;
      ctx.t = (ctx.t || 0) + dt;
      if (ctx.fired || ctx.t < 0.2) return;
      const q = self.rotation();
      const dir = rotateVec(q, 0, 1, 0);
      const p = self.translation();
      const mx = p.x + dir.x * 1.5;
      const my = p.y + dir.y * 1.5;
      for (const o of bodies) {
        if (!o.body || !o.body.isDynamic()) continue;
        const bp = o.body.translation();
        if (Math.hypot(bp.x - mx, bp.y - my) < 1.3) {
          const imp = 24 * o.body.mass();
          o.body.applyImpulse({ x: dir.x * imp, y: dir.y * imp, z: 0 }, true);
          ctx.fired = true;
          ctx.sfx?.('launch');
          return;
        }
      }
    }
  },
  magnet: {
    name: 'Magnet',
    icon: '🧲',
    group: 'Machines',
    body: 'fixed',
    make: () => {
      const g = new THREE.Group();
      const red = M.rubber(0xd63d3d);
      const tip = M.steel();
      const left = rbox(0.42, 1.3, 0.6, red);
      left.position.set(-0.5, -0.1, 0);
      const right = rbox(0.42, 1.3, 0.6, red);
      right.position.set(0.5, -0.1, 0);
      const bottom = rbox(1.42, 0.42, 0.6, red);
      bottom.position.set(0, -0.75, 0);
      const lt = rbox(0.42, 0.26, 0.62, tip);
      lt.position.set(-0.5, 0.68, 0);
      const rt = rbox(0.42, 0.26, 0.62, tip);
      rt.position.set(0.5, 0.68, 0);
      g.add(left, right, bottom, lt, rt);
      return g;
    },
    collider: (R) => [cuboid(R, 0.85, 0.65, 0.3).setTranslation(0, -0.35, 0).setFriction(0.6)],
    behavior(ctx) {
      const { self, bodies } = ctx;
      const p = self.translation();
      const q = self.rotation();
      const tip = rotateVec(q, 0, 0.8, 0);
      const px = p.x + tip.x;
      const py = p.y + tip.y;
      const reach = 5.0;
      const strength = 45;
      for (const o of bodies) {
        if (!o.def.magnetic || !o.body || !o.body.isDynamic()) continue;
        const bp = o.body.translation();
        const dx = px - bp.x;
        const dy = py - bp.y;
        const d = Math.hypot(dx, dy);
        if (d < 0.25 || d > reach) continue;
        const f = Math.min(strength / (d * d), 13); // cap so it doesn't slingshot
        const lv = o.body.linvel();
        // attraction + drag so the object settles on the magnet instead of whipping past
        o.body.addForce({ x: (dx / d) * f - lv.x * 1.8, y: (dy / d) * f - lv.y * 1.8, z: 0 }, true);
      }
    }
  },
  portal: {
    name: 'Portal',
    icon: '🕳️',
    group: 'Machines',
    body: 'fixed',
    glow: true,
    make: () => {
      const g = new THREE.Group();
      const entry = makeRing(0x5ad1ff);
      const exit = makeRing(0xff8a3c);
      exit.position.set(6, 2.5, 0);
      g.add(entry, exit);
      g.userData.entry = entry;
      g.userData.exit = exit;
      return g;
    },
    collider: () => [],
    animate(mesh, t) {
      if (mesh.userData.entry) mesh.userData.entry.rotation.z = t * 1.6;
      if (mesh.userData.exit) mesh.userData.exit.rotation.z = -t * 1.6;
    },
    behavior(ctx) {
      const { self, bodies, dt } = ctx;
      const p = self.translation();
      const q = self.rotation();
      const off = rotateVec(q, 6, 2.5, 0);
      const ex = p.x + off.x;
      const ey = p.y + off.y;
      if (!ctx.cool) ctx.cool = new Map();
      for (const o of bodies) {
        if (!o.body || !o.body.isDynamic()) continue;
        const cd = ctx.cool.get(o.id) || 0;
        if (cd > 0) {
          ctx.cool.set(o.id, cd - dt);
          continue;
        }
        const bp = o.body.translation();
        if (Math.hypot(bp.x - p.x, bp.y - p.y) < 0.75) {
          o.body.setTranslation({ x: ex, y: ey, z: 0 }, true);
          ctx.cool.set(o.id, 0.6);
          ctx.sfx?.('teleport');
        }
      }
    }
  },
  cradle: {
    name: "Newton's Cradle",
    icon: '🪀',
    group: 'Machines',
    body: 'fixed',
    make: () => {
      const g = new THREE.Group();
      const N = 5;
      const spacing = 0.62;
      const L = 2.0;
      const r = 0.3;
      const fm = M.darkMetal();
      const width = N * spacing + 0.6;
      const top = rbox(width, 0.2, 0.7, fm);
      const legL = rbox(0.18, 2.5, 0.7, fm);
      legL.position.set(-width / 2 + 0.1, -1.25, 0);
      const legR = rbox(0.18, 2.5, 0.7, fm);
      legR.position.set(width / 2 - 0.1, -1.25, 0);
      const base = rbox(width + 0.4, 0.22, 1.1, fm);
      base.position.y = -2.5;
      g.add(top, legL, legR, base);
      const preview = new THREE.Group();
      for (let i = 0; i < N; i++) {
        const lx = (-(N - 1) / 2 + i) * spacing;
        const b = ball(r, M.steel());
        b.position.set(lx, -L, 0);
        const wire = cyl(0.02, L, M.steel());
        wire.position.set(lx, -L / 2, 0);
        preview.add(b, wire);
      }
      g.add(preview);
      g.userData.preview = preview;
      return g;
    },
    collider: (R) => [cuboid(R, (5 * 0.62 + 0.6) / 2, 0.1, 0.35).setFriction(0.6)],
    attach(ctx) {
      const { R, world, x, y, registerBody } = ctx;
      const N = 5;
      const spacing = 0.61;
      const L = 2.0;
      const r = 0.3;
      for (let i = 0; i < N; i++) {
        const lx = (-(N - 1) / 2 + i) * spacing;
        // Pivot is at the body ORIGIN (revolute anchor 0,0,0). The ball hangs
        // below via a collider offset; the leftmost starts pulled aside.
        const theta = i === 0 ? -0.7 : 0;
        // No plane-locks: the revolute joint keeps the ball swinging in-plane.
        const bb = world.createRigidBody(
          R.RigidBodyDesc.dynamic().setTranslation(x + lx, y, 0).setRotation(qZrot(theta)).setCanSleep(false)
        );
        world.createCollider(
          R.ColliderDesc.ball(r)
            .setTranslation(0, -L, 0)
            .setDensity(6)
            .setRestitution(1.0)
            .setRestitutionCombineRule(R.CoefficientCombineRule.Max)
            .setFriction(0.0),
          bb
        );
        const anchor = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x + lx, y, 0));
        const j = R.JointData.revolute({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });
        world.createImpulseJoint(j, anchor, bb, true);
        const m = new THREE.Group();
        const bm = ball(r, M.steel());
        bm.position.y = -L;
        const wire = cyl(0.02, L, M.steel());
        wire.position.y = -L / 2;
        m.add(bm, wire);
        registerBody(m, bb);
      }
    }
  },

  sweeper: {
    name: 'Sweeper',
    icon: '🔄',
    group: 'Machines',
    body: 'dynamic',
    freeBody: true,
    make: () => {
      const g = new THREE.Group();
      const bar = rbox(3.6, 0.3, 0.5, M.darkMetal());
      const hub = cyl(0.32, 0.55, M.steel(), 'z');
      g.add(bar, hub);
      return g;
    },
    collider: (R) => [cuboid(R, 1.8, 0.15, 0.25).setDensity(1.2).setFriction(0.7)],
    attach(ctx) {
      const { R, world, body, x, y } = ctx;
      const anchor = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, y, 0));
      world.createImpulseJoint(R.JointData.revolute({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }), anchor, body, true);
    },
    behavior(ctx) {
      ctx.self.setAngvel({ x: 0, y: 0, z: 1.6 }, true);
    }
  },
  waterwheel: {
    name: 'Water Wheel',
    icon: '🎡',
    group: 'Machines',
    body: 'dynamic',
    freeBody: true,
    make: () => {
      const g = new THREE.Group();
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.12, 12, 32), M.woodDark());
      rim.rotation.x = Math.PI / 2;
      const hub = cyl(0.28, 0.6, M.steel(), 'z');
      g.add(rim, hub);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const paddle = rbox(0.7, 0.5, 0.5, M.wood());
        paddle.position.set(Math.cos(a) * 1.3, Math.sin(a) * 1.3, 0);
        paddle.rotation.z = a;
        const spoke = rbox(1.3, 0.1, 0.2, M.woodDark());
        spoke.position.set((Math.cos(a) * 1.3) / 2, (Math.sin(a) * 1.3) / 2, 0);
        spoke.rotation.z = a;
        g.add(paddle, spoke);
      }
      return g;
    },
    collider: (R) => {
      const out = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        out.push(cuboid(R, 0.35, 0.25, 0.25).setTranslation(Math.cos(a) * 1.3, Math.sin(a) * 1.3, 0).setRotation(qZrot(a)).setDensity(1));
      }
      return out;
    },
    attach(ctx) {
      const { R, world, body, x, y } = ctx;
      const anchor = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, y, 0));
      world.createImpulseJoint(R.JointData.revolute({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }), anchor, body, true);
    },
    behavior(ctx) {
      ctx.self.setAngvel({ x: 0, y: 0, z: 1.1 }, true);
    }
  },
  repeller: {
    name: 'Repeller',
    icon: '🌬️',
    group: 'Machines',
    body: 'fixed',
    glow: true,
    make: () => {
      const g = new THREE.Group();
      const core = cyl(0.55, 0.5, new THREE.MeshStandardMaterial({ color: 0x5ad1ff, emissive: 0x1c6f9a, emissiveIntensity: 0.8, roughness: 0.4 }), 'z');
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.08, 12, 28), M.steel());
      g.add(core, ring);
      g.userData.core = core;
      return g;
    },
    collider: (R) => [R.ColliderDesc.ball(0.55).setFriction(0.4)],
    animate(mesh, t) {
      if (mesh.userData.core) mesh.userData.core.scale.setScalar(1 + Math.sin(t * 8) * 0.08);
    },
    behavior(ctx) {
      const { self, bodies } = ctx;
      const p = self.translation();
      const reach = 4.5;
      for (const o of bodies) {
        if (!o.body || !o.body.isDynamic()) continue;
        const bp = o.body.translation();
        const dx = bp.x - p.x;
        const dy = bp.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < 0.3 || d > reach) continue;
        const f = Math.min(40 / (d * d), 15); // push outward, capped
        o.body.addForce({ x: (dx / d) * f, y: (dy / d) * f, z: 0 }, true);
      }
    }
  },

  wreckingball: {
    name: 'Wrecking Ball',
    icon: '🏗️',
    group: 'Machines',
    body: 'dynamic',
    freeBody: true,
    noSleep: true,
    make: () => {
      const g = new THREE.Group();
      const L = 3.0;
      const chain = cyl(0.045, L, M.steel());
      chain.position.y = -L / 2;
      const b = ball(0.72, M.steel());
      b.position.y = -L;
      g.add(chain, b);
      return g;
    },
    collider: (R) => [
      R.ColliderDesc.ball(0.72).setTranslation(0, -3.0, 0).setDensity(10).setRestitution(0.1).setFriction(0.6),
      R.ColliderDesc.cuboid(0.045, 1.5, 0.045).setTranslation(0, -1.5, 0).setDensity(0.05)
    ],
    attach(ctx) {
      const { R, world, body, x, y } = ctx;
      const anchor = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, y, 0));
      world.createImpulseJoint(R.JointData.revolute({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }), anchor, body, true);
    }
  },
  catapult: {
    name: 'Catapult',
    icon: '🥍',
    group: 'Machines',
    body: 'dynamic',
    freeBody: true,
    make: () => {
      const g = new THREE.Group();
      const mat = M.woodDark();
      // Arm pivots near the short end (origin = pivot). Long throwing arm to +x.
      const arm = rbox(4.4, 0.26, 0.5, mat);
      arm.position.x = 1.1;
      const lip = rbox(0.18, 0.5, 0.55, mat); // holds the payload on the throwing end
      lip.position.set(3.2, 0.35, 0);
      g.add(arm, lip);
      return g;
    },
    collider: (R) => [
      cuboid(R, 2.2, 0.13, 0.25).setTranslation(1.1, 0, 0).setDensity(0.4).setFriction(0.7),
      cuboid(R, 0.09, 0.25, 0.27).setTranslation(3.2, 0.35, 0).setDensity(0.4)
    ],
    attach(ctx) {
      const { R, world, body, x, y, scene, addDecor } = ctx;
      const anchor = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, y, 0));
      world.createImpulseJoint(R.JointData.revolute({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }), anchor, body, true);
      const ful = makeWedge(0.5, 0.7, 0.45, M.darkMetal());
      ful.position.set(x, y - 0.78, 0);
      addDecor(ful);
    }
  },
  airjet: {
    name: 'Air Jet',
    icon: '💨',
    group: 'Machines',
    body: 'fixed',
    make: () => {
      const g = new THREE.Group();
      const base = cyl(0.45, 0.45, M.steel(), 'z');
      const nozzle = cyl(0.3, 0.85, M.darkMetal());
      nozzle.position.y = 0.45;
      g.add(base, nozzle);
      return g;
    },
    collider: (R) => [cuboid(R, 0.3, 0.4, 0.3).setTranslation(0, 0.4, 0).setFriction(0.5)],
    behavior(ctx) {
      const { self, bodies } = ctx;
      const q = self.rotation();
      const dir = rotateVec(q, 0, 1, 0);
      const p = self.translation();
      const reach = 10;
      const halfWidth = 0.75;
      const strength = 55;
      for (const o of bodies) {
        if (!o.body || !o.body.isDynamic()) continue;
        const bp = o.body.translation();
        const rx = bp.x - p.x;
        const ry = bp.y - p.y;
        const along = rx * dir.x + ry * dir.y;
        if (along < 0.3 || along > reach) continue;
        const perp = Math.abs(rx * -dir.y + ry * dir.x);
        if (perp > halfWidth) continue;
        const f = strength * (1 - along / reach);
        o.body.addForce({ x: dir.x * f, y: dir.y * f, z: 0 }, true);
      }
    }
  },

  button: {
    name: 'Button',
    icon: '🟢',
    group: 'Machines',
    body: 'fixed',
    make: () => {
      const g = new THREE.Group();
      const base = rbox(1.3, 0.3, 0.9, M.darkMetal());
      base.position.y = -0.15;
      const cap = cyl(0.5, 0.24, new THREE.MeshStandardMaterial({ color: 0x3ddc84, emissive: 0x12502c, emissiveIntensity: 0.5, roughness: 0.5 }), 'z');
      cap.rotation.x = Math.PI / 2;
      cap.position.y = 0.16;
      g.add(base, cap);
      g.userData.cap = cap;
      return g;
    },
    collider: (R) => [cuboid(R, 0.65, 0.18, 0.45).setTranslation(0, -0.12, 0).setFriction(0.7)],
    sense(ctx) {
      const { self, bodies, signals, mesh } = ctx;
      const p = self.translation();
      let pressed = false;
      for (const o of bodies) {
        if (!o.body || !o.body.isDynamic()) continue;
        const bp = o.body.translation();
        if (Math.abs(bp.x - p.x) < 0.75 && bp.y > p.y - 0.1 && bp.y < p.y + 1.1) {
          pressed = true;
          break;
        }
      }
      if (mesh.userData.cap) mesh.userData.cap.position.y = pressed ? 0.06 : 0.16;
      if (pressed) {
        signals.power = true;
        if (!ctx.wasPressed) {
          ctx.wasPressed = true;
          ctx.sfx?.('power');
        }
      } else {
        ctx.wasPressed = false;
      }
    }
  },
  gate: {
    name: 'Gate',
    icon: '🚪',
    group: 'Machines',
    body: 'kinematic',
    make: () => {
      const g = new THREE.Group();
      const door = rbox(0.5, 3.0, 1.0, M.steel());
      const stripe = rbox(0.55, 0.3, 1.02, new THREE.MeshStandardMaterial({ color: 0xffcf52, roughness: 0.5 }));
      stripe.position.y = 1.0;
      const stripe2 = stripe.clone();
      stripe2.position.y = -1.0;
      g.add(door, stripe, stripe2);
      return g;
    },
    collider: (R) => [cuboid(R, 0.25, 1.5, 0.5).setFriction(0.6)],
    behavior(ctx) {
      const { self, signals } = ctx;
      if (ctx.closedY === undefined) ctx.closedY = self.translation().y;
      const target = signals.power ? ctx.closedY + 3.2 : ctx.closedY; // slides up when powered
      const cur = self.translation();
      const ny = cur.y + (target - cur.y) * 0.25;
      self.setNextKinematicTranslation({ x: cur.x, y: ny, z: 0 });
    }
  },
  pulley: {
    name: 'Pulley',
    icon: '☸️',
    group: 'Machines',
    body: 'fixed',
    make: () => {
      const g = new THREE.Group();
      const wheel = cyl(0.6, 0.4, M.darkMetal(), 'z');
      const hub = cyl(0.18, 0.45, M.steel(), 'z');
      const mount = rbox(0.3, 0.8, 0.5, M.steel());
      mount.position.y = 0.5;
      g.add(mount, wheel, hub);
      const preview = new THREE.Group();
      const drop = 2.5;
      const sep = 1.7;
      for (const px of [-sep, sep]) {
        const tray = rbox(1.5, 0.24, 1.0, M.woodDark());
        tray.position.set(px, -drop, 0);
        const rope = cyl(0.03, drop, M.steel());
        rope.position.set(px, -drop / 2, 0);
        preview.add(rope, tray);
      }
      g.add(preview);
      g.userData.preview = preview;
      return g;
    },
    collider: (R) => [cuboid(R, 0.6, 0.2, 0.4).setTranslation(0, 0.5, 0)],
    attach(ctx) {
      const { R, world, x, y, registerBody, mesh } = ctx;
      const drop = 2.5;
      const sep = 1.7;
      const mkPlat = (px) => {
        const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(px, y - drop, 0).setCanSleep(false));
        b.setEnabledTranslations(false, true, false, true); // vertical only
        b.setEnabledRotations(false, false, false, true);
        world.createCollider(R.ColliderDesc.cuboid(0.7, 0.12, 0.5).setDensity(0.4).setFriction(0.8).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS), b);
        const m = new THREE.Group();
        const tray = rbox(1.5, 0.24, 1.0, M.woodDark());
        m.add(tray);
        registerBody(m, b);
        return b;
      };
      mesh.userData.platA = mkPlat(x - sep);
      mesh.userData.platB = mkPlat(x + sep);
      mesh.userData.pulleyC0 = 2 * (y - drop);
    },
    behavior(ctx) {
      const A = ctx.mesh.userData.platA;
      const B = ctx.mesh.userData.platB;
      if (!A || !B) return;
      // Project velocities onto the rope constraint (vA = -vB), keeping the
      // load-driven differential so the heavier tray descends and lifts the other.
      const va = A.linvel().y;
      const vb = B.linvel().y;
      const diff = (va - vb) / 2;
      const drift = A.translation().y + B.translation().y - ctx.mesh.userData.pulleyC0;
      const kp = 4;
      A.setLinvel({ x: 0, y: diff - drift * kp, z: 0 }, true);
      B.setLinvel({ x: 0, y: -diff - drift * kp, z: 0 }, true);
    }
  },

  // ------------------------------ FIRE -----------------------------------
  candle: {
    name: 'Candle',
    icon: '🕯️',
    group: 'Fire',
    body: 'fixed',
    glow: true,
    make: () => {
      const g = new THREE.Group();
      const wax = cyl(0.18, 1.1, new THREE.MeshStandardMaterial({ color: 0xf3ead0, roughness: 0.55 }));
      wax.position.y = 0.55;
      const wick = cyl(0.025, 0.12, new THREE.MeshStandardMaterial({ color: 0x222222 }));
      wick.position.y = 1.16;
      const flame = makeFlameMesh(1.1);
      flame.position.y = 1.18;
      g.add(wax, wick, flame);
      g.userData.flame = flame;
      return g;
    },
    collider: (R) => [cuboid(R, 0.18, 0.55, 0.18).setTranslation(0, 0.55, 0).setFriction(0.6)],
    animate(mesh, t) {
      const f = mesh.userData.flame;
      if (!f) return;
      f.scale.set(1, 1 + Math.sin(t * 20) * 0.14 + Math.sin(t * 6.3) * 0.07, 1);
      f.position.x = Math.sin(t * 12) * 0.02;
    },
    fire: { source: true, nodes: () => [{ x: 0, y: 1.4 }] }
  },
  ropeweight: {
    name: 'Rope Weight',
    icon: '🏋️',
    group: 'Fire',
    body: 'fixed',
    make: () => {
      const g = new THREE.Group();
      const bob = ball(0.5, M.steel()); // body origin = bob centre
      const ropeMat = new THREE.MeshStandardMaterial({ color: 0xb9854f, roughness: 0.9 });
      const L = 2.2;
      const rope = cyl(0.05, L, ropeMat);
      rope.position.y = 0.5 + L / 2;
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.045, 10, 20), M.darkMetal());
      hook.position.y = 0.5 + L;
      const bar = rbox(0.7, 0.16, 0.5, M.darkMetal());
      bar.position.y = 0.5 + L + 0.12;
      const ropeGrp = new THREE.Group();
      ropeGrp.add(rope, hook, bar);
      g.add(bob, ropeGrp);
      g.userData.rope = ropeGrp;
      return g;
    },
    collider: (R) => [R.ColliderDesc.ball(0.5).setDensity(7).setRestitution(0.1).setFriction(0.6)],
    fire: {
      burnTime: 1.4,
      nodes: () => [{ x: 0, y: 0.5 + 2.2 * 0.5 }], // mid-rope
      onBurnt: (o, env) => {
        const b = env.body;
        if (!b) return;
        b.setBodyType(env.R.RigidBodyType.Dynamic, true);
        b.setEnabledTranslations(true, true, false, true);
        b.setEnabledRotations(false, false, true, true);
        b.enableCcd?.(true);
        if (o.mesh.userData.rope) o.mesh.userData.rope.visible = false;
      }
    }
  },
  fuse: {
    name: 'Fuse',
    icon: '🧨',
    group: 'Fire',
    body: 'fixed',
    make: () => {
      const g = new THREE.Group();
      const N = 8;
      const len = 3.4;
      const dx = len / (N - 1);
      const mat = new THREE.MeshStandardMaterial({ color: 0x6b5a3a, roughness: 0.95 });
      const segs = [];
      for (let i = 0; i < N; i++) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(dx * 0.92, 0.1, 0.1), mat.clone());
        s.position.x = -len / 2 + i * dx;
        s.castShadow = true;
        g.add(s);
        segs.push(s);
      }
      g.userData.segments = segs;
      g.userData.N = N;
      g.userData.len = len;
      return g;
    },
    collider: () => [], // purely visual + flammable
    fire: {
      burnTime: 0.32,
      nodes: () => {
        const N = 8;
        const len = 3.4;
        const dx = len / (N - 1);
        const out = [];
        for (let i = 0; i < N; i++) {
          const neighbors = [];
          if (i > 0) neighbors.push(i - 1);
          if (i < N - 1) neighbors.push(i + 1);
          out.push({ x: -len / 2 + i * dx, y: 0, seg: i, neighbors });
        }
        return out;
      }
    }
  },

  // ----------------------------- GOALS -----------------------------------
  bell: {
    name: 'Goal Bell',
    icon: '🔔',
    group: 'Goals',
    body: 'fixed',
    make: () => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 24, 24, 0, Math.PI * 2, 0, Math.PI * 0.62),
        M.gold()
      );
      body.castShadow = true;
      const top = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.04, 12, 24), M.gold());
      top.position.y = 0.5;
      const clap = ball(0.12, M.gold());
      clap.position.y = -0.1;
      g.add(body, top, clap);
      g.userData.body = body;
      return g;
    },
    collider: (R) => [R.ColliderDesc.ball(0.55).setSensor(true)],
    glow: true,
    animate(mesh, t, running) {
      if (mesh.userData.ringT > 0) {
        mesh.userData.ringT -= 0.05;
        mesh.rotation.z = Math.sin(t * 30) * 0.18 * mesh.userData.ringT;
      } else {
        mesh.rotation.z *= 0.9;
      }
    },
    behavior(ctx) {
      const { self, bodies, mesh, trigger } = ctx;
      if (ctx.done) return;
      const p = self.translation();
      for (const o of bodies) {
        if (!o.body || !o.body.isDynamic()) continue;
        const bp = o.body.translation();
        const d = Math.hypot(bp.x - p.x, bp.y - p.y);
        const lv = o.body.linvel();
        const spd = Math.hypot(lv.x, lv.y);
        if (d < 0.9 && spd > 1.2) {
          ctx.done = true;
          if (mesh) mesh.userData.ringT = 1;
          trigger('🔔 Ding! Goal reached!');
          return;
        }
      }
    }
  },
  basket: {
    name: 'Basket',
    icon: '🧺',
    group: 'Goals',
    body: 'fixed',
    make: () => {
      const g = new THREE.Group();
      const mat = M.rubber(0xcf9b5b);
      const floor = rbox(1.6, 0.18, 1.0, mat);
      floor.position.y = -0.6;
      const lw = rbox(0.18, 1.3, 1.0, mat);
      lw.position.set(-0.8, 0, 0);
      const rw = rbox(0.18, 1.3, 1.0, mat);
      rw.position.set(0.8, 0, 0);
      g.add(floor, lw, rw);
      return g;
    },
    collider: (R) => [
      cuboid(R, 0.8, 0.09, 0.5).setTranslation(0, -0.6, 0).setFriction(0.8),
      cuboid(R, 0.09, 0.65, 0.5).setTranslation(-0.8, 0, 0),
      cuboid(R, 0.09, 0.65, 0.5).setTranslation(0.8, 0, 0)
    ],
    behavior(ctx) {
      const { self, bodies, trigger } = ctx;
      if (ctx.done) return;
      const p = self.translation();
      for (const o of bodies) {
        if (o.def.group !== 'Balls' || !o.body || !o.body.isDynamic()) continue;
        const bp = o.body.translation();
        const inside = Math.abs(bp.x - p.x) < 0.7 && bp.y > p.y - 0.6 && bp.y < p.y + 0.5;
        const lv = o.body.linvel();
        const spd = Math.hypot(lv.x, lv.y);
        if (inside && spd < 0.7) {
          ctx.settle = (ctx.settle || 0) + 1;
          if (ctx.settle > 30) {
            ctx.done = true;
            trigger('🧺 Nice shot! In the basket!');
          }
          return;
        }
      }
      ctx.settle = 0;
    }
  },
  hoop: {
    name: 'Hoop',
    icon: '⭕',
    group: 'Goals',
    body: 'fixed',
    glow: true,
    make: () => {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.72, 0.09, 12, 30),
        new THREE.MeshStandardMaterial({ color: 0xff8a3c, emissive: 0x7a3a10, emissiveIntensity: 0.7, roughness: 0.4 })
      );
      ring.rotation.x = Math.PI / 2; // hole faces up/down — drop a ball through it
      const net = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.32, 0.7, 16, 1, true),
        new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, side: THREE.DoubleSide })
      );
      net.position.y = -0.38;
      g.add(ring, net);
      return g;
    },
    collider: () => [],
    behavior(ctx) {
      if (ctx.done) return;
      const { self, bodies, trigger } = ctx;
      const p = self.translation();
      if (!ctx.prev) ctx.prev = new Map();
      for (const o of bodies) {
        if (o.def.group !== 'Balls' || !o.body || !o.body.isDynamic()) continue;
        const bp = o.body.translation();
        const prevY = ctx.prev.get(o.id);
        ctx.prev.set(o.id, bp.y);
        if (prevY !== undefined && prevY > p.y && bp.y <= p.y && Math.abs(bp.x - p.x) < 0.55) {
          ctx.done = true;
          if (self.mesh) self.mesh.userData.scored = true;
          trigger('🏀 Swish! Through the hoop!');
          return;
        }
      }
    }
  }
};

// ---------------------------------------------------------------------------
// Geometry builders that need a bit more work
// ---------------------------------------------------------------------------
function makeWedge(hx, hy, hd, mat) {
  const shape = new THREE.Shape();
  shape.moveTo(-hx, -hy);
  shape.lineTo(hx, -hy);
  shape.lineTo(-hx, hy);
  shape.lineTo(-hx, -hy);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: hd * 2, bevelEnabled: false });
  geo.translate(0, 0, -hd);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
function wedgeCollider(R, hx, hy, hd) {
  const pts = new Float32Array([
    -hx, -hy, hd, hx, -hy, hd, -hx, hy, hd,
    -hx, -hy, -hd, hx, -hy, -hd, -hx, hy, -hd
  ]);
  return R.ColliderDesc.convexHull(pts);
}

function makeGear(radius, mat) {
  const g = new THREE.Group();
  const disk = cyl(radius, 0.45, mat, 'z');
  g.add(disk);
  const teeth = 8;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const t = rbox(0.34, 0.34, 0.5, mat);
    t.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
    t.rotation.z = a;
    g.add(t);
  }
  const hub = cyl(0.25, 0.5, M.steel(), 'z');
  g.add(hub);
  return g;
}
function cogCollider(R, radius) {
  // Approximate the cog with a convex hull of its tooth tips + body ring.
  const pts = [];
  const teeth = 8;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const rr = radius + 0.12;
    pts.push(Math.cos(a) * rr, Math.sin(a) * rr, 0.25);
    pts.push(Math.cos(a) * rr, Math.sin(a) * rr, -0.25);
    pts.push(Math.cos(a + 0.4) * radius, Math.sin(a + 0.4) * radius, 0.25);
    pts.push(Math.cos(a + 0.4) * radius, Math.sin(a + 0.4) * radius, -0.25);
  }
  return R.ColliderDesc.convexHull(new Float32Array(pts));
}

function makeBlades(r) {
  const g = new THREE.Group();
  const mat = M.steel();
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(r, 0.22, 0.04), mat);
    blade.position.x = r / 2;
    blade.rotation.z = (i / 4) * Math.PI * 2;
    blade.castShadow = true;
    const wrap = new THREE.Group();
    wrap.rotation.z = (i / 4) * Math.PI * 2;
    wrap.add(blade);
    blade.position.set(r / 2, 0, 0);
    g.add(wrap);
  }
  const cap = cyl(0.16, 0.12, M.darkMetal(), 'z');
  g.add(cap);
  return g;
}

function qFromZ(angle) {
  // quaternion for a rotation of `angle` about the X axis (used to lay a
  // cylinder collider on its side so it faces the camera).
  return { x: Math.sin(angle / 2), y: 0, z: 0, w: Math.cos(angle / 2) };
}

// ---------------------------------------------------------------------------
// Attach-time helpers (used inside prop.attach(ctx))
// ---------------------------------------------------------------------------
function dynBody(ctx, x, y, opts = {}) {
  const d = ctx.R.RigidBodyDesc.dynamic().setTranslation(x, y, 0);
  if (opts.noSleep) d.setCanSleep(false);
  if (opts.angularDamping != null) d.setAngularDamping(opts.angularDamping);
  if (opts.linearDamping != null) d.setLinearDamping(opts.linearDamping);
  const b = ctx.world.createRigidBody(d);
  b.setEnabledTranslations(true, true, false, false);
  b.setEnabledRotations(false, false, true, false);
  if (opts.ccd) b.enableCcd(true);
  return b;
}
function qZrot(a) {
  return { x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) };
}
function makeCoil(radius, height, parent) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x9aa7c7, roughness: 0.4, metalness: 0.6 });
  const rings = 5;
  for (let i = 0; i < rings; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.07, 8, 20), mat);
    ring.position.y = (i / (rings - 1)) * height;
    ring.rotation.x = Math.PI / 2;
    ring.castShadow = true;
    parent.add(ring);
  }
  return parent;
}
function makeRing(color) {
  return new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.12, 14, 32),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.3, roughness: 0.4, metalness: 0.2 })
  );
}

export const GROUPS = ['Balls', 'Blocks', 'Structure', 'Machines', 'Fire', 'Goals'];

// Short, kid-friendly hover descriptions for every piece.
export const TIPS = {
  bowling: 'Heavy and dull — rolls hard, barely bounces.',
  marble: 'A small glass ball — rolls fast, bounces a little.',
  steelball: 'Dense, fast, and magnetic.',
  bouncy: 'Light and springy — bounces a lot.',
  pingpong: 'Tiny and super bouncy.',
  cannonball: 'Extremely heavy and magnetic. Great for smashing.',
  tennisball: 'Light with a lively bounce.',
  beachball: 'Big and very light — easy to blow around.',
  crate: 'A light wooden box.',
  plank: 'A long wooden board.',
  domino: 'Tall and tippy — line them up for a chain reaction.',
  block: 'A heavy stone block.',
  wheel: 'Rolls like a wheel. Magnetic.',
  bowlingpin: 'Tall and tippy — easy to knock over.',
  icecube: 'Super slippery — slides everywhere.',
  coin: 'A thin disc that rolls on its edge. Magnetic.',
  barrel: 'A wooden barrel that rolls.',
  bucket: 'An open container you can fill, carry, and tip over.',
  pillar: 'A fixed pillar to build on. Stays put.',
  platform: 'A fixed shelf. Stays put.',
  ramp: 'A fixed slope — things roll down it.',
  peg: 'A fixed round peg to deflect things.',
  chain: 'A hanging chain that swings and dangles.',
  funnel: 'Channels things down into the middle.',
  bumper: 'A pinball bumper — kicks things away with extra bounce.',
  halfpipe: 'A smooth curved ramp.',
  seesaw: 'A see-saw on a pivot — weight on one side lifts the other.',
  pendulum: 'Swings on a pivot. Rotate it to set where it starts.',
  motor: 'A powered gear that spins on its own.',
  gear: 'A free gear that spins when something pushes it.',
  trampoline: 'Bounces things sky-high.',
  spring: 'A coiled spring — squash it and it launches things up.',
  cannon: 'Fires whatever sits in front of it. Rotate to aim.',
  fan: 'Blows a cone of wind. Rotate to aim it.',
  conveyor: 'A moving belt that carries things along.',
  balloon: 'Floats upward and can lift light things.',
  magnet: 'Pulls metal pieces toward it (steel, coins, wheels…).',
  repeller: 'Pushes everything away — a force field.',
  portal: 'Teleports anything that enters to the exit ring.',
  sweeper: 'A slowly spinning bar that sweeps things aside.',
  waterwheel: 'A big spinning wheel with paddles.',
  cradle: "Newton's cradle — swing one ball in, the far one flies out.",
  button: 'Press it with any object to power every gate.',
  gate: 'A barrier that slides open while a button is pressed.',
  pulley: 'Two trays on a rope — load one and it lifts the other.',
  wreckingball: 'A heavy ball on a pivot. Rotate it, then watch it smash!',
  catapult: 'A lever arm — drop a weight on one end to fling the other.',
  airjet: 'A strong, narrow jet of air. Rotate to aim.',
  candle: 'Always lit — its flame lights fuses and ropes nearby.',
  fuse: 'Light one end with fire and the flame travels along it.',
  ropeweight: 'A weight tied by a rope — burn the rope and it drops.',
  bell: 'Goal: hit the bell to ring it!',
  basket: 'Goal: land a ball inside.',
  hoop: 'Goal: drop a ball down through the hoop.'
};
