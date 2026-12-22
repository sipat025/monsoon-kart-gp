// The rival drivers and the autopilot that stages screenshots. An AI driver
// steers at a point ahead on the centreline, lifts for sharp corners, and uses
// an item when the moment is right. The autopilot is the same driver, pointed
// at the player's kart, so a staged scene is a real race played forward.

import { DRIVERS } from './config.js';
import { createKart, placeOnGrid } from './kart.js';
import { itemMoment } from './items.js';

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function wrapAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

export function createRacers(track, random) {
  const karts = DRIVERS.map((def, index) => {
    const kart = createKart(def, index);
    kart.skill = 0.9 + random() * 0.1;
    kart.line = (random() * 2 - 1) * 26;
    kart.useTimer = 0.5 + random() * 1.5;
    return kart;
  });
  // Grid: two columns, four rows, the player last.
  const order = [7, 6, 5, 4, 3, 2, 1, 0];
  order.forEach((kartIndex, slot) => {
    const row = Math.floor(slot / 2);
    const col = slot % 2;
    const offset = 0.012 + row * 0.016 + col * 0.006;
    placeOnGrid(karts[kartIndex], track, offset, col === 0 ? -26 : 26);
    karts[kartIndex].gridRow = row;
    karts[kartIndex].gridCol = col;
  });
  return karts;
}

/**
 * What a driver wants this step: { steer, throttle, brake, useItem }.
 * `player` is the kart to rubber-band against (or null for none).
 */
export function driveAI(kart, track, karts, player, dt) {
  const speed = Math.abs(kart.speed);
  const surf = track.surfaceAt(kart.x, kart.y, kart.trackIndex);
  let tx;
  let ty;
  if (surf.surface === 'grass') {
    // Off the track: aim at the nearest centreline point to get back on.
    const target = track.points[surf.near.index];
    tx = target[0];
    ty = target[1];
  } else {
    // A short lookahead follows the line instead of cutting corners: a long
    // one aims across the infield on a tight turn and drives the kart off.
    const lookahead = 45 + speed * 0.15;
    const targetProgress = kart.total + lookahead / track.length;
    const point = track.pointAt(targetProgress);
    const heading = track.angleAt(targetProgress);
    const nx = -Math.sin(heading);
    const ny = Math.cos(heading);
    tx = point[0] + nx * kart.line;
    ty = point[1] + ny * kart.line;
  }
  const want = Math.atan2(ty - kart.y, tx - kart.x);
  const diff = wrapAngle(want - kart.angle);
  const steer = clamp(diff * 2.5, -1, 1);

  // Brake for a sharp corner ahead: compare the heading a little further on.
  // A kart returning from the grass just drives; the corner read means nothing there.
  const aheadAngle = track.angleAt(kart.total + 0.03);
  const corner = surf.surface === 'grass' ? 0 : Math.abs(wrapAngle(aheadAngle - kart.angle));
  let throttle = 1;
  let brake = 0;
  if (corner > 0.55 && speed > 170) {
    throttle = 0;
    brake = 0.85;
  } else if (corner > 0.35 && speed > 230) {
    throttle = 0.35;
  }
  // Lift off when a kart is right ahead, instead of piling into it.
  for (const other of karts) {
    if (other === kart || other.finished) continue;
    const gap = other.total - kart.total;
    if (gap > 0 && gap < 0.012) {
      const dx = other.x - kart.x;
      const dy = other.y - kart.y;
      if (dx * dx + dy * dy < 42 * 42) {
        throttle = Math.min(throttle, 0.45);
        break;
      }
    }
  }
  // Rubber-band against the player: leaders lift, trailers push.
  if (player && player !== kart) {
    const gap = kart.total - player.total;
    if (gap > 0.04) throttle = Math.min(throttle, 0.72);
    else if (gap < -0.04) throttle = 1;
  }
  // Skill: a less skilled driver brakes a fraction earlier into corners.
  // Only at speed: at a standstill the brake exactly cancels the throttle
  // and the kart never gets going.
  if (corner > 0.35 && speed > 120 && kart.skill < 0.95) brake = Math.max(brake, 0.4);

  let useItem = false;
  kart.useTimer -= dt;
  if (kart.useTimer <= 0) {
    kart.useTimer = 0.4 + Math.random() * 1.2;
    if (itemMoment(kart, karts)) useItem = true;
  }
  return { steer, throttle, brake, useItem };
}

/** Standings by race progress, finished karts first by finish time. */
export function standings(karts) {
  return [...karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.total - a.total;
  });
}
