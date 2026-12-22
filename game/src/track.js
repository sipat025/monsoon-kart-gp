// The circuit: a closed Catmull-Rom loop through TRACK_POINTS, sampled into a
// dense centreline, with lap progress, checkpoint gates and surface tests.
// Nothing here draws or knows about karts; it answers geometry questions.

import { DIRT_CUT, FIELD, GATES, GATE_RADIUS, TRACK_HALF_WIDTH, TRACK_POINTS } from './config.js';

const SAMPLES_PER_SEGMENT = 40;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}

export function createTrack() {
  const count = TRACK_POINTS.length;
  const points = [];
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < SAMPLES_PER_SEGMENT; k++) {
      points.push(catmullRom(
        TRACK_POINTS[(i - 1 + count) % count],
        TRACK_POINTS[i],
        TRACK_POINTS[(i + 1) % count],
        TRACK_POINTS[(i + 2) % count],
        k / SAMPLES_PER_SEGMENT,
      ));
    }
  }
  const n = points.length;
  const cumulative = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    const next = points[(i + 1) % n];
    cumulative[i + 1] = cumulative[i] + Math.hypot(next[0] - points[i][0], next[1] - points[i][1]);
  }
  const length = cumulative[n];
  const gates = GATES.map((fraction) => {
    const target = fraction * length;
    let index = 0;
    while (index < n - 1 && cumulative[index + 1] < target) index += 1;
    return { x: points[index][0], y: points[index][1], progress: fraction, index };
  });

  /** The centreline sample nearest (x, y), searching near `hint` first. */
  function nearest(x, y, hint) {
    let best = hint | 0;
    let bestDist = Infinity;
    const window = 48;
    for (let off = -window; off <= window; off++) {
      const index = (((hint + off) % n) + n) % n;
      const d = Math.hypot(points[index][0] - x, points[index][1] - y);
      if (d < bestDist) {
        bestDist = d;
        best = index;
      }
    }
    // A kart on the track sits within ~70 px of its nearest sample; further
    // than that, the hint is stale (a jump across the infield, a spin) and the
    // local window holds the wrong point, so search the whole line instead.
    if (bestDist > 80) {
      for (let index = 0; index < n; index++) {
        const d = Math.hypot(points[index][0] - x, points[index][1] - y);
        if (d < bestDist) {
          bestDist = d;
          best = index;
        }
      }
    }
    return { index: best, dist: bestDist, progress: cumulative[best] / length };
  }

  /** The centreline point at lap `progress` (0..1), wrapping around. */
  function pointAt(progress) {
    const wrapped = ((progress % 1) + 1) % 1;
    const target = wrapped * length;
    let index = 0;
    while (index < n - 1 && cumulative[index + 1] < target) index += 1;
    return points[index];
  }

  /** The centreline's heading at lap `progress`, in radians. */
  function angleAt(progress) {
    const wrapped = ((progress % 1) + 1) % 1;
    const target = wrapped * length;
    let index = 0;
    while (index < n - 1 && cumulative[index + 1] < target) index += 1;
    const a = points[index];
    const b = points[(index + 1) % n];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  }

  /** What a kart at (x, y) is driving on: asphalt, the dirt cut, or grass. */
  function surfaceAt(x, y, hint) {
    const near = nearest(x, y, hint);
    if (near.dist <= TRACK_HALF_WIDTH) return { surface: 'asphalt', near };
    const dirt = distanceToSegment(x, y, DIRT_CUT.ax, DIRT_CUT.ay, DIRT_CUT.bx, DIRT_CUT.by);
    if (dirt <= DIRT_CUT.halfWidth) return { surface: 'dirt', near };
    return { surface: 'grass', near };
  }

  return {
    points,
    length,
    gates,
    gateRadius: GATE_RADIUS,
    halfWidth: TRACK_HALF_WIDTH,
    dirt: DIRT_CUT,
    field: FIELD,
    nearest,
    pointAt,
    angleAt,
    surfaceAt,
  };
}
