// Void Velocity — rivals.js
// AI rival: kecepatan dasar beda-beda, offset lateral berayun, urutan balap (gap detik),
// dan logika gerbang (rival juga bisa meleset gerbang = melambat).
(function (global) {
  'use strict';
  var C = global.VV.CONFIG;

  // Kecepatan dasar tiap rival (km/h tampilan) — field rapat: selisih kecil.
  var BASE_SPEED = { vex: 251, nova: 249, orbit: 243, pulsar: 240, ion: 236 };

  function makeRivals() {
    var list = [];
    for (var i = 1; i < global.VV.RACERS.length; i++) {
      var r = global.VV.RACERS[i];
      list.push({
        id: r.id, name: r.name, craft: r.craft, shape: r.shape,
        color: r.color, dark: r.dark,
        z: 0, x: 0, lap: 0, speed: BASE_SPEED[r.id] || 240,
        baseSpeed: BASE_SPEED[r.id] || 240,
        wobble: 0.4 + i * 0.35, wobbleSpeed: 0.5 + i * 0.13,
        gateMisses: 0
      });
    }
    return list;
  }

  // Gerakkan rival maju; z dalam satuan trek (bukan lap). dt detik.
  function updateRivals(rivals, dt, time) {
    for (var i = 0; i < rivals.length; i++) {
      var r = rivals[i];
      var wob = Math.sin(time * r.wobbleSpeed + i * 1.7) * r.wobble;
      r.x += (wob - r.x) * Math.min(1, dt * 1.4);
      // Rival melambat sebentar tiap melewati gerbang yang ia meleset (deterministik).
      var seg = global.VV.findSegment(r.z);
      var target = r.baseSpeed;
      if (seg.gate && Math.abs(r.x) > 0.55) target = r.baseSpeed * 0.82;
      r.speed += (target - r.speed) * Math.min(1, dt * 2);
      r.z += (r.speed / 3.6) * 14 * dt; // skala: km/h -> unit trek/detik
      if (r.z >= global.VV.TRACK.length) { r.z -= global.VV.TRACK.length; r.lap++; }
    }
  }

  // Urutan balap dari jarak total (lap * panjang + z). Kembalikan array {id, gapDetik}.
  // gap dihitung vs pemimpin, dalam detik (jarak / kecepatan pemimpin).
  function runningOrder(player, rivals) {
    var trackLen = global.VV.TRACK.length;
    var all = [{ id: 'you', name: 'YOU', dist: player.lap * trackLen + player.z, speed: player.speed }];
    for (var i = 0; i < rivals.length; i++) {
      all.push({ id: rivals[i].id, name: rivals[i].name, dist: rivals[i].lap * trackLen + rivals[i].z, speed: rivals[i].speed });
    }
    all.sort(function (a, b) { return b.dist - a.dist; });
    var lead = all[0];
    for (var j = 0; j < all.length; j++) {
      all[j].pos = j + 1;
      all[j].gap = j === 0 ? 0 : (lead.dist - all[j].dist) / ((lead.speed / 3.6) * 14);
    }
    return all;
  }

  global.VV.makeRivals = makeRivals;
  global.VV.updateRivals = updateRivals;
  global.VV.runningOrder = runningOrder;
})(window);
