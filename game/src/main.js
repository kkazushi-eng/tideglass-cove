// Tideglass Cove — the conductor. Owns the game state, runs the frame loop,
// routes input to the cast/fight/panels, and turns module events into sound,
// splashes and messages. The modules do the work; this file keeps time.

import { W, H, WATER_Y, clamp, seedRandom, rand } from './config.js';
import { World, SPOTS, WEATHERS } from './world.js';
import { Economy, randomBaitTip } from './economy.js';
import { Cast } from './cast.js';
import { Fight } from './fight.js';
import { Particles } from './particles.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { Hud } from './hud.js';
import { drawScene, drawCastPreview } from './render-scene.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
seedRandom(shotName ? Number(params.get('seed') || 7) : (Date.now() % 2147483647));

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.world = new World();
    this.economy = new Economy();
    this.cast = new Cast();
    this.particles = new Particles();
    this.sound = new SoundBank();
    this.hud = new Hud();
    this.input = new Input(canvas);
    this.fight = null;
    this.mode = 'title';        // title | play | shop | log | help | caught | daysummary
    this.paused = false;
    this.t = 0;
    this.message = '';
    this.messageT = 0;
    this.catchCard = null;
    this.catchCardT = 0;
    this.daySummary = null;
    this.rodTip = null;
    this.rodAim = this.cast.aimAngle;
    this.rodBend = 0;
    this.birdSoundTimer = 8;
    this.creakTimer = 0;
    this.shotMode = !!shotName;
    this.shotDayProgress = null;

    const savedDay = this.shotMode ? null : this.economy.load();
    this.hasSave = savedDay !== null;
    if (savedDay) this.world.day = savedDay;
    this.economy.rollBounties(this.world.day);
    if (this.economy.deepUnlocked) this.world.spotIndex = 1;

    this.input.onFirstGesture = () => { if (!this.shotMode) this.sound.unlock(); };

    if (this.shotMode) stageShot(this, shotName);
  }

  say(message, seconds = 2.6) {
    this.message = message;
    this.messageT = seconds;
  }

  // --- frame loop ------------------------------------------------------------
  frame(now) {
    if (!this.lastNow) this.lastNow = now;
    const dt = clamp((now - this.lastNow) / 1000, 0, 1 / 20);
    this.lastNow = now;
    if (!this.paused) this.update(dt);
    this.draw();
    requestAnimationFrame((n) => this.frame(n));
  }

  update(dt) {
    this.t += dt;
    if (this.messageT > 0 && !this.shotMode) this.messageT -= dt;

    if (this.shotMode) {
      // Staged scenes: the water lives, the moment holds.
      this.world.update(dt * 0.4, this.t, this.cast.bobber);
      this.world.dayProgress = this.shotDayProgress;
      this.particles.update(dt, this.t);
      return;
    }

    this.handlePresses();

    const bobber = this.cast.bobber
      ? { ...this.cast.bobber, state: this.cast.state }
      : null;
    const clockBefore = this.world.dayProgress;
    this.world.update(dt, this.t, bobber);
    if (this.mode === 'title') this.world.dayProgress = clockBefore; // dawn waits for you

    if (this.mode === 'play' || this.mode === 'caught') {
      // Aim follows the mouse while idle; arrow keys fine-tune.
      if (this.cast.state === 'idle' && !this.fight) {
        this.cast.setAimFromMouse(this.input.mouse.x, this.input.mouse.y);
      }
      if (this.input.keys.has('arrowup')) this.cast.nudgeAim(-dt * 0.9);
      if (this.input.keys.has('arrowdown')) this.cast.nudgeAim(dt * 0.9);

      this.cast.update(dt, this.world, this.economy.lure.id, this.economy.boots.reflex);
      this.handleCastEvents();

      if (this.fight) {
        this.fight.update(dt, this.input.actionHeld);
        this.handleFightEvents();
        if (this.input.actionHeld) this.sound.reelClick(this.fight.tension);
        this.creakTimer -= dt;
        if (this.fight.tension > 0.72 && this.creakTimer <= 0) {
          this.creakTimer = 0.34;
          this.sound.lineCreak(this.fight.tension);
        }
        if (this.fight.thrash > 0.75 && rand() < dt * 6) {
          this.particles.splash(this.fight.x, 0.55);
        }
      }
    }

    if (this.mode === 'caught') {
      this.catchCardT += dt;
      if (this.catchCardT > 4.2) this.dismissCatchCard();
    }

    // Ambient birdsong on fine days.
    this.birdSoundTimer -= dt;
    if (this.birdSoundTimer <= 0) {
      this.birdSoundTimer = 6 + rand() * 14;
      if (this.world.band !== 'night' && this.world.weather !== 'rain') this.sound.bird();
    }

    // Night falls: finish the current fight, then reckon the day.
    if (this.world.dayProgress >= 1 && this.mode === 'play' && !this.fight
      && this.cast.state === 'idle') {
      this.endDay();
    }

    this.particles.update(dt, this.t);
  }

  draw() {
    const ctx = this.ctx;
    const shake = this.particles.shakeOffset();
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    ctx.translate(shake.x, shake.y);
    drawScene(ctx, this);
    drawCastPreview(ctx, this);
    ctx.restore();
    this.hud.draw(ctx, this);
  }

  // --- input routing -----------------------------------------------------------
  handlePresses() {
    for (const ev of this.input.drainPresses()) {
      if (ev.type === 'key') this.handleKey(ev.key);
      else if (ev.type === 'press') this.handlePress(ev);
      else if (ev.type === 'release') this.handleRelease();
      else if (ev.type === 'rightPress') {
        if (this.mode === 'play' && !this.fight) this.cast.retrieve();
      }
    }
  }

  handlePress(ev) {
    if (this.mode === 'title') { this.mode = 'play'; this.say(randomBaitTip(), 4); return; }
    if (this.mode === 'daysummary') { this.startNextDay(); return; }
    if (this.mode === 'caught') {
      if (this.catchCardT > 0.45) this.dismissCatchCard();
      return;
    }
    // Panels and chips get first claim on a click.
    if (!ev.viaKey) {
      const action = this.hud.hitTest(ev.x, ev.y);
      if (action) { this.handleAction(action); return; }
    }
    if (this.mode !== 'play' || this.paused) return;
    if (this.fight) return;                    // holding is the fight input
    if (this.cast.state === 'idle') {
      this.cast.startCharge();
    } else if (this.cast.state === 'waiting' || this.cast.state === 'bite') {
      this.strike();
    }
  }

  handleRelease() {
    if (this.mode === 'play' && this.cast.state === 'charging') {
      this.cast.release(this.economy.rod, WEATHERS[this.world.weather].wind);
    }
  }

  handleKey(key) {
    if (this.mode === 'title') {
      if (key === 'enter' || key === ' ') { this.mode = 'play'; this.say(randomBaitTip(), 4); }
      return;
    }
    if (this.mode === 'daysummary') {
      if (key === 'enter' || key === ' ') this.startNextDay();
      return;
    }
    switch (key) {
      case 'm': {
        const muted = this.sound.toggleMute();
        this.say(muted ? '🔇 Sound off' : '🔊 Sound on', 1.6);
        break;
      }
      case 'p':
        if (this.mode === 'play') this.paused = !this.paused;
        break;
      case 'b':
        if (this.mode === 'play' || this.mode === 'caught') this.openPanel('shop');
        else if (this.mode === 'shop') this.mode = 'play';
        break;
      case 'l':
        if (this.mode === 'play' || this.mode === 'caught') this.openPanel('log');
        else if (this.mode === 'log') this.mode = 'play';
        break;
      case 'h':
        if (this.mode === 'play') this.mode = 'help';
        else if (this.mode === 'help') this.mode = 'play';
        break;
      case 'escape':
        if (['shop', 'log', 'help'].includes(this.mode)) this.mode = 'play';
        break;
      case 's':
        if (this.mode === 'play' || this.mode === 'shop') this.sellCreel();
        break;
      case 'r':
        if (this.mode === 'play' && !this.fight) this.cast.retrieve();
        break;
      case 'q':
        if (this.mode === 'play') this.cycleLure(-1);
        break;
      case 'e':
        if (this.mode === 'play') this.cycleLure(1);
        break;
      case '1': case '2': case '3':
        if (this.mode === 'play') this.switchSpot(Number(key) - 1);
        break;
      default:
        break;
    }
  }

  openPanel(name) {
    if (this.fight) { this.say('Land this fish first!', 1.8); return; }
    if (this.mode === 'caught') this.dismissCatchCard();
    this.mode = name;
  }

  handleAction(action) {
    if (action === 'start') { this.mode = 'play'; this.say(randomBaitTip(), 4); return; }
    if (action === 'nextDay') { this.startNextDay(); return; }
    if (action === 'closePanel') { this.mode = 'play'; return; }
    if (action === 'shop' || action === 'log' || action === 'help') {
      if (this.mode === action) this.mode = 'play';
      else this.openPanel(action);
      return;
    }
    if (action === 'sell') { this.sellCreel(); return; }
    if (action === 'lurePrev') { this.cycleLure(-1); return; }
    if (action === 'lureNext') { this.cycleLure(1); return; }
    if (action.startsWith('spot:')) { this.switchSpot(Number(action.slice(5))); return; }
    if (action.startsWith('buy:')) {
      const item = this.economy.shopItems()[Number(action.slice(4))];
      if (item && this.economy.buy(item)) {
        this.sound.buy();
        this.say(`Bought ${item.title}!`, 2.2);
        this.economy.save(this.world.day);
      } else {
        this.sound.denied();
      }
    }
  }

  switchSpot(index) {
    if (this.fight || this.cast.busy) { this.say('Reel in before moving spots.', 1.8); return; }
    const spot = SPOTS[index];
    if (spot.id === 'deep' && !this.economy.deepUnlocked) {
      this.say('🔒 The Moonlit Deep needs the rowboat (shop, 350c).', 2.6);
      this.sound.denied();
      return;
    }
    if (index === this.world.spotIndex) return;
    this.world.spotIndex = index;
    this.world.seedAmbient();
    this.world.hotspots = [];
    this.say(`${spot.name} — ${spot.tagline}`, 3.2);
    this.sound.plop();
  }

  cycleLure(dir) {
    const lure = this.economy.cycleLure(dir);
    this.say(`${lure.icon} ${lure.name} — ${lure.desc}`, 2.6);
    this.sound.nibble();
  }

  sellCreel() {
    const { sum, count } = this.economy.sellCreel();
    if (count === 0) { this.say('The creel is empty.', 1.6); return; }
    this.sound.coin();
    this.say(`Sold ${count} fish for ${sum}c 🪙`, 2.6);
    this.checkQuota();
    this.economy.save(this.world.day);
  }

  checkQuota() {
    if (!this.economy.quotaMetToday && this.economy.dayEarned >= this.world.quota) {
      this.economy.quotaMetToday = true;
      this.sound.quotaFanfare();
      this.say('🎉 Day goal met! Everything else is gravy.', 3.6);
      this.particles.sparkle(W / 2, 150, 26);
    }
  }

  strike() {
    const result = this.cast.strike();
    if (result.result === 'hooked') {
      this.sound.hookSet();
      this.particles.splash(result.x, 1.15);
      this.particles.addShake(2.4);
      this.fight = new Fight(result.fish, result.x, this.world.spot, {
        rod: this.economy.rod, line: this.economy.line,
      });
      const sp = result.fish.sp;
      if (sp.rarity >= 5) this.say(`✦ Something rare is on! ${sp.name}?`, 2.4);
    } else if (result.result === 'spooked') {
      this.sound.miss();
      this.particles.splash(result.x, 0.6);
      this.say('Too eager — that was only a nibble. It spooked.', 2.4);
    }
  }

  // --- module events → feedback -------------------------------------------------
  handleCastEvents() {
    for (const ev of this.cast.drainEvents()) {
      if (ev.type === 'cast') {
        this.sound.castWhoosh(ev.power);
      } else if (ev.type === 'landed') {
        this.sound.plop(ev.hotspot);
        this.particles.splash(ev.x, ev.hotspot ? 1.2 : 0.8);
        if (ev.hotspot) {
          this.say('🎯 Right in the feeding ring!', 2.2);
          this.particles.sparkle(ev.x, WATER_Y - 16, 12);
        } else if (ev.zone === 'deep') {
          this.say('Out past the drop-off. Big water…', 2);
        } else if (ev.zone === 'reeds') {
          this.say('Tight to the weeds. Quick bites here.', 2);
        }
      } else if (ev.type === 'nibble') {
        this.sound.nibble();
        this.particles.ring(ev.x, 0.55);
      } else if (ev.type === 'bite') {
        this.sound.bite();
        this.particles.splash(ev.x, 1.05);
        this.particles.addShake(1.6);
      } else if (ev.type === 'biteMissed') {
        this.sound.miss();
        this.say('It mouthed the lure and drifted off…', 2.2);
      } else if (ev.type === 'retrieve') {
        this.sound.plop();
        this.particles.splash(ev.x, 0.5);
      }
    }
  }

  handleFightEvents() {
    if (!this.fight) return;
    for (const ev of this.fight.drainEvents()) {
      if (ev.type === 'surgeWarn') {
        this.sound.lineCreak(0.85);
      } else if (ev.type === 'surge') {
        this.particles.splash(ev.x, 0.9);
        this.particles.bubbleBurst(ev.x, this.fight.y, 8);
      } else if (ev.type === 'jump') {
        this.sound.splash(1.1);
        this.particles.splash(ev.x, 1.35);
        this.particles.addShake(2);
      } else if (ev.type === 'splashdown') {
        this.sound.splash(ev.size);
        this.particles.splash(ev.x, ev.size);
        this.particles.addShake(2.6);
      } else if (ev.type === 'landed') {
        this.landFish();
      } else if (ev.type === 'snapped') {
        this.sound.snap();
        this.particles.splash(ev.x, 1);
        this.particles.addShake(3.4);
        this.say(`💥 The line snapped! The ${this.fight.sp.name} keeps the lure.`, 3);
        this.fight = null;
      } else if (ev.type === 'escaped') {
        this.sound.escape();
        this.particles.splash(ev.x, 0.9);
        this.say(`It shook free — too much slack. The ${this.fight.sp.name} is gone.`, 3);
        this.fight = null;
      }
    }
  }

  landFish() {
    const fight = this.fight;
    const sp = fight.sp;
    const result = this.economy.recordCatch(sp, fight.cm, this.world.day);
    this.fight = null;
    this.sound.catchJingle(sp.rarity);
    this.sound.splash(1.2);
    this.particles.splash(372, 1.5);
    this.particles.sparkle(430, WATER_Y - 90, sp.rarity >= 5 ? 30 : 16);
    this.particles.addShake(2.2);
    this.particles.floatText(452, WATER_Y - 150,
      `+${result.entry.value}c`, '#ffd94d', 32);
    this.catchCard = { sp, ...result };
    this.catchCardT = 0;
    this.mode = 'caught';
    if (this.economy.creelFull) {
      this.say('🧺 Creel full! Sell fish [S] or buy a bigger creel.', 3.2);
    }
    for (const b of result.completedBounties) {
      this.say(`📌 Bounty complete: ${this.economy.speciesName(b.spId)} +${b.reward}c!`, 3.4);
      this.sound.coin();
    }
    this.checkQuota();
    this.economy.save(this.world.day);
  }

  dismissCatchCard() {
    this.catchCard = null;
    if (this.mode === 'caught') this.mode = 'play';
  }

  endDay() {
    const sold = this.economy.sellCreel();
    const best = this.economy.bestOfDay();
    this.daySummary = {
      caught: this.economy.dayLog.length,
      bestName: best ? this.economy.speciesName(best.spId) : null,
      bestValue: best ? best.value : 0,
      sold: sold.sum,
      earned: this.economy.dayEarned,
      quota: this.world.quota,
      nextQuota: this.world.quota + 140,
    };
    this.cast.cancelToIdle();
    this.mode = 'daysummary';
    this.economy.save(this.world.day);
  }

  startNextDay() {
    this.world.nextDay();
    this.economy.newDay(this.world.day);
    this.daySummary = null;
    this.mode = 'play';
    this.say(`🌅 Day ${this.world.day} — goal ${this.world.quota}c. ${randomBaitTip()}`, 4.2);
    this.economy.save(this.world.day);
  }
}

// Fit the 1280×720 stage into the window while keeping its shape.
function fitCanvas(canvas) {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}

const canvas = document.getElementById('game');
fitCanvas(canvas);
window.addEventListener('resize', () => fitCanvas(canvas));
const game = new Game(canvas);
requestAnimationFrame((n) => game.frame(n));
