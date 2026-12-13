// The fight: a hooked fish with a personality, a line with a breaking point,
// and the reading game between them. Hold to reel and gain line; ease off
// when it surges or the line parts; go slack too long and it shakes free.

import { W, WATER_Y, TUNING, clamp, lerp, rand, randRange } from './config.js';

export class Fight {
  // fish: {sp, cm}; startX: where the bobber was; gear: {rod, line}
  constructor(fish, startX, spot, gear) {
    this.sp = fish.sp;
    this.cm = fish.cm;
    this.spot = spot;
    this.gear = gear;
    const f = fish.sp.fight;
    // Bigger individuals of a species fight above their weight class.
    const sizeFrac = clamp((fish.cm - fish.sp.sizeCm[0]) / (fish.sp.sizeCm[1] - fish.sp.sizeCm[0]), 0, 1);
    this.powerScale = 0.72 + sizeFrac * 0.62;
    this.staminaMax = f.stamina * (0.8 + sizeFrac * 0.7);
    this.stamina = this.staminaMax;

    this.x = startX;
    this.y = WATER_Y + 60 + f.dive * 90;
    this.vx = 0;
    this.vy = 0;
    this.dir = 1;
    this.lineOut = clamp((startX - 330) / 780, 0.24, 1);  // 0 = at the pier, 1 = far
    this.tension = 0.34;          // 0 slack … 1 snapping
    this.snapTimer = 0;
    this.slackTimer = 0;
    this.state = 'fighting';      // fighting | landed | snapped | escaped
    this.time = 0;
    this.surge = 0;               // >0 while bolting (telegraphed first)
    this.surgeWarn = 0;           // telegraph countdown before a surge
    this.surgeDir = 1;
    this.surgeCooldown = randRange(1.6, 3.2);
    this.jump = null;             // {t, dur, fromX, height} while airborne
    this.jumpCooldown = randRange(2.5, 5);
    this.thrash = 0;              // visual violence near the surface
    this.events = [];
    this.reeling = false;
  }

  get staminaFrac() { return clamp(this.stamina / this.staminaMax, 0, 1); }
  get fishLenPx() { return clamp(this.cm * 1.35, 40, 215); }
  get airborne() { return !!this.jump; }

  emit(type, data = {}) { this.events.push({ type, ...data }); }
  drainEvents() { const o = this.events; this.events = []; return o; }

  // The safe band the player aims to keep the needle inside.
  get sweetZone() { return { lo: 0.3, hi: 0.78 }; }

