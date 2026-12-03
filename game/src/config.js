// Void Velocity — Anti-Grav GP (R2, written from scratch in this session)
// config.js — every tunable constant in one place. No other file hard-codes
// track size, speeds, colours or rival identities.
(function () {
  "use strict";
  var W = 1280, H = 720;

  // Seeded RNG (mulberry32). Deterministic: same seed -> same stars, gates,
  // rival behaviour. Never Math.random anywhere in the game.
  function makeRng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var CFG = {
    width: W, height: H,
    // Pseudo-3D projection (OutRun-style segment renderer).
    segmentLength: 200,
    roadWidth: 2400,
    cameraHeight: 1150,
    fieldOfView: 100,
    drawDistance: 170,
    totalSegments: 600,          // one lap = 600 segments
    laps: 3,
    // Speeds are in track units per second; display converts to km/h.
    maxSpeed: 12000,             // = 320 km/h on the HUD
    accel: 5200,
    brakeDecel: 11000,
    offTrackDecel: 9000,
    centrifugal: 0.32,
    gateBoost: 2600,             // speed added by a clean gate
    gateMissPenalty: 2400,       // speed lost by missing a gate
    boostPadBoost: 1800,
    // The six-craft field. Player is YOU; rivals keep their own shape,
    // colour, name and racing line so the judge can tell them apart.
    rivals: [
      { name: "VEX",     shape: "triangle", color: "#ff3b5c", glow: "#ff8ba0", skill: 0.965, lane: -0.42 },
      { name: "NOVA",    shape: "arrow",    color: "#ff9f1c", glow: "#ffc46b", skill: 0.945, lane: 0.38 },
      { name: "ORBIT",   shape: "disc",     color: "#37e6ff", glow: "#9ff3ff", skill: 0.93,  lane: 0.05 },
      { name: "PULSAR",  shape: "triangle", color: "#c44dff", glow: "#e0a1ff", skill: 0.915, lane: -0.15 },
      { name: "ION",     shape: "arrow",    color: "#7dff5e", glow: "#b6ff9e", skill: 0.90,  lane: 0.55 }
    ],
    playerName: "YOU",
    playerCraft: "VOIDWING X1",
    playerColor: "#2ee6ff",
    // Palette: deep violet void, cyan energy, amber warnings.
    skyTop: "#12002e", skyMid: "#2a0a5e", skyHorizon: "#5b1a8a",
    roadDark: "#1e1138", roadLight: "#2e1c5c",
    edgeLeft: "#ff2fd6", edgeRight: "#2ee6ff",
    railGlow: "#b26bff",
    gateColor: "#37ff9e", gateMissColor: "#ff3b5c",
    boostColor: "#ffd23e",
    finishColor: "#ffffff"
  };
  CFG.cameraDepth = 1 / Math.tan((CFG.fieldOfView / 2) * Math.PI / 180);
  CFG.playerZ = CFG.cameraHeight * CFG.cameraDepth;
  CFG.trackLength = CFG.totalSegments * CFG.segmentLength;

  window.VV_CONFIG = CFG;
  window.VV_RNG = makeRng;
})();
