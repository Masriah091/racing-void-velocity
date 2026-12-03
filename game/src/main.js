// main.js — game loop, states (title / countdown / race / results), pause.
// Fixed timestep (1/60) so a screenshot shot replays the same way every time.
(function () {
  "use strict";
  var CFG = window.VV_CONFIG, CAR = window.VV_CAR, RENDER = window.VV_RENDER,
    INPUT = window.VV_INPUT, SHOTS = window.VV_SHOTS, AUDIO = window.VV_AUDIO;

  var canvas = document.getElementById("game");
  canvas.width = CFG.width; canvas.height = CFG.height;
  var ctx = canvas.getContext("2d");

  var params = new URLSearchParams(window.location.search);
  var shotName = params.get("shot") || "";
  var seed = parseInt(params.get("seed") || "7", 10) || 7;
  // freeze=1: render exactly one frame of the preset state, never advancing
  // the simulation — the screenshot is then bit-deterministic for the shot.
  var freeze = params.get("freeze") === "1";

  var state = CAR.createRace(seed);
  var mode = "title";       // title | countdown | race | results
  var paused = false;
  var shotConfig = null;

  if (shotName) {
    shotConfig = SHOTS.applyShot(state, shotName, seed);
    mode = shotConfig.mode;
    if (shotConfig.mode === "race") { state.countdown = 0; }
  } else {
    CAR.resetToGrid(state);
  }

  var last = performance.now(), acc = 0, lastGateFlash = "";
  function frame(now) {
    requestAnimationFrame(frame);
    if (freeze && shotName) { RENDER.render(ctx, state, mode, 0); return; }
    var dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (paused) { RENDER.render(ctx, state, mode === "results" ? "results" : (mode === "title" ? "title" : "race"), 0); return; }
    acc += dt;
    var step = 1 / 60, steer = 0;
    while (acc >= step) {
      acc -= step;
      if (INPUT.pausePressed) { INPUT.pausePressed = false; paused = !paused; }
      if (INPUT.mutePressed) { INPUT.mutePressed = false; AUDIO.toggleMute(); }
      if (mode === "title") {
        if (INPUT.startPressed) {
          INPUT.startPressed = false; AUDIO.unlock();
          mode = "countdown"; state.countdown = 3; state.time = 0;
        }
      } else if (mode === "countdown") {
        state.countdown -= step; state.time += step;
        if (state.countdown <= 0) { mode = "race"; state.goFlash = 1; }
      } else if (mode === "race") {
        if (INPUT.left) steer -= 1;
        if (INPUT.right) steer += 1;
        CAR.update(state, INPUT, step);
        if (state.gateFlashT > 0 && state.gateFlash !== lastGateFlash) {
          lastGateFlash = state.gateFlash;
          if (state.gateFlash.indexOf("MISSED") >= 0) AUDIO.miss(); else AUDIO.gate();
        }
        if (state.boosting) AUDIO.boost();
        AUDIO.setEngine(state.speed / CFG.maxSpeed, state.boosting);
        if (state.finished) { mode = "results"; AUDIO.finish(); }
      } else if (mode === "results") {
        if (INPUT.startPressed) {
          INPUT.startPressed = false;
          state = CAR.createRace(seed); CAR.resetToGrid(state);
          mode = "countdown"; state.countdown = 3;
        }
      }
      if (mode === "title" && !shotName) state.time += step; // title shimmer
    }
    INPUT.clicked = false; INPUT.startPressed = mode === "title" ? INPUT.startPressed : false;
    RENDER.render(ctx, state, mode, steer);
  }
  requestAnimationFrame(frame);
})();
