// Painting the cove: sky and light, hills and lighthouse, the pier and the
// angler, and the cutaway water where the fish actually live. Everything is
// drawn with canvas paths — no image assets anywhere in the game.

import {
  W, H, WATER_Y, ANGLER_X, DECK_Y, PIER_X,
  clamp, lerp, rgba, shade, smooth, TAU,
} from './config.js';
import { drawFish } from './species.js';
import { rodTipFor, ROD_BASE } from './cast.js';

// Deterministic scatter (grass tufts, pebbles, kelp) so scenery never crawls.
function scatter(i, salt) {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

export function drawScene(ctx, g) {
  const { world, t } = g;
  const pal = world.palette;
  drawSky(ctx, world, pal, t);
  drawHills(ctx, world, pal, t);
  drawWaterBody(ctx, world, pal, t);
  drawFloorAndPlants(ctx, world, pal, t);
  drawAmbientFish(ctx, world, t, g);
  if (g.fight && !g.fight.airborne) drawHookedFish(ctx, g, t);
  drawSurface(ctx, world, pal, t);
  drawHotspots(ctx, world, t);
  drawPier(ctx, world, pal, t);
  drawAnglerAndRod(ctx, g, pal, t);
  drawLineAndTackle(ctx, g, t);
  if (g.fight && g.fight.airborne) drawHookedFish(ctx, g, t);
  g.particles.drawUnderwater(ctx);
  g.particles.drawSurface(ctx, t);
  drawWeatherVeil(ctx, world, t);
  drawVignette(ctx, world);
}

function drawSky(ctx, world, pal, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  grad.addColorStop(0, rgba(pal.skyTop, 1));
  grad.addColorStop(0.55, rgba(pal.skyMid, 1));
  grad.addColorStop(1, rgba(pal.skyLow, 1));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, WATER_Y + 2);

  // Stars fade in as the day dies.
  const starAlpha = clamp((world.dayProgress - 0.8) / 0.18, 0, 1);
  if (starAlpha > 0.02) {
    for (const s of world.stars) {
      const tw = 0.55 + 0.45 * Math.sin(t * 2.2 + s.tw);
      ctx.fillStyle = `rgba(240,246,255,${starAlpha * tw * 0.9})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, TAU);
      ctx.fill();
    }
  }

  // The sun arcs dawn→dusk; the moon takes the night watch.
  const p = world.dayProgress;
  if (p < 0.94) {
    const sunFrac = clamp(p / 0.94, 0, 1);
    const sx = lerp(150, W - 170, sunFrac);
    const sy = WATER_Y - 26 - Math.sin(sunFrac * Math.PI) * 300;
    const glowR = 130 + pal.glow * 130;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, glowR);
    glow.addColorStop(0, rgba(pal.sun, 0.85));
    glow.addColorStop(0.25, rgba(pal.sun, 0.32));
    glow.addColorStop(1, rgba(pal.sun, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(sx - glowR, sy - glowR, glowR * 2, glowR * 2);
    ctx.fillStyle = rgba(pal.sun, 1);
    ctx.beginPath();
    ctx.arc(sx, sy, 27, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(sx, sy, 19, 0, TAU);
    ctx.fill();
  }
  if (p > 0.86) {
    const moonFrac = clamp((p - 0.86) / 0.14, 0, 1);
    const mx = lerp(W - 260, W - 430, moonFrac);
    const my = lerp(210, 92, moonFrac);
    const a = clamp((p - 0.86) / 0.08, 0, 1);
    const glow = ctx.createRadialGradient(mx, my, 4, mx, my, 110);
    glow.addColorStop(0, `rgba(220,232,255,${0.5 * a})`);
    glow.addColorStop(1, 'rgba(220,232,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(mx - 110, my - 110, 220, 220);
    ctx.fillStyle = `rgba(238,242,250,${a})`;
    ctx.beginPath();
    ctx.arc(mx, my, 24, 0, TAU);
    ctx.fill();
    ctx.fillStyle = `rgba(196,206,226,${a * 0.8})`;
    for (const [cx, cy, cr] of [[-7, -4, 5], [6, 7, 4], [9, -9, 3]]) {
      ctx.beginPath();
      ctx.arc(mx + cx, my + cy, cr, 0, TAU);
      ctx.fill();
    }
  }

  // Clouds: soft stacked ellipses, tinted by the hour, darkened by rain.
  const cloudTint = world.weather === 'rain' ? shade(pal.skyLow, 0.55) : pal.skyLow;
  for (const c of world.clouds) {
    ctx.fillStyle = rgba(shade(cloudTint, 1.06), world.weather === 'rain' ? 0.7 : 0.42);
    for (let i = 0; i < 5; i++) {
      const ox = (i - 2) * 34 * c.s + Math.sin(c.seed + i) * 8;
      const oy = Math.abs(i - 2) * 7 * c.s;
      ctx.beginPath();
      ctx.ellipse(c.x + ox, c.y + oy, (44 - Math.abs(i - 2) * 7) * c.s, 17 * c.s, 0, 0, TAU);
      ctx.fill();
    }
  }

  // Birds: two-stroke wings on a lazy flap.
  ctx.strokeStyle = rgba(shade(pal.hillNear, 0.8), 0.85);
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (const b of world.birds) {
    const flap = Math.sin(t * 7 + b.phase) * 5;
    ctx.beginPath();
    ctx.moveTo(b.x - 11, b.y + flap);
    ctx.quadraticCurveTo(b.x - 4, b.y - 4, b.x, b.y);
    ctx.quadraticCurveTo(b.x + 4, b.y - 4, b.x + 11, b.y + flap);
    ctx.stroke();
  }
}

function hillPath(ctx, baseY, amp, seed, t) {
  ctx.beginPath();
  ctx.moveTo(-20, WATER_Y + 4);
  for (let x = -20; x <= W + 20; x += 40) {
    const y = baseY
      - Math.sin(x * 0.004 + seed) * amp
      - Math.sin(x * 0.011 + seed * 2.7) * amp * 0.38
      - Math.sin(x * 0.0009 + seed * 5.1) * amp * 0.7;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W + 20, WATER_Y + 4);
  ctx.closePath();
  void t;
}

function drawHills(ctx, world, pal, t) {
  // Far headland with the lighthouse, then a nearer tree-dark ridge.
  ctx.fillStyle = rgba(pal.hillFar, 0.92);
  hillPath(ctx, WATER_Y - 66, 44, 1.7, t);
  ctx.fill();

  // Lighthouse on the right headland; its beam sweeps after dusk.
  const lx = 1128;
  const ly = WATER_Y - 148;
  const dark = world.dayProgress > 0.8;
  ctx.fillStyle = rgba(shade(pal.hillFar, 0.94), 1);
  ctx.beginPath();
  ctx.ellipse(lx, ly + 96, 86, 30, 0, Math.PI, TAU);
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? rgba(shade(pal.hillNear, 0.75), 1) : 'rgba(238,232,220,0.95)';
    const wTop = 15 - i * 1.6;
    const wBot = 17 - i * 1.6;
    const y0 = ly + i * 24;
    ctx.beginPath();
    ctx.moveTo(lx - wBot, y0 + 24);
    ctx.lineTo(lx - wTop, y0);
    ctx.lineTo(lx + wTop, y0);
    ctx.lineTo(lx + wBot, y0 + 24);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = rgba(shade(pal.hillNear, 0.6), 1);
  ctx.fillRect(lx - 11, ly - 14, 22, 14);
  ctx.beginPath();
  ctx.moveTo(lx - 14, ly - 14);
  ctx.lineTo(lx, ly - 30);
  ctx.lineTo(lx + 14, ly - 14);
  ctx.closePath();
  ctx.fill();
  const lampOn = world.dayProgress > 0.72 || world.dayProgress < 0.08;
  ctx.fillStyle = lampOn ? 'rgba(255,224,140,1)' : 'rgba(180,196,210,0.9)';
  ctx.fillRect(lx - 6, ly - 11, 12, 9);
  if (dark || lampOn) {
    const sweep = Math.sin(t * 0.42) * 0.5 - 0.16;
    const beam = ctx.createLinearGradient(lx, ly - 6, lx - 460, ly - 6 + sweep * 300);
    beam.addColorStop(0, 'rgba(255,230,150,0.34)');
    beam.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(lx - 6, ly - 10);
    ctx.lineTo(lx - 470, ly - 46 + sweep * 320);
    ctx.lineTo(lx - 470, ly + 34 + sweep * 320);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = rgba(pal.hillNear, 1);
  hillPath(ctx, WATER_Y - 22, 30, 4.3, t);
  ctx.fill();
  // Pine silhouettes along the near ridge (left side, clear of the action).
  ctx.fillStyle = rgba(shade(pal.hillNear, 0.72), 1);
  for (let i = 0; i < 26; i++) {
    const x = 6 + i * 21 + scatter(i, 3) * 12;
    if (x > 300 && x < 980) continue;              // keep the middle open
    const base = WATER_Y - 30 - Math.sin(x * 0.011 + 11.6) * 12 - scatter(i, 4) * 16;
    const hgt = 30 + scatter(i, 5) * 34;
    ctx.beginPath();
    ctx.moveTo(x, base - hgt);
    ctx.lineTo(x - hgt * 0.24, base);
    ctx.lineTo(x + hgt * 0.24, base);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(x - 1.6, base - 4, 3.2, 7);
  }
}

function drawWaterBody(ctx, world, pal, t) {
  const grad = ctx.createLinearGradient(0, WATER_Y, 0, H);
  grad.addColorStop(0, rgba(pal.waterTop, 1));
  grad.addColorStop(0.35, rgba(shade(pal.waterTop, 0.72), 1));
  grad.addColorStop(1, rgba(pal.waterDeep, 1));
  ctx.fillStyle = grad;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);

  // Sun/moon glitter path on the surface band.
  const p = world.dayProgress;
  const gx = p > 0.86 ? W - 380 : lerp(150, W - 170, clamp(p / 0.94, 0, 1));
  for (let i = 0; i < 46; i++) {
    const fx = scatter(i, 11);
    const fy = scatter(i, 12);
    const x = gx + (fx - 0.5) * (90 + fy * 260);
    const y = WATER_Y + 6 + fy * 74;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.4 + i * 1.7));
    ctx.fillStyle = rgba(pal.sun, 0.34 * tw * (1 - fy * 0.7));
    ctx.fillRect(x, y, 10 + fx * 22, 2);
  }

  // God-rays slanting into the cutaway when the sun is up.
  const rayAlpha = clamp(1 - Math.abs(p - 0.45) * 2.2, 0, 1) * 0.1;
  if (rayAlpha > 0.015) {
    ctx.fillStyle = `rgba(220,246,255,${rayAlpha})`;
    for (let i = 0; i < 6; i++) {
      const x = 420 + i * 138 + Math.sin(t * 0.24 + i * 2.1) * 16;
      ctx.beginPath();
      ctx.moveTo(x, WATER_Y);
      ctx.lineTo(x + 44, WATER_Y);
      ctx.lineTo(x + 130, H);
      ctx.lineTo(x + 40, H);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Drifting motes / plankton sparkle in the deep spot at night.
  if (world.spot.id === 'deep' && p > 0.8) {
    for (let i = 0; i < 40; i++) {
      const x = 360 + scatter(i, 21) * (W - 400);
      const y = WATER_Y + 40 + scatter(i, 22) * 230 + Math.sin(t + i) * 5;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.8 + i * 2.3));
      ctx.fillStyle = `rgba(140,240,230,${0.5 * tw})`;
      ctx.beginPath();
      ctx.arc(x, y, 1.7, 0, TAU);
      ctx.fill();
    }
  }
}

function drawFloorAndPlants(ctx, world, pal, t) {
  const spot = world.spot;
  const floorY = spot.floorY;
  // Sandy/rocky floor with a soft lip.
  const sand = spot.id === 'deep' ? shade(pal.waterDeep, 1.5) : [122, 116, 92];
  const grad = ctx.createLinearGradient(0, floorY - 26, 0, H);
  grad.addColorStop(0, rgba(shade(sand, 1.08), 1));
  grad.addColorStop(1, rgba(shade(sand, 0.55), 1));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, floorY + 30);
  for (let x = 0; x <= W; x += 46) {
    const lip = Math.sin(x * 0.008 + spot.floorY) * 9 + scatter(x / 46, 7) * 6;
    ctx.lineTo(x, floorY + lip - clamp((x - 300) / 900, 0, 1) * 4);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  // Pebbles and shells.
  for (let i = 0; i < 34; i++) {
    const x = 330 + scatter(i, 31) * (W - 370);
    const y = floorY + 12 + scatter(i, 32) * (H - floorY - 24);
    ctx.fillStyle = rgba(shade(sand, 0.72 + scatter(i, 33) * 0.5), 0.9);
    ctx.beginPath();
    ctx.ellipse(x, y, 3 + scatter(i, 34) * 7, 2 + scatter(i, 35) * 3.4, 0, 0, TAU);
    ctx.fill();
  }

  const sway = Math.sin(t * 1.1) * 4;
  if (spot.id === 'reeds') {
    // Tall reed beds on the right and a fringe by the pier; lily pads above.
    drawReedBed(ctx, 950, 330, t, pal);
    drawReedBed(ctx, 356, 90, t, pal);
    for (let i = 0; i < 7; i++) {
      const x = 760 + scatter(i, 41) * 430;
      const bob = Math.sin(t * 1.6 + i * 2) * 1.6;
      ctx.fillStyle = 'rgba(62,128,74,0.95)';
      ctx.beginPath();
      ctx.ellipse(x, WATER_Y + 4 + bob, 17 + scatter(i, 42) * 12, 5, 0, 0.35, TAU - 0.35);
      ctx.fill();
      if (i % 3 === 0) {
        ctx.fillStyle = 'rgba(248,178,205,0.95)';
        ctx.beginPath();
        ctx.arc(x + 6, WATER_Y - 2 + bob, 4.4, 0, TAU);
        ctx.fill();
      }
    }
  } else if (spot.id === 'pier') {
    // Sunken crates and old posts the channel fish haunt.
    ctx.fillStyle = 'rgba(66,58,48,0.9)';
    ctx.save();
    ctx.translate(1010, floorY - 16);
    ctx.rotate(0.1);
    ctx.fillRect(-34, -20, 68, 40);
    ctx.strokeStyle = 'rgba(40,34,26,0.9)';
    ctx.lineWidth = 3;
    ctx.strokeRect(-34, -20, 68, 40);
    ctx.beginPath();
    ctx.moveTo(-34, -20); ctx.lineTo(34, 20);
    ctx.moveTo(34, -20); ctx.lineTo(-34, 20);
    ctx.stroke();
    ctx.restore();
    for (const px of [560, 820]) {
      ctx.fillStyle = 'rgba(74,64,52,0.92)';
      ctx.fillRect(px, floorY - 74, 13, 80);
      ctx.fillStyle = 'rgba(96,128,86,0.8)';
      ctx.fillRect(px - 2, floorY - 40, 17, 12);
    }
    drawKelp(ctx, 660, floorY, 120, t, pal);
    drawKelp(ctx, 1160, floorY, 96, t, pal);
  } else {
    // The Deep: boulders, kelp forest, a drowned arch.
    for (let i = 0; i < 8; i++) {
      const x = 480 + scatter(i, 51) * 740;
      const r = 20 + scatter(i, 52) * 42;
      ctx.fillStyle = rgba(shade(pal.waterDeep, 2.1), 0.95);
      ctx.beginPath();
      ctx.ellipse(x, floorY + 8, r, r * 0.62, 0, Math.PI, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(120,190,170,0.35)';
      ctx.beginPath();
      ctx.ellipse(x - r * 0.3, floorY - r * 0.34, r * 0.4, r * 0.16, -0.4, 0, TAU);
      ctx.fill();
    }
    for (let i = 0; i < 6; i++) {
      drawKelp(ctx, 520 + i * 128 + scatter(i, 53) * 40, floorY, 130 + scatter(i, 54) * 70, t, pal);
    }
  }
  void sway;
}

function drawReedBed(ctx, startX, width, t, pal) {
  const n = Math.floor(width / 13);
  for (let i = 0; i < n; i++) {
    const x = startX + i * 13 + scatter(i, startX) * 8;
    const hgt = 96 + scatter(i, startX + 1) * 88;
    const lean = Math.sin(t * 1.2 + i * 0.7) * 5 + 3;
    ctx.strokeStyle = rgba(shade(pal.hillNear, 1.25), 0.95);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, WATER_Y + 66);
    ctx.quadraticCurveTo(x + lean * 0.4, WATER_Y - hgt * 0.45, x + lean, WATER_Y - hgt);
    ctx.stroke();
    if (scatter(i, startX + 2) > 0.55) {
      // Cattail head.
      ctx.fillStyle = 'rgba(104,72,44,0.98)';
      ctx.beginPath();
      ctx.ellipse(x + lean, WATER_Y - hgt + 12, 4.4, 15, lean * 0.02, 0, TAU);
      ctx.fill();
    }
  }
}

function drawKelp(ctx, x, floorY, hgt, t, pal) {
  ctx.strokeStyle = 'rgba(52,140,104,0.85)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, floorY + 6);
  for (let s = 1; s <= 5; s++) {
    const f = s / 5;
    ctx.lineTo(x + Math.sin(t * 1.3 + f * 4 + x) * 13 * f, floorY + 6 - hgt * f);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(84,178,128,0.8)';
  for (let s = 1; s <= 4; s++) {
    const f = s / 4.6;
    const lx = x + Math.sin(t * 1.3 + f * 4 + x) * 13 * f;
    ctx.beginPath();
    ctx.ellipse(lx + (s % 2 ? 9 : -9), floorY - hgt * f, 11, 4.6, s % 2 ? 0.6 : -0.6, 0, TAU);
    ctx.fill();
  }
  void pal;
}

function drawAmbientFish(ctx, world, t, g) {
  for (const f of world.ambient) {
    // The hooked fish replaces one of the crowd visually; ambient fish keep
    // a respectful distance from the fight.
    if (g.fight && Math.abs(f.x - g.fight.x) < 90 && Math.abs(f.y - g.fight.y) < 70) continue;
    const depthFade = clamp(1 - (f.y - WATER_Y) / 340, 0.35, 1);
    const curious = f.curious > 0;
    drawFish(ctx, f.sp, f.x, f.y + Math.sin(t * 1.4 + f.phase) * 2.4, f.len, f.dir, t, {
      alpha: 0.5 + depthFade * 0.5,
      phase: f.phase,
      wagSpeed: curious ? 10 : 6,
      silhouette: depthFade < 0.45,
    });
  }
}

function drawHookedFish(ctx, g, t) {
  const fight = g.fight;
  const pos = fight.drawPos();
  // A soft shadow on the floor anchors its weight in the water.
  if (!pos.airborne) {
    ctx.fillStyle = 'rgba(4,20,32,0.3)';
    ctx.beginPath();
    ctx.ellipse(pos.x, g.world.spot.floorY + 12, fight.fishLenPx * 0.42, 9, 0, 0, TAU);
    ctx.fill();
  }
  drawFish(ctx, fight.sp, pos.x, pos.y, fight.fishLenPx, fight.dir, t, {
    tilt: pos.tilt,
    wagSpeed: 9 + fight.thrash * 9,
    phase: 1.3,
  });
  // Surge telegraph: the fish flashes and an arrow shows its intent.
  if (fight.surgeWarn > 0) {
    const blink = true;
    if (blink) {
      ctx.save();
      ctx.translate(pos.x, pos.y - fight.fishLenPx * 0.42 - 26);
      ctx.scale(fight.surgeDir, 1);
      ctx.fillStyle = '#ffd94d';
      ctx.strokeStyle = 'rgba(60,36,0,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-16, -9);
      ctx.lineTo(6, -9);
      ctx.lineTo(6, -19);
      ctx.lineTo(26, 0);
      ctx.lineTo(6, 19);
      ctx.lineTo(6, 9);
      ctx.lineTo(-16, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawSurface(ctx, world, pal, t) {
  // The bright skin of the water: layered sine strokes, foam flecks.
  const rough = world.weather === 'rain' ? 2.2 : world.weather === 'breeze' ? 1.6 : 1;
  for (let layer = 0; layer < 3; layer++) {
    ctx.strokeStyle = rgba(shade(pal.waterTop, 1.5 - layer * 0.22), 0.75 - layer * 0.2);
    ctx.lineWidth = 2.4 - layer * 0.5;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const y = WATER_Y + layer * 5
        + Math.sin(x * 0.02 + t * (1.7 + layer * 0.5)) * 2.1 * rough
        + Math.sin(x * 0.006 - t * 0.9) * 1.6;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Whitecaps when the breeze is up.
  if (world.weather === 'breeze') {
    ctx.strokeStyle = 'rgba(240,250,252,0.65)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      const x = ((scatter(i, 61) * W + t * 60) % (W + 60)) - 30;
      const y = WATER_Y + 4 + scatter(i, 62) * 30;
      ctx.beginPath();
      ctx.arc(x, y, 7 + scatter(i, 63) * 6, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  }
}

function drawHotspots(ctx, world, t) {
  for (const h of world.hotspots) {
    const fade = clamp(Math.min(h.age / 1.4, (h.life - h.age) / 2), 0, 1);
    for (let i = 0; i < 3; i++) {
      const phase = (t * 0.55 + h.seed + i / 3) % 1;
      const r = 8 + phase * 52;
      ctx.strokeStyle = `rgba(255,232,160,${0.75 * fade * (1 - phase)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(h.x, WATER_Y + 4, r, r * 0.22, 0, 0, TAU);
      ctx.stroke();
    }
    // A rising fish silhouette under the rings now and then.
    const rise = Math.max(0, Math.sin(t * 0.9 + h.seed * 3));
    if (rise > 0.72) {
      ctx.fillStyle = 'rgba(8,36,52,0.55)';
      ctx.beginPath();
      ctx.ellipse(h.x, WATER_Y + 16 - (rise - 0.72) * 26, 30, 8, 0, 0, TAU);
      ctx.fill();
    }
  }
}

function drawPier(ctx, world, pal, t) {
  const wood = [116, 88, 62];
  const woodDark = shade(wood, 0.68);
  // Posts down into the water, with green tide-lines.
  for (const px of [52, 150, 248, 306]) {
    ctx.fillStyle = rgba(woodDark, 1);
    ctx.fillRect(px, DECK_Y, 15, 150);
    ctx.fillStyle = 'rgba(70,120,84,0.75)';
    ctx.fillRect(px, WATER_Y + 26, 15, 30);
    ctx.fillStyle = 'rgba(240,250,252,0.4)';
    ctx.beginPath();
    ctx.ellipse(px + 7, WATER_Y + 4 + Math.sin(t * 2 + px) * 1.4, 17, 3.4, 0, 0, TAU);
    ctx.fill();
  }
  // Deck planks.
  for (let i = 0; i < 9; i++) {
    const x = 18 + i * 35;
    ctx.fillStyle = rgba(shade(wood, 0.92 + scatter(i, 71) * 0.2), 1);
    ctx.fillRect(x, DECK_Y - 12, 33, 13);
    ctx.fillStyle = 'rgba(60,42,28,0.55)';
    ctx.fillRect(x, DECK_Y - 12, 2, 13);
  }
  ctx.fillStyle = rgba(woodDark, 1);
  ctx.fillRect(14, DECK_Y + 1, PIER_X - 8, 9);
  // A crate, a bucket, and the lantern that lights the pier after dusk.
  ctx.fillStyle = rgba(shade(wood, 1.05), 1);
  ctx.fillRect(52, DECK_Y - 44, 40, 32);
  ctx.strokeStyle = rgba(woodDark, 1);
  ctx.lineWidth = 3;
  ctx.strokeRect(52, DECK_Y - 44, 40, 32);
  ctx.beginPath();
  ctx.moveTo(52, DECK_Y - 44);
  ctx.lineTo(92, DECK_Y - 12);
  ctx.stroke();
  ctx.fillStyle = 'rgba(150,164,176,1)';
  ctx.beginPath();
  ctx.moveTo(108, DECK_Y - 30);
  ctx.lineTo(136, DECK_Y - 30);
  ctx.lineTo(132, DECK_Y - 12);
  ctx.lineTo(112, DECK_Y - 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,104,116,1)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(122, DECK_Y - 30, 13, Math.PI, TAU);
  ctx.stroke();

  const lanternOn = world.dayProgress > 0.7 || world.dayProgress < 0.1;
  ctx.strokeStyle = rgba(woodDark, 1);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(296, DECK_Y - 10);
  ctx.lineTo(296, DECK_Y - 104);
  ctx.lineTo(318, DECK_Y - 104);
  ctx.stroke();
  if (lanternOn) {
    const flicker = 0.85 + Math.sin(t * 11) * 0.08 + Math.sin(t * 23) * 0.05;
    const glow = ctx.createRadialGradient(318, DECK_Y - 92, 2, 318, DECK_Y - 92, 96);
    glow.addColorStop(0, `rgba(255,206,110,${0.55 * flicker})`);
    glow.addColorStop(1, 'rgba(255,206,110,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(318 - 96, DECK_Y - 188, 192, 192);
  }
  ctx.fillStyle = lanternOn ? '#ffd98a' : 'rgba(170,188,200,0.95)';
  ctx.fillRect(310, DECK_Y - 102, 16, 20);
  ctx.strokeStyle = 'rgba(52,42,32,1)';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(310, DECK_Y - 102, 16, 20);
  ctx.beginPath();
  ctx.moveTo(306, DECK_Y - 102);
  ctx.lineTo(318, DECK_Y - 114);
  ctx.lineTo(330, DECK_Y - 102);
  ctx.stroke();
  void pal;
}

// The angler: a small determined figure in a yellow slicker and wide hat.
// Lean and arm angle follow the state of the cast and the fight.
function drawAnglerAndRod(ctx, g, pal, t) {
  const cast = g.cast;
  const fight = g.fight;
  let bend = 0.04;
  let lean = Math.sin(t * 1.3) * 0.012;
  let aim = cast.aimAngle;
  if (cast.state === 'charging') {
    bend = 0.1 + cast.power * 0.34;
    lean = -0.05 - cast.power * 0.06;
    aim = cast.aimAngle + cast.power * 0.16;
  } else if (cast.state === 'flying') {
    bend = 0.3;
    lean = 0.1;
    aim = cast.aimAngle - 0.34;
  } else if (fight) {
    bend = clamp(0.18 + fight.tension * 0.72, 0, 1);
    lean = -0.04 - fight.tension * 0.1 + (fight.reeling ? Math.sin(t * 9) * 0.012 : 0);
    aim = -0.62;
  } else if (cast.state === 'waiting' || cast.state === 'bite') {
    aim = -0.58;
    bend = cast.state === 'bite' ? 0.34 : 0.09 + Math.sin(t * 2) * 0.015;
  }
  g.rodAim = aim;
  g.rodBend = bend;
  const tip = rodTipFor(aim, bend);
  g.rodTip = tip;

  const x = ANGLER_X;
  const groundY = DECK_Y - 12;
  ctx.save();
  ctx.translate(x, groundY);
  ctx.rotate(lean);
  // Boots and legs.
  ctx.fillStyle = '#33424e';
  ctx.fillRect(-11, -44, 9, 40);
  ctx.fillRect(3, -44, 9, 40);
  ctx.fillStyle = '#22303a';
  ctx.fillRect(-14, -6, 15, 7);
  ctx.fillRect(2, -6, 15, 7);
  // Slicker body.
  const coat = ctx.createLinearGradient(0, -104, 0, -38);
  coat.addColorStop(0, '#f4b63f');
  coat.addColorStop(1, '#dd9426');
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-15, -40);
  ctx.quadraticCurveTo(-19, -84, -11, -102);
  ctx.quadraticCurveTo(0, -110, 12, -102);
  ctx.quadraticCurveTo(19, -80, 16, -40);
  ctx.quadraticCurveTo(0, -34, -15, -40);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,96,20,0.8)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(1, -104);
  ctx.lineTo(1, -40);
  ctx.stroke();
  ctx.fillStyle = 'rgba(120,74,16,0.9)';
  ctx.fillRect(-15, -52, 31, 5);
  // Head and hat.
  ctx.fillStyle = '#eec39a';
  ctx.beginPath();
  ctx.arc(2, -116, 12.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#2c3e4a';
  ctx.beginPath();
  ctx.arc(6.5, -117, 1.9, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#b57a52';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(7, -110, 4.4, 0.3, 1.7);
  ctx.stroke();
  ctx.fillStyle = '#3f6d5a';
  ctx.beginPath();
  ctx.ellipse(1, -126, 23, 6, -0.06, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -131, 12.5, 9, 0, Math.PI, TAU);
  ctx.fill();
  ctx.fillStyle = '#f4b63f';
  ctx.fillRect(-12, -130, 24, 4);
  // Arms reaching to the rod grip.
  const gripX = ROD_BASE.x - x;
  const gripY = ROD_BASE.y - groundY;
  ctx.strokeStyle = '#eaa93a';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(8, -96);
  ctx.quadraticCurveTo(24, -84, gripX, gripY);
  ctx.stroke();
  ctx.strokeStyle = '#dd9426';
  ctx.beginPath();
  ctx.moveTo(4, -90);
  ctx.quadraticCurveTo(18, -74, gripX - 13, gripY + 12);
  ctx.stroke();
  ctx.fillStyle = '#eec39a';
  ctx.beginPath();
  ctx.arc(gripX, gripY, 5.4, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(gripX - 13, gripY + 12, 5, 0, TAU);
  ctx.fill();
  // Reel under the grip; it spins while winding.
  ctx.save();
  ctx.translate(gripX - 4, gripY + 13);
  ctx.fillStyle = '#5a6a76';
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#33424e';
  ctx.lineWidth = 2.2;
  const spin = fight && fight.reeling ? t * 22 : 0.6;
  for (let i = 0; i < 3; i++) {
    const a = spin + (i * TAU) / 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 7, Math.sin(a) * 7);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();

  // The rod itself: a tapered curve that loads with bend.
  const ctrl = {
    x: ROD_BASE.x + Math.cos(aim) * 96,
    y: ROD_BASE.y + Math.sin(aim) * 96 - bend * 6,
  };
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ROD_BASE.x - 20, ROD_BASE.y + 16);
  ctx.quadraticCurveTo(ctrl.x, ctrl.y, tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = '#8a6238';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(ROD_BASE.x - 20, ROD_BASE.y + 15);
  ctx.quadraticCurveTo(ctrl.x, ctrl.y - 1, tip.x, tip.y);
  ctx.stroke();
  // Guides.
  ctx.fillStyle = '#c8d4dc';
  for (const f of [0.42, 0.66, 0.86]) {
    const gx = (1 - f) * (1 - f) * (ROD_BASE.x - 20) + 2 * (1 - f) * f * ctrl.x + f * f * tip.x;
    const gy = (1 - f) * (1 - f) * (ROD_BASE.y + 16) + 2 * (1 - f) * f * ctrl.y + f * f * tip.y;
    ctx.beginPath();
    ctx.arc(gx, gy + 3, 2.6, 0, TAU);
    ctx.fill();
  }
  void pal;
}

function drawLineAndTackle(ctx, g, t) {
  const cast = g.cast;
  const tip = g.rodTip || rodTipFor(cast.aimAngle, 0);
  let target = null;
  let tension = 0.12;
  if (cast.state === 'flying' && cast.lure) {
    target = { x: cast.lure.x, y: cast.lure.y };
    tension = 0.3;
  } else if ((cast.state === 'waiting' || cast.state === 'bite') && cast.bobber) {
    const dip = cast.bobber.dip;
    target = { x: cast.bobber.x, y: WATER_Y - 4 + dip * 15 + Math.sin(t * 2.2) * 1.6 };
    tension = cast.state === 'bite' ? 0.55 : 0.1;
    drawBobber(ctx, target.x, target.y, dip, t, cast.state === 'bite');
  } else if (g.fight) {
    target = g.fight.mouthPos();
    tension = g.fight.tension;
  } else if (cast.state === 'charging' || cast.state === 'idle') {
    // Lure dangles from the tip while you aim.
    const sway = Math.sin(t * 2.4) * 5;
    target = { x: tip.x + 4 + sway, y: tip.y + 30 };
    tension = 0.05;
    drawLure(ctx, target.x, target.y, g.economy.lure.id, t);
  }
  if (!target) return;

  // Sagging line: slack bows, tension pulls it straight and bright.
  const midX = (tip.x + target.x) / 2;
  const sag = (1 - clamp(tension, 0, 1)) * clamp(Math.abs(target.x - tip.x) * 0.16, 6, 74);
  const midY = (tip.y + target.y) / 2 + sag;
  const danger = g.fight && g.fight.tension > 0.82;
  ctx.strokeStyle = danger
    ? `rgba(255,${Math.round(120 + Math.sin(t * 30) * 60)},90,0.95)`
    : 'rgba(240,248,250,0.88)';
  ctx.lineWidth = danger ? 2.2 : 1.6;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo(midX, midY, target.x, target.y);
  ctx.stroke();
  // A second, fainter echo makes the line read against bright sky and water.
  ctx.strokeStyle = 'rgba(20,44,60,0.35)';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y + 1.6);
  ctx.quadraticCurveTo(midX, midY + 1.6, target.x, target.y + 1.6);
  ctx.stroke();

  if (cast.state === 'flying' && cast.lure) {
    drawLure(ctx, cast.lure.x, cast.lure.y, g.economy.lure.id, t);
  }
}

function drawBobber(ctx, x, y, dip, t, biting) {
  // Red-and-white bobber; on the bite it plunges and a "!" bursts above it.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(t * 2.6) * 0.14 + dip * 0.3);
  ctx.fillStyle = '#f4f6f2';
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#e2483d';
  ctx.beginPath();
  ctx.arc(0, 0, 9, Math.PI, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(20,40,54,0.25)';
  ctx.fillRect(-9, -1.2, 18, 2.4);
  ctx.strokeStyle = '#33424e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(0, -17);
  ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(0, -19, 3.4, 0, TAU);
  ctx.fill();
  ctx.restore();
  if (biting) {
    const pop = 1 + Math.sin(t * 18) * 0.12;
    ctx.save();
    ctx.translate(x, y - 52);
    ctx.scale(pop, pop);
    ctx.font = '900 44px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(70,26,0,0.9)';
    ctx.strokeText('!', 0, 14);
    ctx.fillStyle = '#ffd94d';
    ctx.fillText('!', 0, 14);
    ctx.restore();
  }
}

export function drawLure(ctx, x, y, lureId, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(t * 5) * 0.4);
  if (lureId === 'worm') {
    ctx.strokeStyle = '#c46a7a';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.quadraticCurveTo(-2, -6, 3, 0);
    ctx.quadraticCurveTo(7, 5, 10, -1);
    ctx.stroke();
  } else if (lureId === 'spoon') {
    const grad = ctx.createLinearGradient(-8, -5, 8, 5);
    grad.addColorStop(0, '#f6d98a');
    grad.addColorStop(0.5, '#c9962e');
    grad.addColorStop(1, '#f0c860');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 5.4, 0.5, 0, TAU);
    ctx.fill();
  } else if (lureId === 'fly') {
    ctx.strokeStyle = '#f0e6d2';
    ctx.lineWidth = 2;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(6 * s, -9, 12 * s, -12);
      ctx.stroke();
    }
    ctx.fillStyle = '#a8542e';
    ctx.beginPath();
    ctx.ellipse(0, 0, 6, 3.4, 0, 0, TAU);
    ctx.fill();
  } else {
    // Glow grub: a soft green lantern of a lure.
    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 20);
    glow.addColorStop(0, 'rgba(170,255,190,0.95)');
    glow.addColorStop(1, 'rgba(120,255,170,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-20, -20, 40, 40);
    ctx.fillStyle = '#baffc8';
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 4, 0.3, 0, TAU);
    ctx.fill();
  }
  // Hook glint under every lure.
  ctx.strokeStyle = 'rgba(220,232,240,0.95)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(2, 6, 4.4, 0.2, Math.PI * 1.25);
  ctx.stroke();
  ctx.restore();
}

