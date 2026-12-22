// Screenshot staging: each shot is a real race played forward by the autopilot
// until a moment worth capturing, then the frame freezes. The staged scenes
// obey the same rules as a played race (items, laps, finishes), so the shots
// are honest evidence, not a pose. A step cap keeps every shot finite.

import { LAPS } from './config.js';
import { SCREEN_COUNTDOWN, SCREEN_RACING, SCREEN_RESULTS } from './render.js';

const STEP = 1 / 60;

export function createShots(world) {
  /** Play the world forward until `ready` says stop, or `capSeconds` run out. */
  function advance(ready, capSeconds) {
    const maxSteps = Math.round(capSeconds / STEP);
    for (let step = 0; step < maxSteps; step++) {
      const events = world.step(STEP);
      if (ready(events)) return true;
    }
    return false;
  }

  /**
   * Run the scenario for `shot` and return what the screen should show.
   * `world` is reset first, so every shot starts from the same grid.
   */
  function run(shot) {
    world.reset();
    if (shot === 'start') {
      return { screen: SCREEN_COUNTDOWN, countdown: '3' };
    }
    if (shot === 'race') {
      advance(
        () => world.player.total >= 0.85 && world.time > 10,
        90,
      );
      return { screen: SCREEN_RACING, countdown: null };
    }
    if (shot === 'item') {
      advance(
        () => {
          if (world.items.rockets.length > 0) return true;
          if (world.player.boost > 0.3) return true;
          if (world.player.item !== null && world.time > 25) return true;
          return false;
        },
        120,
      );
      return { screen: SCREEN_RACING, countdown: null };
    }
    if (shot === 'finish') {
      // Wait for the player to finish: ending when three karts finish can
      // leave the player mid-race, and the results would show no time.
      advance(
        () => world.player.finished,
        180,
      );
      return { screen: SCREEN_RESULTS, countdown: null };
    }
    return { screen: SCREEN_RACING, countdown: null };
  }

  return { run };
}

export const SHOT_NAMES = ['start', 'race', 'item', 'finish'];
