// The cove's fourteen species: what they look like, where and when they feed,
// what they are worth, and how each one fights once hooked. render code for a
// fish lives here too, so a species always looks like itself — in the water,
// on the line, and on the catch card.

import { clamp, lerp, rgba, shade, TAU } from './config.js';

// shape:  'round' deep-bodied | 'slim' torpedo | 'long' pike-like |
//         'eel' ribbon body  | 'ray' flat wing   | 'cat' whiskered bottom fish
// pattern:'plain' | 'stripes' | 'spots' | 'bands' | 'scales' | 'glow'
// fight:  strength = pull, surge = how often it bolts, jump = surface leaps,
//         dive = depth it runs for, stamina = seconds of honest reeling
export const SPECIES = [
  {
    id: 'minnow', name: 'Glass Minnow', shape: 'slim', pattern: 'plain',
    body: [196, 222, 228], belly: [240, 248, 248], fin: [150, 196, 206], accent: [90, 160, 190],
    sizeCm: [7, 14], value: 6, rarity: 1, depth: [0.08, 0.3],
    spots: { reeds: 10, pier: 6, deep: 1 }, times: { dawn: 6, day: 8, dusk: 6, night: 2 },
    lures: { worm: 8, spoon: 2, fly: 6, glow: 1 },
    fight: { strength: 0.25, surge: 0.2, jump: 0.1, dive: 0.2, stamina: 2.5 },
    blurb: 'A living shard of window-light. The cove’s small change.',
  },
  {
    id: 'tetra', name: 'Prism Tetra', shape: 'round', pattern: 'stripes',
    body: [86, 178, 220], belly: [238, 240, 220], fin: [240, 120, 90], accent: [250, 210, 80],
    sizeCm: [8, 15], value: 14, rarity: 2, depth: [0.1, 0.35],
    spots: { reeds: 9, pier: 4, deep: 0 }, times: { dawn: 7, day: 9, dusk: 5, night: 0 },
    lures: { worm: 4, spoon: 2, fly: 9, glow: 1 },
    fight: { strength: 0.35, surge: 0.5, jump: 0.3, dive: 0.2, stamina: 3.5 },
    blurb: 'Painted by a sunset that got careless with the rainbow.',
  },
  {
    id: 'sunperch', name: 'Sunperch', shape: 'round', pattern: 'bands',
    body: [244, 178, 64], belly: [252, 228, 160], fin: [226, 110, 54], accent: [150, 84, 40],
    sizeCm: [16, 30], value: 26, rarity: 2, depth: [0.15, 0.45],
    spots: { reeds: 8, pier: 8, deep: 2 }, times: { dawn: 8, day: 9, dusk: 7, night: 1 },
    lures: { worm: 8, spoon: 5, fly: 5, glow: 1 },
    fight: { strength: 0.55, surge: 0.45, jump: 0.25, dive: 0.35, stamina: 6 },
    blurb: 'A coin of noon that learned to swim. Fights in bright circles.',
  },
  {
    id: 'sapphire', name: 'Sapphire Gill', shape: 'round', pattern: 'scales',
    body: [52, 110, 196], belly: [196, 220, 244], fin: [36, 78, 150], accent: [120, 210, 250],
    sizeCm: [18, 34], value: 38, rarity: 3, depth: [0.25, 0.55],
    spots: { reeds: 5, pier: 9, deep: 3 }, times: { dawn: 6, day: 8, dusk: 8, night: 2 },
    lures: { worm: 5, spoon: 8, fly: 4, glow: 2 },
    fight: { strength: 0.7, surge: 0.6, jump: 0.2, dive: 0.5, stamina: 8 },
    blurb: 'Deep blue, deeper opinions. Dives for the pier posts every time.',
  },
  {
    id: 'spearling', name: 'Reed Spearling', shape: 'long', pattern: 'spots',
    body: [92, 140, 74], belly: [214, 228, 180], fin: [66, 110, 58], accent: [40, 70, 36],
    sizeCm: [34, 62], value: 54, rarity: 3, depth: [0.12, 0.4],
    spots: { reeds: 10, pier: 4, deep: 1 }, times: { dawn: 9, day: 6, dusk: 9, night: 3 },
    lures: { worm: 3, spoon: 9, fly: 3, glow: 2 },
    fight: { strength: 0.85, surge: 0.95, jump: 0.45, dive: 0.3, stamina: 9 },
    blurb: 'All jaw and ambush. It does not run — it teleports, angrily.',
  },
  {
    id: 'trout', name: 'Ember Trout', shape: 'slim', pattern: 'spots',
    body: [196, 120, 84], belly: [248, 226, 196], fin: [160, 78, 52], accent: [250, 170, 70],
    sizeCm: [30, 56], value: 68, rarity: 3, depth: [0.2, 0.5],
    spots: { reeds: 4, pier: 8, deep: 4 }, times: { dawn: 10, day: 5, dusk: 10, night: 2 },
    lures: { worm: 5, spoon: 6, fly: 10, glow: 2 },
    fight: { strength: 0.9, surge: 0.8, jump: 0.85, dive: 0.4, stamina: 10 },
    blurb: 'Speckled like a campfire. Leaps first, negotiates later.',
  },
  {
    id: 'bass', name: 'Boulder Bass', shape: 'round', pattern: 'bands',
    body: [96, 122, 88], belly: [226, 232, 204], fin: [70, 96, 66], accent: [52, 70, 48],
    sizeCm: [36, 64], value: 84, rarity: 4, depth: [0.35, 0.7],
    spots: { reeds: 3, pier: 9, deep: 5 }, times: { dawn: 7, day: 7, dusk: 9, night: 4 },
    lures: { worm: 7, spoon: 8, fly: 2, glow: 3 },
    fight: { strength: 1.25, surge: 0.5, jump: 0.35, dive: 0.75, stamina: 15 },
    blurb: 'A submerged boulder with a grudge and excellent leverage.',
  },
  {
    id: 'catfish', name: 'Mudwhisker', shape: 'cat', pattern: 'plain',
    body: [104, 96, 110], belly: [206, 198, 204], fin: [78, 70, 88], accent: [60, 52, 70],
    sizeCm: [44, 84], value: 96, rarity: 4, depth: [0.6, 0.95],
    spots: { reeds: 2, pier: 6, deep: 8 }, times: { dawn: 4, day: 3, dusk: 8, night: 10 },
    lures: { worm: 10, spoon: 2, fly: 0, glow: 5 },
    fight: { strength: 1.35, surge: 0.35, jump: 0.05, dive: 0.95, stamina: 18 },
    blurb: 'Tastes the whole lake through its whiskers. Sits down mid-fight.',
  },
  {
    id: 'tarpon', name: 'Sky Tarpon', shape: 'slim', pattern: 'scales',
    body: [172, 198, 214], belly: [244, 248, 250], fin: [120, 152, 178], accent: [240, 200, 110],
    sizeCm: [58, 104], value: 150, rarity: 5, depth: [0.15, 0.45],
    spots: { reeds: 0, pier: 7, deep: 7 }, times: { dawn: 9, day: 6, dusk: 9, night: 3 },
    lures: { worm: 2, spoon: 10, fly: 5, glow: 3 },
    fight: { strength: 1.45, surge: 0.9, jump: 1.0, dive: 0.35, stamina: 16 },
    blurb: 'Silver armour, spring-loaded. Spends half the fight airborne.',
  },
  {
    id: 'koi', name: 'Lantern Koi', shape: 'slim', pattern: 'spots',
    body: [248, 240, 226], belly: [252, 248, 240], fin: [244, 160, 90], accent: [226, 84, 52],
    sizeCm: [40, 72], value: 180, rarity: 5, depth: [0.2, 0.5],
    spots: { reeds: 6, pier: 4, deep: 2 }, times: { dawn: 8, day: 6, dusk: 8, night: 4 },
    lures: { worm: 6, spoon: 2, fly: 7, glow: 4 },
    fight: { strength: 1.1, surge: 0.65, jump: 0.5, dive: 0.45, stamina: 14 },
    blurb: 'A paper lantern that escaped a festival a hundred years ago.',
  },
  {
    id: 'eel', name: 'Moon Eel', shape: 'eel', pattern: 'glow',
    body: [74, 96, 140], belly: [170, 196, 228], fin: [52, 72, 112], accent: [160, 230, 255],
    sizeCm: [52, 96], value: 165, rarity: 5, depth: [0.45, 0.85],
    spots: { reeds: 1, pier: 4, deep: 9 }, times: { dawn: 2, day: 0, dusk: 6, night: 10 },
    lures: { worm: 4, spoon: 2, fly: 0, glow: 10 },
    fight: { strength: 1.3, surge: 0.75, jump: 0.15, dive: 0.85, stamina: 15 },
    blurb: 'It carries a ribbon of moonlight down its spine. Only at night.',
  },
  {
    id: 'ray', name: 'Velvet Ray', shape: 'ray', pattern: 'spots',
    body: [88, 76, 118], belly: [214, 204, 228], fin: [66, 56, 94], accent: [200, 180, 240],
    sizeCm: [66, 118], value: 220, rarity: 6, depth: [0.65, 0.98],
    spots: { reeds: 0, pier: 2, deep: 10 }, times: { dawn: 3, day: 2, dusk: 7, night: 9 },
    lures: { worm: 6, spoon: 3, fly: 0, glow: 7 },
    fight: { strength: 1.6, surge: 0.4, jump: 0.1, dive: 1.0, stamina: 22 },
    blurb: 'A slow wing over the deep floor. Reeling it feels like weather.',
  },
  {
    id: 'sturgeon', name: 'Old Sturgeon', shape: 'long', pattern: 'bands',
    body: [120, 124, 120], belly: [222, 224, 214], fin: [92, 96, 92], accent: [70, 74, 70],
    sizeCm: [90, 160], value: 320, rarity: 7, depth: [0.7, 1.0],
    spots: { reeds: 0, pier: 2, deep: 10 }, times: { dawn: 5, day: 4, dusk: 7, night: 8 },
    lures: { worm: 8, spoon: 4, fly: 0, glow: 6 },
    fight: { strength: 1.9, surge: 0.45, jump: 0.2, dive: 1.0, stamina: 30 },
    blurb: 'Older than the pier, older than the lighthouse. Patience, armoured.',
  },
  {
    id: 'gilded', name: 'Gilded Carp', shape: 'round', pattern: 'scales',
    body: [250, 196, 64], belly: [252, 232, 150], fin: [240, 150, 44], accent: [255, 240, 170],
    sizeCm: [46, 80], value: 600, rarity: 8, depth: [0.25, 0.6],
    spots: { reeds: 3, pier: 3, deep: 3 }, times: { dawn: 6, day: 3, dusk: 6, night: 3 },
    lures: { worm: 3, spoon: 3, fly: 3, glow: 5 },
    fight: { strength: 1.5, surge: 0.85, jump: 0.7, dive: 0.55, stamina: 20 },
    blurb: 'The cove’s rumour, minted. One glimpse pays for a week of bait.',
  },
];

