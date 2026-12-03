// shots.js — deterministic screenshot presets. ?shot=start|play|end|finish
// &seed=<n> puts the game in one exact state: lap, speed, position, time,
// gate/combo and rival placement all derive from the seed, never from the
// clock or Math.random. Autopilot holds the craft on the racing line so
// every capture of the same shot looks the same.
(function () {
  "use strict";
  var CFG = window.VV_CONFIG, TRACK = window.VV_TRACK, CAR = window.VV_CAR;

  // Place rivals at fixed offsets around the player (in track units ahead).
  // offsets: [{dz, x}] — positive dz is ahead of the player.
  function placeRivals(state, offsets) {
    state.rivals.forEach(function (r, i) {
      var o = offsets[i % offsets.length];
      r.z = (state.playerZ + o.dz) % CFG.trackLength;
      if (r.z < 0) r.z += CFG.trackLength;
      r.lap = state.lap;
      if (o.dz < 0 && r.z > state.playerZ) r.lap = Math.max(1, state.lap - 1);
      r.x = o.x;
      r.speed = state.speed * (0.96 + i * 0.008);
      r.progress = (r.lap - 1) * CFG.trackLength + r.z;
    });
    CAR.updateOrder(state);
  }

  function applyShot(state, shot, seed) {
    var rng = window.VV_RNG(seed * 131 + 17);
    var input = window.VV_INPUT;
    input.autopilot = false; input.targetSpeed = 0;
    input.up = false; input.down = false; input.left = false; input.right = false;

    if (shot === "start") {
      CAR.resetToGrid(state);
      state.time = 0;
      return { mode: "title", autopilot: false };
    }

    if (shot === "play") {
      // COVER: mid-race, LAP 2/3, 247 km/h, 3rd of 6, gate dead ahead with
      // two rivals in frame. Player sits just behind a gate on a gentle
      // right-hander so the arch, the rivals and the HUD all read at once.
      CAR.resetToGrid(state);
      state.lap = 2; state.lapStart = 0; state.time = 47.2; state.bestLap = 44.8;
      state.playerZ = 142 * CFG.segmentLength; // segment 142, gate at 150 ahead
      state.playerX = -0.28;
      state.speed = CFG.maxSpeed * 247 / 320;
      state.gatesHit = 7; state.combo = 5; state.bestCombo = 5; state.boosts = 3;
      state.boostMeter = 72; state.gateFlash = ""; state.gateFlashT = 0;
      placeRivals(state, [
        { dz: 3800, x: -0.15 },  // VEX, red triangle, ahead left
        { dz: 5400, x: 0.35 },   // NOVA, orange arrow, ahead right
        { dz: -2600, x: 0.1 },   // ORBIT behind
        { dz: -4600, x: -0.45 }, // PULSAR behind
        { dz: -7200, x: 0.5 }    // ION behind
      ]);
      input.autopilot = true; input.targetSpeed = state.speed;
      return { mode: "race", autopilot: true };
    }

    if (shot === "play2") {
      // Second play shot: boost pad dead ahead + gate beyond it, LAP 2/3,
      // 268 km/h, 2nd of 6, combo x8 — the boost-chain moment.
      CAR.resetToGrid(state);
      state.lap = 2; state.lapStart = 0; state.time = 61.5; state.bestLap = 44.8;
      state.playerZ = 112 * CFG.segmentLength; // boost pad at 120, gate at 150
      state.playerX = 0.12;
      state.speed = CFG.maxSpeed * 268 / 320;
      state.gatesHit = 9; state.combo = 8; state.bestCombo = 8; state.boosts = 5;
      state.boostMeter = 88; state.gateFlash = ""; state.gateFlashT = 0;
      placeRivals(state, [
        { dz: 3400, x: 0.3 },    // NOVA ahead right
        { dz: 5900, x: -0.35 },  // VEX further ahead left
        { dz: -2400, x: -0.1 },
        { dz: -4800, x: 0.45 },
        { dz: -6900, x: -0.5 }
      ]);
      input.autopilot = true; input.targetSpeed = state.speed;
      return { mode: "race", autopilot: true };
    }

    if (shot === "finish") {
      // FINAL LAP: the hologram finish gate is in sight on the home straight.
      CAR.resetToGrid(state);
      state.lap = 3; state.lapStart = 0; state.time = 92.4; state.bestLap = 44.8;
      state.playerZ = 575 * CFG.segmentLength; // finish gate at segment 4 (wrap), ~0.6 s away — frozen, never auto-completes
      state.playerX = 0.05;
      state.speed = CFG.maxSpeed * 261 / 320;
      state.gatesHit = 13; state.combo = 8; state.bestCombo = 8; state.boosts = 6;
      state.boostMeter = 58; state.gateFlash = ""; state.gateFlashT = 0;
      placeRivals(state, [
        { dz: 3800, x: -0.3 },   // VEX ahead — the duel for the win
        { dz: 2600, x: 0.2 },    // NOVA just ahead right (no wrap past the line)
        { dz: -2200, x: -0.1 },
        { dz: -4200, x: 0.4 },
        { dz: -6400, x: -0.5 }
      ]);
      input.autopilot = true; input.targetSpeed = state.speed;
      return { mode: "race", autopilot: true };
    }

    if (shot === "end") {
      // Results: race already won from 3rd on the last lap.
      CAR.resetToGrid(state);
      state.lap = 3; state.time = 138.6; state.bestLap = 43.9;
      state.gatesHit = 14; state.gatesMissed = 1; state.combo = 0; state.bestCombo = 9;
      state.boosts = 8; state.boostMeter = 40;
      state.finished = true; state.finishTime = 138.6;
      state.playerZ = 40 * CFG.segmentLength; state.speed = 0;
      state.rivals.forEach(function (r, i) {
        r.finished = true; r.finishTime = 139.4 + i * 1.1;
        r.progress = 3 * CFG.trackLength + 1000 + i * 200;
      });
      state.order = [
        { name: "YOU", isPlayer: true, progress: 3 * CFG.trackLength, pos: 1, gap: 0 },
        { name: "VEX", isPlayer: false, progress: 3 * CFG.trackLength - 900, pos: 2, gap: 0.8 },
        { name: "NOVA", isPlayer: false, progress: 3 * CFG.trackLength - 1800, pos: 3, gap: 1.6 },
        { name: "ORBIT", isPlayer: false, progress: 3 * CFG.trackLength - 2700, pos: 4, gap: 2.4 },
        { name: "PULSAR", isPlayer: false, progress: 3 * CFG.trackLength - 3600, pos: 5, gap: 3.2 },
        { name: "ION", isPlayer: false, progress: 3 * CFG.trackLength - 4500, pos: 6, gap: 4.1 }
      ];
      state.results = state.order.map(function (e) {
        return { pos: e.pos, name: e.name, isPlayer: e.isPlayer,
          time: e.isPlayer ? 138.6 : 139.4 + (e.pos - 2) * 1.1, color: e.isPlayer ? CFG.playerColor : "#ff3b5c" };
      });
      return { mode: "results", autopilot: false };
    }

    // Unknown shot: fall back to the mid-race play preset.
    return applyShot(state, "play", seed);
  }

  window.VV_SHOTS = { applyShot: applyShot };
})();
