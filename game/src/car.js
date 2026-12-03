// car.js — craft physics: player + 5 AI rivals, gates, boost pads, laps.
// All positions are track distance (z) + lateral offset x in road-widths
// (-1..1 is on the road). Progress = lap * trackLength + z, which is what
// the running order sorts by.
(function () {
  "use strict";
  var CFG = window.VV_CONFIG, TRACK = window.VV_TRACK;

  function makeRival(def, i, seed) {
    var rng = window.VV_RNG(seed + i * 977);
    return {
      name: def.name, shape: def.shape, color: def.color, glow: def.glow,
      skill: def.skill, lane: def.lane,
      z: 0, x: def.lane, speed: 0, lap: 1,
      wobble: rng() * Math.PI * 2, wobbleSpeed: 0.6 + rng() * 0.5,
      progress: 0, finished: false, finishTime: 0
    };
  }

  function createRace(seed) {
    var state = {
      seed: seed,
      time: 0, bestLap: 0, lapStart: 0, lastLap: 0,
      lap: 1, position: 0, speed: 0,
      playerX: 0, playerZ: 0,
      gatesHit: 0, gatesMissed: 0, combo: 0, bestCombo: 0,
      boosts: 0, boostMeter: 100, boosting: false,
      finished: false, finishTime: 0, results: null,
      countdown: 0, goFlash: 0, gateFlash: "", gateFlashT: 0,
      brakeWarning: false, offTrack: false,
      rivals: [], order: []
    };
    for (var i = 0; i < CFG.rivals.length; i++) {
      state.rivals.push(makeRival(CFG.rivals[i], i, seed));
    }
    return state;
  }

  // Grid: player last (6th), rivals staggered ahead on the start straight.
  function resetToGrid(state) {
    state.playerZ = 0; state.playerX = 0.1; state.speed = 0;
    state.lap = 1; state.time = 0; state.lapStart = 0; state.bestLap = 0;
    state.gatesHit = 0; state.gatesMissed = 0; state.combo = 0; state.bestCombo = 0;
    state.boosts = 0; state.boostMeter = 100; state.finished = false;
    for (var i = 0; i < state.rivals.length; i++) {
      var r = state.rivals[i];
      r.z = (i + 1) * 2600; r.x = r.lane * 0.6; r.speed = 0; r.lap = 1;
      r.progress = r.z; r.finished = false;
    }
    TRACK.segments.forEach(function (s) { if (s.gate) { s.gate.passed = false; s.gate.hit = 0; } });
    updateOrder(state);
  }

  function progressOf(state, z, lap) { return (lap - 1) * CFG.trackLength + z; }

  function updateOrder(state) {
    var all = [{ name: CFG.playerName, isPlayer: true,
      progress: progressOf(state, state.playerZ, state.lap),
      speed: state.speed, color: CFG.playerColor }];
    state.rivals.forEach(function (r) {
      all.push({ name: r.name, isPlayer: false, progress: r.progress,
        speed: r.speed, color: r.color });
    });
    all.sort(function (a, b) { return b.progress - a.progress; });
    var lead = all[0];
    all.forEach(function (e, i) {
      e.pos = i + 1;
      e.gap = i === 0 ? 0 : (lead.progress - e.progress) / Math.max(6000, lead.speed || 6000);
    });
    state.order = all;
    state.position = all.filter(function (e) { return e.isPlayer; })[0].pos;
  }

  // Autopilot: steers toward the next energy gate centre (or road centre),
  // holds a target speed. Used by deterministic screenshot shots and by nobody else.
  function autopilot(state, dt, targetSpeed) {
    var here = TRACK.segmentAt(state.playerZ);
    var aim = 0;
    for (var n = 1; n <= 15; n++) {
      var s = TRACK.segments[(here.index + n) % CFG.totalSegments];
      if (s.gate) { aim = s.gate.x; break; }
    }
    var dx = aim - state.playerX;
    state.playerX += Math.max(-1.6 * dt, Math.min(1.6 * dt, dx * 2.2));
    if (state.speed < targetSpeed) state.speed += CFG.accel * 0.9 * dt;
    else state.speed += (targetSpeed - state.speed) * dt * 0.8;
    return { steer: dx, accel: state.speed < targetSpeed };
  }

  function update(state, input, dt) {
    if (state.finished) return;
    state.time += dt;
    var playerSeg = TRACK.segmentAt(state.playerZ);
    var speedRatio = state.speed / CFG.maxSpeed;

    // Steering: input or autopilot. Centrifugal push on curves.
    var steer = 0, throttle = false;
    if (input.autopilot) {
      var ap = autopilot(state, dt, input.targetSpeed || CFG.maxSpeed * 0.82);
      steer = ap.steer; throttle = ap.accel;
    } else {
      if (input.left) steer -= 1;
      if (input.right) steer += 1;
      throttle = input.up;
      if (input.up) state.speed += CFG.accel * dt;
      if (input.down) state.speed -= CFG.brakeDecel * dt;
      if (input.boost && state.boostMeter > 0 && state.speed > 1000) {
        state.speed += CFG.accel * 1.6 * dt; state.boostMeter -= 34 * dt; state.boosting = true;
      } else state.boosting = false;
    }
    state.playerX += steer * dt * 2.1 * speedRatio;
    state.playerX -= dt * 2.1 * speedRatio * playerSeg.curve * CFG.centrifugal;
    if (!input.autopilot) state.boostMeter = Math.min(100, state.boostMeter + 6 * dt);

    // Off-track: outside the rails the void drags the craft down.
    state.offTrack = Math.abs(state.playerX) > 1;
    if (state.offTrack) {
      state.speed -= CFG.offTrackDecel * dt;
      if (Math.abs(state.playerX) > 1.35) state.playerX = Math.sign(state.playerX) * 1.35;
    }
    state.speed = Math.max(0, Math.min(CFG.maxSpeed * 1.12, state.speed));

    // Advance; lap wrap.
    var prevZ = state.playerZ;
    state.playerZ += state.speed * dt;
    if (state.playerZ >= CFG.trackLength) {
      state.playerZ -= CFG.trackLength;
      state.lap++;
      var lapTime = state.time - state.lapStart;
      state.lastLap = lapTime; state.lapStart = state.time;
      if (state.bestLap === 0 || lapTime < state.bestLap) state.bestLap = lapTime;
      if (state.lap > CFG.laps) {
        state.finished = true; state.finishTime = state.time;
        state.lap = CFG.laps;
        buildResults(state);
      }
    }

    // Gate crossing: the segment under the nose this frame.
    var crossIdx = Math.floor(state.playerZ / CFG.segmentLength);
    var prevIdx = Math.floor(prevZ / CFG.segmentLength);
    if (crossIdx !== prevIdx || state.playerZ < prevZ) {
      var seg = TRACK.segments[crossIdx % CFG.totalSegments];
      if (seg.gate && !seg.gate.passed) {
        seg.gate.passed = true;
        var dxGate = Math.abs(state.playerX - seg.gate.x);
        if (dxGate < 0.55) {
          seg.gate.hit = 1; state.gatesHit++; state.combo++;
          state.bestCombo = Math.max(state.bestCombo, state.combo);
          state.speed = Math.min(CFG.maxSpeed * 1.12, state.speed + CFG.gateBoost);
          state.boostMeter = Math.min(100, state.boostMeter + 25);
          state.gateFlash = seg.gate.finish ? "FINISH GATE!" : "GATE +" + state.combo + " COMBO";
          state.gateFlashT = 1.4;
        } else {
          seg.gate.hit = -1; state.gatesMissed++; state.combo = 0;
          state.speed = Math.max(0, state.speed - CFG.gateMissPenalty);
          state.gateFlash = "GATE MISSED — SLOWED"; state.gateFlashT = 1.4;
        }
      }
      if (seg.boost) {
        state.speed = Math.min(CFG.maxSpeed * 1.12, state.speed + CFG.boostPadBoost);
        state.boosts++; state.boostMeter = Math.min(100, state.boostMeter + 15);
      }
    }
    if (state.gateFlashT > 0) state.gateFlashT -= dt;

    // Brake warning: hard curve within the next 14 segments.
    state.brakeWarning = false;
    for (var n = 0; n < 14; n++) {
      if (Math.abs(TRACK.segments[(playerSeg.index + n) % CFG.totalSegments].curve) >= 3.5) {
        state.brakeWarning = true; break;
      }
    }

    // Rivals: cruise near their skill speed, weave toward their lane,
    // slow a touch in hard curves, never leave the road.
    state.rivals.forEach(function (r, i) {
      if (r.finished) return;
      var rSeg = TRACK.segmentAt(r.z);
      var target = CFG.maxSpeed * r.skill * (Math.abs(rSeg.curve) >= 3.5 ? 0.82 : 1);
      r.speed += (target - r.speed) * dt * 0.9;
      r.wobble += dt * r.wobbleSpeed;
      var wantX = r.lane + Math.sin(r.wobble) * 0.14;
      r.x += (wantX - r.x) * dt * 1.4;
      r.z += r.speed * dt;
      if (r.z >= CFG.trackLength) { r.z -= CFG.trackLength; r.lap++; }
      r.progress = progressOf(state, r.z, r.lap);
      if (r.lap > CFG.laps && !r.finished) { r.finished = true; r.finishTime = state.time + i * 0.7; }
    });
    updateOrder(state);
  }

  function buildResults(state) {
    var rows = state.order.slice();
    rows.sort(function (a, b) {
      var fa = a.isPlayer ? state.finishTime : finishOf(state, a.name);
      var fb = b.isPlayer ? state.finishTime : finishOf(state, b.name);
      return fa - fb;
    });
    state.results = rows.map(function (e, i) {
      return { pos: i + 1, name: e.name, isPlayer: e.isPlayer,
        time: e.isPlayer ? state.finishTime : finishOf(state, e.name), color: e.color };
    });
  }
  function finishOf(state, name) {
    for (var i = 0; i < state.rivals.length; i++)
      if (state.rivals[i].name === name) return state.rivals[i].finishTime || state.time + 30;
    return state.time + 30;
  }

  window.VV_CAR = { createRace: createRace, resetToGrid: resetToGrid, update: update, updateOrder: updateOrder };
})();
