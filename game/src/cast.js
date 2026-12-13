// Aiming, charging, the cast itself, and the long held breath while the
// bobber rides the water: nibbles that tease, then the real bite you must
// read and strike inside its window.

import { W, WATER_Y, ANGLER_X, DECK_Y, TUNING, clamp, lerp, rand, randRange } from './config.js';
import { WEATHERS } from './world.js';

// Where the rod is held and where its tip sits for a given aim and bend.
// render-scene.js draws the rod through these same points.
export const ROD_BASE = { x: ANGLER_X + 34, y: DECK_Y - 62 };
export const ROD_LENGTH = 168;
export function rodTipFor(aimAngle, bend = 0) {
  // bend pulls the tip down and toward the fish, like a loaded blank.
  const a = aimAngle + bend * 0.5;
  return {
    x: ROD_BASE.x + Math.cos(a) * ROD_LENGTH * (1 - bend * 0.13),
    y: ROD_BASE.y + Math.sin(a) * ROD_LENGTH * (1 - bend * 0.13) + bend * 26,
  };
}

export class Cast {
  constructor() {
    this.state = 'idle';        // idle | charging | flying | waiting | bite
    this.aimAngle = -0.72;      // radians; mouse height or arrow keys steer it
    this.power = 0;
    this.powerDir = 1;
    this.lure = null;           // {x,y,vx,vy} while flying
    this.bobber = null;         // {x, dip, state} while waiting
    this.zone = 'open';         // reeds | open | deep — where it landed
    this.hotspotHit = false;
    this.waitTimer = 0;         // until the next nibble or the bite
    this.nibblesLeft = 0;
    this.nibbleDip = 0;         // 0..1 visual dip animation
    this.biteTimer = 0;         // remaining hook window during a real bite
    this.pendingFish = null;    // species + size decided when the bite lands
    this.events = [];           // drained by main.js each frame
    this.castCount = 0;
  }

  get busy() { return this.state !== 'idle'; }

  emit(type, data = {}) {
    this.events.push({ type, ...data });
  }

  drainEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }

  setAimFromMouse(mx, my) {
    // Aim follows the cursor height: high cursor, high lobbing cast.
    const f = clamp((my - 90) / (WATER_Y - 90), 0, 1);
    this.aimAngle = lerp(-1.18, -0.34, f);
    void mx;
  }

  nudgeAim(d) {
    this.aimAngle = clamp(this.aimAngle + d, -1.25, -0.3);
  }

  startCharge() {
    if (this.state !== 'idle') return false;
    this.state = 'charging';
    this.power = 0;
    this.powerDir = 1;
    return true;
  }

  release(rodTier, wind) {
    if (this.state !== 'charging') return;
    const tip = rodTipFor(this.aimAngle, 0.12);
    const speed = (280 + this.power * 470) * rodTier.castPower;
    this.lure = {
      x: tip.x, y: tip.y,
      vx: Math.cos(this.aimAngle) * speed + wind * 0.6,
      vy: Math.sin(this.aimAngle) * speed,
    };
    this.state = 'flying';
    this.castCount += 1;
    this.emit('cast', { power: this.power });
  }

  cancelToIdle() {
    this.state = 'idle';
    this.lure = null;
    this.bobber = null;
    this.pendingFish = null;
    this.power = 0;
  }

  // Where did it land? The answer shapes who comes to look.
  zoneFor(x, spot) {
    if (spot.id === 'reeds' && x > 880) return 'reeds';
    if (x < 520) return 'reeds';            // tight to the pier weeds
    if (x > 1010) return 'deep';            // out past the drop-off
    return 'open';
  }

  landInWater(world, lureId) {
    const x = clamp(this.lure.x, 356, W - 26);
    this.zone = this.zoneFor(x, world.spot);
    this.hotspotHit = world.hotspots.some((h) => Math.abs(h.x - x) < 58);
    this.bobber = { x, dip: 0, state: 'waiting' };
    this.lure = null;
    this.state = 'waiting';
    // Patience: spot, weather and hotspot all bend the wait.
    const speed = world.spot.biteSpeed * WEATHERS[world.weather].bite
      * (this.hotspotHit ? 1.7 : 1);
    this.nibblesLeft = Math.floor(randRange(0, 3.4));
    this.waitTimer = randRange(TUNING.nibbleMinWait, TUNING.nibbleMaxWait) / speed;
    this.emit('landed', { x, zone: this.zone, hotspot: this.hotspotHit });
  }

  update(dt, world, lureId, reflex) {
    if (this.state === 'charging') {
      // Power sweeps up and down; releasing at the top is a skill, not luck.
      this.power += this.powerDir * dt * 1.55;
      if (this.power >= 1) { this.power = 1; this.powerDir = -1; }
      if (this.power <= 0) { this.power = 0; this.powerDir = 1; }
      return;
    }

    if (this.state === 'flying') {
      const wind = WEATHERS[world.weather].wind;
      this.lure.vy += 1150 * dt;
      this.lure.vx += wind * 0.55 * dt;
      this.lure.x += this.lure.vx * dt;
      this.lure.y += this.lure.vy * dt;
      if (this.lure.y >= WATER_Y && this.lure.vy > 0) this.landInWater(world, lureId);
      return;
    }

    if (this.state === 'waiting') {
      this.nibbleDip = Math.max(0, this.nibbleDip - dt * 2.6);
      this.bobber.dip = this.nibbleDip;
      this.waitTimer -= dt;
      if (this.waitTimer <= 0) {
        if (this.nibblesLeft > 0) {
          // A tease: the bobber dips and rings spread, but striking now
          // spooks whatever is down there.
          this.nibblesLeft -= 1;
          this.nibbleDip = randRange(0.45, 0.8);
          const speed = world.spot.biteSpeed * WEATHERS[world.weather].bite;
          this.waitTimer = randRange(0.9, 2.6) / speed;
          this.emit('nibble', { x: this.bobber.x });
        } else {
          // The real thing. Decide who it is now, so the fight is honest.
          const sp = world.rollCatch(lureId, this.zone, this.hotspotHit);
          const cm = world.rollSizeCm(sp, this.zone, this.hotspotHit);
          this.pendingFish = { sp, cm };
          this.state = 'bite';
          this.biteTimer = TUNING.biteWindowSeconds * reflex;
          this.bobber.dip = 1;
          this.emit('bite', { x: this.bobber.x, sp });
        }
      }
      return;
    }

    if (this.state === 'bite') {
      this.biteTimer -= dt;
      this.bobber.dip = 1;
      if (this.biteTimer <= 0) {
        // Too slow: it mouths the lure and drifts off, wiser.
        this.emit('biteMissed', { x: this.bobber.x });
        this.pendingFish = null;
        this.state = 'waiting';
        this.bobber.dip = 0;
        this.nibblesLeft = Math.floor(randRange(1, 3));
        this.waitTimer = randRange(2.2, 4.6) / world.spot.biteSpeed;
      }
    }
  }

  // The strike. Returns 'hooked', 'spooked' (struck at a nibble) or 'nothing'.
  strike() {
    if (this.state === 'bite' && this.pendingFish) {
      const fish = this.pendingFish;
      const x = this.bobber.x;
      this.pendingFish = null;
      this.bobber = null;
      this.state = 'idle';
      return { result: 'hooked', fish, x };
    }
    if (this.state === 'waiting') {
      // Yanked at a shadow: the water goes quiet for a while.
      this.nibblesLeft = Math.floor(randRange(1, 4));
      this.waitTimer = randRange(3.2, 6);
      this.nibbleDip = 0;
      return { result: 'spooked', x: this.bobber.x };
    }
    return { result: 'nothing' };
  }

  // Reel the empty lure back in (right-click / R while waiting).
  retrieve() {
    if (this.state === 'waiting' || this.state === 'bite') {
      this.emit('retrieve', { x: this.bobber?.x ?? 0 });
      this.cancelToIdle();
      return true;
    }
    return false;
  }
}
