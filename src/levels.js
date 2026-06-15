/**
 * Puzzle levels.
 *
 * Each level pre-places some LOCKED pieces (the player can't move or delete
 * them — including the goal). The player then has a limited INVENTORY of
 * pieces to add, and must make the goal trigger when they press Action.
 *
 *   fixed:     [{ key, x, y, rot }]   pieces placed for you (locked)
 *   inventory: [{ key, count }]       pieces you may add (with limits)
 *   par:       target piece count for a 3-star solve
 *   solution:  [{ key, x, y, rot }]   a known-good answer (powers the Hint button)
 *
 * "Goal" pieces are just normal props (bell / basket) — they fire the win when
 * something reaches them.
 */
export const LEVELS = [
  {
    id: 'first-ring',
    name: 'First Ring',
    blurb: 'A ball is about to drop. Nudge it into the bell.',
    goalText: '🔔 Ring the bell',
    par: 1,
    fixed: [
      { key: 'bell', x: 7.2, y: -5.7 },
      { key: 'bowling', x: 2.5, y: 5.2 }
    ],
    inventory: [{ key: 'ramp', count: 2 }],
    solution: [{ key: 'ramp', x: 2.6, y: -5.2, rot: 0 }]
  },
  {
    id: 'drop-in',
    name: 'Drop In',
    blurb: 'Build a ledge so the ball rolls off and drops into the basket.',
    goalText: '🧺 Land the ball in the basket',
    par: 1,
    fixed: [
      { key: 'basket', x: 4.9, y: -6.0 },
      { key: 'bowling', x: -3, y: 2 }
    ],
    inventory: [{ key: 'platform', count: 2 }],
    solution: [{ key: 'platform', x: -1.3, y: 0.4, rot: -0.26 }]
  },
  {
    id: 'up-we-go',
    name: 'Up We Go',
    blurb: 'The bell is high up. What floats?',
    goalText: '🔔 Reach the bell up high',
    par: 1,
    fixed: [{ key: 'bell', x: 0, y: 4.0 }],
    inventory: [{ key: 'balloon', count: 2 }],
    solution: [{ key: 'balloon', x: 0, y: -4.5 }]
  },
  {
    id: 'burn-notice',
    name: 'Burn Notice',
    blurb: 'The weight is tied up. Find a way to cut it loose…',
    goalText: '🔔 Drop the weight onto the bell',
    par: 1,
    fixed: [
      { key: 'bell', x: 4, y: -5.7 },
      { key: 'ropeweight', x: 4, y: -1.6 }
    ],
    inventory: [{ key: 'candle', count: 2 }],
    solution: [{ key: 'candle', x: 3.25, y: -1.4 }]
  },
  {
    id: 'boing',
    name: 'Boing!',
    blurb: 'The ball will drop. Bounce it up to the bell.',
    goalText: '🔔 Bounce the ball into the bell',
    par: 1,
    fixed: [
      { key: 'bell', x: 0, y: 0.8 },
      { key: 'bowling', x: 0, y: -1 }
    ],
    inventory: [{ key: 'bumper', count: 2 }],
    solution: [{ key: 'bumper', x: 0, y: -5 }]
  },
  {
    id: 'fire-in-the-hole',
    name: 'Fire in the Hole',
    blurb: 'Load the cannon, then blast off!',
    goalText: '🔔 Cannon the ball into the bell',
    par: 1,
    fixed: [
      { key: 'cannon', x: -8, y: -4, rot: -0.78 },
      { key: 'bell', x: 10.5, y: -5 }
    ],
    inventory: [{ key: 'bowling', count: 2 }],
    solution: [{ key: 'bowling', x: -6.9, y: -2.9 }]
  },
  {
    id: 'wind-power',
    name: 'Wind Power',
    blurb: 'The bell is up high and the ball is light. Blow it up!',
    goalText: '🔔 Float the beach ball into the bell',
    par: 1,
    fixed: [
      { key: 'bell', x: 0, y: 2.5 },
      { key: 'beachball', x: 0, y: -4 }
    ],
    inventory: [{ key: 'airjet', count: 1 }],
    solution: [{ key: 'airjet', x: 0, y: -6 }]
  },
  {
    id: 'magnetic',
    name: 'Magnetic',
    blurb: 'The coin is metal. Pull it to the bell with a magnet.',
    goalText: '🔔 Pull the coin into the bell',
    par: 1,
    fixed: [
      { key: 'coin', x: 4, y: 1 },
      { key: 'bell', x: 6, y: 0 }
    ],
    inventory: [{ key: 'magnet', count: 1 }],
    solution: [{ key: 'magnet', x: 8, y: -1 }]
  },
  {
    id: 'slam-dunk',
    name: 'Slam Dunk',
    blurb: 'Guide the ball so it drops through the hoop.',
    goalText: '🏀 Drop the ball through the hoop',
    par: 1,
    fixed: [
      { key: 'hoop', x: 4.3, y: -4 },
      { key: 'bowling', x: -3, y: 2 }
    ],
    inventory: [{ key: 'platform', count: 2 }],
    solution: [{ key: 'platform', x: -1.3, y: 0.4, rot: -0.26 }]
  },
  {
    id: 'gate-keeper',
    name: 'Gate Keeper',
    blurb: 'A gate blocks the way. Find what opens it.',
    goalText: '🔔 Open the gate and reach the bell',
    par: 1,
    fixed: [
      { key: 'ramp', x: -7, y: -2 },
      { key: 'bowling', x: -8, y: 0.5 },
      { key: 'gate', x: -1, y: -5 },
      { key: 'bell', x: 6, y: -5.6 },
      { key: 'button', x: 9, y: -5 }
    ],
    inventory: [{ key: 'crate', count: 2 }],
    solution: [{ key: 'crate', x: 9, y: -2 }]
  }
];

export function levelById(id) {
  return LEVELS.find((l) => l.id === id) || null;
}
export function nextLevel(id) {
  const i = LEVELS.findIndex((l) => l.id === id);
  return i >= 0 && i < LEVELS.length - 1 ? LEVELS[i + 1] : null;
}
