// Item boxes on the track and the items they hand out: boost, rocket, oil and
// shield. Rockets home on the kart ahead; oil leaves a slick; a shield blocks
// one hit. Nothing here draws; the renderer reads the pools below.

import { BOX_RADIUS, BOX_RESPAWN, BOX_SPOTS, ITEMS, ROCKET_LIFE, ROCKET_SPEED, SHIELD_TIME, SLICK_LIFE } from './config.js';
import { weightedPick } from './random.js';
import { spinKart } from './kart.js';

export function createItems(track, random) {
  const boxes = BOX_SPOTS.map((progress, i) => {
    const point = track.pointAt(progress);
    const angle = track.angleAt(progress);
    const side = i % 2 === 0 ? -1 : 1;
    const nx = -Math.sin(angle);
    const ny = Math.cos(angle);
    return {
      x: point[0] + nx * side * 22,
      y: point[1] + ny * side * 22,
      progress,
      active: true,
      respawn: 0,
    };
  });
  return { boxes, rockets: [], slicks: [], random };
}

function randomItem(random) {
  const entries = Object.entries(ITEMS).map(([key, def]) => ({ key, weight: def.weight }));
  return weightedPick(random, entries).key;
}

/** Hand out items to karts driving through live boxes; respawn spent ones. */
export function stepBoxes(items, karts, dt) {
  for (const box of items.boxes) {
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) box.active = true;
      continue;
    }
    for (const kart of karts) {
      if (kart.finished || kart.item !== null) continue;
      const dx = kart.x - box.x;
      const dy = kart.y - box.y;
      if (dx * dx + dy * dy < BOX_RADIUS * BOX_RADIUS) {
        kart.item = randomItem(items.random);
        box.active = false;
        box.respawn = BOX_RESPAWN;
        break;
      }
    }
  }
}

/** The kart ahead of `kart` by race progress, within `range` ahead. */
function kartAhead(kart, karts, range) {
  let best = null;
  let bestGap = Infinity;
  for (const other of karts) {
    if (other === kart || other.finished) continue;
    const gap = other.total - kart.total;
    if (gap > 0 && gap < range && gap < bestGap) {
      bestGap = gap;
      best = other;
    }
  }
  return best;
}

/** The kart behind `kart` by race progress, within `range` behind. */
function kartBehind(kart, karts, range) {
  let best = null;
  let bestGap = Infinity;
  for (const other of karts) {
    if (other === kart || other.finished) continue;
    const gap = kart.total - other.total;
    if (gap > 0 && gap < range && gap < bestGap) {
      bestGap = gap;
      best = other;
    }
  }
  return best;
}

/**
 * Use the kart's held item. Returns a short event name for sound and particles
 * ('boost' | 'rocket' | 'oil' | 'shield' | null).
 */
export function useItem(items, kart, karts) {
  const held = kart.item;
  if (held === null) return null;
  kart.item = null;
  if (held === 'boost') {
    kart.boost = 1.1;
    return 'boost';
  }
  if (held === 'shield') {
    kart.shield = SHIELD_TIME;
    return 'shield';
  }
  if (held === 'oil') {
    items.slicks.push({
      x: kart.x - Math.cos(kart.angle) * 26,
      y: kart.y - Math.sin(kart.angle) * 26,
      owner: kart,
      life: SLICK_LIFE,
    });
    return 'oil';
  }
  // Rocket: home on the nearest kart ahead; with nobody ahead it flies straight.
  const target = kartAhead(kart, karts, 0.35);
  items.rockets.push({
    x: kart.x + Math.cos(kart.angle) * 26,
    y: kart.y + Math.sin(kart.angle) * 26,
    angle: kart.angle,
    target,
    life: ROCKET_LIFE,
    owner: kart,
  });
  return 'rocket';
}

/** Advance rockets and slicks; a rocket that reaches its target spins it. */
export function stepHazards(items, karts, dt) {
  for (let i = items.rockets.length - 1; i >= 0; i--) {
    const rocket = items.rockets[i];
    rocket.life -= dt;
    if (rocket.life <= 0) {
      items.rockets.splice(i, 1);
      continue;
    }
    if (rocket.target && !rocket.target.finished) {
      const want = Math.atan2(rocket.target.y - rocket.y, rocket.target.x - rocket.x);
      let diff = want - rocket.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turn = Math.max(-4.5 * dt, Math.min(4.5 * dt, diff));
      rocket.angle += turn;
    }
    rocket.x += Math.cos(rocket.angle) * ROCKET_SPEED * dt;
    rocket.y += Math.sin(rocket.angle) * ROCKET_SPEED * dt;
    let hit = null;
    for (const kart of karts) {
      if (kart === rocket.owner || kart.finished) continue;
      const dx = kart.x - rocket.x;
      const dy = kart.y - rocket.y;
      if (dx * dx + dy * dy < 26 * 26) {
        hit = kart;
        break;
      }
    }
    if (hit) {
      spinKart(hit, 0.9);
      items.rockets.splice(i, 1);
    }
  }
  for (let i = items.slicks.length - 1; i >= 0; i--) {
    const slick = items.slicks[i];
    slick.life -= dt;
    if (slick.life <= 0) {
      items.slicks.splice(i, 1);
      continue;
    }
    for (const kart of karts) {
      if (kart === slick.owner || kart.finished || kart.spin > 0) continue;
      const dx = kart.x - slick.x;
      const dy = kart.y - slick.y;
      if (dx * dx + dy * dy < 22 * 22) {
        if (spinKart(kart, 0.9) === 'spun') {
          items.slicks.splice(i, 1);
        }
        break;
      }
    }
  }
}

/** Whether an item use looks sensible right now, for the AI drivers. */
export function itemMoment(kart, karts) {
  if (kart.item === null) return false;
  if (kart.item === 'boost') return true;
  if (kart.item === 'rocket') return kartAhead(kart, karts, 0.35) !== null;
  if (kart.item === 'oil') return kartBehind(kart, karts, 0.08) !== null;
  return false;
}
