// Void Velocity — main.js
// Loop game: fisika pemain (gas/rem/steer/centrifugal), gerbang energi, boost pad,
// lap + finis, respawn saat jatuh dari trek, countdown, dan mode autopilot shot.
(function (global) {
  'use strict';
  var C = global.VV.CONFIG;

  var state = null;
  var rivals = null;
  var lastTime = 0;
  var shotMode = false;
  var nextGateSeg = -1;

  function freshState() {
    return {
      z: 0, x: 0, speed: 0, lap: 0, time: 0, best: 99.9, lapStart: 0,
      gatesHit: 0, combo: 1, boost: 100, position: 6, order: [],
      phase: 'countdown', countdown: 3, countT: 0,
      playerZoffset: C.playerZ, craftName: 'VOIDWING X1',
      shot: null, seed: 1, gateFlash: 0, offTrack: false
    };
  }

  function currentSegment() { return global.VV.findSegment(state.z); }

  function hitGate(seg) {
    if (seg.index === nextGateSeg) return;
    nextGateSeg = seg.index;
    if (Math.abs(state.x) < 0.55) {
      state.gatesHit++;
      state.combo = Math.min(8, state.combo + 1);
      state.boost = Math.min(100, state.boost + 18);
      state.speed = Math.min(C.maxSpeed, state.speed + 12);
      state.gateFlash = 1;
      global.VV.audio.gateChime(true);
    } else {
      state.combo = 1;
      state.speed = Math.max(60, state.speed - 30);
      global.VV.audio.gateChime(false);
    }
  }

  function step(dt) {
    if (state.phase === 'countdown') {
      state.countT += dt;
      state.countdown = 3 - Math.floor(state.countT);
      if (state.countT >= 3) { state.phase = 'racing'; state.lapStart = 0; }
      return;
    }
    if (state.phase === 'finished') return;

    var input = global.VV.input;
    var seg = currentSegment();

    // Gas / rem / deselerasi.
    if (input.up()) state.speed += C.accel * dt;
    else if (input.brake()) state.speed -= C.brake * dt;
    else state.speed -= C.decel * dt;
    if (state.speed < 0) state.speed = 0;

    // Boost (spasi) bila boost tersisa.
    var boosting = false;
    if (input.boostHeld() && state.boost > 0 && state.speed > 40) {
      state.speed += 55 * dt;
      state.boost = Math.max(0, state.boost - 22 * dt);
      boosting = true;
    } else if (!input.up()) {
      state.boost = Math.min(100, state.boost + 2 * dt);
    }
    if (state.speed > C.maxSpeed) state.speed = C.maxSpeed;

    // Stering + gaya sentrifugal di tikungan.
    var steer = input.steer();
    var dx = dt * 2.4 * (state.speed / C.maxSpeed);
    state.x += steer * dx;
    state.x -= dx * state.speed / C.maxSpeed * seg.curve * C.centrifugal * 0.6;

    // Boost pad: tepat di atas pad = +kecepatan & +boost.
    if (seg.boostPad && Math.abs(state.x) < 0.6) {
      state.speed = Math.min(C.maxSpeed, state.speed + 26 * dt);
      state.boost = Math.min(100, state.boost + 10 * dt);
      if (!state.padSound) { global.VV.audio.boostWhoosh(); state.padSound = true; }
    } else state.padSound = false;

    // Gerbang energi.
    if (seg.gate) hitGate(seg);

    // Maju.
    state.z += (state.speed / 3.6) * 14 * dt;
    state.time += dt;

    // Jatuh dari trek (|x| > 1.15) = respawn di tengah, kecepatan dipotong.
    if (Math.abs(state.x) > 1.15) {
      state.x = 0;
      state.speed = Math.max(60, state.speed * 0.5);
      state.combo = 1;
      state.offTrack = true;
    } else state.offTrack = false;

    // Tabrakan rival: dorong pelan.
    for (var i = 0; i < rivals.length; i++) {
      var rv = rivals[i];
      if (Math.abs(rv.z - state.z) < 260 && Math.abs(rv.x - state.x) < 0.22) {
        state.x += (state.x < rv.x ? -1 : 1) * dt * 0.5;
        state.speed = Math.max(60, state.speed - 8 * dt);
      }
    }

    // Lap selesai.
    if (state.z >= global.VV.TRACK.length) {
      state.z -= global.VV.TRACK.length;
      var lapTime = state.time - state.lapStart;
      if (lapTime < state.best) state.best = lapTime;
      state.lap++;
      state.lapStart = state.time;
      global.VV.audio.lapFanfare();
      if (state.lap >= C.laps) {
        state.phase = 'finished';
        state.speed = Math.max(0, state.speed - 40 * dt);
      }
    }

    global.VV.updateRivals(rivals, dt, state.time);
    var order = global.VV.runningOrder(state, rivals);
    state.order = order;
    for (var j = 0; j < order.length; j++) if (order[j].id === 'you') state.position = order[j].pos;
    global.VV.audio.setHum(state.speed, boosting);
  }

  function frame(t) {
    var dt = Math.min(0.05, (t - lastTime) / 1000 || 0.016);
    lastTime = t;
    if (!shotMode) {
      if (global.VV.input.consume(' ') && state.phase === 'countdown') global.VV.audio.ensure();
      step(dt);
    }
    global.VV.render.render(state, t / 1000);
    global.VV.hud.update(state);
    if (!shotMode) requestAnimationFrame(frame);
  }

  function boot() {
    state = freshState();
    rivals = global.VV.makeRivals();
    state.rivals = rivals; // render.js + minimap membaca rival dari state
    global.VV.render.init();
    global.VV.hud.init();
    global.VV.input.bind();
    var q = global.VV.shots.params();
    if (q.shot) {
      // Mode shot: keadaan beku deterministik, satu frame saja.
      shotMode = true;
      document.getElementById('hud-help').style.display = 'none';
      global.VV.shots.applyShot(state, rivals);
      state.order = global.VV.runningOrder(state, rivals);
      // Samakan POS chip dengan urutan jarak (konsisten dengan running order).
      for (var j = 0; j < state.order.length; j++) {
        if (state.order[j].id === 'you') state.position = state.order[j].pos;
      }
      global.VV.render.render(state, 1.7);
      global.VV.hud.update(state);
      document.title = 'Void Velocity — ' + state.shot;
    } else {
      // Mode main: grid start, countdown 3-2-1-GO.
      state.order = global.VV.runningOrder(state, rivals);
      requestAnimationFrame(frame);
      document.getElementById('game').addEventListener('click', function () { global.VV.audio.ensure(); });
    }
  }

  document.addEventListener('DOMContentLoaded', boot);
})(window);
