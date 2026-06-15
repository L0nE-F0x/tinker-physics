# 🧰 Tinker — A Physics Sandbox

A 2.5D Rube-Goldberg contraption builder, inspired by the classic **The Incredible
Machine** from the Windows 95 era. Drag pieces onto the stage, arrange them while
they're frozen, then hit **Action ▶** and watch real physics take over — balls roll,
dominoes topple, see-saws fling, fans blow, balloons float, and (hopefully) the bell
rings.

Built with **Three.js** (rendering) and **Rapier** (a Rust/WebAssembly physics
engine) for genuinely accurate rigid-body dynamics, joints, and motors.

> Made for kids to tinker and learn cause-and-effect, action-reaction, gravity,
> momentum, and leverage — by building machines and watching them go.

---

## Running it

```bash
npm install     # first time only
npm run dev     # starts the dev server and opens the browser
```

Then open the URL it prints (usually http://localhost:5173).

To make a production build:

```bash
npm run build   # outputs to dist/
npm run preview # serve the production build locally
```

Requires Node 18+ (tested on Node 24).

---

## How to play

1. **Pick a piece** from the palette on the left (click it).
2. **Click the stage** to drop it in. Keep clicking to place more of the same piece.
3. **Scroll** the mouse wheel (or press `[` / `]`) to rotate before/while placing.
4. **Click a placed piece** to select it — then drag to move, scroll to rotate, or
   press **Delete** to remove it.
5. Press **Action ▶** to start the simulation. Press **Stop ⏹** to freeze and go
   back to editing — your arrangement is restored exactly.
6. While it's **running**, you can grab any moving piece with the mouse and fling it!

### Controls

| Action | Keyboard / Mouse |
| --- | --- |
| Place selected piece | Click stage |
| Rotate (while placing or selected) | Mouse wheel, or `[` `]` |
| Move a piece | Drag it |
| Delete a piece | `Delete` / `Backspace`, or the 🗑 button |
| Cancel placing / deselect | `Esc` |
| Start / stop simulation | Action / Stop button |
| Adjust gravity | Toolbar slider |

---

## The pieces

| Group | Pieces |
| --- | --- |
| **Balls** | Bowling Ball, Marble, Steel Ball, Bouncy Ball, Ping-Pong, Cannonball, Tennis Ball, Beach Ball |
| **Blocks** | Crate, Plank, Domino, Stone Block, Wheel, Bowling Pin, Ice Cube, Coin, Barrel, Bucket |
| **Structure** | Pillar, Platform, Ramp, Peg, Chain, Funnel, Bumper, Curved Ramp (anchored/fixed) |
| **Machines** | See-Saw, Pendulum, Motor Gear, Free Gear, Trampoline, Spring, Cannon, Fan, Air Jet, Conveyor, Balloon, Magnet, Repeller, Portal, Sweeper, Water Wheel, Newton's Cradle, Wrecking Ball, Catapult, **Button**, **Gate**, **Pulley** |
| **Fire** | Candle (always lit), Fuse (fire travels along it), Rope Weight (burns through and drops) |
| **Goals** | Goal Bell (ring it!), Basket (land a ball in it), Hoop (drop a ball through it) |

> 💡 **Hover any piece or button** for a one-line description of what it does.

**Switches & gates:** press a **Button** with any object to power *every* **Gate** —
gates slide open while a button is held down. **Pulley:** two trays on a rope —
load one and it lifts the other.

## 🔊 Sound

All sound effects are **synthesized live with the Web Audio API** — no audio files,
works offline. You'll hear scaled collision thuds, the bell ding, the cannon's
launch, teleporter blips, the fuse crackle, button clicks, and a little win
fanfare. Toggle it with the **🔊 Sound** button in the toolbar.

Every piece has **real physical properties** — a bowling ball is heavy and dull, a
ping-pong ball is light and lively, an ice cube is slippery, a steel ball is dense
and magnetic. Highlights:

- **Spring** — a real Hooke's-law launcher: compress it, it flings things up (lighter = higher)
- **Cannon** — fires whatever's at its muzzle in the direction it points
- **Magnet / Repeller** — pull metal objects in (and settle them) or push everything away
- **Portal** — teleports anything that enters it to the exit ring
- **Bumper** — a pinball bumper that *adds* energy (bounces things higher)
- **Newton's Cradle** — swing one ball in, the far ball kicks out (real momentum transfer)
- **Sweeper / Water Wheel / Motor Gear** — motor-driven spinning machines
- **Fan** blows a cone of wind (rotate to aim), **Balloon** floats up, **Conveyor** carries
  things along, and the **See-Saw / Pendulum** pivot on real hinge joints.

### 🔥 Fire

Put a **Candle** near a **Fuse** and the flame travels along it, segment by
segment. When fire reaches a **Rope Weight**, the rope burns through and the
weight drops onto whatever's below — exactly the "candle burns a string that
releases a door" trick from the old games. Fire spreads between any flammable
pieces that touch, so you can chain them.

## Puzzles

Press **📚 Puzzles** for hand-built challenges. Each one pre-places some locked
pieces (including the goal) and gives you a **limited inventory** — solve it with
as few pieces as possible. Beat **par** for ⭐⭐⭐. Stuck? Hit **💡 Hint** to watch
one solution play out. **Free Play** is unlimited pieces with no rules.

Levels live in `src/levels.js` — add your own with a `fixed` list, an `inventory`,
a `par`, and a `solution` (the solution powers the Hint button).

---

## Project layout

```
src/
  main.js      Boot, render loop, wires everything together, seeds the demo
  scene.js     Renderer, camera, lights, env, SELECTIVE bloom, vignette
  textures.js  Procedural canvas textures (wood grain, stone, plank floor)
  physics.js   Loads the Rapier WASM physics engine
  props.js     The PROP REGISTRY — every piece is defined here
  fire.js      Fire system: ignition, fuse travel, burn-through release
  sound.js     Synthesized Web Audio sound effects (no asset files)
  sandbox.js   Edit/Run/Puzzle modes, physics world, goals, scoring, collision SFX
  input.js     Mouse + keyboard: placing, dragging, rotating, fling-on-run
  levels.js    Puzzle definitions (fixed pieces, inventory, par, solution)
  ui.js        Palette, toolbar, level select, banner, win modal, tooltips
  style.css    Styling
```

## Adding your own piece

Open `src/props.js` and add an entry to `PROPS`. A minimal one:

```js
egg: {
  name: 'Egg',
  icon: '🥚',
  group: 'Balls',
  body: 'dynamic',
  make: () => ball(0.3, M.plastic(0xfff3e0)),
  collider: (R) => [R.ColliderDesc.ball(0.3).setDensity(1).setRestitution(0.1)]
}
```

It instantly shows up in the palette. For moving machines you can also add:

- `attach(ctx)` — create joints/motors at run time (see `seesaw`, `motor`, `pendulum`)
- `behavior(ctx)` — apply forces each physics step (see `fan`, `balloon`, `magnet`)
- `animate(mesh, t, running)` — cosmetic animation (see `fan` blades, `conveyor`)
- `fire: { … }` — make it flammable / a flame source (see `candle`, `fuse`, `ropeweight`)
- `freeBody: true` — for revolute-jointed bodies (don't plane-lock them; see `pendulum`)
- `ctx.registerBody(mesh, body)` in `attach` — for multi-body props (see `cradle`, `chain`)

> ⚠️ Physics note: Rapier's `addForce` accumulates across steps (the sandbox resets it
> each step), and plane-locks freeze revolute joints — see the comments in `sandbox.js`.

## Ideas for next pieces

Most of the wishlist is in now (spring, cannon, magnets, teleporters, switches &
gates, pulley, …). Two were intentionally left out: **fluid/water** isn't practical
in a rigid-body engine without tanking performance, and true **meshing gear trains**
are unreliable in Rapier (the Motor Gear already drives a Free Gear by contact).
Easy future adds: more puzzle levels (just add entries to `src/levels.js`), a
trebuchet, a flipper, magnetic polarity, and shareable/saved contraptions.

---

🤖 Built with [Claude Code](https://claude.com/claude-code)
