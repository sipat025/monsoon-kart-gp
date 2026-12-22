// Every tuning number, colour and name in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Laps to the finish. */
export const LAPS = 3;

/** The circuit's centreline, as control points of a closed Catmull-Rom loop.
 *  Verified with a scratch script: total length ~2817 px, no two non-adjacent
 *  stretches closer than a racing corner, and the hairpin (points 11-14) holds
 *  no checkpoint gate, so the dirt shortcut across it is a legal line. */
export const TRACK_POINTS = [
  [300, 640], [620, 642], [920, 635], [1080, 560], [1150, 390],
  [1120, 230], [1010, 150], [760, 125], [500, 125], [340, 160],
  [255, 275], [265, 400], [420, 400], [500, 450], [420, 520], [320, 590],
];

/** Half the asphalt's width, in pixels. */
export const TRACK_HALF_WIDTH = 52;

/** Progress fractions (of one lap) of the checkpoint gates, in order. The last
 *  gate sits just past where the dirt shortcut rejoins, so both lines count. */
export const GATES = [0.12, 0.25, 0.38, 0.5, 0.62, 0.74, 0.98];
export const GATE_RADIUS = 90;

/** The dirt shortcut across the hairpin: a strip a kart may cut, slower than
 *  asphalt but shorter than the loop around the apex. */
export const DIRT_CUT = { ax: 305, ay: 398, bx: 335, by: 580, halfWidth: 24 };

/** Speed and grip multipliers per surface. */
export const SURFACE = {
  asphalt: { speed: 1.0, accel: 1.0, drag: 0.12 },
  dirt: { speed: 0.6, accel: 0.7, drag: 0.3 },
  grass: { speed: 0.45, accel: 0.6, drag: 0.55 },
};

export const KART = {
  length: 34,
  width: 22,
  maxSpeed: 300,
  accel: 250,
  brake: 450,
  reverseMax: 120,
  turnRate: 2.7,
  driftMinSpeed: 180,
  driftChargeTime: 1.2,
  driftMinCharge: 0.35,
  boostAdd: 140,
  boostAccel: 220,
  spinTime: 0.9,
};

/** Item boxes on the track, by lap progress, alternating sides of the line. */
export const BOX_SPOTS = [0.08, 0.22, 0.36, 0.52, 0.68, 0.86];
export const BOX_RESPAWN = 4;
export const BOX_RADIUS = 30;

export const ITEMS = {
  boost: { weight: 40, label: 'BOOST', color: '#ff9f1c' },
  rocket: { weight: 25, label: 'ROCKET', color: '#e53935' },
  oil: { weight: 20, label: 'OIL', color: '#5e35b1' },
  shield: { weight: 15, label: 'SHIELD', color: '#1e88e5' },
};

export const ROCKET_SPEED = 650;
export const ROCKET_LIFE = 3;
export const SLICK_LIFE = 12;
export const SHIELD_TIME = 8;

/** The eight drivers. The player is first in the list and starts last on the grid. */
export const DRIVERS = [
  { name: 'DEF-GEHA', color: '#e53935', dark: '#8e1410' },
  { name: 'AWAN', color: '#1e88e5', dark: '#0d47a1' },
  { name: 'BARA', color: '#fb8c00', dark: '#8d4e00' },
  { name: 'CITRA', color: '#8e24aa', dark: '#4a148c' },
  { name: 'DAMAR', color: '#43a047', dark: '#1b5e20' },
  { name: 'ELANG', color: '#fdd835', dark: '#8d7b00' },
  { name: 'FAJAR', color: '#ec407a', dark: '#880e4f' },
  { name: 'GITA', color: '#00897b', dark: '#004d40' },
];

export const GAME_NAME = 'MONSOON KART GP';
export const TRACK_NAME = 'Sawah Circuit';
export const BEST_KEY = 'monsoon-kart-gp.best';

export const PALETTE = {
  backdrop: '#10160f',
  grass: '#3f7a34',
  grassDark: '#356b2c',
  grassLight: '#4c8a3e',
  dirt: '#8a6b45',
  dirtDark: '#755a38',
  asphalt: '#3a3f4a',
  asphaltLight: '#464c59',
  curb: '#f2f2f2',
  curbRed: '#d43d2a',
  line: '#f5d90a',
  tree: '#2c5e26',
  treeTop: '#3f8a34',
  tyre: '#1c1e24',
  stand: '#7a4a21',
  panel: '#1d2733',
  panelEdge: '#3a4a5c',
  text: '#f2f5f0',
  muted: '#9fb3a4',
  gold: '#f2c94c',
  sky: '#0e1a2e',
};
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
