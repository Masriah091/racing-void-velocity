// input.js — keyboard (arrows/WASD, Space boost, P pause, M mute) + mouse.
// One shared object; the game loop reads it, shots override it.
(function () {
  "use strict";
  var input = {
    left: false, right: false, up: false, down: false, boost: false,
    autopilot: false, targetSpeed: 0,
    clicked: false, clickX: 0, clickY: 0,
    pausePressed: false, mutePressed: false, startPressed: false
  };
  var KEYMAP = {
    ArrowLeft: "left", KeyA: "left",
    ArrowRight: "right", KeyD: "right",
    ArrowUp: "up", KeyW: "up",
    ArrowDown: "down", KeyS: "down",
    Space: "boost"
  };
  window.addEventListener("keydown", function (e) {
    if (KEYMAP[e.code]) { input[KEYMAP[e.code]] = true; e.preventDefault(); }
    if (e.code === "KeyP") input.pausePressed = true;
    if (e.code === "KeyM") input.mutePressed = true;
    if (e.code === "Enter" || e.code === "Space") input.startPressed = true;
  });
  window.addEventListener("keyup", function (e) {
    if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false;
  });
  window.addEventListener("mousedown", function (e) {
    input.clicked = true; input.clickX = e.clientX; input.clickY = e.clientY;
    input.startPressed = true;
  });
  window.VV_INPUT = input;
})();
