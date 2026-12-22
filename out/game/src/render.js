// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred. The static track
// (grass, dirt cut, asphalt, curbs, start line, trees, grandstand) is painted
// once to an offscreen canvas at boot; each frame draws that, then the items,
// karts, particles, HUD and panels. Flat shapes and canvas text only.

import { FIELD, FONT, GAME_NAME, LAPS, PALETTE, TRACK_NAME } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACING = 'racing';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_RESULTS = 'results';

function roundRect(context, x, y, w, h, r) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

function seeded(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRenderer(canvas, track) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const particles = [];
  const staticLayer = document.createElement('canvas');
  staticLayer.width = FIELD.width;
  staticLayer.height = FIELD.height;
  paintStatic(staticLayer.getContext('2d'));

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? weight + ' ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  /** Paint the unchanging ground once: grass, dirt cut, asphalt, start line, trees. */
  function paintStatic(ctx) {
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const random = seeded(20261222);
    for (let i = 0; i < 900; i++) {
      const x = random() * FIELD.width;
      const y = random() * FIELD.height;
      ctx.fillStyle = random() < 0.5 ? PALETTE.grassDark : PALETTE.grassLight;
      ctx.globalAlpha = 0.25 + random() * 0.3;
      ctx.beginPath();
      ctx.arc(x, y, 2 + random() * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Dirt shortcut across the hairpin.
    const dirt = track.dirt;
    ctx.strokeStyle = PALETTE.dirt;
    ctx.lineWidth = dirt.halfWidth * 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(dirt.ax, dirt.ay);
    ctx.lineTo(dirt.bx, dirt.by);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.dirtDark;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(dirt.ax, dirt.ay);
    ctx.lineTo(dirt.bx, dirt.by);
    ctx.stroke();
    // Asphalt with a pale curb edge and a dashed centre line.
    const pts = track.points;
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
    };
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = PALETTE.curb;
    ctx.lineWidth = 110;
    trace();
    ctx.stroke();
    ctx.strokeStyle = PALETTE.asphalt;
    ctx.lineWidth = 100;
    trace();
    ctx.stroke();
    ctx.strokeStyle = PALETTE.asphaltLight;
    ctx.lineWidth = 84;
    trace();
    ctx.stroke();
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 4;
    ctx.setLineDash([18, 22]);
    trace();
    ctx.stroke();
    ctx.setLineDash([]);
    // Checkered start line across the track at progress 0.
    const start = track.pointAt(0);
    const heading = track.angleAt(0);
    ctx.save();
    ctx.translate(start[0], start[1]);
    ctx.rotate(heading);
    const cols = 6;
    const rows = 2;
    const cell = 100 / cols;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f2f2f2' : '#141414';
        ctx.fillRect(-50 + c * cell, -11 + r * 11, cell, 11);
      }
    }
    ctx.restore();
    // (No start gantry: a banner here would sit on the starting grid, where
    // the karts queue, and cover them. The checkered line marks the start.)
    // Trees outside the track, and tyre stacks near three corners.
    let placed = 0;
    let guard = 0;
    while (placed < 42 && guard < 600) {
      guard += 1;
      const x = 30 + random() * (FIELD.width - 60);
      const y = 30 + random() * (FIELD.height - 60);
      if (track.nearest(x, y, 0).dist < 135) continue;
      ctx.fillStyle = PALETTE.tree;
      ctx.beginPath();
      ctx.arc(x, y, 16 + random() * 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.treeTop;
      ctx.beginPath();
      ctx.arc(x - 4, y - 5, 9 + random() * 6, 0, Math.PI * 2);
      ctx.fill();
      placed += 1;
    }
    for (const fraction of [0.3, 0.55, 0.8]) {
      const point = track.pointAt(fraction);
      const cx = 700;
      const cy = 380;
      let nx = point[0] - cx;
      let ny = point[1] - cy;
      const len = Math.hypot(nx, ny) || 1;
      nx = (nx / len) * 150;
      ny = (ny / len) * 150;
      const bx = point[0] + nx;
      const by = point[1] + ny;
      for (const [ox, oy] of [[0, 0], [20, 4], [10, -14]]) {
        ctx.fillStyle = PALETTE.tyre;
        ctx.beginPath();
        ctx.arc(bx + ox, by + oy, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2e323c';
        ctx.beginPath();
        ctx.arc(bx + ox, by + oy, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Grandstand beside the start straight.
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(470, 522, 190, 40);
    ctx.fillStyle = '#5d3a1a';
    ctx.fillRect(470, 522, 190, 10);
    const seatColors = ['#e53935', '#fdd835', '#1e88e5', '#43a047'];
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 12; i++) {
        ctx.fillStyle = seatColors[(i + row) % seatColors.length];
        ctx.fillRect(478 + i * 15, 534 + row * 12, 10, 8);
      }
    }
  }

  function spawnParticle(particle) {
    if (particles.length < 240) particles.push(particle);
  }

  function drawKart(kart, time, dt) {
    const ctx = context;
    // Exhaust and drift smoke, boost flame and spin stars are born here.
    if (kart.drifting && kart.speed > 60) {
      for (const side of [-1, 1]) {
        spawnParticle({
          x: kart.x - Math.cos(kart.angle) * 14 + Math.sin(kart.angle) * side * 10,
          y: kart.y - Math.sin(kart.angle) * 14 - Math.cos(kart.angle) * side * 10,
          vx: (Math.random() - 0.5) * 24,
          vy: (Math.random() - 0.5) * 24,
          life: 0.55,
          max: 0.55,
          size: 5 + Math.random() * 5,
          color: '200,200,200',
          kind: 'smoke',
        });
      }
    }
    if (kart.boost > 0) {
      spawnParticle({
        x: kart.x - Math.cos(kart.angle) * 20,
        y: kart.y - Math.sin(kart.angle) * 20,
        vx: -Math.cos(kart.angle) * 90 + (Math.random() - 0.5) * 40,
        vy: -Math.sin(kart.angle) * 90 + (Math.random() - 0.5) * 40,
        life: 0.3,
        max: 0.3,
        size: 4 + Math.random() * 5,
        color: '255,159,28',
        kind: 'flame',
      });
    }
    if (kart.spin > 0) {
      spawnParticle({
        x: kart.x + (Math.random() - 0.5) * 44,
        y: kart.y + (Math.random() - 0.5) * 44,
        vx: 0,
        vy: -30,
        life: 0.4,
        max: 0.4,
        size: 3,
        color: '242,201,76',
        kind: 'star',
      });
    }
    ctx.save();
    ctx.translate(kart.x, kart.y);
    const spinAngle = kart.spin > 0 ? time * 12 : 0;
    ctx.rotate(kart.angle + spinAngle);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(3, 5, 20, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    if (kart.shield > 0) {
      ctx.strokeStyle = 'rgba(30,136,229,0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 26 + Math.sin(time * 6) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#141414';
    for (const [wx, wy] of [[-11, -12], [11, -12], [-11, 12], [11, 12]]) {
      ctx.fillRect(wx - 4, wy - 3, 9, 6);
    }
    ctx.fillStyle = kart.color;
    ctx.strokeStyle = kart.dark;
    ctx.lineWidth = 2;
    roundRect(ctx, -17, -11, 34, 22, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = kart.dark;
    ctx.fillRect(8, -8, 7, 16);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-2, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = kart.dark;
    ctx.beginPath();
    ctx.arc(-2, 0, 6, Math.PI * 0.9, Math.PI * 1.9);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(kart.number), -2, 0.5);
    ctx.restore();
    if (kart.isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(kart.x, kart.y, 27 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawItems(items, time) {
    const ctx = context;
    for (const slick of items.slicks) {
      ctx.fillStyle = 'rgba(20,16,40,0.85)';
      ctx.beginPath();
      ctx.ellipse(slick.x, slick.y, 20, 13, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(94,53,177,0.5)';
      ctx.beginPath();
      ctx.ellipse(slick.x - 4, slick.y - 3, 9, 5, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const box of items.boxes) {
      if (!box.active) continue;
      const bob = Math.sin(time * 3 + box.x) * 3;
      ctx.save();
      ctx.translate(box.x, box.y + bob);
      ctx.fillStyle = 'rgba(0,229,255,0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#00b8d4';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      roundRect(ctx, -13, -13, 26, 26, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 18px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, 1);
      ctx.restore();
    }
    for (const rocket of items.rockets) {
      ctx.save();
      ctx.translate(rocket.x, rocket.y);
      ctx.rotate(rocket.angle);
      ctx.fillStyle = '#ff9f1c';
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(-22, -5);
      ctx.lineTo(-22, 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#cfd8dc';
      roundRect(ctx, -12, -5, 20, 10, 4);
      ctx.fill();
      ctx.fillStyle = '#e53935';
      ctx.beginPath();
      ctx.moveTo(8, -5);
      ctx.lineTo(16, 0);
      ctx.lineTo(8, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawParticles(dt) {
    const ctx = context;
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const alpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = `rgba(${p.color},${(alpha * 0.85).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (p.kind === 'smoke' ? 1 + (1 - alpha) : 1), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function formatTime(seconds) {
    if (!seconds || seconds <= 0) return '--:--.--';
    const minutes = Math.floor(seconds / 60);
    const rest = seconds - minutes * 60;
    return `${minutes}:${rest < 10 ? '0' : ''}${rest.toFixed(2)}`;
  }

  function ordinal(position) {
    if (position === 1) return '1st';
    if (position === 2) return '2nd';
    if (position === 3) return '3rd';
    return `${position}th`;
  }

  function drawHud(view) {
    const ctx = context;
    ctx.fillStyle = 'rgba(10,16,12,0.72)';
    ctx.fillRect(0, 0, FIELD.width, 46);
    text(`LAP ${Math.min(view.lap + 1, LAPS)}/${LAPS}`, 20, 32, 26, PALETTE.text, 'left', 'bold');
    text(ordinal(view.position), FIELD.width / 2 - 30, 34, 30, PALETTE.gold, 'center', 'bold');
    text(`/ ${view.totalKarts}`, FIELD.width / 2 + 34, 32, 20, PALETTE.muted, 'left', 'bold');
    text(`TIME ${formatTime(view.time)}`, FIELD.width - 20, 20, 18, PALETTE.text, 'right');
    text(`BEST ${formatTime(view.bestLap)}`, FIELD.width - 20, 40, 16, PALETTE.muted, 'right');
    // Item slot, bottom-left.
    ctx.fillStyle = 'rgba(10,16,12,0.72)';
    roundRect(ctx, 16, FIELD.height - 84, 76, 68, 10);
    ctx.fill();
    if (view.item) {
      ctx.fillStyle = view.item.color;
      roundRect(ctx, 24, FIELD.height - 76, 60, 44, 8);
      ctx.fill();
      text(view.item.label, 54, FIELD.height - 46, 13, '#ffffff', 'center', 'bold');
      text('SPACE', 54, FIELD.height - 28, 11, PALETTE.muted, 'center');
    } else {
      ctx.strokeStyle = PALETTE.muted;
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 2;
      roundRect(ctx, 24, FIELD.height - 76, 60, 44, 8);
      ctx.stroke();
      ctx.setLineDash([]);
      text('ITEM', 54, FIELD.height - 46, 13, PALETTE.muted, 'center', 'bold');
    }
    // Speed bar, bottom-centre-left.
    const speed = Math.max(0, Math.round(view.speed * 0.9));
    text(`${speed}`, 120, FIELD.height - 34, 30, PALETTE.text, 'left', 'bold');
    text('km/h', 168, FIELD.height - 34, 14, PALETTE.muted, 'left');
    ctx.fillStyle = 'rgba(10,16,12,0.72)';
    ctx.fillRect(120, FIELD.height - 24, 150, 8);
    ctx.fillStyle = view.drifting ? PALETTE.gold : '#4fc3f7';
    ctx.fillRect(120, FIELD.height - 24, 150 * Math.min(1, Math.abs(view.speed) / 300), 8);
    if (view.drifting) {
      text(`DRIFT! ${Math.round(view.driftCharge * 100)}%`, 120, FIELD.height - 52, 16, PALETTE.gold, 'left', 'bold');
    }
    // Minimap, bottom-right.
    const mapW = 200;
    const mapH = 108;
    const mapX = FIELD.width - mapW - 16;
    const mapY = FIELD.height - mapH - 16;
    ctx.fillStyle = 'rgba(10,16,12,0.72)';
    roundRect(ctx, mapX - 6, mapY - 6, mapW + 12, mapH + 12, 10);
    ctx.fill();
    const scale = Math.min(mapW / FIELD.width, mapH / FIELD.height);
    const ox = mapX + (mapW - FIELD.width * scale) / 2;
    const oy = mapY + (mapH - FIELD.height * scale) / 2;
    ctx.strokeStyle = '#8b93a3';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    const pts = track.points;
    ctx.moveTo(ox + pts[0][0] * scale, oy + pts[0][1] * scale);
    for (let i = 1; i < pts.length; i += 4) ctx.lineTo(ox + pts[i][0] * scale, oy + pts[i][1] * scale);
    ctx.closePath();
    ctx.stroke();
    for (const kart of view.karts) {
      ctx.fillStyle = kart.color;
      ctx.beginPath();
      ctx.arc(ox + kart.x * scale, oy + kart.y * scale, kart.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (kart.isPlayer) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(ox + kart.x * scale, oy + kart.y * scale, 7, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function drawPanel(title, lines, prompt) {
    const ctx = context;
    const width = 640;
    const lineHeight = 32;
    const height = 150 + lines.length * lineHeight + 66;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    ctx.fillStyle = 'rgba(10,16,12,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, width, height, 14);
    ctx.fill();
    ctx.stroke();
    ctx.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 72, 46, PALETTE.gold, 'center', 'bold');
    for (let index = 0; index < lines.length; index++) {
      text(lines[index], FIELD.width / 2, y + 128 + index * lineHeight, 21, PALETTE.text, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 22, PALETTE.gold, 'center', 'bold');
  }

  /** Paint one frame from `view`, advancing particles by `dt`. */
  function draw(view, dt) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.drawImage(staticLayer, 0, 0);
    drawItems(view.items, view.time);
    for (const kart of view.karts) drawKart(kart, view.time, dt);
    drawParticles(dt);
    if (view.screen === SCREEN_TITLE) {
      drawPanel(GAME_NAME, [
        `${TRACK_NAME}  ·  ${LAPS} laps  ·  8 karts`,
        'Race the field, grab items, drift for boost.',
        '↑ / W accelerate    ↓ / S brake    ← → steer',
        'SPACE use item    P pause    Click also works',
        view.best ? `Best result: ${view.best}` : 'No result yet — make this the first.',
      ], 'Press SPACE or click to start');
      return;
    }
    drawHud(view);
    if (view.screen === SCREEN_COUNTDOWN && view.countdown) {
      context.textBaseline = 'alphabetic';
      const big = view.countdown === 'GO!' ? 110 : 130;
      text(view.countdown, FIELD.width / 2, FIELD.height / 2 + 40, big, view.countdown === 'GO!' ? '#7CFC66' : '#ffffff', 'center', 'bold');
      return;
    }
    if (view.screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The karts wait for you.'], 'Press P to resume');
      return;
    }
    if (view.screen === SCREEN_RESULTS && view.results) {
      const rows = view.results.rows;
      const lines = rows.map((row) => `${row.pos}. ${row.name} — ${row.detail}`);
      drawPanel(
        `${ordinal(view.results.position)} PLACE!`,
        [`Time ${formatTime(view.results.time)}   Best lap ${formatTime(view.results.bestLap)}`, '', ...lines],
        'Press SPACE to race again',
      );
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, formatTime, ordinal };
}