export const SPECIES_BY_ID = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

export const RARITY_NAMES = ['', 'Common', 'Common', 'Uncommon', 'Uncommon',
  'Rare', 'Rare', 'Epic', 'Legendary'];
export const RARITY_COLORS = ['#9fb4c0', '#9fb4c0', '#7fd08a', '#7fd08a',
  '#5ec8e6', '#5ec8e6', '#c99af0', '#ffd94d', '#ffd94d'];

// How tall a species' body is relative to its length — the silhouette key.
const BODY_DEPTH = { round: 0.52, slim: 0.34, long: 0.26, eel: 0.17, ray: 0.3, cat: 0.4 };

// Draw one fish centred on (x, y), nose pointing +x when dir=1.
// len is the full nose-to-tail length in pixels; t drives the tail wag.
export function drawFish(ctx, sp, x, y, len, dir, t, opts = {}) {
  const alpha = opts.alpha ?? 1;
  const silhouette = opts.silhouette ?? false;
  const wag = Math.sin(t * (opts.wagSpeed ?? 7) + (opts.phase ?? 0));
  const depthPx = len * (BODY_DEPTH[sp.shape] ?? 0.36);
  const body = silhouette ? [10, 34, 52] : sp.body;
  const belly = silhouette ? [10, 34, 52] : sp.belly;
  const fin = silhouette ? [8, 28, 44] : sp.fin;
  const accent = silhouette ? [10, 34, 52] : sp.accent;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  if (opts.tilt) ctx.rotate(opts.tilt);
  ctx.globalAlpha = alpha;

  if (sp.shape === 'eel') drawEelBody(ctx, sp, len, t, body, belly, fin, accent, silhouette);
  else if (sp.shape === 'ray') drawRayBody(ctx, sp, len, depthPx, wag, body, belly, fin, accent, silhouette);
  else drawStandardBody(ctx, sp, len, depthPx, wag, body, belly, fin, accent, silhouette);

  // Eye — a bright bead near the nose; skipped for distant silhouettes.
  if (!silhouette && sp.shape !== 'ray') {
    const ex = len * 0.34;
    const ey = -depthPx * 0.14;
    const er = Math.max(1.6, len * 0.035);
    ctx.fillStyle = '#fdfdf4';
    ctx.beginPath(); ctx.arc(ex, ey, er * 1.35, 0, TAU); ctx.fill();
    ctx.fillStyle = '#14202a';
    ctx.beginPath(); ctx.arc(ex + er * 0.3, ey, er, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(ex + er * 0.55, ey - er * 0.4, er * 0.38, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function bodyPath(ctx, len, depthPx, shape) {
  // Nose at +len/2, tail joint at -len*0.34. Pike get a long flat snout,
  // round fish a steep forehead, catfish a wide blunt head.
  const noseX = len * 0.5;
  const tailX = -len * 0.34;
  const topY = -depthPx * 0.5;
  const botY = depthPx * 0.5;
  const headW = shape === 'long' ? 0.16 : shape === 'cat' ? 0.3 : 0.24;
  ctx.beginPath();
  ctx.moveTo(noseX, shape === 'long' ? depthPx * 0.06 : 0);
  ctx.bezierCurveTo(
    noseX - len * headW * 0.4, topY * 0.92,
    len * 0.12, topY,
    -len * 0.08, topY * 0.78,
  );
  ctx.bezierCurveTo(-len * 0.24, topY * 0.5, tailX, -depthPx * 0.16, tailX, 0);
  ctx.bezierCurveTo(tailX, depthPx * 0.16, -len * 0.24, botY * 0.55, -len * 0.06, botY * 0.8);
  ctx.bezierCurveTo(len * 0.14, botY, noseX - len * headW * 0.45, botY * 0.8, noseX, shape === 'long' ? depthPx * 0.1 : depthPx * 0.06);
  ctx.closePath();
}

function drawStandardBody(ctx, sp, len, depthPx, wag, body, belly, fin, accent, silhouette) {
  const tailX = -len * 0.34;
  const tailSwing = wag * depthPx * 0.34;

  // Tail fin — forked for slim fish, fan for round ones, wagging with the swim.
  ctx.fillStyle = rgba(fin, 0.92);
  ctx.beginPath();
  ctx.moveTo(tailX + len * 0.02, 0);
  const fork = sp.shape === 'round' || sp.shape === 'cat' ? 0.55 : 1;
  ctx.lineTo(tailX - len * 0.17, -depthPx * 0.52 * fork + tailSwing);
  ctx.quadraticCurveTo(tailX - len * 0.1, tailSwing * 0.7, tailX - len * 0.17, depthPx * 0.52 * fork + tailSwing);
  ctx.closePath();
  ctx.fill();

  // Dorsal fin along the back.
  ctx.beginPath();
  ctx.moveTo(len * 0.16, -depthPx * 0.44);
  ctx.quadraticCurveTo(-len * 0.02, -depthPx * (sp.shape === 'round' ? 0.78 : 0.66), -len * 0.2, -depthPx * 0.34);
  ctx.quadraticCurveTo(-len * 0.02, -depthPx * 0.4, len * 0.16, -depthPx * 0.44);
  ctx.fill();

  // Body with a top-to-belly gradient.
  const grad = ctx.createLinearGradient(0, -depthPx * 0.55, 0, depthPx * 0.55);
  grad.addColorStop(0, rgba(shade(body, 0.82), 1));
  grad.addColorStop(0.45, rgba(body, 1));
  grad.addColorStop(0.78, rgba(belly, 1));
  grad.addColorStop(1, rgba(shade(belly, 0.94), 1));
  bodyPath(ctx, len, depthPx, sp.shape);
  ctx.fillStyle = grad;
  ctx.fill();

  // Pattern, clipped inside the body.
  if (!silhouette && sp.pattern !== 'plain') {
    ctx.save();
    bodyPath(ctx, len, depthPx, sp.shape);
    ctx.clip();
    drawPattern(ctx, sp, len, depthPx, accent);
    ctx.restore();
  }

  // Gill curve and a soft top highlight so the fish reads as wet and round.
  if (!silhouette) {
    ctx.strokeStyle = rgba(shade(body, 0.62), 0.55);
    ctx.lineWidth = Math.max(1.2, len * 0.016);
    ctx.beginPath();
    ctx.arc(len * 0.3, 0, depthPx * 0.42, -1.15, 1.15);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = Math.max(1, len * 0.02);
    ctx.beginPath();
    ctx.moveTo(len * 0.34, -depthPx * 0.3);
    ctx.quadraticCurveTo(len * 0.05, -depthPx * 0.5, -len * 0.22, -depthPx * 0.26);
    ctx.stroke();
  }

  // Pectoral fin, paddling.
  ctx.fillStyle = rgba(fin, 0.9);
  ctx.save();
  ctx.translate(len * 0.2, depthPx * 0.22);
  ctx.rotate(0.5 + wag * 0.35);
  ctx.beginPath();
  ctx.ellipse(-len * 0.07, 0, len * 0.085, depthPx * 0.13, -0.4, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Catfish whiskers.
  if (sp.shape === 'cat' && !silhouette) {
    ctx.strokeStyle = rgba(accent, 0.9);
    ctx.lineWidth = Math.max(1.2, len * 0.014);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(len * 0.46, depthPx * 0.08 * s);
      ctx.quadraticCurveTo(len * 0.62, depthPx * 0.3 * s, len * 0.7, depthPx * 0.52 * s + wag * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(len * 0.44, depthPx * 0.16 * s);
      ctx.quadraticCurveTo(len * 0.56, depthPx * 0.42 * s, len * 0.6, depthPx * 0.66 * s);
      ctx.stroke();
    }
  }
}

function drawPattern(ctx, sp, len, depthPx, accent) {
  if (sp.pattern === 'stripes') {
    // One bold lateral stripe plus a thinner echo — the tetra's flag.
    ctx.fillStyle = rgba(accent, 0.95);
    ctx.fillRect(-len * 0.36, -depthPx * 0.1, len * 0.84, depthPx * 0.17);
    ctx.fillStyle = rgba(sp.fin, 0.85);
    ctx.fillRect(-len * 0.36, depthPx * 0.12, len * 0.84, depthPx * 0.1);
  } else if (sp.pattern === 'bands') {
    ctx.fillStyle = rgba(accent, 0.5);
    for (let i = 0; i < 5; i++) {
      const bx = len * (0.26 - i * 0.15);
      ctx.beginPath();
      ctx.ellipse(bx, 0, len * 0.035, depthPx * 0.52, 0.12, 0, TAU);
      ctx.fill();
    }
  } else if (sp.pattern === 'spots') {
    ctx.fillStyle = rgba(accent, 0.75);
    // Fixed pseudo-random spot field (seeded by index) so spots don't crawl.
    for (let i = 0; i < 26; i++) {
      const fx = ((i * 37) % 23) / 23;
      const fy = ((i * 53) % 17) / 17;
      const sx = lerp(-len * 0.32, len * 0.4, fx);
      const sy = lerp(-depthPx * 0.42, depthPx * 0.4, fy);
      const sr = len * (0.016 + ((i * 29) % 10) / 10 * 0.02);
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, TAU);
      ctx.fill();
    }
  } else if (sp.pattern === 'scales') {
    ctx.strokeStyle = rgba(accent, 0.5);
    ctx.lineWidth = Math.max(1, len * 0.012);
    const rows = 4;
    const cols = 9;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const sx = lerp(-len * 0.3, len * 0.36, c / (cols - 1)) + (r % 2) * len * 0.03;
        const sy = lerp(-depthPx * 0.34, depthPx * 0.34, r / (rows - 1));
        ctx.beginPath();
        ctx.arc(sx, sy, len * 0.045, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
    }
  }
}

function drawEelBody(ctx, sp, len, t, body, belly, fin, accent, silhouette) {
  // A ribbon of segments following a travelling sine wave.
  const segs = 22;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;                       // 0 tail → 1 head
    const px = lerp(-len * 0.5, len * 0.5, f);
    const py = Math.sin(t * 5.2 - f * 5.4) * len * 0.055 * (1 - f * 0.55);
    const thick = len * 0.085 * Math.sin(Math.PI * clamp(f * 1.12, 0.04, 1));
    pts.push({ px, py, thick });
  }
  const grad = ctx.createLinearGradient(0, -len * 0.1, 0, len * 0.1);
  grad.addColorStop(0, rgba(shade(body, 0.8), 1));
  grad.addColorStop(0.55, rgba(body, 1));
  grad.addColorStop(1, rgba(belly, 1));
  ctx.fillStyle = grad;
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.px, p.py - p.thick) : ctx.lineTo(p.px, p.py - p.thick)));
  for (let i = segs; i >= 0; i--) ctx.lineTo(pts[i].px, pts[i].py + pts[i].thick);
  ctx.closePath();
  ctx.fill();
  // Fin fringe along the back.
  ctx.fillStyle = rgba(fin, 0.75);
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.px, p.py - p.thick) : ctx.lineTo(p.px, p.py - p.thick - len * 0.03)));
  for (let i = segs; i >= 0; i--) ctx.lineTo(pts[i].px, pts[i].py - pts[i].thick);
  ctx.closePath();
  ctx.fill();
  // The moonlight stripe.
  if (!silhouette) {
    ctx.strokeStyle = rgba(accent, 0.95);
    ctx.lineWidth = Math.max(1.4, len * 0.018);
    ctx.shadowColor = rgba(accent, 0.9);
    ctx.shadowBlur = 9;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.px, p.py) : ctx.lineTo(p.px, p.py)));
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
}

