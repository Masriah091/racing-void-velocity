// Void Velocity — audio.js
// Suara sintetis WebAudio (tanpa file): dengung anti-grav, chime gerbang, whoosh boost.
// Dibuat hanya setelah interaksi pertama (autoplay policy); shot diam.
(function (global) {
  'use strict';
  var ctx = null, humOsc = null, humGain = null, started = false;

  function ensure() {
    if (started) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      humOsc = ctx.createOscillator();
      humOsc.type = 'sawtooth';
      humOsc.frequency.value = 55;
      var filt = ctx.createBiquadFilter();
      filt.type = 'lowpass'; filt.frequency.value = 320;
      humGain = ctx.createGain(); humGain.gain.value = 0.0;
      humOsc.connect(filt); filt.connect(humGain); humGain.connect(ctx.destination);
      humOsc.start();
      started = true;
    } catch (e) { /* audio opsional */ }
  }

  function setHum(speedKmh, boosting) {
    if (!started) return;
    var t = ctx.currentTime;
    humOsc.frequency.setTargetAtTime(48 + speedKmh * 0.55, t, 0.1);
    humGain.gain.setTargetAtTime(boosting ? 0.075 : 0.045, t, 0.15);
  }

  function blip(freq, dur, vol, type) {
    if (!started) return;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(vol || 0.12, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (dur || 0.18));
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + (dur || 0.18));
  }

  function gateChime(ok) {
    if (ok) { blip(880, 0.14, 0.14); setTimeout(function () { blip(1318, 0.2, 0.12); }, 90); }
    else blip(180, 0.3, 0.14, 'square');
  }
  function boostWhoosh() { blip(300, 0.35, 0.1, 'sawtooth'); }
  function lapFanfare() { [523, 659, 784].forEach(function (f, i) { setTimeout(function () { blip(f, 0.25, 0.13); }, i * 110); }); }

  global.VV.audio = { ensure: ensure, setHum: setHum, gateChime: gateChime, boostWhoosh: boostWhoosh, lapFanfare: lapFanfare };
})(window);
