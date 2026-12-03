# Void Velocity — Anti-Grav GP
[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Masriah091/racing-void-velocity/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Masriah091/racing-void-velocity/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Pseudo-3D anti-grav sci-fi racer: a floating track in a purple star void, energy
gates, boost pads, triangular hover-craft, 5 named rivals, 3 laps.

## Play

- **Arrows / WASD** — drive and steer
- **Down / S** — brake early before gates and corners
- **Space** — boost (drains the boost bar; gates recharge it)
- **R** — respawn at the track centre if you fall off

Pass through the centre of an energy gate to grow your combo (up to x8) and
recharge boost. Miss a gate and you slow down. Boost pads on the track give
you a speed kick. Fall off the floating track and you respawn at the last
checkpoint with a speed penalty.

## Shots (deterministic)

Open `game/index.html` with `?shot=cover|play|finish|end|start&seed=1` for the
exact screenshot states (mid-race LAP 2/3, corner, finish sprint, results,
grid countdown).

## Structure

- `game/index.html` — canvas + HUD
- `game/src/config.js` — tuning, racers, gates, pads
- `game/src/track.js` — circuit segments (curves + elevation)
- `game/src/rivals.js` — rival AI + running order
- `game/src/input.js` — keyboard / mouse
- `game/src/audio.js` — synthesized WebAudio (no audio files)
- `game/src/render.js` — pseudo-3D road, gates, craft, minimap
- `game/src/hud.js` — HUD DOM (LAP / SPEED / POSITION / TIME / running order)
- `game/src/shots.js` — deterministic screenshot presets
- `game/src/main.js` — game loop + physics + laps
- `main.ts` — copy-pattern entrypoint: copies `game/` + `screenshots/` to
  `MAKEFUN_OUTPUT_DIR` and builds `dossier.json` via `vendor/makefun-game.ts`