function drawRayBody(ctx, sp, len, depthPx, wag, body, belly, fin, accent, silhouette) {
  // Wide diamond wings that flap, plus a whip tail.
  const flap = wag * depthPx * 0.3;
  ctx.strokeStyle = rgba(fin, 0.95);
  ctx.lineWidth = Math.max(1.6, len * 0.02);
  ctx.beginPath();
  ctx.moveTo(-len * 0.3, 0);
  ctx.quadraticCurveTo(-len * 0.55, flap * 0.6, -len * 0.72, flap);
  ctx.stroke();
  const grad = ctx.createLinearGradient(0, -depthPx, 0, depthPx);
  grad.addColorStop(0, rgba(shade(body, 0.85), 1));
  grad.addColorStop(0.6, rgba(body, 1));
  grad.addColorStop(1, rgba(belly, 1));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(len * 0.46, 0);                                   // nose
  ctx.quadraticCurveTo(len * 0.1, -depthPx * 0.95 + flap, -len * 0.12, -depthPx * 0.8 + flap);
  ctx.quadraticCurveTo(-len * 0.34, -depthPx * 0.3, -len * 0.36, 0);
  ctx.quadraticCurveTo(-len * 0.34, depthPx * 0.3, -len * 0.12, depthPx * 0.8 - flap);
  ctx.quadraticCurveTo(len * 0.1, depthPx * 0.95 - flap, len * 0.46, 0);
  ctx.closePath();
  ctx.fill();
  if (!silhouette) {
    ctx.fillStyle = rgba(accent, 0.65);
    for (let i = 0; i < 14; i++) {
      const fx = ((i * 41) % 19) / 19;
      const fy = ((i * 31) % 13) / 13;
      ctx.beginPath();
      ctx.arc(lerp(-len * 0.3, len * 0.36, fx), lerp(-depthPx * 0.62, depthPx * 0.62, fy),
        len * 0.02, 0, TAU);
      ctx.fill();
    }
    // Two calm eyes on top of the head.
    ctx.fillStyle = '#14202a';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(len * 0.34, depthPx * 0.16 * s, Math.max(1.8, len * 0.028), 0, TAU);
      ctx.fill();
    }
  }
}
