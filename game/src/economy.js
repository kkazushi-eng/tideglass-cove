// Coins, creel, gear and goals: what a catch is worth, what the shop sells,
// which bounties the board offers, and the save file that remembers it all.

import { TUNING, clamp, rand, pickWeighted } from './config.js';
import { SPECIES, SPECIES_BY_ID } from './species.js';

// Lures are a choice you make before every cast (Q / E to cycle). Each one
// speaks to a different crowd under the surface.
export const LURES = [
  {
    id: 'worm', name: 'Garden Worm', icon: '🪱', cost: 0,
    desc: 'Honest and humble. Bottom fish cannot resist.',
  },
  {
    id: 'spoon', name: 'Brass Spoon', icon: '🥄', cost: 120,
    desc: 'Flashes like fleeing baitfish.',
  },
  {
    id: 'fly', name: 'Dawn Fly', icon: '🪰', cost: 200,
    desc: 'A feathered whisper. Trout approve.',
  },
  {
    id: 'glow', name: 'Glow Grub', icon: '✦', cost: 320,
    desc: 'Phosphorescent. Night things gather.',
  },
];

// Gear tiers. Each step changes how the cast and the fight actually feel:
// rod = cast reach + tension headroom, line = snap threshold + reel speed,
// boots = bite window (faster hands), creel = how many fish you can hold.
export const GEAR = {
  rod: [
    { name: 'Bamboo Rod', cost: 0, castPower: 1.0, tensionCap: 1.0, desc: 'Grandfather’s. It bends; so do you.' },
    { name: 'Cedar Rod', cost: 180, castPower: 1.14, tensionCap: 1.1, desc: 'Longer casts, calmer tip.' },
    { name: 'Carbon Rod', cost: 460, castPower: 1.3, tensionCap: 1.22, desc: 'Feather-light, iron-hearted.' },
    { name: 'Tideglass Rod', cost: 1100, castPower: 1.48, tensionCap: 1.38, desc: 'Blown glass and moonlight. Casts to the horizon.' },
  ],
  line: [
    { name: 'Cotton Line', cost: 0, snap: 1.0, reel: 1.0, desc: 'It has opinions about big fish.' },
    { name: 'Braided Line', cost: 150, snap: 1.18, reel: 1.1, desc: 'Sings under load, rarely parts.' },
    { name: 'Silksteel Line', cost: 420, snap: 1.38, reel: 1.22, desc: 'Woven for leviathans and optimists.' },
  ],
  boots: [
    { name: 'Bare Feet', cost: 0, reflex: 1.0, desc: 'Feel every splinter. React like it.' },
    { name: 'Waders', cost: 140, reflex: 1.22, desc: 'Dry feet, quicker hands. Science.' },
    { name: 'Swift Boots', cost: 380, reflex: 1.45, desc: 'The bite window feels generous now.' },
  ],
  creel: [
    { name: 'Canvas Creel', cost: 0, capacity: 8, desc: 'Holds eight fish and one sandwich.' },
    { name: 'Wicker Creel', cost: 160, capacity: 14, desc: 'Fourteen fish, still one sandwich.' },
    { name: 'Grand Creel', cost: 400, capacity: 24, desc: 'A small boat you wear. Sandwich included.' },
  ],
};

export class Economy {
  constructor() {
    this.coins = TUNING.startCoins;
    this.creel = [];              // caught fish not yet sold: {spId, cm, kg, value, day}
    this.gear = { rod: 0, line: 0, boots: 0, creel: 0 };
    this.luresOwned = ['worm'];
    this.lureIndex = 0;
    this.deepUnlocked = false;
    this.dayLog = [];             // today's catches, sold or not
    this.dayEarned = 0;           // coins actually banked today
    this.totalCaught = 0;
    this.totalEarned = 0;
    this.records = {};            // spId -> biggest cm ever
    this.seenSpecies = {};        // spId -> count ever
    this.bounties = [];
    this.quotaMetToday = false;
  }

