// The interface layer: a slim top bar, spot and lure chips that stay out of
// the water, the power and tension meters, and the panels — title, help,
// shop, catch log, catch card and the day's reckoning.

import { W, H, WATER_Y, clamp, lerp, roundRect, rgba } from './config.js';
import { SPOTS, WEATHERS, clockLabel } from './world.js';
import { LURES, catchVerdict } from './economy.js';
import { drawFish, SPECIES_BY_ID, RARITY_NAMES, RARITY_COLORS } from './species.js';
import { drawLure } from './render-scene.js';

const FONT = '"Trebuchet MS", Verdana, sans-serif';
const PANEL = 'rgba(9,28,42,0.9)';
const PANEL_EDGE = 'rgba(140,200,220,0.4)';
const GOLD = '#ffd94d';
const CREAM = '#f2ead2';
const DIM = '#a8c4d2';

function panel(ctx, x, y, w, h, r = 16) {
  ctx.save();
  ctx.shadowColor = 'rgba(2,10,18,0.55)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 6;
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.restore();
  roundRect(ctx, x, y, w, h, r);
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = CREAM, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function chip(ctx, x, y, w, h, active, locked) {
  roundRect(ctx, x, y, w, h, 11);
  ctx.fillStyle = active ? 'rgba(24,84,104,0.94)' : 'rgba(9,28,42,0.82)';
  ctx.fill();
  ctx.strokeStyle = active ? GOLD : PANEL_EDGE;
  ctx.lineWidth = active ? 2.2 : 1.3;
  ctx.stroke();
  if (locked) {
    ctx.fillStyle = 'rgba(6,18,28,0.45)';
    roundRect(ctx, x, y, w, h, 11);
    ctx.fill();
  }
}

export class Hud {
  constructor() {
    this.buttons = [];    // {x,y,w,h,action} rebuilt every frame
  }

  addButton(x, y, w, h, action) {
    this.buttons.push({ x, y, w, h, action });
  }

  hitTest(mx, my) {
    for (let i = this.buttons.length - 1; i >= 0; i--) {
      const b = this.buttons[i];
      if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) return b.action;
    }
    return null;
  }

  draw(ctx, g) {
    this.buttons = [];
    if (g.mode !== 'title') this.drawTopBar(ctx, g);
    if (g.mode === 'play' || g.mode === 'caught') {
      this.drawSpotTabs(ctx, g);
      this.drawLureChip(ctx, g);
      this.drawPrompt(ctx, g);
    }
    if (g.cast.state === 'charging') this.drawPowerMeter(ctx, g);
    if (g.fight) this.drawTensionBar(ctx, g);
    if (g.message && g.messageT > 0) this.drawMessage(ctx, g);
    if (g.mode === 'title') this.drawTitle(ctx, g);
    if (g.mode === 'help') this.drawHelp(ctx, g);
    if (g.mode === 'shop') this.drawShop(ctx, g);
    if (g.mode === 'log') this.drawLog(ctx, g);
    if (g.mode === 'caught' && g.catchCard) this.drawCatchCard(ctx, g);
    if (g.mode === 'daysummary') this.drawDaySummary(ctx, g);
    if (g.paused && g.mode === 'play') this.drawPaused(ctx);
    g.particles.drawTexts(ctx);
  }

  drawTopBar(ctx, g) {
    const { world, economy } = g;
    const grad = ctx.createLinearGradient(0, 0, 0, 58);
    grad.addColorStop(0, 'rgba(6,20,32,0.88)');
    grad.addColorStop(1, 'rgba(6,20,32,0.55)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 58);
    ctx.fillStyle = 'rgba(140,200,220,0.28)';
    ctx.fillRect(0, 57, W, 1.4);

    text(ctx, '🎣 Tideglass Cove', 18, 29, 21, CREAM, 'left', 800);
    const weather = WEATHERS[world.weather];
    text(ctx, `Day ${world.day} · ${world.palette.name} ${clockLabel(world.dayProgress)} · ${weather.icon} ${weather.name}`,
      252, 29, 17, DIM);

    // Day progress ribbon with dawn/noon/dusk ticks.
    const bx = 252;
    const bw = 300;
    roundRect(ctx, bx, 46, bw, 5, 2.5);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fill();
    const fill = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    fill.addColorStop(0, '#ffb37a');
    fill.addColorStop(0.5, '#ffe9a8');
    fill.addColorStop(0.85, '#ff9a7a');
    fill.addColorStop(1, '#8fb4e8');
    roundRect(ctx, bx, 46, Math.max(6, bw * world.dayProgress), 5, 2.5);
    ctx.fillStyle = fill;
    ctx.fill();

    // Quota: what the day must be worth.
    const quota = world.quota;
    const banked = economy.dayEarned;
    const pending = economy.creelValue;
    text(ctx, `Day goal ${banked + pending} / ${quota}c`, 592, 20, 16,
      banked >= quota ? '#8fe6a0' : CREAM);
    roundRect(ctx, 592, 34, 196, 11, 5.5);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fill();
    roundRect(ctx, 592, 34, 196 * clamp(banked / quota, 0, 1), 11, 5.5);
    ctx.fillStyle = '#7fd08a';
    ctx.fill();
    if (pending > 0) {
      const px = 592 + 196 * clamp(banked / quota, 0, 1);
      const pw = 196 * clamp(pending / quota, 0, 1 - banked / quota);
      if (pw > 3) {
        roundRect(ctx, px, 34, pw, 11, 5.5);
        ctx.fillStyle = 'rgba(255,217,77,0.75)';
        ctx.fill();
      }
    }

    // Coins and creel on the right.
    text(ctx, `🪙 ${economy.coins}c`, W - 330, 29, 20, GOLD, 'left', 800);
    const cap = economy.creelTier.capacity;
    const full = economy.creel.length >= cap;
    text(ctx, `🧺 ${economy.creel.length}/${cap} fish · ${pending}c`, W - 196, 29, 17,
      full ? '#ff9a7a' : CREAM);
    // Panel buttons (hidden while a panel is open — keys still work).
    if (['shop', 'log', 'help'].includes(g.mode)) return;
    const defs = [
      ['🛒 Shop [B]', 'shop'], ['📖 Log [L]', 'log'], ['? [H]', 'help'],
    ];
    let bxr = W - 18;
    for (let i = defs.length - 1; i >= 0; i--) {
      const w = i === 2 ? 52 : 104;
      bxr -= w;
      chip(ctx, bxr, 66, w, 34, g.mode === defs[i][1], false);
      text(ctx, defs[i][0], bxr + w / 2, 83, 15, CREAM, 'center');
      this.addButton(bxr, 66, w, 34, defs[i][1]);
      bxr -= 8;
    }
  }

  drawSpotTabs(ctx, g) {
    const { world, economy } = g;
    let x = 16;
    const y = H - 56;
    SPOTS.forEach((spot, i) => {
      const locked = spot.id === 'deep' && !economy.deepUnlocked;
      const w = 172;
      chip(ctx, x, y, w, 42, world.spotIndex === i, locked);
      text(ctx, `${spot.key}  ${spot.name}${locked ? ' 🔒' : ''}`, x + w / 2, y + 15, 15.5,
        locked ? DIM : CREAM, 'center', 800);
      text(ctx, locked ? 'Rowboat in shop · 350c' : spot.short, x + w / 2, y + 32, 11.5, DIM, 'center', 600);
      this.addButton(x, y, w, 42, `spot:${i}`);
      x += w + 9;
    });
  }

  drawLureChip(ctx, g) {
    const { economy } = g;
    const x = W - 252;
    const y = H - 56;
    chip(ctx, x, y, 236, 42, false, false);
    drawLure(ctx, x + 30, y + 21, economy.lure.id, g.t);
    text(ctx, economy.lure.name, x + 52, y + 15, 16, CREAM, 'left', 800);
    text(ctx, 'Q / E change lure', x + 52, y + 32, 11.5, DIM, 'left', 600);
    this.addButton(x, y, 118, 42, 'lurePrev');
    this.addButton(x + 118, y, 118, 42, 'lureNext');
  }

  drawPrompt(ctx, g) {
    // One contextual line of guidance, bottom-centre, out of the water's way.
    let msg = '';
    const cast = g.cast;
    if (g.fight) {
      msg = g.fight.surgeWarn > 0
        ? 'It’s about to bolt — ease off the reel!'
        : g.fight.surge > 0
          ? 'SURGING! Let it run, keep light pressure…'
          : 'Hold SPACE / mouse to reel · release to ease tension';
    } else if (cast.state === 'idle') {
      msg = 'Aim with mouse · HOLD to charge the cast · release to throw';
    } else if (cast.state === 'charging') {
      msg = 'Release at the power you want — land in a golden feeding ring!';
    } else if (cast.state === 'waiting') {
      msg = 'Watch the bobber… nibbles tease, the plunge is the bite. [R] reel in';
    } else if (cast.state === 'bite') {
      msg = 'STRIKE! Press SPACE or click NOW!';
    }
    if (!msg) return;
    const urgent = cast.state === 'bite' || (g.fight && g.fight.surgeWarn > 0);
    ctx.font = `800 19px ${FONT}`;
    const w = ctx.measureText(msg).width + 44;
    const x = (W - w) / 2;
    const y = H - 104;
    roundRect(ctx, x, y, w, 38, 19);
    ctx.fillStyle = urgent ? 'rgba(120,52,8,0.92)' : 'rgba(9,28,42,0.78)';
    ctx.fill();
    ctx.strokeStyle = urgent ? GOLD : PANEL_EDGE;
    ctx.lineWidth = urgent ? 2.4 : 1.3;
    ctx.stroke();
    text(ctx, msg, W / 2, y + 20, 19, urgent ? '#ffe9a8' : CREAM, 'center', 800);
  }

  drawPowerMeter(ctx, g) {
    const power = g.cast.power;
    const x = 356;
    const y = 300;
    const h = 168;
    panel(ctx, x - 14, y - 34, 58, h + 74, 14);
    text(ctx, 'POWER', x + 15, y - 18, 13, DIM, 'center', 800);
    roundRect(ctx, x, y, 30, h, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    const fillH = h * power;
    const grad = ctx.createLinearGradient(0, y + h, 0, y);
    grad.addColorStop(0, '#7fd08a');
    grad.addColorStop(0.62, '#ffd94d');
    grad.addColorStop(1, '#ff7a5c');
    roundRect(ctx, x, y + h - fillH, 30, Math.max(8, fillH), 8);
    ctx.fillStyle = grad;
    ctx.fill();
    // Sweet-spot band: full-but-not-wild casts land in the channel.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    const sweetY = y + h * (1 - 0.82);
    ctx.beginPath();
    ctx.moveTo(x - 5, sweetY);
    ctx.lineTo(x + 35, sweetY);
    ctx.stroke();
    text(ctx, `${Math.round(power * 100)}%`, x + 15, y + h + 20, 17, CREAM, 'center', 800);
  }

  drawTensionBar(ctx, g) {
    const fight = g.fight;
    const w = 560;
    const x = (W - w) / 2;
    const y = 76;
    panel(ctx, x - 18, y - 12, w + 36, 86, 16);
    const sp = fight.sp;
    text(ctx, `🎣 ${sp.name} · ${fight.cm} cm`, x, y + 12, 19, CREAM, 'left', 800);
    text(ctx, fight.staminaFrac > 0.66 ? 'Fresh and furious'
      : fight.staminaFrac > 0.33 ? 'Tiring…'
        : fight.staminaFrac > 0.08 ? 'Nearly spent — lead it in!'
          : 'Spent! Reel it home',
    x + w, y + 12, 15, DIM, 'right', 700);

    // Tension track with slack / sweet / danger zones.
    const ty = y + 32;
    const th = 20;
    roundRect(ctx, x, ty, w, th, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fill();
    const zone = (a, b, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x + w * a, ty + 2, w * (b - a), th - 4);
    };
    zone(0, 0.14, 'rgba(120,170,220,0.55)');                    // slack: escape risk
    zone(fight.sweetZone.lo, fight.sweetZone.hi, 'rgba(110,210,130,0.6)');
    zone(0.82, 1, 'rgba(240,90,70,0.75)');                      // snap risk
    text(ctx, 'SLACK', x + w * 0.07, ty + th / 2 + 1, 11, 'rgba(230,244,252,0.9)', 'center', 800);
    text(ctx, 'SWEET SPOT', x + w * 0.54, ty + th / 2 + 1, 11.5, 'rgba(10,40,22,0.85)', 'center', 800);
    text(ctx, 'SNAP!', x + w * 0.91, ty + th / 2 + 1, 11.5, 'rgba(255,240,230,0.95)', 'center', 800);
    // Needle.
    const nx = x + w * clamp(fight.tension, 0, 1);
    ctx.fillStyle = '#fff8e2';
    ctx.strokeStyle = 'rgba(40,26,4,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(nx, ty - 7);
    ctx.lineTo(nx - 8, ty - 18);
    ctx.lineTo(nx + 8, ty - 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(nx - 2, ty - 4, 4, th + 8);

    // Fish stamina + line-out readouts under the bar.
    const sy = ty + th + 13;
    text(ctx, 'Fish stamina', x, sy, 12.5, DIM, 'left', 700);
    roundRect(ctx, x + 104, sy - 6, 170, 11, 5.5);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    roundRect(ctx, x + 104, sy - 6, 170 * fight.staminaFrac, 11, 5.5);
    ctx.fillStyle = fight.staminaFrac > 0.4 ? '#ff9a6a' : '#ffd94d';
    ctx.fill();
    text(ctx, 'Line out', x + 310, sy, 12.5, DIM, 'left', 700);
    roundRect(ctx, x + 376, sy - 6, 130, 11, 5.5);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    roundRect(ctx, x + 376, sy - 6, 130 * clamp(fight.lineOut, 0, 1), 11, 5.5);
    ctx.fillStyle = '#6ec8e6';
    ctx.fill();
    if (fight.slackTimer > 0.7) {
      text(ctx, '⚠ Too slack — it’s shaking the hook!', W / 2, sy + 24, 16, '#9fd0ff', 'center', 800);
    } else if (fight.snapTimer > 0.05) {
      text(ctx, '⚠ LINE ABOUT TO SNAP — RELEASE!', W / 2, sy + 24, 16, '#ff9a7a', 'center', 800);
    }
  }

  drawMessage(ctx, g) {
    const a = clamp(g.messageT / 0.5, 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = `800 24px ${FONT}`;
    const w = ctx.measureText(g.message).width + 52;
    const x = (W - w) / 2;
    const y = 168;
    roundRect(ctx, x, y, w, 46, 23);
    ctx.fillStyle = 'rgba(9,28,42,0.88)';
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, g.message, W / 2, y + 24, 24, '#ffe9a8', 'center', 800);
    ctx.restore();
  }

  drawTitle(ctx, g) {
    // Title over the living cove: name up top, invitation below.
    const grad = ctx.createLinearGradient(0, 0, 0, 300);
    grad.addColorStop(0, 'rgba(6,20,36,0.55)');
    grad.addColorStop(1, 'rgba(6,20,36,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 300);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `900 92px ${FONT}`;
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(8,30,46,0.85)';
    ctx.strokeText('Tideglass Cove', W / 2, 118);
    const nameGrad = ctx.createLinearGradient(0, 60, 0, 140);
    nameGrad.addColorStop(0, '#fff3c8');
    nameGrad.addColorStop(0.55, '#ffd94d');
    nameGrad.addColorStop(1, '#f0a83e');
    ctx.fillStyle = nameGrad;
    ctx.fillText('Tideglass Cove', W / 2, 118);
    ctx.font = `italic 700 25px ${FONT}`;
    ctx.lineWidth = 6;
    ctx.strokeText('One pier, three waters, fourteen fish, and a day that must pay.', W / 2, 168);
    ctx.fillStyle = '#eaf4f8';
    ctx.fillText('One pier, three waters, fourteen fish, and a day that must pay.', W / 2, 168);
    ctx.restore();

    const x = W / 2 - 330;
    const y = 486;
    panel(ctx, x, y, 660, 196, 20);
    const lines = [
      ['🎯  Aim with the mouse, HOLD to charge, release to cast.', CREAM],
      ['👀  Nibbles tease — strike only when the bobber plunges!', CREAM],
      ['🎣  Reel in the sweet spot. Ease off when it surges, or snap.', CREAM],
      ['🪙  Sell the creel, upgrade gear, meet the day goal by night.', CREAM],
    ];
    lines.forEach(([line, color], i) => {
      text(ctx, line, W / 2, y + 38 + i * 34, 19.5, color, 'center', 700);
    });
    const pulse = 0.75 + Math.sin(g.t * 3.4) * 0.25;
    ctx.save();
    ctx.globalAlpha = pulse;
    text(ctx, g.hasSave ? '▶  Click or press ENTER to fish  (save loaded)' : '▶  Click or press ENTER to fish',
      W / 2, y + 176, 21, GOLD, 'center', 900);
    ctx.restore();
    this.addButton(0, 0, W, H, 'start');
  }

  drawHelp(ctx, g) {
    panel(ctx, W / 2 - 400, 92, 800, 536, 20);
    text(ctx, 'How to fish Tideglass Cove', W / 2, 132, 30, GOLD, 'center', 900);
    const rows = [
      ['Aim', 'Mouse height (or ↑ ↓) sets the cast angle.'],
      ['Cast', 'HOLD mouse / SPACE to charge power, release to throw.'],
      ['Landing', 'Weeds hold small fish, deep water giants. Golden rings = feeding fish.'],
      ['Bite', 'Nibbles dip the bobber — striking then spooks it. Strike on the plunge + “!”'],
      ['Fight', 'HOLD to reel, release to ease. Keep tension in the green sweet spot.'],
      ['Surge', 'A flashing arrow warns of a bolt. Reeling through it snaps the line.'],
      ['Slack', 'Dead-slack line lets the fish shake free. Keep gentle pressure.'],
      ['Spots', '1 Reed Shallows · 2 Pier Channel · 3 Moonlit Deep (rowboat in shop).'],
      ['Lures', 'Q / E cycles owned lures. Species favour different lures and hours.'],
      ['Day', 'Dawn to night. Sell fish, meet the goal, bounties pay bonus coins.'],
      ['Keys', 'B shop · L log · S sell creel · R reel in · M mute · P pause · H help'],
    ];
    rows.forEach(([k, v], i) => {
      const y = 178 + i * 38;
      text(ctx, k, W / 2 - 362, y, 18, GOLD, 'left', 800);
      text(ctx, v, W / 2 - 252, y, 17.5, CREAM, 'left', 600);
    });
    text(ctx, 'Click or press H / ESC to return to the water', W / 2, 600, 16, DIM, 'center', 700);
    this.addButton(0, 0, W, H, 'closePanel');
    void g;
  }

  drawShop(ctx, g) {
    const { economy } = g;
    panel(ctx, 150, 84, W - 300, 552, 20);
    text(ctx, '🛒  The Tackle Shop', 196, 126, 30, GOLD, 'left', 900);
    text(ctx, `🪙 ${economy.coins}c`, W - 196, 126, 24, GOLD, 'right', 800);
    text(ctx, `Creel: ${economy.creel.length} fish worth ${economy.creelValue}c`, 196, 158, 17, DIM);
    // Sell button.
    const sellW = 250;
    const sellX = W - 196 - sellW;
    chip(ctx, sellX, 140, sellW, 40, economy.creel.length > 0, economy.creel.length === 0);
    text(ctx, economy.creel.length
      ? `Sell all fish  +${economy.creelValue}c  [S]`
      : 'Creel is empty', sellX + sellW / 2, 161, 17, CREAM, 'center', 800);
    if (economy.creel.length) this.addButton(sellX, 140, sellW, 40, 'sell');

    const items = economy.shopItems();
    const colW = (W - 300 - 56) / 2;
    items.forEach((item, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 178 + col * (colW + 20);
      const y = 196 + row * 104;
      const affordable = item.price !== null && economy.coins >= item.price;
      roundRect(ctx, x, y, colW, 92, 14);
      ctx.fillStyle = item.price === null
        ? 'rgba(30,60,52,0.55)'
        : affordable ? 'rgba(20,54,72,0.85)' : 'rgba(16,34,48,0.7)';
      ctx.fill();
      ctx.strokeStyle = affordable ? 'rgba(255,217,77,0.65)' : PANEL_EDGE;
      ctx.lineWidth = affordable ? 2 : 1.3;
      ctx.stroke();
      text(ctx, item.icon, x + 34, y + 34, 30, CREAM, 'center');
      text(ctx, item.title, x + 66, y + 23, 19, CREAM, 'left', 800);
      text(ctx, item.ownedLabel, x + 66, y + 43, 13.5, DIM, 'left', 600);
      // Wrap the description to the card width.
      ctx.font = `600 14.5px ${FONT}`;
      const words = item.desc.split(' ');
      let line = '';
      let ly = y + 63;
      for (const word of words) {
        if (ctx.measureText(`${line} ${word}`).width > colW - 196 && line) {
          text(ctx, line, x + 66, ly, 14.5, '#cfe2ec', 'left', 600);
          line = word;
          ly += 17;
        } else line = line ? `${line} ${word}` : word;
      }
      if (line && ly < y + 92) text(ctx, line, x + 66, ly, 14.5, '#cfe2ec', 'left', 600);
      if (item.price !== null) {
        const pw = 104;
        chip(ctx, x + colW - pw - 12, y + 24, pw, 44, affordable, !affordable);
        text(ctx, `🪙 ${item.price}c`, x + colW - pw / 2 - 12, y + 47, 18,
          affordable ? GOLD : DIM, 'center', 800);
        if (affordable) this.addButton(x, y, colW, 92, `buy:${i}`);
      } else {
        text(ctx, '✓ Owned', x + colW - 64, y + 47, 17, '#8fe6a0', 'center', 800);
      }
    });
    text(ctx, 'B / ESC to head back out · gear changes the cast, the fight and the bite window',
      W / 2, 612, 15.5, DIM, 'center', 600);
  }

  drawLog(ctx, g) {
    const { world, economy } = g;
    panel(ctx, 190, 84, W - 380, 552, 20);
    text(ctx, `📖  Catch Log — Day ${world.day}`, 236, 126, 29, GOLD, 'left', 900);
    text(ctx, `Goal ${economy.dayEarned + economy.creelValue} / ${world.quota}c`,
      W - 236, 126, 19, CREAM, 'right', 800);

    // Bounties board across the top of the log.
    text(ctx, '📌 Bounties', 236, 162, 17, GOLD, 'left', 800);
    economy.bounties.forEach((b, i) => {
      const x = 236 + i * 272;
      const sp = SPECIES_BY_ID[b.spId];
      roundRect(ctx, x, 178, 258, 58, 12);
      ctx.fillStyle = b.done ? 'rgba(30,70,44,0.8)' : 'rgba(20,48,66,0.85)';
      ctx.fill();
      ctx.strokeStyle = b.done ? '#7fd08a' : PANEL_EDGE;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      drawFish(ctx, sp, x + 42, 207, 62, 1, g.t, { phase: i * 2 });
      text(ctx, `${sp.name} ×${b.need}`, x + 86, 196, 16, CREAM, 'left', 800);
      text(ctx, b.done ? `✓ Paid +${b.reward}c` : `${b.have}/${b.need} caught · +${b.reward}c`,
        x + 86, 219, 14.5, b.done ? '#8fe6a0' : DIM, 'left', 700);
    });

    // The day's table: every catch counted, priced, weighed.
    const cols = [236, 470, 600, 716, 826, 940];
    const heads = ['Species', 'Size', 'Weight', 'Value', 'Rarity', ''];
    heads.forEach((h, i) => text(ctx, h, cols[i], 268, 15, DIM, 'left', 800));
    ctx.fillStyle = 'rgba(140,200,220,0.35)';
    ctx.fillRect(236, 282, W - 472, 1.6);
    const rows = economy.dayLog.slice(-9);
    if (!rows.length) {
      text(ctx, 'Nothing yet today. The cove is waiting…', W / 2, 340, 19, DIM, 'center', 600);
    }
    rows.forEach((entry, i) => {
      const y = 306 + i * 33;
      const sp = SPECIES_BY_ID[entry.spId];
      if (i % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.045)';
        ctx.fillRect(228, y - 15, W - 456, 30);
      }
      drawFish(ctx, sp, cols[0] + 30, y, 54, 1, g.t, { phase: i * 1.7 });
      text(ctx, sp.name, cols[0] + 66, y, 17, CREAM, 'left', 700);
      text(ctx, `${entry.cm} cm`, cols[1], y, 16.5, CREAM);
      text(ctx, `${entry.kg} kg`, cols[2], y, 16.5, CREAM);
      text(ctx, `${entry.value}c`, cols[3], y, 16.5, GOLD, 'left', 800);
      text(ctx, RARITY_NAMES[sp.rarity], cols[4], y, 15.5, RARITY_COLORS[sp.rarity], 'left', 700);
      if (economy.records[sp.id] === entry.cm) {
        text(ctx, '★ record', cols[5], y, 14.5, GOLD, 'left', 800);
      }
    });

    const best = economy.bestOfDay();
    const footY = 612;
    text(ctx, `Caught today: ${economy.dayLog.length} · Banked: ${economy.dayEarned}c · In creel: ${economy.creelValue}c`
      + (best ? ` · Best: ${economy.speciesName(best.spId)} ${best.value}c` : ''),
    W / 2, footY, 16.5, CREAM, 'center', 700);
    text(ctx, `Lifetime: ${economy.totalCaught} fish · ${economy.totalEarned}c earned · `
      + `${Object.keys(economy.seenSpecies).length}/14 species seen`,
    W / 2, footY + 24, 14.5, DIM, 'center', 600);
  }

  drawCatchCard(ctx, g) {
    const card = g.catchCard;
    const sp = card.sp;
    const slide = clamp(g.catchCardT * 3.2, 0, 1);
    const ease = 1 - Math.pow(1 - slide, 3);
    const w = 400;
    const h = 330;
    const x = W - w - 26 + (1 - ease) * 460;
    const y = 118;
    panel(ctx, x, y, w, h, 20);
    // Rarity ribbon.
    ctx.save();
    roundRect(ctx, x, y, w, 52, 20);
    ctx.clip();
    ctx.fillStyle = RARITY_COLORS[sp.rarity];
    ctx.globalAlpha = 0.9;
    ctx.fillRect(x, y, w, 52);
    ctx.restore();
    text(ctx, card.isNewSpecies ? '✦ NEW SPECIES ✦' : 'CAUGHT!', x + w / 2, y + 27, 24,
      'rgba(16,30,20,0.92)', 'center', 900);

    // The fish itself, large and proud, over a watery disc.
    const disc = ctx.createRadialGradient(x + w / 2, y + 138, 8, x + w / 2, y + 138, 118);
    disc.addColorStop(0, 'rgba(90,170,200,0.5)');
    disc.addColorStop(1, 'rgba(90,170,200,0.04)');
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + 138, 118, 0, Math.PI * 2);
    ctx.fill();
    const len = clamp(card.entry.cm * 2.1, 110, 300);
    drawFish(ctx, sp, x + w / 2, y + 138 + Math.sin(g.t * 2.4) * 3, len, 1, g.t, { wagSpeed: 8 });

    text(ctx, sp.name, x + w / 2, y + 222, 29, CREAM, 'center', 900);
    text(ctx, `${RARITY_NAMES[sp.rarity]} · ${card.entry.cm} cm · ${card.entry.kg} kg`,
      x + w / 2, y + 252, 17.5, RARITY_COLORS[sp.rarity], 'center', 800);
    text(ctx, `Worth ${card.entry.value}c${card.isRecord ? '  ★ NEW RECORD!' : ''}`,
      x + w / 2, y + 280, 20, GOLD, 'center', 900);
    ctx.font = `italic 600 15px ${FONT}`;
    const blurb = sp.blurb;
    text(ctx, blurb.length > 52 ? `${blurb.slice(0, 52)}…` : blurb,
      x + w / 2, y + 306, 15, DIM, 'center', 600);
    text(ctx, catchVerdict(card.entry.sizeFrac, sp.rarity), W / 2, H - 140, 19, '#ffe9a8', 'center', 800);
  }

  drawDaySummary(ctx, g) {
    const { world, economy } = g;
    const s = g.daySummary;
    panel(ctx, W / 2 - 360, 110, 720, 500, 22);
    text(ctx, `🌙  Day ${world.day} — the reckoning`, W / 2, 162, 32, GOLD, 'center', 900);
    const met = s.earned >= s.quota;
    text(ctx, met ? 'The day paid for itself. The cove approves.' : 'Short of the goal — but the fish were beautiful.',
      W / 2, 200, 18.5, CREAM, 'center', 600);
    const rows = [
      ['Fish caught', `${s.caught}`],
      ['Best fish', s.bestName ? `${s.bestName} · ${s.bestValue}c` : '—'],
      ['Sold from creel', `${s.sold}c`],
      ['Bounties & sales banked', `${s.earned}c`],
      ['Day goal', `${s.quota}c  ${met ? '✓ MET' : '✗ missed'}`],
      ['Coins in pocket', `${economy.coins}c`],
      ['Tomorrow’s goal', `${s.nextQuota}c`],
    ];
    rows.forEach(([k, v], i) => {
      const y = 252 + i * 42;
      if (i % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.05)';
        roundRect(ctx, W / 2 - 300, y - 18, 600, 36, 10);
        ctx.fill();
      }
      text(ctx, k, W / 2 - 276, y, 19, DIM, 'left', 700);
      text(ctx, v, W / 2 + 276, y, 19, i === 4 ? (met ? '#8fe6a0' : '#ff9a7a') : CREAM, 'right', 800);
    });
    const pulse = 0.75 + Math.sin(g.t * 3.4) * 0.25;
    ctx.save();
    ctx.globalAlpha = pulse;
    text(ctx, '▶  Click or press ENTER for dawn of the next day', W / 2, 576, 20, GOLD, 'center', 900);
    ctx.restore();
    this.addButton(0, 0, W, H, 'nextDay');
  }

  drawPaused(ctx) {
    ctx.fillStyle = 'rgba(4,14,24,0.55)';
    ctx.fillRect(0, 0, W, H);
    text(ctx, '⏸  Paused', W / 2, H / 2 - 16, 44, CREAM, 'center', 900);
    text(ctx, 'Press P to return to the water', W / 2, H / 2 + 30, 19, DIM, 'center', 700);
  }
}

export { LURES, rgba };
