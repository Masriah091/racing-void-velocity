# Void Velocity — Anti-Grav GP
[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Masriah091/racing-void-velocity/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Masriah091/racing-void-velocity/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A pseudo-3D anti-grav racer: thread energy gates, chain boost pads, and race
3 laps around the Void Circuit — a floating track above a violet starfield,
under a ringed planet.

## How to play

- **Steer:** Arrow keys or WASD. **Boost:** Space (spends boost meter).
- **Brake:** Down / S — brake early before the hard curves; the boards say so.
- **Gates:** fly through the green energy arches. A clean gate adds speed and
  grows your combo; missing one slows you down and resets it.
- **Boost pads:** gold strips on the road give you a surge.
- **Pause:** P. **Mute:** M. Mouse click also starts the race.

6 craft on the grid (you are the cyan VOIDWING X1, racing VEX, NOVA, ORBIT,
PULSAR and ION), 3 laps, running order with gaps, minimap, lap/time/best and
a boost meter on the HUD.

## Play it

Open `game/index.html` in a desktop browser. No network needed — everything
is local and all sound is synthesised with WebAudio.

Deterministic screenshots: `game/index.html?shot=play&seed=7&freeze=1`
(mid-race), `play2` (boost pad + gate), `finish` (final lap, finish gate in
sight), `end` (results), `start` (title / grid).

## Structure

- `game/src/config.js` — all constants (track, speeds, rivals, palette)
- `game/src/track.js` — the Void Circuit: segments, gates, pads, brake zones
- `game/src/car.js` — player + rival physics, gates, laps, running order
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesised engine, gate, boost and finish sounds
- `game/src/render.js` — pseudo-3D renderer, sky, HUD, minimap, overlays
- `game/src/shots.js` — deterministic screenshot presets
- `game/src/main.js` — game loop (fixed timestep)
- `main.ts` — entry program: copies `game/` + `screenshots/` and writes the
  dossier with `buildDossier` from `vendor/makefun-game.ts`
