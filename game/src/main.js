// Boot and the game loop. The world is a fresh race on a seeded grid; the
// player drives with the keyboard, the rivals drive themselves, and items,
// laps and finishes are shared by every screen. A ?shot= parameter instead
// stages a scene with the autopilot and freezes it for a screenshot.

import { BEST_KEY, FIELD, ITEMS, LAPS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createTrack } from './track.js';
import { stepKart } from './kart.js';
import { createItems, stepBoxes, stepHazards, useItem } from './items.js';
import { createRacers, driveAI, standings } from './racers.js';
import { ACTION_CONFIRM, ACTION_ITEM, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { SCREEN_COUNTDOWN, SCREEN_PAUSED, SCREEN_RACING, SCREEN_RESULTS, SCREEN_TITLE, createRenderer } from './render.js';
import { createShots } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') || '20261222', 10) || 20261222;
const shotName = params.get('shot');
const canvas = document.getElementById('game');
const status = document.getElementById('status');
const track = createTrack();
const audio = createAudio();
const input = createInput(canvas);

let karts = [];
let items = null;
let player = null;
let time = 0;
let screen = SCREEN_TITLE;
let countdownTimer = 0;
let countdownLabel = '3';
let countdownSound = '';
let results = null;
let best = loadBest();

const renderer = createRenderer(canvas, track);
const { formatTime, ordinal } = renderer;

function loadBest() {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    if (typeof saved.pos !== 'number' || typeof saved.time !== 'number') return null;
    return `${ordinal(saved.pos)} — ${formatTime(saved.time)}`;
  } catch {
    return null;
  }
}

function saveBest() {
  const pos = standings(karts).findIndex((kart) => kart.isPlayer) + 1;
  try {
    const raw = localStorage.getItem(BEST_KEY);
    const saved = raw ? JSON.parse(raw) : null;
    if (!saved || pos < saved.pos || (pos === saved.pos && player.finishTime < saved.time)) {
      localStorage.setItem(BEST_KEY, JSON.stringify({ pos, time: player.finishTime }));
      best = `${ordinal(pos)} — ${formatTime(player.finishTime)}`;
    }
  } catch {
    // A best result is a nicety, not the race.
  }
}

function resetRace() {
  const random = createRandom(seed);
  karts = createRacers(track, random);
  items = createItems(track, random);
  player = karts[0];
  time = 0;
  results = null;
  countdownTimer = 0;
  countdownLabel = '3';
  countdownSound = '';
}

function buildResults() {
  const order = standings(karts);
  const pos = order.findIndex((kart) => kart.isPlayer) + 1;
  return {
    position: pos,
    time: player.finishTime,
    bestLap: player.bestLap,
    rows: order.map((kart, index) => ({
      pos: index + 1,
      name: kart.name,
      color: kart.color,
      detail: kart.finished ? formatTime(kart.finishTime) : `Lap ${Math.min(kart.lap + 1, LAPS)}`,
    })),
  };
}

function announce(message) {
  if (status) status.textContent = message;
}

/**
 * One fixed world step. When `autopilot` is true every kart drives itself
 * (screenshot staging); otherwise the player uses the keyboard and `itemPress`
 * is this frame's one-shot item press. Returns the events that happened.
 */
function stepWorld(dt, autopilot, itemPress) {
  const events = [];
  time += dt;
  const hadItem = player.item;
  const wasSpinning = player.spin > 0;
  for (const kart of karts) {
    let drive;
    if (kart.isPlayer && !autopilot) {
      drive = input.drive();
    } else {
      drive = driveAI(kart, track, karts, player, dt);
    }
    const outcome = stepKart(kart, drive, track, dt, time);
    if (outcome === 'lap' && kart.isPlayer) {
      audio.lap();
      events.push('lap');
    }
    if (outcome === 'finished') {
      events.push('finished');
      if (kart.isPlayer) {
        audio.finish();
        results = buildResults();
        saveBest();
        screen = SCREEN_RESULTS;
        announce(`Finished ${ordinal(results.position)} in ${formatTime(player.finishTime)}`);
      }
    }
    const wantItem = kart.isPlayer && !autopilot ? itemPress : drive.useItem;
    if (wantItem && kart.item !== null) {
      const used = useItem(items, kart, karts);
      if (used) {
        events.push('item');
        if (kart.isPlayer) {
          if (used === 'boost') audio.boost();
          else audio.pickup();
        }
      }
    }
  }
  stepBoxes(items, karts, dt);
  stepHazards(items, karts, dt);
  if (player.item !== null && hadItem === null) audio.pickup();
  if (player.spin > 0 && !wasSpinning) audio.hit();
  return events;
}

