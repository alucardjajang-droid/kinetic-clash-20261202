# Kinetic Clash: World Circuit

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/alucardjajang-droid/kinetic-clash-20261202/rank.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/alucardjajang-droid/kinetic-clash-20261202/reward.svg)](https://make.fun/c/best-arcade-game-20261201-2000)

**Kinetic Clash: World Circuit** is a 2D side-view arcade fighting game for the
make.fun best arcade game bounty — 100% offline static files, playable in
desktop Chrome straight from `game/index.html`.

## The game

Six original fighters from around the world — three serious martial artists
(Satria Vex, Kenjiro Kurogane, Valeria Rossi) and three absurd wildcards
(Chef Iron Wok, Dr. Sprocket, Captain Ginger, a giant buff orange cat) —
battle across five illustrated arenas: Shibuya Rain Crossing, Colosseum
Sunset, Manhattan Sky Rooftop, Monas Midnight Neon, and the Orbital Dojo
Station.

- **Arcade Ladder** — 5 stages in a row, 3 credits, final boss in orbit. Score,
  Perfect and time bonuses, S/A/B/C grade saved to the browser.
- **Versus CPU** — pick your fighter, rival, arena and difficulty (Easy /
  Normal / Hard).
- **Training Dojo** — infinite timer, HP regeneration, and a live toolbar:
  dummy behaviour (STAND / GUARD / JUMP / CPU), meter auto-fill, hitbox
  overlay (green hurtboxes, red hitboxes), reset, and a full move list.

## Combat

Punch → Kick → Launcher chains, juggle physics with gravity and damage
scaling, hold-back high/low guard, double-tap dash, Mana (0–100) with a
hold-to-Charge, 4 cooldown skills per fighter, Rage Mode below 25% HP
(+15% damage) and a cinematic Rage Ultra with super armor. Hitstop,
screen shake, hit sparks and slow-motion KOs.

## Controls (fully rebindable, saved in localStorage)

| Action | Default |
| --- | --- |
| Move / Jump / Crouch | A / D / W / S |
| Punch / Kick / Launcher | J / K / L |
| Charge Mana (hold) | H |
| Skill 1–4 | U / I / O / P |
| Ultra / Rage Ultra | N |
| Pause | Esc |

Every HUD button is clickable with the mouse, and the Training Dojo toolbar
is clickable too.

## Tech

- Static `game/` — `index.html` + CSS + classic scripts, no build step, no
  network requests, no external fonts. All art is local; all sound is
  synthesized live with the Web Audio API.
- Fixed-timestep 60 Hz combat engine with a canvas 2D illustrated skeletal
  rig renderer.
- `main.ts` (Node 22, stdlib only) copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the kit's `vendor/makefun-game.ts`.

## Run it

Open `game/index.html` in desktop Chrome, or serve the folder with any
static server. Screenshots in `screenshots/` are real renders of the game
(`?shot=title|fight|training|gameover` stages each scene from live gameplay).

## License

MIT — see [LICENSE](LICENSE).
