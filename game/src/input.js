// Void Velocity — input.js
// Keyboard (panah/WASD + spasi boost + R respawn) dan klik mouse untuk menu.
(function (global) {
  'use strict';

  var keys = {};
  var pressed = {}; // sekali-tekan (edge)

  function bind() {
    window.addEventListener('keydown', function (e) {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].indexOf(e.key) !== -1) e.preventDefault();
      if (!keys[e.key]) pressed[e.key] = true;
      keys[e.key] = true;
    });
    window.addEventListener('keyup', function (e) { keys[e.key] = false; });
    window.addEventListener('blur', function () { keys = {}; });
  }

  function down() {
    return keys['ArrowUp'] || keys['w'] || keys['W'];
  }
  function brake() {
    return keys['ArrowDown'] || keys['s'] || keys['S'];
  }
  function steer() {
    var l = keys['ArrowLeft'] || keys['a'] || keys['A'] ? -1 : 0;
    var r = keys['ArrowRight'] || keys['d'] || keys['D'] ? 1 : 0;
    return l + r;
  }
  function boostHeld() { return !!keys[' ']; }
  function consume(key) {
    var v = !!pressed[key];
    pressed[key] = false;
    return v;
  }
  function anyKey() {
    for (var k in keys) if (keys[k]) return true;
    return false;
  }
  function clearPressed() { pressed = {}; }

  global.VV.input = { bind: bind, up: down, brake: brake, steer: steer, boostHeld: boostHeld, consume: consume, anyKey: anyKey, clearPressed: clearPressed };
})(window);
