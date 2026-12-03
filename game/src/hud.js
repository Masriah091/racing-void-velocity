// Void Velocity — hud.js
// HUD DOM: chip atas (LAP / SPEED / POSITION / TIME+BEST / GATE+COMBO / BOOST),
// running order BESAR di kanan (satu label per pembalap — "YOU" sekali saja),
// speed raksasa + boost bar kanan bawah, banner FINAL LAP / countdown / hasil.
(function (global) {
  'use strict';

  var el = {};
  var ORDER_COLORS = { YOU: '#19e3ff', VEX: '#ff3b4d', NOVA: '#ffd23b', ORBIT: '#7ef0ff', PULSAR: '#c77dff', ION: '#3bff7a' };

  function init() {
    var ids = ['lap', 'speed', 'pos', 'time', 'best', 'gate', 'combo', 'boostpct', 'bigspeed', 'boostbar', 'order', 'banner', 'subtitle', 'results', 'res-pos', 'res-time', 'res-best', 'res-gate', 'res-title'];
    for (var i = 0; i < ids.length; i++) el[ids[i]] = document.getElementById('hud-' + ids[i]);
  }

  function fmtTime(sec) {
    var m = Math.floor(sec / 60);
    var s = sec - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
  }

  function update(state) {
    el.lap.textContent = (state.lap + 1) + '/3';
    el.speed.textContent = Math.round(state.speed) + ' km/h';
    el.pos.textContent = state.position + '/6';
    el.time.textContent = fmtTime(state.time);
    el.best.textContent = 'BEST ' + fmtTime(state.best);
    el.gate.textContent = state.gatesHit;
    el.combo.textContent = String(state.combo);
    el.boostpct.textContent = 'BOOST ' + Math.round(state.boost) + '%';
    el.bigspeed.textContent = Math.round(state.speed);
    el.boostbar.style.width = Math.round(state.boost) + '%';
    el.subtitle.textContent = state.craftName + ' · SECTOR: VOID CIRCUIT';

    // Running order — SATU baris per pembalap, nama sekali (YOU tanpa "(YOU)").
    var html = '<div class="order-title">RUNNING ORDER</div>';
    var order = state.order;
    for (var i = 0; i < order.length; i++) {
      var o = order[i];
      var gap = i === 0 ? 'LEADER' : '+' + o.gap.toFixed(1) + 's';
      var cls = o.id === 'you' ? 'order-row you' : 'order-row';
      html += '<div class="' + cls + '"><span class="dot" style="background:' + ORDER_COLORS[o.name] + '"></span>' +
        '<span class="onum">' + o.pos + '</span><span class="oname">' + o.name + '</span>' +
        '<span class="ogap">' + gap + '</span></div>';
    }
    el.order.innerHTML = html;

    // Banner tengah.
    if (state.phase === 'countdown') {
      el.banner.style.display = 'block';
      el.banner.textContent = state.countdown > 0 ? String(state.countdown) : 'GO!';
      el.banner.className = 'banner go';
    } else if (state.phase === 'finished') {
      el.banner.style.display = 'none';
      el.results.style.display = 'block';
      el['res-title'].textContent = state.position === 1 ? '🏆 RACE WON — VOID VELOCITY' : 'RACE COMPLETE — VOID VELOCITY';
      el['res-pos'].textContent = 'P' + state.position + ' / 6';
      el['res-time'].textContent = fmtTime(state.time);
      el['res-best'].textContent = fmtTime(state.best);
      el['res-gate'].textContent = state.gatesHit + ' / 8 · COMBO x' + state.combo;
    } else if (state.lap === 2) {
      el.banner.style.display = 'block';
      el.banner.textContent = 'FINAL LAP';
      el.banner.className = 'banner final';
    } else {
      el.banner.style.display = 'none';
      el.results.style.display = 'none';
    }
    if (state.phase !== 'finished') el.results.style.display = 'none';
  }

  global.VV.hud = { init: init, update: update, fmtTime: fmtTime };
})(window);