function drawWeatherVeil(ctx, world, t) {
  if (world.weather === 'rain') {
    ctx.strokeStyle = 'rgba(200,226,244,0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (const d of world.rainDrops) {
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - 3, d.y + 15);
    }
    ctx.stroke();
    // Rain rings stippling the surface.
    for (let i = 0; i < 22; i++) {
      const x = scatter(i, 81) * W;
      const phase = (t * 1.4 + scatter(i, 82)) % 1;
      ctx.strokeStyle = `rgba(220,242,250,${0.4 * (1 - phase)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(x, WATER_Y + 4 + scatter(i, 83) * 26, 3 + phase * 13, (3 + phase * 13) * 0.24, 0, 0, TAU);
      ctx.stroke();
    }
  } else if (world.weather === 'mist') {
    for (let i = 0; i < 5; i++) {
      const y = 300 + i * 34;
      const x = ((t * 9 * (i % 2 ? 1 : -1) + i * 340) % (W + 500)) - 250;
      const grad = ctx.createRadialGradient(x, y, 10, x, y, 330);
      grad.addColorStop(0, 'rgba(232,240,244,0.34)');
      grad.addColorStop(1, 'rgba(232,240,244,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - 330, y - 60, 660, 120);
    }
  }
}

function drawVignette(ctx, world) {
  const night = clamp((world.dayProgress - 0.82) / 0.18, 0, 1);
  const grad = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  grad.addColorStop(0, 'rgba(4,14,24,0)');
  grad.addColorStop(1, `rgba(4,14,24,${0.22 + night * 0.24})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
}

