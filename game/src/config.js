// Void Velocity — Anti-Grav GP · config.js
// Satu-satunya tempat konstanta tuning + definisi pembalap + daftar gerbang.
// Semua angka ditulis untuk build R4 ini (LAP 2/3, 247 km/h, 6 craft).
(function (global) {
  'use strict';

  // Seeded RNG (mulberry32) — deterministik untuk shot & bintang.
  function makeRng(seed) {
    var s = seed >>> 0;
    return function () {
      s |= 0; s = (s + 0x6D2B79F5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var CONFIG = {
    title: 'VOID VELOCITY',
    subtitle: 'ANTI-GRAV GP',
    circuitName: 'VOID CIRCUIT',
    laps: 3,
    segmentLength: 200,
    segmentCount: 240,
    roadWidth: 2200,
    cameraHeight: 700,
    fieldOfView: 100,
    drawDistance: 170,
    maxSpeed: 282,          // km/h tampilan (261 puncak finis, 247 cover)
    accel: 62,
    brake: 150,
    decel: 38,
    offTrackDecel: 95,
    centrifugal: 0.32,
    playerZ: 0,             // dihitung di track.js dari cameraHeight
    colors: {
      skyTop: '#1a0533',
      skyMid: '#3b0a6e',
      skyLow: '#12022b',
      roadDark: '#241a4d',
      roadLight: '#2e2160',
      edgeLeft: '#ff2fb3',
      edgeRight: '#19e3ff',
      grassDark: '#160a33',
      grassLight: '#1d0d40',
      gate: '#2affc4',
      gateMiss: '#ff4d6d',
      boostPad: '#ffe14d'
    }
  };

  // 6 craft — pemain + 5 rival. Bentuk & warna beda-beda (siluet mudah dibedakan).
  var RACERS = [
    { id: 'you',    name: 'YOU',      craft: 'VOIDWING X1', shape: 'dart',   color: '#19e3ff', dark: '#0a7ea6' },
    { id: 'vex',    name: 'VEX',      craft: 'RAZORFIN',    shape: 'arrow',  color: '#ff3b4d', dark: '#8f1220' },
    { id: 'nova',   name: 'NOVA',     craft: 'SOLARIS',     shape: 'disc',   color: '#ffd23b', dark: '#9c7a00' },
    { id: 'orbit',  name: 'ORBIT',    craft: 'HALO RING',   shape: 'ring',   color: '#7ef0ff', dark: '#2a7d8f' },
    { id: 'pulsar', name: 'PULSAR',   craft: 'QUASAR',      shape: 'wedge',  color: '#c77dff', dark: '#5f2a9e' },
    { id: 'ion',    name: 'ION',      craft: 'SPARKJET',     shape: 'dart',   color: '#3bff7a', dark: '#0f7a33' }
  ];

  // Gerbang energi: segmen (dalam satu lap) tempat gerbang berdiri.
  // Lewat tengah gerbang = +combo & +boost; meleset = melambat.
  var GATES = [18, 46, 74, 102, 131, 159, 188, 216];

  // Boost pad: segmen tempat pad kuning di aspal.
  var BOOST_PADS = [30, 88, 145, 202];

  // Rambu rem: segmen tempat papan "BRAKE EARLY!" berdiri di pinggir.
  var BRAKE_BOARDS = [58, 118, 176, 228];

  global.VV = global.VV || {};
  global.VV.CONFIG = CONFIG;
  global.VV.RACERS = RACERS;
  global.VV.GATES = GATES;
  global.VV.BOOST_PADS = BOOST_PADS;
  global.VV.BRAKE_BOARDS = BRAKE_BOARDS;
  global.VV.makeRng = makeRng;
})(window);
