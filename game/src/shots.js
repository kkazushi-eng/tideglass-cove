// Deterministic staged scenes for screenshots (?shot=cover|fight|log|shop).
// Each one sets up a real mid-game moment — a jumping tarpon on a loaded line,
// a bass surging at dusk, the day's log, the tackle shop — using the game's
// own state and renderer, so the pictures are honest renders of play.

import { WATER_Y } from './config.js';
import { SPECIES_BY_ID } from './species.js';
import { Fight } from './fight.js';

function stockCreel(game, catches) {
  // Fill creel + day log through the real economy so totals agree everywhere.
  for (const [spId, cm] of catches) {
    game.economy.recordCatch(SPECIES_BY_ID[spId], cm, game.world.day);
  }
}

function stageFight(game, spId, cm, x, y, tension) {
  const sp = SPECIES_BY_ID[spId];
  const fight = new Fight({ sp, cm }, x, game.world.spot, {
    rod: game.economy.rod, line: game.economy.line,
  });
  fight.x = x;
  fight.y = y;
  fight.dir = 1;
  fight.tension = tension;
  fight.lineOut = (x - 372) / 800;
  fight.stamina = fight.staminaMax * 0.55;
  game.fight = fight;
  game.cast.cancelToIdle();
  return fight;
}

export function stageShot(game, name) {
  const { world, economy, particles } = game;
  game.mode = 'play';
  game.paused = false;

  if (name === 'cover') {
    // Dawn, a Sky Tarpon airborne on a singing line, creel already earning.
    world.day = 3;
    world.dayProgress = 0.1;
    world.weather = 'calm';
    world.spotIndex = 1;
    economy.coins = 486;
    economy.gear.rod = 1;
    economy.gear.line = 1;
    economy.luresOwned = ['worm', 'spoon'];
    economy.lureIndex = 1;
    economy.rollBounties(3);
    stockCreel(game, [
      ['sunperch', 24], ['sapphire', 29], ['trout', 44],
      ['minnow', 11], ['bass', 47], ['tetra', 13],
    ]);
    economy.dayEarned = 212;
    const fight = stageFight(game, 'tarpon', 96, 838, WATER_Y + 40, 0.74);
    fight.jump = { t: 0.4, dur: 0.92, fromX: 838, height: 158 };
    fight.thrash = 1.1;
    particles.splash(812, 1.7);
    particles.splash(866, 1.2);
    particles.ring(838, 1.8);
    particles.bubbleBurst(838, WATER_Y + 70, 14);
    particles.floatText(838, WATER_Y - 58, 'Sky Tarpon · 96 cm!', '#ffe9a8', 30);
    game.message = 'It leaps! Ease off, then wind…';
    game.messageT = 99;
  } else if (name === 'fight') {
    // Dusk in the channel: a Boulder Bass about to surge, tension in the green.
    world.day = 2;
    world.dayProgress = 0.855;
    world.weather = 'breeze';
    world.spotIndex = 1;
    economy.coins = 318;
    economy.gear.rod = 1;
    economy.luresOwned = ['worm', 'spoon', 'fly'];
    economy.lureIndex = 2;
    economy.rollBounties(2);
    stockCreel(game, [['trout', 41], ['sunperch', 27], ['sapphire', 31], ['koi', 55]]);
    economy.dayEarned = 164;
    const fight = stageFight(game, 'bass', 58, 742, 566, 0.66);
    fight.surgeWarn = 0.5;
    fight.surgeDir = 1;
    fight.thrash = 0.8;
    particles.bubbleBurst(742, 566, 16);
    particles.splash(742, 0.7);
    particles.ring(742, 1.1);
  } else if (name === 'log') {
    // The day's worth, written down: catches, bounties, quota nearly met.
    world.day = 4;
    world.dayProgress = 0.8;
    world.weather = 'calm';
    world.spotIndex = 1;
    economy.coins = 592;
    economy.gear.rod = 2;
    economy.gear.line = 1;
    economy.luresOwned = ['worm', 'spoon', 'fly'];
    economy.lureIndex = 1;
    economy.rollBounties(4);
    economy.records = { sunperch: 29, trout: 52, sapphire: 33, spearling: 58, bass: 61 };
    economy.totalCaught = 57;
    economy.totalEarned = 2140;
    economy.seenSpecies = { minnow: 9, tetra: 6, sunperch: 11, sapphire: 7, spearling: 4, trout: 8, bass: 5, catfish: 2, koi: 1, tarpon: 1 };
    stockCreel(game, [
      ['sunperch', 22], ['trout', 40], ['sapphire', 26], ['spearling', 44],
      ['bass', 46], ['koi', 52], ['tarpon', 68],
    ]);
    economy.dayEarned = 42;
    economy.bounties[0].have = Math.min(1, economy.bounties[0].need);
    game.mode = 'log';
    game.cast.state = 'waiting';
    game.cast.bobber = { x: 856, dip: 0.15, state: 'waiting' };
  } else if (name === 'shop') {
    // Spending the day's earnings: gear tiers, lures, the rowboat.
    world.day = 3;
    world.dayProgress = 0.58;
    world.weather = 'calm';
    world.spotIndex = 0;
    economy.coins = 664;
    economy.gear.rod = 1;
    economy.gear.boots = 1;
    economy.luresOwned = ['worm', 'spoon'];
    economy.lureIndex = 1;
    economy.rollBounties(3);
    stockCreel(game, [
      ['tetra', 13], ['sunperch', 25], ['spearling', 47], ['trout', 39], ['sapphire', 28],
    ]);
    economy.dayEarned = 238;
    game.mode = 'shop';
    game.cast.state = 'waiting';
    game.cast.bobber = { x: 820, dip: 0, state: 'waiting' };
  }

  game.shotDayProgress = world.dayProgress;
  world.seedAmbient();
}
