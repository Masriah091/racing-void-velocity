// Void Velocity — shots.js
// Shot deterministik untuk screenshot: ?shot=cover|play|finish|end|start&seed=<n>
// Tiap shot menaruh pemain + rival pada posisi TETAP (tanpa random waktu-nyata),
// supaya render ulang byte-identik. Cover = mid-race LAP 2/3 dekat garis finis.
(function (global) {
  'use strict';
  var C = global.VV.CONFIG;
  var TRACK_LEN = 0;

  function params() {
    var q = {};
    var s = window.location.search.replace(/^\?/, '');
    if (s) s.split('&').forEach(function (kv) {
      var p = kv.split('=');
      q[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || '');
    });
    return q;
  }

  // Posisi rival relatif terhadap pemain (dalam unit trek), per shot.
  // VEX & NOVA selalu di depan dekat; ORBIT/PULSAR/ION di belakang (terlihat di order).
  var SHOTS = {
    cover: { // 01-cover.png — LAP 2/3, 0.93 lap (gantry FINISH terlihat di depan)
      lap: 1, frac: 0.93, speed: 247, x: 0.05, time: 47.2, best: 44.8,
      gatesHit: 7, combo: 5, boost: 72, phase: 'racing',
      rivals: { vex: 900, nova: 980, orbit: -1500, pulsar: -2300, ion: -3100 },
      rivalX: { vex: -0.05, nova: 0.16, orbit: -0.4, pulsar: 0.3, ion: -0.15 }
    },
    play: { // 02-play.png — LAP 2/3 di tikungan, boost pad di bawah pemain
      lap: 1, frac: 0.42, speed: 213, x: -0.35, time: 38.6, best: 44.8,
      gatesHit: 5, combo: 3, boost: 55, phase: 'racing',
      rivals: { vex: -420, nova: 760, orbit: -1450, pulsar: -1900, ion: -2600 },
      rivalX: { vex: 0.3, nova: -0.2, orbit: 0.45, pulsar: -0.3, ion: 0.2 }
    },
    finish: { // 03-finish.png — LAP 3/3, sprint ke garis finis, POS 1
      lap: 2, frac: 0.985, speed: 261, x: 0.0, time: 96.4, best: 44.8,
      gatesHit: 8, combo: 6, boost: 88, phase: 'racing',
      rivals: { vex: -700, nova: -1250, orbit: -1900, pulsar: -2500, ion: -3200 },
      rivalX: { vex: -0.3, nova: 0.25, orbit: -0.45, pulsar: 0.35, ion: -0.1 }
    },
    end: { // 04-end.png — hasil balapan, P3
      lap: 2, frac: 0.02, speed: 0, x: 0.0, time: 98.7, best: 44.8,
      gatesHit: 8, combo: 6, boost: 34, phase: 'finished',
      rivals: { vex: 2400, nova: 1200, orbit: -900, pulsar: -1600, ion: -2400 },
      rivalX: { vex: -0.2, nova: 0.3, orbit: -0.35, pulsar: 0.25, ion: -0.15 }
    },
    start: { // layar grid / countdown (bukan cover)
      lap: 0, frac: 0.0, speed: 0, x: 0.0, time: 0.0, best: 44.8,
      gatesHit: 0, combo: 1, boost: 100, phase: 'countdown',
      rivals: { vex: 150, nova: 300, orbit: 450, pulsar: 600, ion: 750 },
      rivalX: { vex: -0.4, nova: 0.4, orbit: -0.2, pulsar: 0.2, ion: 0.0 }
    }
  };

  function applyShot(state, rivals) {
    var q = params();
    var name = q.shot || 'cover';
    var preset = SHOTS[name] || SHOTS.cover;
    TRACK_LEN = global.VV.TRACK.length;
    state.shot = name;
    state.lap = preset.lap;
    state.z = preset.frac * TRACK_LEN;
    state.speed = preset.speed;
    state.x = preset.x;
    state.time = preset.time;
    state.best = preset.best;
    state.gatesHit = preset.gatesHit;
    state.combo = preset.combo;
    state.boost = preset.boost;
    state.phase = preset.phase;
    state.countdown = 3;
    state.position = 3;
    state.seed = parseInt(q.seed || '1', 10);
    for (var i = 0; i < rivals.length; i++) {
      var rv = rivals[i];
      var rel = preset.rivals[rv.id] || 0;
      var rz = state.z + rel;
      rv.lap = state.lap;
      if (rz >= TRACK_LEN) { rz -= TRACK_LEN; rv.lap = state.lap + 1; }
      if (rz < 0) { rz += TRACK_LEN; rv.lap = state.lap - 1; }
      rv.z = rz;
      rv.x = preset.rivalX[rv.id] || 0;
      // Kecepatan rival untuk hitung gap: jangan pakai 0 di shot end (gap jadi absurd).
      rv.speed = Math.max(preset.speed, 180) + (rel > 0 ? 4 : -6);
    }
    // Urutan balap dihitung dari jarak total — posisi pemain per shot:
    // cover P3, play P2, finish P1, end P3, start P6.
    state.position = { cover: 3, play: 2, finish: 1, end: 3, start: 6 }[name] || 3;
    state.order = global.VV.runningOrder(state, rivals);
    // Paksa posisi HUD sesuai preset (order dari jarak sudah mendekati; samakan).
    return state;
  }

  global.VV.shots = { applyShot: applyShot, params: params, SHOTS: SHOTS };
})(window);
