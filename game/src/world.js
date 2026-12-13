// The cove itself: three fishing spots, the turning day, passing weather,
// the ambient fish that cruise the cutaway water, and the ripple hotspots
// that reward a well-placed cast.

import {
  W, H, WATER_Y, DAY_STOPS, TUNING,
  clamp, lerp, mixRgb, rand, randRange, pickWeighted,
} from './config.js';
import { SPECIES } from './species.js';

// Each spot is a different piece of water: its own floor, its own cover,
// its own table of who lives there. Switching spots is the game's map.
export const SPOTS = [
  {
    id: 'reeds', name: 'Reed Shallows', key: '1',
    tagline: 'Warm, weedy, generous. Small fish, quick bites.',
    short: 'Warm & weedy · quick bites',
    floorY: 648,                 // sandy floor rises high here
    castZone: [400, 1010],       // comfortable landing range in px
    biteSpeed: 1.35,             // bites come sooner in the shallows
    sizeBonus: 0.9,
    unlockCost: 0,
  },
  {
    id: 'pier', name: 'Pier Channel', key: '2',
    tagline: 'The dredged channel past the posts. Everything passes through.',
    short: 'Deep channel · all species',
    floorY: 692,
    castZone: [460, 1180],
    biteSpeed: 1.0,
    sizeBonus: 1.0,
    unlockCost: 0,
  },
  {
    id: 'deep', name: 'Moonlit Deep', key: '3',
    tagline: 'Cold black water beyond the rocks. Giants and night things.',
    short: 'Giants & night fish',
    floorY: 712,
    castZone: [560, 1240],
    biteSpeed: 0.78,
    sizeBonus: 1.22,
    unlockCost: 350,             // bought once from the shop (a rowboat, basically)
  },
];

export const WEATHERS = {
  calm:   { name: 'Calm',   icon: '☀', wind: 0,    bite: 1.0,  label: 'Glass water. Honest fishing.' },
  breeze: { name: 'Breeze', icon: '≋', wind: 26,   bite: 1.12, label: 'A pushy breeze — casts drift right.' },
  rain:   { name: 'Rain',   icon: '☂', wind: -14,  bite: 1.3,  label: 'Rain rings the surface. Fish feed boldly.' },
  mist:   { name: 'Mist',   icon: '☁', wind: 0,    bite: 0.85, label: 'Mist on the cove. Slow, secretive bites.' },
};

// Blend the day's light stops at a given day-progress (0 dawn → 1 night).
export function paletteAt(dayProgress) {
  const p = clamp(dayProgress, 0, 1);
  let a = DAY_STOPS[0];
  let b = DAY_STOPS[DAY_STOPS.length - 1];
  for (let i = 0; i < DAY_STOPS.length - 1; i++) {
    if (p >= DAY_STOPS[i].at && p <= DAY_STOPS[i + 1].at) {
      a = DAY_STOPS[i];
      b = DAY_STOPS[i + 1];
      break;
    }
  }
  const t = b.at === a.at ? 0 : (p - a.at) / (b.at - a.at);
  const out = { name: t < 0.5 ? a.name : b.name, glow: lerp(a.glow, b.glow, t) };
  for (const k of ['skyTop', 'skyMid', 'skyLow', 'sun', 'waterTop', 'waterDeep', 'hillFar', 'hillNear']) {
    out[k] = mixRgb(a[k], b[k], t);
  }
  return out;
}

// Which feeding mood the clock is in — species tables key off this.
export function timeBand(dayProgress) {
  if (dayProgress < 0.2) return 'dawn';
  if (dayProgress < 0.72) return 'day';
  if (dayProgress < 0.92) return 'dusk';
  return 'night';
}

