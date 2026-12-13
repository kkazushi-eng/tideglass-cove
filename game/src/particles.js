// Splashes, bubbles, sparkles, floating words and surface rings — the small
// moving punctuation that makes the water feel alive and a catch feel heavy.

import { WATER_Y, clamp, rand, randRange, rgba, TAU } from './config.js';

export class Particles {
  constructor() {
    this.drops = [];      // gravity droplets (splash, spray)
    this.bubbles = [];    // rising underwater bubbles
    this.rings = [];      // expanding surface ripples
    this.sparkles = [];   // glints on water / celebration motes
    this.texts = [];      // floating labels (+42c, NEW RECORD…)
    this.shake = 0;       // screen-shake energy, decays fast
  }

  splash(x, power = 1, color = [235, 248, 252]) {
    const n = Math.round(14 * power);
    for (let i = 0; i < n; i++) {
      const a = randRange(-Math.PI * 0.85, -Math.PI * 0.15);
      const sp = randRange(60, 240) * Math.sqrt(power);
      this.drops.push({
        x: x + randRange(-6, 6), y: WATER_Y - 2,
        vx: Math.cos(a) * sp * 0.55, vy: Math.sin(a) * sp,
        r: randRange(1.2, 3.2), life: 0, maxLife: randRange(0.4, 0.85), color,
      });
    }
    this.ring(x, power);
  }

  ring(x, power = 1, color = [220, 242, 248]) {
    this.rings.push({ x, r: 4, vr: 46 * power + 22, alpha: 0.75, color, width: 2 });
    this.rings.push({ x, r: 1, vr: 30 * power + 14, alpha: 0.5, color, width: 1.4 });
  }

  bubbleBurst(x, y, n = 8) {
    for (let i = 0; i < n; i++) {
      this.bubbles.push({
        x: x + randRange(-14, 14), y: y + randRange(-8, 8),
        r: randRange(1.4, 4.2), vy: randRange(-46, -22), wob: rand() * TAU,
        life: 0,
      });
    }
  }

  sparkle(x, y, n = 10, color = [255, 226, 140]) {
    for (let i = 0; i < n; i++) {
      this.sparkles.push({
        x: x + randRange(-34, 34), y: y + randRange(-26, 26),
        r: randRange(1.4, 3.4), life: 0, maxLife: randRange(0.5, 1.1),
        vy: randRange(-26, -8), color, phase: rand() * TAU,
      });
    }
  }

  floatText(x, y, text, color = '#ffe9a8', size = 26) {
    this.texts.push({ x, y, text, color, size, life: 0, maxLife: 1.9 });
  }

  addShake(amount) {
    this.shake = clamp(this.shake + amount, 0, 14);
  }

  update(dt, t) {
    for (const d of this.drops) {
      d.life += dt;
      d.vy += 760 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.y > WATER_Y + 3) d.life = d.maxLife;
    }
    this.drops = this.drops.filter((d) => d.life < d.maxLife);

    for (const b of this.bubbles) {
      b.life += dt;
      b.y += b.vy * dt;
      b.x += Math.sin(t * 5 + b.wob) * 9 * dt;
    }
    this.bubbles = this.bubbles.filter((b) => b.y > WATER_Y + 8 && b.life < 4);

    for (const r of this.rings) {
      r.r += r.vr * dt;
      r.alpha -= dt * 0.55;
    }
    this.rings = this.rings.filter((r) => r.alpha > 0.02);

    for (const s of this.sparkles) {
      s.life += dt;
      s.y += s.vy * dt;
    }
    this.sparkles = this.sparkles.filter((s) => s.life < s.maxLife);

    for (const tx of this.texts) {
      tx.life += dt;
      tx.y -= 34 * dt;
    }
    this.texts = this.texts.filter((tx) => tx.life < tx.maxLife);

    this.shake = Math.max(0, this.shake - dt * 26);
  }

  // Offset for the whole scene while a big fish thrashes.
  shakeOffset() {
    if (this.shake <= 0.05) return { x: 0, y: 0 };
    return {
      x: randRange(-this.shake, this.shake) * 0.6,
      y: randRange(-this.shake, this.shake) * 0.45,
    };
  }

  drawUnderwater(ctx) {
    for (const b of this.bubbles) {
      ctx.strokeStyle = 'rgba(210,240,250,0.65)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.3, 0, TAU);
      ctx.fill();
    }
  }

  drawSurface(ctx, t) {
    // Ripple rings sit flattened on the surface plane.
    for (const r of this.rings) {
      ctx.strokeStyle = rgba(r.color, clamp(r.alpha, 0, 1));
      ctx.lineWidth = r.width;
      ctx.beginPath();
      ctx.ellipse(r.x, WATER_Y + 3, r.r, r.r * 0.22, 0, 0, TAU);
      ctx.stroke();
    }
    for (const d of this.drops) {
      const a = 1 - d.life / d.maxLife;
      ctx.fillStyle = rgba(d.color, a * 0.95);
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, TAU);
      ctx.fill();
    }
    for (const s of this.sparkles) {
      const a = Math.sin(Math.PI * clamp(s.life / s.maxLife, 0, 1));
      const tw = 0.6 + 0.4 * Math.sin(t * 14 + s.phase);
      ctx.fillStyle = rgba(s.color, a * tw);
      const r = s.r * (0.7 + tw * 0.6);
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - r * 2);
      ctx.lineTo(s.x + r * 0.6, s.y);
      ctx.lineTo(s.x, s.y + r * 2);
      ctx.lineTo(s.x - r * 0.6, s.y);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawTexts(ctx) {
    ctx.save();
    ctx.textAlign = 'center';
    for (const tx of this.texts) {
      const f = tx.life / tx.maxLife;
      const alpha = f < 0.12 ? f / 0.12 : 1 - clamp((f - 0.55) / 0.45, 0, 1);
      const pop = 1 + 0.35 * Math.max(0, 1 - tx.life * 6);
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${Math.round(tx.size * pop)}px "Trebuchet MS", Verdana, sans-serif`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(8,26,38,0.85)';
      ctx.strokeText(tx.text, tx.x, tx.y);
      ctx.fillStyle = tx.color;
      ctx.fillText(tx.text, tx.x, tx.y);
    }
    ctx.restore();
  }
}