function startCountdown() {
  resetRace();
  screen = SCREEN_COUNTDOWN;
  countdownTimer = 3.6;
  countdownLabel = '3';
  countdownSound = '';
  announce('Get ready…');
}

function view() {
  const pos = standings(karts).findIndex((kart) => kart.isPlayer) + 1;
  return {
    karts,
    items,
    screen,
    countdown: countdownLabel,
    time,
    lap: player.lap,
    position: pos,
    totalKarts: karts.length,
    speed: player.speed,
    item: player.item ? ITEMS[player.item] : null,
    drifting: player.drifting,
    driftCharge: player.driftCharge,
    bestLap: player.bestLap,
    best,
    results,
  };
}

function tick(dt) {
  const actions = input.takeActions();
  if (actions & ACTION_ITEM) audio.unlock();
  if (actions & ACTION_CONFIRM) audio.unlock();
  if (screen === SCREEN_TITLE) {
    if (actions & (ACTION_CONFIRM | ACTION_ITEM)) startCountdown();
    return;
  }
  if (screen === SCREEN_COUNTDOWN) {
    countdownTimer -= dt;
    let label = 'GO!';
    if (countdownTimer > 2.6) label = '3';
    else if (countdownTimer > 1.6) label = '2';
    else if (countdownTimer > 0.6) label = '1';
    if (label !== countdownLabel) {
      countdownLabel = label;
      if (label === 'GO!') audio.go();
      else audio.count(false);
    }
    if (countdownTimer <= 0) {
      screen = SCREEN_RACING;
      announce('Go!');
    }
    return;
  }
  if (screen === SCREEN_RACING) {
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused');
      return;
    }
    stepWorld(dt, false, Boolean(actions & ACTION_ITEM));
    return;
  }
  if (screen === SCREEN_PAUSED) {
    if (actions & ACTION_PAUSE || actions & ACTION_CONFIRM) {
      screen = SCREEN_RACING;
      announce('Go!');
    }
    return;
  }
  if (screen === SCREEN_RESULTS) {
    stepWorld(dt, true, false);
    if (actions & (ACTION_CONFIRM | ACTION_ITEM)) startCountdown();
  }
}

// The world the screenshot stager drives.
const world = {
  get player() {
    return player;
  },
  get karts() {
    return karts;
  },
  get items() {
    return items;
  },
  get time() {
    return time;
  },
  reset() {
    resetRace();
  },
  step(dt) {
    return stepWorld(dt, true, false);
  },
  finishedCount() {
    return karts.filter((kart) => kart.finished).length;
  },
};

resetRace();
announce(`${FIELD.width}x${FIELD.height} — ${LAPS} laps`);

// A read-only handle for playtests and debugging: the screen, the clock, and
// where every kart stands. Nothing here can change the game.
window.__kart = {
  get screen() {
    return screen;
  },
  get time() {
    return time;
  },
  get player() {
    return {
      x: player.x,
      y: player.y,
      angle: player.angle,
      speed: player.speed,
      total: player.total,
      lap: player.lap,
      item: player.item,
      drifting: player.drifting,
      boost: player.boost,
      finished: player.finished,
    };
  },
  get karts() {
    return karts.map((kart) => ({
      name: kart.name,
      lap: kart.lap,
      total: kart.total,
      finished: kart.finished,
    }));
  },
};

let shotMode = false;
if (shotName) {
  shotMode = true;
  const staged = createShots(world).run(shotName);
  screen = staged.screen;
  countdownLabel = staged.countdown || '3';
  if (screen === SCREEN_RESULTS) results = buildResults();
  announce(`shot ${shotName} ready`);
}

let last = performance.now();
let accumulator = 0;
let shotReady = false;
function frame(now) {
  const delta = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!shotMode) {
    accumulator += delta;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      tick(STEP);
    }
  }
  renderer.draw(view(), delta);
  if (shotMode && !shotReady) {
    shotReady = true;
    window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