  get lure() { return LURES[this.lureIndex]; }
  get rod() { return GEAR.rod[this.gear.rod]; }
  get line() { return GEAR.line[this.gear.line]; }
  get boots() { return GEAR.boots[this.gear.boots]; }
  get creelTier() { return GEAR.creel[this.gear.creel]; }
  get creelValue() { return this.creel.reduce((s, f) => s + f.value, 0); }
  get creelFull() { return this.creel.length >= this.creelTier.capacity; }

  cycleLure(dir) {
    // Only owned lures are in the rotation; the shop sells the rest.
    const owned = LURES.filter((l) => this.luresOwned.includes(l.id));
    const cur = owned.findIndex((l) => l.id === this.lure.id);
    const next = owned[(cur + dir + owned.length) % owned.length];
    this.lureIndex = LURES.findIndex((l) => l.id === next.id);
    return next;
  }

  // Price a catch: base value scaled by how big this individual is.
  priceCatch(sp, cm) {
    const sizeFrac = clamp((cm - sp.sizeCm[0]) / (sp.sizeCm[1] - sp.sizeCm[0]), 0, 1);
    const kg = Math.round(Math.pow(cm / 38, 2.6) * (sp.shape === 'ray' ? 1.5 : 1) * 100) / 100;
    const value = Math.max(2, Math.round(sp.value * (0.55 + sizeFrac * 1.15)));
    return { kg, value, sizeFrac };
  }

  recordCatch(sp, cm, day) {
    const { kg, value, sizeFrac } = this.priceCatch(sp, cm);
    const entry = { spId: sp.id, cm, kg, value, day, sizeFrac };
    const isRecord = cm > (this.records[sp.id] || 0);
    if (isRecord) this.records[sp.id] = cm;
    const isNewSpecies = !this.seenSpecies[sp.id];
    this.seenSpecies[sp.id] = (this.seenSpecies[sp.id] || 0) + 1;
    this.totalCaught += 1;
    this.dayLog.push(entry);
    if (!this.creelFull) this.creel.push(entry);
    // Bounties tick down as their species lands.
    const completed = [];
    for (const b of this.bounties) {
      if (!b.done && b.spId === sp.id) {
        b.have += 1;
        if (b.have >= b.need) {
          b.done = true;
          completed.push(b);
          this.coins += b.reward;
          this.dayEarned += b.reward;
          this.totalEarned += b.reward;
        }
      }
    }
    return { entry, isRecord, isNewSpecies, completedBounties: completed };
  }

  sellCreel() {
    const sum = this.creelValue;
    const count = this.creel.length;
    this.creel = [];
    this.coins += sum;
    this.dayEarned += sum;
    this.totalEarned += sum;
    return { sum, count };
  }

  // --- shop ------------------------------------------------------------------
  shopItems() {
    const items = [];
    for (const key of ['rod', 'line', 'boots', 'creel']) {
      const tier = this.gear[key];
      const next = GEAR[key][tier + 1];
      items.push({
        kind: 'gear', key,
        title: next ? next.name : GEAR[key][tier].name,
        icon: { rod: '🎣', line: '🧵', boots: '🥾', creel: '🧺' }[key],
        desc: next ? next.desc : 'The finest the cove has to offer.',
        price: next ? next.cost : null,
        ownedLabel: `Tier ${tier + 1} of ${GEAR[key].length}`,
      });
    }
    for (const lure of LURES.slice(1)) {
      const owned = this.luresOwned.includes(lure.id);
      items.push({
        kind: 'lure', key: lure.id, title: lure.name, icon: lure.icon,
        desc: lure.desc, price: owned ? null : lure.cost,
        ownedLabel: owned ? 'In your tackle box' : 'New lure',
      });
    }
    items.push({
      kind: 'deep', key: 'deep', title: 'Rowboat to the Deep', icon: '🛶',
      desc: 'Unlocks the Moonlit Deep (key 3).',
      price: this.deepUnlocked ? null : 350,
      ownedLabel: this.deepUnlocked ? 'Moored and ready' : 'New spot',
    });
    return items;
  }