  update(dt, reeling) {
    if (this.state !== 'fighting') return;
    this.time += dt;
    this.reeling = reeling;
    const f = this.sp.fight;
    const tired = 1 - this.staminaFrac;               // 0 fresh → 1 spent
    const strength = f.strength * this.powerScale * (1 - tired * 0.55);

    // --- surge cycle: warn (fish turns, line sings), then bolt -------------
    this.surgeCooldown -= dt;
    if (this.surgeWarn > 0) {
      this.surgeWarn -= dt;
      if (this.surgeWarn <= 0) {
        this.surge = randRange(0.7, 1.25);
        this.emit('surge', { x: this.x, dir: this.surgeDir });
      }
    } else if (this.surge > 0) {
      this.surge -= dt;
    } else if (this.surgeCooldown <= 0 && !this.jump) {
      this.surgeCooldown = randRange(2.2, 4.6) / (0.4 + f.surge);
      if (rand() < 0.35 + f.surge * 0.55) {
        this.surgeWarn = 0.55;                        // the readable tell
        this.surgeDir = this.x > W - 260 ? -1 : rand() < 0.72 ? 1 : -1;
        this.emit('surgeWarn', { x: this.x, dir: this.surgeDir });
      }
    }
    const surging = this.surge > 0;

    // --- jumping species break the surface ---------------------------------
    this.jumpCooldown -= dt;
    if (!this.jump && this.jumpCooldown <= 0 && f.jump > 0.3 && this.y < WATER_Y + 130) {
      if (rand() < f.jump * 0.75) {
        this.jump = { t: 0, dur: randRange(0.75, 1.0), fromX: this.x, height: randRange(90, 165) };
        this.emit('jump', { x: this.x });
      }
      this.jumpCooldown = randRange(3, 6.5) / f.jump;
    }

    // --- horizontal struggle ------------------------------------------------
    const pull = strength * (surging ? 165 : 52);
    const reelPull = reeling ? 134 * this.gear.line.reel : 0;
    // The fish drags line out; reeling wins it back — unless it's surging,
    // when winding mostly just loads the line toward breaking.
    const lineRate = (pull * (surging ? 1 : 0.42) - reelPull * (surging ? 0.24 : 1)) / 620;
    this.lineOut = clamp(this.lineOut + lineRate * dt, 0, 1.06);

    const targetX = 372 + this.lineOut * 800;
    const swimVx = (surging ? this.surgeDir * 190 * strength : Math.sin(this.time * 1.7) * 34);
    this.vx = lerp(this.vx, (targetX - this.x) * 2.4 + swimVx * 0.35, clamp(dt * 3.2, 0, 1));
    this.x = clamp(this.x + this.vx * dt, 352, W - 34);
    if (Math.abs(this.vx) > 14) this.dir = this.vx > 0 ? 1 : -1;
    else if (surging) this.dir = this.surgeDir;

    // --- depth: divers sound, jumpers rise, tired fish come up --------------
    const floorY = this.spot.floorY - 34;
    let targetY = WATER_Y + 44 + f.dive * (floorY - WATER_Y - 70) * (1 - tired * 0.5);
    if (reeling && !surging) targetY -= 26;           // winding lifts it
    if (surging && f.dive > 0.6) targetY = floorY;    // tanks bulldoze the bottom
    this.vy = lerp(this.vy, (targetY - this.y) * 1.9, clamp(dt * 2.6, 0, 1));
    this.y = clamp(this.y + this.vy * dt, WATER_Y + 26, floorY);

    if (this.jump) {
      this.jump.t += dt;
      const jt = this.jump.t / this.jump.dur;
      if (jt >= 1) {
        this.jump = null;
        this.y = WATER_Y + 40;
        this.emit('splashdown', { x: this.x, size: 0.8 + this.cm / 90 });
        // A jump shakes the hook: slack line during it is dangerous.
        if (this.tension < 0.22) this.slackTimer += 0.9;
      }
    }

    // --- tension: the heart of the reading game ------------------------------
    let tensionTarget;
    if (reeling && surging) tensionTarget = 0.72 + strength * 0.34;
    else if (reeling) tensionTarget = 0.44 + strength * 0.24;
    else if (surging) tensionTarget = 0.5 + strength * 0.18;
    else tensionTarget = 0.16 + strength * 0.1;
    // Better rods absorb load; better line raises the breaking point.
    tensionTarget /= this.gear.rod.tensionCap;
    const rise = tensionTarget > this.tension ? 2.6 : 1.7;
    this.tension = clamp(this.tension + (tensionTarget - this.tension) * clamp(dt * rise, 0, 1), 0, 1.15);

    const snapAt = this.gear.line.snap;
    if (this.tension >= snapAt) {
      this.snapTimer += dt;
      if (this.snapTimer > TUNING.snapGraceSeconds) {
        this.state = 'snapped';
        this.emit('snapped', { x: this.x, y: this.y });
        return;
      }
    } else {
      this.snapTimer = Math.max(0, this.snapTimer - dt * 2);
    }

    if (this.tension < 0.14 && !this.jump) {
      this.slackTimer += dt;
      if (this.slackTimer > TUNING.slackEscapeSeconds) {
        this.state = 'escaped';
        this.emit('escaped', { x: this.x, y: this.y });
        return;
      }
    } else {
      this.slackTimer = Math.max(0, this.slackTimer - dt * 1.6);
    }

    // --- stamina: honest pressure in the sweet zone tires it -----------------
    const inSweet = this.tension >= this.sweetZone.lo && this.tension <= this.sweetZone.hi;
    if (reeling && inSweet) this.stamina -= dt * (surging ? 0.4 : 1.3);
    else if (surging) this.stamina -= dt * 0.55;      // bolting costs it too
    else if (reeling) this.stamina -= dt * 0.4;
    this.stamina = Math.max(0, this.stamina);

    // A spent fish can be led in; a fresh one must be brought close first.
    if (this.lineOut <= 0.055 && (this.staminaFrac < 0.45 || this.cm < 26)) {
      this.state = 'landed';
      this.emit('landed', { x: this.x, y: this.y });
    } else if (this.stamina <= 0 && this.lineOut <= 0.3) {
      // Fully spent: it rolls and comes quietly the last stretch.
      this.lineOut = Math.max(0.04, this.lineOut - dt * 0.12);
    }

    this.thrash = clamp(
      (this.y < WATER_Y + 80 ? 0.5 : 0.12) + (surging ? 0.5 : 0) + (this.jump ? 0.7 : 0),
      0, 1.2,
    );
  }

  // Where to draw the fish right now (jump arc overrides the swim position).
  drawPos() {
    if (this.jump) {
      const jt = clamp(this.jump.t / this.jump.dur, 0, 1);
      const arc = Math.sin(jt * Math.PI);
      return {
        x: this.x,
        y: WATER_Y + 6 - arc * this.jump.height,
        tilt: (jt - 0.5) * 1.15 * this.dir,
        airborne: true,
      };
    }
    const tilt = clamp(this.vy * 0.0016, -0.4, 0.4) * this.dir
      + Math.sin(this.time * 6) * 0.05 * this.thrash;
    return { x: this.x, y: this.y, tilt, airborne: false };
  }

  // Mouth position — where the line ties on.
  mouthPos() {
    const p = this.drawPos();
    return { x: p.x + this.dir * this.fishLenPx * 0.46, y: p.y - 2 };
  }
}
