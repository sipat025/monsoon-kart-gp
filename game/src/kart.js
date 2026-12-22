// One kart: its driving physics, drift and boost, spins, and lap bookkeeping.
// No drawing and no input in here: step() takes what the driver wants
// (steer, throttle, brake, useItem) and advances one fixed step.

import { FIELD, GATE_RADIUS, GATES, KART, LAPS, SURFACE } from './config.js';

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function wrapDelta(delta) {
  if (delta > 0.5) return delta - 1;
  if (delta < -0.5) return delta + 1;
  return delta;
}

export function createKart(def, index) {
  return {
    name: def.name,
    color: def.color,
    dark: def.dark,
    number: index + 1,
    isPlayer: index === 0,
    x: 0,
    y: 0,
    angle: 0,
    speed: 0,
    total: 0,
    lap: 0,
    nextGate: 0,
    trackIndex: 0,
    lastRaw: 0,
    drifting: false,
    driftCharge: 0,
    boost: 0,
    spin: 0,
    spinRate: 0,
    shield: 0,
    item: null,
    finished: false,
    finishTime: 0,
    lapStart: 0,
    bestLap: 0,
    lastLap: 0,
    gridRow: 0,
    gridCol: 0,
  };
}

/** Place the kart on the starting grid, `offset` laps behind the line. */
export function placeOnGrid(kart, track, offset, lateral) {
  const progress = 1 - offset;
  const point = track.pointAt(progress);
  const angle = track.angleAt(progress);
  const nx = -Math.sin(angle);
  const ny = Math.cos(angle);
  kart.x = point[0] + nx * lateral;
  kart.y = point[1] + ny * lateral;
  kart.angle = angle;
  kart.speed = 0;
  kart.total = -offset;
  kart.lap = 0;
  kart.nextGate = 0;
  kart.trackIndex = 0;
  // Hint the nearest search with the sample near this progress: hint 0 would
  // search around the start line, far from a grid slot, and return a wrong
  // sample whose progress would corrupt the kart's lap total from step one.
  const near = track.nearest(kart.x, kart.y, Math.round(progress * track.points.length));
  kart.trackIndex = near.index;
  kart.lastRaw = near.progress;
  kart.drifting = false;
  kart.driftCharge = 0;
  kart.boost = 0;
  kart.spin = 0;
  kart.shield = 0;
  kart.item = null;
  kart.finished = false;
  kart.finishTime = 0;
  kart.lapStart = 0;
  kart.bestLap = 0;
  kart.lastLap = 0;
}

/** A spin: the kart loses control, slows, and rotates for `time` seconds. */
export function spinKart(kart, time) {
  if (kart.shield > 0) {
    kart.shield = 0;
    return 'blocked';
  }
  if (kart.spin > 0) return 'already';
  kart.spin = time;
  kart.spinRate = (Math.random() < 0.5 ? -1 : 1) * 9;
  kart.drifting = false;
  kart.driftCharge = 0;
  kart.boost = 0;
  return 'spun';
}

/**
 * One fixed step. `drive` is { steer (-1..1), throttle (0..1), brake (0..1) }.
 * `time` is the race clock, for lap times. Returns 'lap' when a lap completes.
 */
