// Void Velocity — track.js
// Membangun sirkuit melayang: daftar segmen (kurva + elevasi), gerbang, boost pad,
// papan rem, dan garis finis. Proyeksi perspektif pseudo-3D ditulis di render.js.
(function (global) {
  'use strict';
  var C = global.VV.CONFIG;

  // Bagian trek: [panjangSegmen, kurva, bukit]. Kurva +/- = belok kanan/kiri.
  var SECTIONS = [
    [28, 0, 0],      // lurus start / finis
    [22, 2, 6],      // naik + belok kanan lembut
    [18, -3, -4],    // turun + belok kiri
    [24, 4, 0],      // kanan tajam (zona rem)
    [16, 0, 10],     // tanjakan terowongan cahaya
    [26, -4, -6],    // kiri panjang menurun
    [20, 1, 0],      // S kanan kecil
    [18, -2, 4],     // kiri + naik
    [24, 3, -8],     // kanan menurun
    [18, 0, 0],      // lurus boost
    [26, -5, 2]      // kiri tajam ke garis finis
  ];

  function buildTrack() {
    var segments = [];
    var rng = global.VV.makeRng(20261203);
    var y = 0, dy = 0;
    var total = 0;
    for (var s = 0; s < SECTIONS.length; s++) {
      var len = SECTIONS[s][0], curve = SECTIONS[s][1], hill = SECTIONS[s][2];
      for (var i = 0; i < len; i++) {
        var idx = segments.length;
        // Elevasi: naik/turun halus mengikuti hill, diratakan di ujung bagian.
        var t = i / len;
        var targetDy = hill * (1 - Math.abs(t - 0.5) * 2) * 0.9;
        dy += (targetDy - dy) * 0.12;
        y += dy * 14;
        segments.push({
          index: idx,
          curve: curve,
          y: y,
          gate: global.VV.GATES.indexOf(idx) !== -1,
          gateNo: global.VV.GATES.indexOf(idx) + 1,
          boostPad: global.VV.BOOST_PADS.indexOf(idx) !== -1,
          brakeBoard: global.VV.BRAKE_BOARDS.indexOf(idx) !== -1,
          finish: idx === 0,
          // Bintang / tiang lampu pinggir: posisi acak deterministik.
          lamp: rng() < 0.55 ? (rng() < 0.5 ? -1 : 1) : 0,
          lampHue: rng() < 0.5 ? '#ff2fb3' : '#19e3ff'
        });
      }
      total += len;
    }
    // Ratakan ujung ke awal supaya loop mulus (lap tertutup).
    var drift = segments[segments.length - 1].y;
    for (var j = 0; j < segments.length; j++) {
      segments[j].y -= drift * (j / segments.length);
    }
    return { segments: segments, length: segments.length * C.segmentLength, count: segments.length };
  }

  var TRACK = buildTrack();
  C.cameraDepth = 1 / Math.tan((C.fieldOfView / 2) * Math.PI / 180);
  C.playerZ = C.cameraHeight * C.cameraDepth;

  function findSegment(z) {
    var idx = Math.floor(z / C.segmentLength) % TRACK.count;
    if (idx < 0) idx += TRACK.count;
    return TRACK.segments[idx];
  }

  function segmentAtLap(lapFraction) {
    var z = lapFraction * TRACK.length;
    return findSegment(z);
  }

  global.VV.TRACK = TRACK;
  global.VV.findSegment = findSegment;
  global.VV.segmentAtLap = segmentAtLap;
})(window);
