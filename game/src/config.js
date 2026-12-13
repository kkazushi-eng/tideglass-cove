// Tideglass Cove — shared constants, math helpers and the seeded random source.
// Every other module imports from here so the whole game agrees on one stage size,
// one waterline and one palette language.

export const W = 1280;            // logical stage width  (canvas is scaled to fit)
export const H = 720;             // logical stage height
export const WATER_Y = 432;       // the surface line: sky above, cutaway water below
export const PIER_X = 318;        // right edge of the pier deck the angler stands on
export const ANGLER_X = 232;      // where the angler's boots plant
export const DECK_Y = 428;        // pier deck height (just above the waterline)

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => clamp((v - a) / (b - a), 0, 1);
export const smooth = (t) => t * t * (3 - 2 * t);
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
export const TAU = Math.PI * 2;

// Deterministic RNG (mulberry32) so screenshot scenes stage identically every load,
// while normal play seeds it from the clock.
let rngState = 1;
export function seedRandom(seed) {
  rngState = (seed >>> 0) || 1;
}
export function rand() {
  rngState |= 0;
  rngState = (rngState + 0x6d2b79f5) | 0;
  let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const randRange = (lo, hi) => lo + rand() * (hi - lo);
export const randInt = (lo, hi) => Math.floor(randRange(lo, hi + 1));
export function pickWeighted(entries) {
  // entries: [{ value, weight }] — returns one value, weight-proportional.
  let total = 0;
  for (const e of entries) total += Math.max(0, e.weight);
  if (total <= 0) return entries.length ? entries[0].value : null;
  let roll = rand() * total;
  for (const e of entries) {
    roll -= Math.max(0, e.weight);
    if (roll <= 0) return e.value;
  }
  return entries[entries.length - 1].value;
}

// Colour helpers: palettes are stored as [r,g,b] triples and blended per time of day.
export function mixRgb(a, b, t) {
  return [
    Math.round(lerp(a[0], b[0], t)),
    Math.round(lerp(a[1], b[1], t)),
    Math.round(lerp(a[2], b[2], t)),
  ];
}
export function rgba(c, alpha) {
  return `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
}
export function shade(c, f) {
  // f < 1 darkens, f > 1 lightens (clamped), used for fish bellies and hill layers.
  return [
    clamp(Math.round(c[0] * f), 0, 255),
    clamp(Math.round(c[1] * f), 0, 255),
    clamp(Math.round(c[2] * f), 0, 255),
  ];
}

// Rounded-rectangle path, used by every panel and chip in the HUD.
export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

// The four light moods of a fishing day. world.js blends between neighbouring
// stops as the clock moves, so dawn melts into noon, noon into dusk, dusk to night.
export const DAY_STOPS = [
  {
    at: 0.0, name: 'Dawn',
    skyTop: [58, 74, 128], skyMid: [214, 130, 110], skyLow: [252, 196, 128],
    sun: [255, 214, 150], waterTop: [64, 116, 140], waterDeep: [16, 52, 78],
    hillFar: [92, 96, 128], hillNear: [52, 70, 84], glow: 0.85,
  },
  {
    at: 0.34, name: 'Morning',
    skyTop: [74, 150, 214], skyMid: [150, 205, 238], skyLow: [222, 242, 246],
    sun: [255, 244, 200], waterTop: [52, 140, 164], waterDeep: [14, 74, 104],
    hillFar: [110, 150, 150], hillNear: [62, 104, 92], glow: 0.45,
  },
  {
    at: 0.62, name: 'Afternoon',
    skyTop: [66, 138, 208], skyMid: [140, 196, 236], skyLow: [238, 238, 210],
    sun: [255, 240, 190], waterTop: [46, 132, 158], waterDeep: [12, 68, 100],
    hillFar: [104, 146, 148], hillNear: [58, 100, 88], glow: 0.4,
  },
  {
    at: 0.84, name: 'Dusk',
    skyTop: [44, 48, 96], skyMid: [186, 92, 104], skyLow: [250, 160, 92],
    sun: [255, 170, 100], waterTop: [52, 84, 118], waterDeep: [12, 38, 66],
    hillFar: [74, 70, 104], hillNear: [38, 52, 66], glow: 0.9,
  },
  {
    at: 1.0, name: 'Night',
    skyTop: [10, 16, 44], skyMid: [26, 38, 76], skyLow: [52, 66, 104],
    sun: [232, 238, 250], waterTop: [26, 52, 84], waterDeep: [6, 24, 48],
    hillFar: [30, 40, 66], hillNear: [18, 30, 44], glow: 0.55,
  },
];

// Gameplay tuning in one place so balance reads at a glance.
export const TUNING = {
  dayLengthSeconds: 420,      // a full dawn-to-night day of real time
  biteWindowSeconds: 0.62,    // how long the real bite stays hookable
  nibbleMinWait: 1.6,         // seconds before the first curious nibble
  nibbleMaxWait: 5.2,
  snapGraceSeconds: 0.35,     // red-zone time before the line actually parts
  slackEscapeSeconds: 2.6,    // dead-slack time before the fish shakes free
  quotaBase: 260,             // day-1 earnings goal, in coins
  quotaPerDay: 140,           // goal growth each new day
  startCoins: 40,
};