// The dotted preview arc while charging a cast, so power is readable.
export function drawCastPreview(ctx, g) {
  const cast = g.cast;
  if (cast.state !== 'charging') return;
  const tip = g.rodTip || rodTipFor(cast.aimAngle, 0.2);
  const speed = (280 + cast.power * 470) * g.economy.rod.castPower;
  let x = tip.x;
  let y = tip.y;
  let vx = Math.cos(cast.aimAngle) * speed;
  let vy = Math.sin(cast.aimAngle) * speed;
  const step = 1 / 26;
  ctx.fillStyle = 'rgba(255,244,200,0.9)';
  for (let i = 0; i < 60; i++) {
    vy += 1150 * step;
    x += vx * step;
    y += vy * step;
    if (y >= WATER_Y) {
      // Landing marker: a ring where the lure will kiss the water.
      ctx.strokeStyle = 'rgba(255,217,77,0.95)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(Math.min(x, W - 26), WATER_Y + 4, 20, 5.4, 0, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(Math.min(x, W - 26), WATER_Y + 4, 9, 2.6, 0, 0, TAU);
      ctx.stroke();
      break;
    }
    if (i % 2 === 0) {
      ctx.globalAlpha = 0.85 - i * 0.011;
      ctx.beginPath();
      ctx.arc(x, y, 3.4, 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  void smooth;
}
