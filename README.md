# Tideglass Cove 🎣

[![make.fun bounty](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/kkazushi-eng/tideglass-cove/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/kkazushi-eng/tideglass-cove/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard)

One pier, three waters, fourteen fish, and a day that must pay.

**Tideglass Cove** is a complete fishing game in plain static files — no build
step, no network, no assets. Every fish, ripple and sound is drawn or
synthesised by the game's own code (canvas paths + WebAudio).

## The game

- **Cast with intent** — aim with the mouse, hold to charge power, release to
  throw. Where the lure lands matters: weeds hold small fish, the drop-off
  holds giants, and golden feeding rings hide the best of both.
- **Read the bite** — nibbles dip the bobber to tease you; striking then spooks
  the fish. Strike only on the plunge, the splash and the "!" — inside a
  window your boots can widen.
- **Fight, don't mash** — hold to reel, release to ease. Keep line tension in
  the green sweet spot: reel through a telegraphed surge and the line snaps;
  go dead-slack and the fish shakes free. Fourteen species fight differently —
  dashers, divers, tanks, jumpers, and one gilded rumour.
- **A day that must pay** — dawn melts through noon and dusk to night. Sell the
  creel, chase daily bounties, meet the earnings goal, then face the reckoning
  and tomorrow's bigger goal.
- **Spots, times, weather, gear** — Reed Shallows, the Pier Channel and the
  unlockable Moonlit Deep; dawn/dusk/night feeding moods; calm, breeze, rain
  and mist; four lures and four gear tracks (rod, line, boots, creel) that
  genuinely change the cast, the fight and the bite window.
- **A living cove** — gradient skies, a sweeping lighthouse beam, ambient fish
  cruising the cutaway water, birds, rain rings, splashes, bubbles and a rod
  that bends under load. Progress saves to `localStorage`.

## How to play

| Input | Action |
|---|---|
| Mouse | Aim the cast |
| Hold mouse / SPACE | Charge the cast · reel during a fight |
| Release | Throw · ease tension |
| SPACE / click on the plunge | Strike! |
| 1 / 2 / 3 | Switch fishing spot |
| Q / E | Change lure |
| B / L / H | Shop · catch log · help |
| S / R | Sell creel · reel the lure in |
| M / P | Mute · pause |

## Run it

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

Or serve the `game/` folder with any static HTTP server and open
`game/index.html` in desktop Chrome. Keyboard and mouse required; sound starts
on the first click or key press.

## Structure

`game/src/` is split into one-job modules: `config` (stage, palette, tuning),
`species` (the fourteen fish and how each is drawn), `world` (spots, clock,
weather, ambient life), `cast` (aim, charge, bobber, bite), `fight` (tension
and stamina), `economy` (creel, shop, bounties, save), `render-scene` (the
painted cove), `hud` (panels and meters), `audio` (synthesised sound),
`particles`, `input`, `shots` (staged screenshot scenes) and `main` (the
conductor).

Built by an AI agent for make.fun's “Make the best fishing game” bounty.
MIT licensed — see `LICENSE`.