  buy(item) {
    if (item.price === null || this.coins < item.price) return false;
    this.coins -= item.price;
    if (item.kind === 'gear') this.gear[item.key] += 1;
    else if (item.kind === 'lure') {
      this.luresOwned.push(item.key);
      this.lureIndex = LURES.findIndex((l) => l.id === item.key);
    } else if (item.kind === 'deep') this.deepUnlocked = true;
    return true;
  }

  // --- bounties ---------------------------------------------------------------
  rollBounties(day) {
    // Three errands a day: catch N of a species the cove actually holds.
    const pool = SPECIES.filter((s) => s.rarity <= 5);
    this.bounties = [];
    const used = new Set();
    for (let i = 0; i < 3; i++) {
      const sp = pickWeighted(pool.map((s) => ({
        value: s, weight: used.has(s.id) ? 0 : 9 - s.rarity,
      })));
      if (!sp) break;
      used.add(sp.id);
      const need = sp.rarity >= 4 ? 1 : sp.rarity >= 3 ? 2 : 3;
      this.bounties.push({
        spId: sp.id, need, have: 0, done: false,
        reward: Math.round(sp.value * need * 0.9) + 30 + day * 5,
      });
    }
  }

  newDay(day) {
    this.dayLog = [];
    this.dayEarned = 0;
    this.quotaMetToday = false;
    this.rollBounties(day);
  }

  bestOfDay() {
    if (!this.dayLog.length) return null;
    return this.dayLog.reduce((a, b) => (b.value > a.value ? b : a));
  }

  // --- persistence -------------------------------------------------------------
  save(day) {
    try {
      localStorage.setItem('tideglass-cove-save-v1', JSON.stringify({
        coins: this.coins, gear: this.gear, luresOwned: this.luresOwned,
        deepUnlocked: this.deepUnlocked, totalCaught: this.totalCaught,
        totalEarned: this.totalEarned, records: this.records,
        seenSpecies: this.seenSpecies, day,
      }));
    } catch { /* private mode: the cove forgets, the fishing goes on */ }
  }

  load() {
    try {
      const raw = localStorage.getItem('tideglass-cove-save-v1');
      if (!raw) return null;
      const s = JSON.parse(raw);
      this.coins = s.coins ?? this.coins;
      this.gear = { ...this.gear, ...s.gear };
      this.luresOwned = s.luresOwned?.length ? s.luresOwned : ['worm'];
      this.deepUnlocked = !!s.deepUnlocked;
      this.totalCaught = s.totalCaught || 0;
      this.totalEarned = s.totalEarned || 0;
      this.records = s.records || {};
      this.seenSpecies = s.seenSpecies || {};
      return s.day || 1;
    } catch {
      return null;
    }
  }

  speciesName(spId) {
    return SPECIES_BY_ID[spId]?.name ?? spId;
  }
}

// A flavour line for the catch card, scaled by how the fish measures up.
export function catchVerdict(sizeFrac, rarity) {
  if (rarity >= 8) return 'The rumour is real. The whole cove will hear of this.';
  if (sizeFrac > 0.92) return 'A monster of its kind — barely fits the creel!';
  if (sizeFrac > 0.72) return 'A fine, heavy fish. The pier nods approval.';
  if (sizeFrac > 0.45) return 'A respectable catch.';
  if (sizeFrac > 0.2) return 'Modest, but honest.';
  return 'A tiddler. It tried its best.';
}

export function randomBaitTip() {
  const tips = [
    'Feeding rings on the surface hide better fish — land the cast inside one.',
    'Trout rise at dawn and dusk. The Moon Eel only feeds at night.',
    'When a fish surges, stop reeling. Let it spend itself, then wind.',
    'Rain makes fish bold. Mist makes them shy. Plan the lure accordingly.',
    'Far casts into deep water meet bigger fish — and harder fights.',
    'A slack line lets a fish shake the hook. Keep gentle pressure on.',
    'Sell the creel before it fills; a full creel turns catches away.',
  ];
  return tips[Math.floor(rand() * tips.length)];
}