export function clockLabel(dayProgress) {
  // The fishing day runs 05:30 → 22:00.
  const minutes = lerp(5.5 * 60, 22 * 60, clamp(dayProgress, 0, 1));
  const hh = Math.floor(minutes / 60);
  const mm = Math.floor(minutes % 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export class World {
  constructor() {
    this.day = 1;
    this.dayProgress = 0.06;          // just after dawn
    this.weather = 'calm';
    this.weatherTimer = 70;
    this.spotIndex = 1;               // start on the Pier Channel
    this.ambient = [];                // cruising background fish
    this.hotspots = [];               // ripple rings that mark feeding fish
    this.hotspotTimer = 2;
    this.birds = [];
    this.birdTimer = 6;
    this.stars = Array.from({ length: 90 }, () => ({
      x: rand() * W, y: rand() * WATER_Y * 0.75, r: randRange(0.7, 1.9), tw: rand() * 6.28,
    }));
    this.clouds = Array.from({ length: 7 }, (_, i) => ({
      x: rand() * W, y: 40 + rand() * 150, s: randRange(0.7, 1.7), v: randRange(2, 6),
      seed: i * 13.7,
    }));
    this.rainDrops = Array.from({ length: 130 }, () => ({
      x: rand() * W, y: rand() * H, v: randRange(620, 900),
    }));
    this.seedAmbient();
  }

  get spot() { return SPOTS[this.spotIndex]; }
  get palette() { return paletteAt(this.dayProgress); }
  get band() { return timeBand(this.dayProgress); }
  get quota() { return TUNING.quotaBase + (this.day - 1) * TUNING.quotaPerDay; }

  seedAmbient() {
    this.ambient = [];
    for (let i = 0; i < 11; i++) this.ambient.push(this.makeAmbientFish(true));
  }

  makeAmbientFish(anywhere = false) {
    const sp = pickWeighted(SPECIES.map((s) => ({
      value: s,
      weight: (s.spots[this.spot.id] || 0) * (0.4 + (s.times[this.band] || 0) / 10),
    }))) || SPECIES[0];
    const dir = rand() < 0.5 ? 1 : -1;
    const depthFrac = lerp(sp.depth[0], sp.depth[1], rand());
    return {
      sp,
      x: anywhere ? randRange(360, W - 40) : (dir > 0 ? 350 : W - 30),
      y: WATER_Y + 26 + depthFrac * (this.spot.floorY - WATER_Y - 60),
      dir,
      len: clamp(lerp(sp.sizeCm[0], sp.sizeCm[1], rand()) * 1.05, 22, 118),
      speed: randRange(9, 26) * (sp.shape === 'ray' ? 0.5 : 1),
      phase: rand() * 6.28,
      bobAmp: randRange(2, 7),
      curious: 0,          // >0 while investigating the bobber
    };
  }

  // Roll which species takes the bait, given spot, clock, lure and landing zone.
  // zone: 'reeds' | 'open' | 'deep' from where the cast landed; hotspot: bool.
  rollCatch(lureId, zone, hotspot) {
    const entries = SPECIES.map((sp) => {
      let w = (sp.spots[this.spot.id] || 0)
        * (0.25 + (sp.times[this.band] || 0) / 8)
        * (0.3 + (sp.lures[lureId] || 0) / 7);
      // Where the lure landed matters: weed holds small fish, the drop-off giants.
      if (zone === 'reeds') w *= sp.sizeCm[1] < 45 ? 1.9 : 0.35;
      if (zone === 'deep') w *= sp.sizeCm[1] > 60 ? 2.1 : 0.55;
      if (hotspot) w *= 1 + sp.rarity * 0.22;   // feeding rings hide better fish
      // True rarities stay rare no matter the setup.
      if (sp.rarity >= 7) w *= 0.16;
      else if (sp.rarity >= 5) w *= 0.45;
      return { value: sp, weight: w };
    });
    return pickWeighted(entries) || SPECIES[0];
  }

  // Size within the species range, skewed by spot and landing zone.
  rollSizeCm(sp, zone, hotspot) {
    let f = Math.pow(rand(), 1.35);                    // most fish are modest
    if (zone === 'deep') f = clamp(f + 0.16, 0, 1);
    if (hotspot) f = clamp(f + 0.12, 0, 1);
    const cm = lerp(sp.sizeCm[0], sp.sizeCm[1], f) * this.spot.sizeBonus;
    return Math.round(cm * 10) / 10;
  }

  update(dt, t, bobber) {
    // The clock: a day of fishing in about seven real minutes.
    this.dayProgress = clamp(this.dayProgress + dt / TUNING.dayLengthSeconds, 0, 1);

    // Weather drifts through moods; rain and breeze change how you fish.
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      this.weatherTimer = randRange(55, 110);
      const band = this.band;
      this.weather = pickWeighted([
        { value: 'calm', weight: band === 'night' ? 5 : 6 },
        { value: 'breeze', weight: 4 },
        { value: 'rain', weight: 2.2 },
        { value: 'mist', weight: band === 'dawn' || band === 'night' ? 3.4 : 1.2 },
      ]);
    }

    for (const c of this.clouds) {
      c.x += (c.v + WEATHERS[this.weather].wind * 0.22) * dt;
      if (c.x > W + 220) c.x = -220;
      if (c.x < -240) c.x = W + 200;
    }

    if (this.weather === 'rain') {
      for (const d of this.rainDrops) {
        d.y += d.v * dt;
        d.x += WEATHERS.rain.wind * 2.2 * dt;
        if (d.y > WATER_Y + 6) { d.y = -12; d.x = rand() * (W + 120) - 60; }
      }
    }

    // Ambient fish cruise, turn at the edges, and nose toward a resting bobber.
    for (let i = 0; i < this.ambient.length; i++) {
      const f = this.ambient[i];
      let vx = f.dir * f.speed;
      if (bobber && bobber.state === 'waiting') {
        const dx = bobber.x - f.x;
        const dy = (WATER_Y + 34) - f.y;
        if (Math.abs(dx) < 300 && Math.abs(dy) < 190) {
          f.curious = 1;
          vx += clamp(dx * 0.55, -46, 46);
          f.y += clamp(dy, -1, 1) * 13 * dt;
          if (Math.abs(dx) > 26) f.dir = dx > 0 ? 1 : -1;
        }
      } else if (f.curious > 0) {
        f.curious = Math.max(0, f.curious - dt * 0.4);
      }
      f.x += vx * dt;
      f.y += Math.sin(t * 0.9 + f.phase) * f.bobAmp * dt;
      const floorLimit = this.spot.floorY - 26;
      f.y = clamp(f.y, WATER_Y + 24, floorLimit);
      if (f.x < 340 && f.dir < 0) f.dir = 1;
      if (f.x > W - 36 && f.dir > 0) f.dir = -1;
      if (rand() < dt * 0.008) this.ambient[i] = this.makeAmbientFish();
    }

    // Feeding rings: a hotspot surfaces somewhere castable for a while.
    this.hotspotTimer -= dt;
    if (this.hotspotTimer <= 0 && this.hotspots.length < 2) {
      this.hotspotTimer = randRange(9, 20);
      const [zx0, zx1] = this.spot.castZone;
      this.hotspots.push({
        x: randRange(zx0 + 60, zx1 - 40),
        age: 0,
        life: randRange(14, 24),
        seed: rand() * 6.28,
      });
    }
    this.hotspots = this.hotspots.filter((h) => (h.age += dt) < h.life);

    // Birds cross the sky now and then (not at night, not in rain).
    this.birdTimer -= dt;
    if (this.birdTimer <= 0) {
      this.birdTimer = randRange(9, 22);
      if (this.band !== 'night' && this.weather !== 'rain') {
        const dir = rand() < 0.5 ? 1 : -1;
        const baseY = randRange(70, 190);
        for (let i = 0; i < randRange(2, 5); i++) {
          this.birds.push({
            x: dir > 0 ? -30 - i * 34 : W + 30 + i * 34,
            y: baseY + Math.abs(i - 1.5) * 13,
            dir, speed: randRange(46, 66), phase: rand() * 6.28,
          });
        }
      }
    }
    for (const b of this.birds) b.x += b.dir * b.speed * dt;
    this.birds = this.birds.filter((b) => b.x > -90 && b.x < W + 90);
  }

  nextDay() {
    this.day += 1;
    this.dayProgress = 0.05;
    this.weather = 'calm';
    this.weatherTimer = 80;
    this.hotspots = [];
    this.seedAmbient();
  }
}
