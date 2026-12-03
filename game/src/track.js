// track.js — the floating Void Circuit: one lap of hand-built sections.
// Builds the segment list (curve + elevation per segment), places energy
// gates, boost pads, brake boards and light posts, and answers "which
// segment is at distance z" plus a minimap polyline.
(function () {
  "use strict";
  var CFG = window.VV_CONFIG;

  function lastY() {
    var s = SEGMENTS[SEGMENTS.length - 1];
    return s ? s.p2.y : 0;
  }
  function addSegment(curve, y) {
    var n = SEGMENTS.length;
    SEGMENTS.push({
      index: n,
      curve: curve,
      p1: { y: lastY(), z: n * CFG.segmentLength },
      p2: { y: y, z: (n + 1) * CFG.segmentLength },
      gate: null,        // { x, passed, id } — energy gate arch
      boost: false,      // boost pad strip on the road
      brake: false,      // braking-zone chevrons + BRAKE EARLY board
      post: 0,           // light post side: -1 left, 1 right, 0 none
      arch: false,       // light arch over the road
      color: (Math.floor(n / 3) % 2 === 0) ? "dark" : "light"
    });
  }
  // enter/hold/leave smoothing for a curve + elevation change over a section.
  function addRoad(enter, hold, leave, curve, dy) {
    var startY = lastY(), total = enter + hold + leave, i, y;
    for (i = 0; i < enter; i++) {
      y = startY + dy * (i / total) * (i / enter) * 0.5;
      addSegment(curve * (i / enter), y);
    }
    for (i = 0; i < hold; i++) {
      y = startY + dy * ((enter + i) / total);
      addSegment(curve, y);
    }
    for (i = 0; i < leave; i++) {
      y = startY + dy * ((enter + hold + i) / total);
      addSegment(curve * (1 - i / leave), y);
    }
  }

  var SEGMENTS = [];
  function buildTrack() {
    // Lap layout (600 segments). Curves: + = right, - = left.
    addRoad(30, 40, 30, 0, 0);        // 0–99   start/finish straight
    addRoad(20, 30, 20, 2, 300);      // 100–169 gentle right, rising
    addRoad(20, 20, 20, -2, -300);    // 170–229 left sweeper, diving
    addRoad(10, 25, 10, 0, 500);      // 230–274 climb straight
    addRoad(15, 30, 15, 4, 200);      // 275–334 HARD RIGHT (brake!)
    addRoad(15, 25, 15, -4, -200);    // 335–389 HARD LEFT (brake!)
    addRoad(20, 30, 20, 1, 0);        // 390–449 S-curve right
    addRoad(20, 30, 20, -1, 0);       // 450–509 S-curve left
    addRoad(10, 15, 10, 0, -500);     // 510–544 drop straight
    addRoad(15, 20, 15, 3, 100);      // 545–594 final right, home straight
    while (SEGMENTS.length < CFG.totalSegments) addSegment(0, lastY());
    // Brake zones: flag the 12 segments before each hard curve.
    [263, 323].forEach(function (at) {
      for (var i = at; i < at + 12 && i < SEGMENTS.length; i++) SEGMENTS[i].brake = true;
    });
    // Energy gates: every 40 segments from 30, seeded lateral offset.
    var rng = window.VV_RNG(20261203);
    for (var g = 30, id = 1; g < CFG.totalSegments; g += 40, id++) {
      SEGMENTS[g].gate = { x: (rng() * 1.1 - 0.55), passed: false, id: id, hit: 0 };
    }
    // Boost pads: 3-segment strips, seeded lane.
    for (var b = 55; b < CFG.totalSegments; b += 65) {
      for (var k = 0; k < 3; k++) SEGMENTS[b + k].boost = true;
      SEGMENTS[b].boostLane = rng() * 0.8 - 0.4;
    }
    // Light posts every 8 segments, alternating sides; arches every 25.
    for (var s = 0; s < CFG.totalSegments; s++) {
      if (s % 8 === 0) SEGMENTS[s].post = (Math.floor(s / 8) % 2 === 0) ? -1 : 1;
      if (s % 25 === 12) SEGMENTS[s].arch = true;
    }
    // Finish gate: hologram arch on the start/finish straight (segment 4).
    SEGMENTS[4].gate = { x: 0, passed: false, id: 0, hit: 0, finish: true };
  }
  buildTrack();

  // Minimap: integrate the curve into a flat 2-D loop polyline.
  function minimapPoints() {
    var pts = [], x = 0, y = 0, a = -Math.PI / 2, i, seg;
    for (i = 0; i < CFG.totalSegments; i += 2) {
      seg = SEGMENTS[i];
      a += seg.curve * 0.028;
      x += Math.cos(a) * 2; y += Math.sin(a) * 2;
      pts.push([x, y]);
    }
    return pts;
  }

  window.VV_TRACK = {
    segments: SEGMENTS,
    length: CFG.trackLength,
    segmentAt: function (z) {
      var idx = Math.floor(z / CFG.segmentLength) % CFG.totalSegments;
      return SEGMENTS[(idx + CFG.totalSegments) % CFG.totalSegments];
    },
    minimap: minimapPoints()
  };
})();
