import RAPIER from '@dimforge/rapier3d-compat';

let readyPromise = null;

/** Initialise the Rapier WASM module exactly once. */
export function initPhysics() {
  if (!readyPromise) readyPromise = RAPIER.init().then(() => RAPIER);
  return readyPromise;
}

export { RAPIER };

/** Gravity is configurable from the UI; this is a sensible Earth default. */
export const DEFAULT_GRAVITY = -16.0;
