// audio.js — fully synthesised WebAudio: engine hum, gate chime, boost
// sweep, finish fanfare. No audio files, no network. Silent until the
// player interacts; every call is guarded so headless shots never break.
(function () {
  "use strict";
  var ctx = null, engineOsc = null, engineGain = null, muted = false;
  function ensure() {
    if (ctx) return true;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = "sawtooth"; engineOsc.frequency.value = 55;
      engineGain = ctx.createGain(); engineGain.gain.value = 0;
      engineOsc.connect(engineGain); engineGain.connect(ctx.destination);
      engineOsc.start();
      return true;
    } catch (e) { ctx = null; return false; }
  }
  function blip(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    try {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || "sine"; o.frequency.value = freq;
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
      g.gain.setValueAtTime(vol || 0.12, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + dur);
    } catch (e) { /* audio is decoration, never fatal */ }
  }
  window.VV_AUDIO = {
    unlock: ensure,
    setEngine: function (ratio, boosting) {
      if (!ensure() || muted) { if (engineGain) engineGain.gain.value = 0; return; }
      try {
        engineOsc.frequency.value = 50 + ratio * 160 + (boosting ? 40 : 0);
        engineGain.gain.value = 0.035 + ratio * 0.03;
      } catch (e) { /* ignore */ }
    },
    gate: function () { blip(880, 0.18, "sine", 0.14, 1320); blip(1320, 0.22, "sine", 0.08, 1760); },
    miss: function () { blip(220, 0.3, "square", 0.07, 110); },
    boost: function () { blip(300, 0.45, "sawtooth", 0.08, 1200); },
    finish: function () {
      [523, 659, 784, 1046].forEach(function (f, i) {
        setTimeout(function () { blip(f, 0.35, "triangle", 0.14); }, i * 130);
      });
    },
    toggleMute: function () { muted = !muted; return muted; },
    isMuted: function () { return muted; }
  };
})();