export function stepKart(kart, drive, track, dt, time) {
  if (kart.finished) {
    kart.speed = Math.max(0, kart.speed - 300 * dt);
    kart.x += Math.cos(kart.angle) * kart.speed * dt;
    kart.y += Math.sin(kart.angle) * kart.speed * dt;
    return null;
  }
  const surf = track.surfaceAt(kart.x, kart.y, kart.trackIndex);
  const grip = SURFACE[surf.surface];
  kart.trackIndex = surf.near.index;

  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.speed *= Math.max(0, 1 - 2.5 * dt);
    kart.angle += kart.spinRate * dt;
  } else {
    let maxSpeed = KART.maxSpeed * grip.speed;
    let accel = KART.accel * grip.accel;
    if (kart.boost > 0) {
      kart.boost -= dt;
      maxSpeed += KART.boostAdd;
      accel += KART.boostAccel;
    }
    if (drive.throttle > 0) kart.speed += accel * drive.throttle * dt;
    if (drive.brake > 0) kart.speed -= KART.brake * drive.brake * dt;
    // Rolling drag, and extra drag off the asphalt.
    kart.speed -= kart.speed * (0.12 + grip.drag) * dt;
    if (kart.speed > maxSpeed) kart.speed = Math.max(maxSpeed, kart.speed - 500 * dt);
    if (kart.speed < -KART.reverseMax) kart.speed = -KART.reverseMax;

    const speedFactor = clamp(Math.abs(kart.speed) / KART.maxSpeed, 0, 1);
    const steer = clamp(drive.steer, -1, 1);
    let turn = steer * KART.turnRate * (0.35 + 0.65 * speedFactor);
    if (kart.speed < 0) turn = -turn;

    const wantDrift = Math.abs(steer) >= 0.9 && kart.speed > KART.driftMinSpeed && drive.throttle > 0;
    if (wantDrift) {
      kart.drifting = true;
      kart.driftCharge = Math.min(1, kart.driftCharge + dt / KART.driftChargeTime);
      turn *= 1.35;
      kart.speed *= Math.max(0, 1 - 0.12 * dt);
    } else if (kart.drifting) {
      if (kart.driftCharge >= KART.driftMinCharge) kart.boost = 0.5 + 0.7 * kart.driftCharge;
      kart.drifting = false;
      kart.driftCharge = 0;
    }
    kart.angle += turn * dt;
  }

  kart.x += Math.cos(kart.angle) * kart.speed * dt;
  kart.y += Math.sin(kart.angle) * kart.speed * dt;
  if (kart.x < 8) { kart.x = 8; kart.speed *= 0.5; }
  if (kart.x > FIELD.width - 8) { kart.x = FIELD.width - 8; kart.speed *= 0.5; }
  if (kart.y < 8) { kart.y = 8; kart.speed *= 0.5; }
  if (kart.y > FIELD.height - 8) { kart.y = FIELD.height - 8; kart.speed *= 0.5; }
  if (kart.shield > 0) kart.shield -= dt;

  // Lap progress from the nearest centreline sample, tracked continuously.
  const near = track.nearest(kart.x, kart.y, kart.trackIndex);
  kart.trackIndex = near.index;
  const delta = wrapDelta(near.progress - kart.lastRaw);
  kart.total += delta;
  kart.lastRaw = near.progress;

  // Checkpoint gates, in order: the kart passes one when its lap progress has
  // reached the gate's fraction and it is actually near the gate's point. The
  // nearness is what stops a kart cutting across the infield from collecting
  // a gate it never drove past; a kart that does cut has to go around again.
  if (kart.nextGate < GATES.length) {
    const gate = track.gates[kart.nextGate];
    if (kart.total >= kart.lap + gate.progress) {
      const dx = kart.x - gate.x;
      const dy = kart.y - gate.y;
      if (dx * dx + dy * dy < GATE_RADIUS * GATE_RADIUS) kart.nextGate += 1;
    }
  }
  if (kart.nextGate >= GATES.length && kart.total >= kart.lap + 1) {
    kart.lap += 1;
    const lapTime = time - kart.lapStart;
    kart.lastLap = lapTime;
    if (kart.bestLap === 0 || lapTime < kart.bestLap) kart.bestLap = lapTime;
    kart.lapStart = time;
    kart.nextGate = 0;
    if (kart.lap >= LAPS) {
      kart.finished = true;
      kart.finishTime = time;
      return 'finished';
    }
    return 'lap';
  }
  return null;
}

/** The kart's standing value: laps done, then distance along the current lap. */
export function raceProgress(kart) {
  return kart.total;
}
