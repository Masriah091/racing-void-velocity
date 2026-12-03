// Void Velocity — render.js
// Semua gambar: langit bintang + planet bercincin, jalan pseudo-3D (proyeksi segmen),
// gerbang energi, boost pad, papan rem, garis finis, craft rival + craft pemain,
// garis gerak, dan minimap sirkuit.
(function (global) {
  'use strict';
  var C = global.VV.CONFIG;
  var W = 1280, H = 720;

  var canvas, ctx, mini, mctx;
  var stars = [];

  function init() {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    mini = document.getElementById('minimap');
    mctx = mini.getContext('2d');
    var rng = global.VV.makeRng(777);
    for (var i = 0; i < 240; i++) {
      stars.push({ x: rng(), y: rng() * 0.55, r: rng() * 1.6 + 0.4, tw: rng() * 6.28 });
    }
  }

  function project(p, cameraX, cameraY, cameraZ) {
    var camZ = p.z - cameraZ;
    if (camZ <= 0.1) camZ = 0.1;
    var scale = C.cameraDepth / camZ;
    return {
      x: W / 2 + scale * (p.x - cameraX) * W / 2,
      y: H / 2 - scale * (p.y - cameraY) * H / 2,
      w: scale * C.roadWidth * W / 2,
      scale: scale,
      clip: H / 2 - scale * (p.y - cameraY) * H / 2
    };
  }

  function poly(x1, y1, x2, y2, x3, y3, x4, y4, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
    ctx.closePath(); ctx.fill();
  }

  function drawSky(time, curveAccum) {
    var g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
    g.addColorStop(0, C.colors.skyTop);
    g.addColorStop(0.55, C.colors.skyMid);
    g.addColorStop(1, C.colors.skyLow);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H * 0.62);
    // Bintang (parallax ringan mengikuti belokan).
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var sx = ((s.x * W - curveAccum * 30) % W + W) % W;
      var a = 0.45 + 0.55 * Math.abs(Math.sin(time * 0.7 + s.tw));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx, s.y * H, s.r, s.r);
    }
    ctx.globalAlpha = 1;
    // Planet bercincin — kiri atas, JAUH dari running order (kanan atas).
    var px = 235, py = 132, pr = 58;
    var pg = ctx.createRadialGradient(px - 18, py - 18, 6, px, py, pr);
    pg.addColorStop(0, '#e8b4ff'); pg.addColorStop(0.5, '#9d4edd'); pg.addColorStop(1, '#5a189a');
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.arc(px, py, pr, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,120,0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(px, py + 6, pr + 42, 13, -0.22, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,214,120,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(px, py + 6, pr + 56, 18, -0.22, 0, 6.29); ctx.stroke();
    // Nebula ungu samar.
    ctx.fillStyle = 'rgba(190,90,255,0.10)';
    ctx.beginPath(); ctx.ellipse(880, 90, 180, 42, 0.15, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(620, 150, 130, 30, -0.1, 0, 6.29); ctx.fill();
  }

  // Gambar satu craft (segitiga/panah/cakram/cincin/baji) menghadap ke atas.
  function drawCraftShape(shape, cx, cy, s, color, dark, glow) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.shadowColor = color; ctx.shadowBlur = glow ? 18 : 6;
    ctx.fillStyle = color;
    ctx.strokeStyle = dark; ctx.lineWidth = Math.max(1.5, s * 0.06);
    ctx.beginPath();
    if (shape === 'dart' || shape === 'arrow') {
      ctx.moveTo(0, -s); ctx.lineTo(s * 0.72, s * 0.7); ctx.lineTo(s * 0.28, s * 0.35);
      ctx.lineTo(0, s * 0.55); ctx.lineTo(-s * 0.28, s * 0.35); ctx.lineTo(-s * 0.72, s * 0.7);
    } else if (shape === 'disc') {
      ctx.ellipse(0, 0, s * 0.8, s * 0.95, 0, 0, 6.29);
    } else if (shape === 'ring') {
      ctx.moveTo(0, -s); ctx.lineTo(s * 0.6, 0); ctx.lineTo(0, s); ctx.lineTo(-s * 0.6, 0);
    } else { // wedge
      ctx.moveTo(0, -s); ctx.lineTo(s * 0.85, s * 0.8); ctx.lineTo(-s * 0.85, s * 0.8);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    if (shape === 'ring') {
      ctx.beginPath(); ctx.arc(0, 0, s * 0.34, 0, 6.29);
      ctx.fillStyle = '#ffffff'; ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(0, -s * 0.08, s * 0.22, 0, 6.29);
      ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fill();
    }
    ctx.restore();
  }

  function drawGateFrame(x1, y1, w1, x2, y2, w2, label, color) {
    // Dua tiang + balok atas melintang jalan.
    ctx.strokeStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 14;
    ctx.lineWidth = Math.max(3, w1 * 0.02);
    ctx.beginPath();
    ctx.moveTo(x1 - w1, y1); ctx.lineTo(x2 - w2, y2);
    ctx.moveTo(x1 + w1, y1); ctx.lineTo(x2 + w2, y2);
    ctx.moveTo(x1 - w1, y1); ctx.lineTo(x1 + w1, y1);
    ctx.stroke();
    ctx.shadowBlur = 0;
    // Bola ujung.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x1 - w1, y1, Math.max(3, w1 * 0.03), 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(x1 + w1, y1, Math.max(3, w1 * 0.03), 0, 6.29); ctx.fill();
    if (label) {
      ctx.fillStyle = color;
      ctx.font = 'bold ' + Math.max(13, Math.round(w1 * 0.11)) + 'px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(label, x1, y1 - Math.max(10, w1 * 0.06));
    }
  }

  function drawFinishGantry(x1, y1, w1) {
    // Gapura finis: catur + tulisan FINISH besar. Lebar di-clamp supaya saat
    // sangat dekat (sprint finis) tidak jadi pita hitam selebar layar.
    var w = Math.min(w1, 640);
    ctx.save();
    ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 16;
    ctx.fillStyle = '#0a0a12';
    ctx.fillRect(x1 - w, y1 - w * 0.34, w * 2, w * 0.1);
    for (var i = 0; i < 16; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : '#111111';
      ctx.fillRect(x1 - w + i * (w * 2 / 16), y1 - w * 0.24, w * 2 / 16, w * 0.1);
    }
    ctx.fillStyle = '#ffe14d';
    ctx.font = 'bold ' + Math.max(16, Math.round(w * 0.16)) + 'px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('★ FINISH ★', x1, y1 - w * 0.42);
    ctx.restore();
  }

  function drawRoad(state, time) {
    var segs = global.VV.TRACK.segments;
    var n = global.VV.TRACK.count;
    var baseSeg = global.VV.findSegment(state.z);
    var basePct = (state.z % C.segmentLength) / C.segmentLength;
    var playerSeg = global.VV.findSegment(state.z + state.playerZoffset);
    var playerPct = ((state.z + state.playerZoffset) % C.segmentLength) / C.segmentLength;
    var playerY = playerSeg.y + playerPct * 0; // elevasi pemain mengikuti segmennya
    var camX = state.x * C.roadWidth;
    var camY = playerY + C.cameraHeight;
    var x = 0, dx = -(baseSeg.curve * basePct);
    var maxY = H;

    // Kumpulkan sprite rival yang terlihat (depan pemain) untuk digambar sesudah jalan.
    var sprites = [];

    for (var i = 0; i < C.drawDistance; i++) {
      var seg = segs[(baseSeg.index + i) % n];
      var segLooped = seg.index < baseSeg.index;
      var camZ = state.z - (segLooped ? global.VV.TRACK.length : 0);
      var p1 = project({ x: 0, y: seg.y, z: seg.index * C.segmentLength }, camX - x, camY, camZ);
      var p2 = project({ x: 0, y: seg.y, z: (seg.index + 1) * C.segmentLength }, camX - x - dx, camY, camZ);
      x += dx; dx += seg.curve;
      // Rival di segmen ini — kumpulkan SEBELUM clip (rival dekat bisa di bawah
      // tepi segmennya tapi tetap terlihat), posisi dari jaraknya sendiri.
      for (var ri = 0; ri < state.rivals.length; ri++) {
        var rv = state.rivals[ri];
        var rseg = global.VV.findSegment(rv.z);
        if (rseg.index === seg.index) {
          var rel = rv.z - state.z;
          if (rel < 0) rel += global.VV.TRACK.length;
          if (rel > 40 && rel < C.drawDistance * C.segmentLength) {
            var sc2 = C.cameraDepth / rel;
            var sy2 = H / 2 + sc2 * (camY - rseg.y) * H / 2;
            sprites.push({ rv: rv, scale: sc2, x: p1.x + rv.x * p1.w, y: sy2 });
          }
        }
      }
      if (p1.y >= maxY || p2.y >= p1.y) continue;
      if (p1.y < 0) p1.y = 0;
      // Latar void di bawah horizon: gelap berbintang.
      var alt = Math.floor(seg.index / 3) % 2 === 0;
      // Rumput/void pinggir.
      ctx.fillStyle = alt ? C.colors.grassDark : C.colors.grassLight;
      ctx.fillRect(0, p2.y, W, p1.y - p2.y);
      // Jalan.
      poly(p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y,
        alt ? C.colors.roadLight : C.colors.roadDark);
      // Marka tengah putus-putus.
      if (Math.floor(seg.index / 2) % 2 === 0) {
        poly(p1.x - p1.w * 0.02, p1.y, p1.x + p1.w * 0.02, p1.y, p2.x + p2.w * 0.02, p2.y, p2.x - p2.w * 0.02, p2.y, 'rgba(200,170,255,0.55)');
      }
      // Tepi neon kiri/kanan.
      poly(p1.x - p1.w * 1.06, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w * 1.06, p2.y, C.colors.edgeLeft);
      poly(p1.x + p1.w, p1.y, p1.x + p1.w * 1.06, p1.y, p2.x + p2.w * 1.06, p2.y, p2.x + p2.w, p2.y, C.colors.edgeRight);
      // Boost pad: chevron kuning di aspal.
      if (seg.boostPad) {
        ctx.fillStyle = C.colors.boostPad;
        ctx.globalAlpha = 0.9;
        poly(p1.x - p1.w * 0.5, p1.y, p1.x, p1.y - p1.w * 0.12, p2.x, p2.y - p2.w * 0.12, p2.x - p2.w * 0.5, p2.y, C.colors.boostPad);
        poly(p1.x, p1.y - p1.w * 0.02, p1.x + p1.w * 0.5, p1.y, p2.x + p2.w * 0.5, p2.y, p2.x, p2.y - p2.w * 0.02, C.colors.boostPad);
        ctx.globalAlpha = 1;
      }
      // Garis finis: catur melintang di segmen 0.
      if (seg.finish) {
        for (var c = 0; c < 12; c++) {
          poly(p1.x - p1.w + c * (p1.w * 2 / 12), p1.y, p1.x - p1.w + (c + 1) * (p1.w * 2 / 12), p1.y,
            p2.x - p2.w + (c + 1) * (p2.w * 2 / 12), p2.y, p2.x - p2.w + c * (p2.w * 2 / 12), p2.y,
            c % 2 ? '#ffffff' : '#111111');
        }
      }
      // Gerbang energi melintang jalan.
      if (seg.gate) {
        var label = 'GATE ' + seg.gateNo;
        drawGateFrame(p2.x, p2.y, p2.w * 1.05, p1.x, p1.y, p1.w * 1.05, p1.scale > 0.02 ? label : '', C.colors.gate);
      }
      if (seg.finish) {
        drawFinishGantry(p1.x, p1.y, p1.w);
      }
      // Papan rem di pinggir kanan sebelum tikungan (kotak menyesuaikan teks).
      if (seg.brakeBoard) {
        var bx = p1.x + p1.w * 1.45, by = p1.y - p1.w * 0.55;
        ctx.save();
        var bfs = Math.max(13, Math.round(p1.w * 0.085));
        ctx.font = 'bold ' + bfs + 'px Arial';
        var btw = ctx.measureText('BRAKE EARLY!').width + 18;
        var bw = Math.max(p1.w * 0.7, btw), bh = bfs + 12;
        ctx.fillStyle = '#0d0218'; ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 3;
        ctx.fillRect(bx - bw / 2, by - bh / 2, bw, bh);
        ctx.strokeRect(bx - bw / 2, by - bh / 2, bw, bh);
        ctx.fillStyle = '#ff5c73';
        ctx.textAlign = 'center';
        ctx.fillText('BRAKE EARLY!', bx, by + bfs * 0.36);
        ctx.restore();
      }
      // Tiang lampu pinggir.
      if (seg.lamp !== 0 && p1.scale > 0.03) {
        var lx = p1.x + seg.lamp * p1.w * 1.35;
        ctx.strokeStyle = seg.lampHue; ctx.lineWidth = Math.max(2, p1.w * 0.015);
        ctx.beginPath(); ctx.moveTo(lx, p1.y); ctx.lineTo(lx, p1.y - p1.w * 0.8); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(lx, p1.y - p1.w * 0.8, Math.max(2.5, p1.w * 0.035), 0, 6.29); ctx.fill();
      }
      maxY = p2.y;
    }
    // Sprite rival: jauh dulu.
    sprites.sort(function (a, b) { return a.scale - b.scale; });
    for (var si = 0; si < sprites.length; si++) {
      var sp = sprites[si];
      var s = Math.max(12, sp.scale * 52000);
      var sy = sp.y - s * 0.9;
      drawCraftShape(sp.rv.shape, sp.x, sy, s, sp.rv.color, sp.rv.dark, true);
      if (s > 26) {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold ' + Math.round(Math.max(13, s * 0.42)) + 'px Arial';
        ctx.textAlign = 'center';
        ctx.shadowColor = sp.rv.color; ctx.shadowBlur = 8;
        ctx.fillText(sp.rv.name, sp.x, sy - s * 1.15);
        ctx.shadowBlur = 0;
      }
    }
  }

  function drawPlayer(state, time) {
    var cx = W / 2, cy = H - 118;
    // Jejak cahaya di bawah craft.
    var tg = ctx.createLinearGradient(0, cy + 30, 0, cy + 120);
    tg.addColorStop(0, 'rgba(25,227,255,0.55)'); tg.addColorStop(1, 'rgba(25,227,255,0)');
    ctx.fillStyle = tg;
    ctx.beginPath(); ctx.moveTo(cx - 26, cy + 30); ctx.lineTo(cx + 26, cy + 30); ctx.lineTo(cx + 64, cy + 120); ctx.lineTo(cx - 64, cy + 120); ctx.closePath(); ctx.fill();
    // Garis gerak saat cepat.
    if (state.speed > 140) {
      ctx.strokeStyle = 'rgba(255,255,255,' + Math.min(0.5, (state.speed - 140) / 300) + ')';
      ctx.lineWidth = 2;
      for (var i = 0; i < 10; i++) {
        var lx = (i * 137 + time * 900) % W;
        var ly = 120 + ((i * 211) % 480);
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx - 40 - state.speed * 0.25, ly + 8); ctx.stroke();
      }
    }
    var bob = Math.sin(time * 6) * 3;
    drawCraftShape('dart', cx, cy + bob, 52, '#19e3ff', '#0a7ea6', true);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px Arial';
    ctx.textAlign = 'center';
    ctx.shadowColor = '#19e3ff'; ctx.shadowBlur = 10;
    ctx.fillText('VOIDWING X1', cx, cy + 96);
    ctx.shadowBlur = 0;
  }

  function drawMinimap(state) {
    var mw = mini.width, mh = mini.height;
    mctx.clearRect(0, 0, mw, mh);
    mctx.fillStyle = 'rgba(10,2,28,0.88)';
    mctx.fillRect(0, 0, mw, mh);
    // Sirkuit skematis TERTUTUP (oval berlekuk) — titik dari fraksi lap.
    var cx = mw / 2, cy = (mh - 16) / 2 + 4, rx = mw / 2 - 26, ry = (mh - 16) / 2 - 12;
    function loopPoint(frac) {
      var t = frac * Math.PI * 2 - Math.PI / 2;
      var wob = 1 + 0.16 * Math.sin(3 * t) + 0.08 * Math.sin(5 * t + 1.3);
      return { x: cx + Math.cos(t) * rx * wob, y: cy + Math.sin(t) * ry * wob };
    }
    mctx.strokeStyle = '#8b5cf6'; mctx.lineWidth = 5; mctx.lineJoin = 'round';
    mctx.beginPath();
    for (var i = 0; i <= 90; i++) {
      var p = loopPoint(i / 90);
      if (i === 0) mctx.moveTo(p.x, p.y); else mctx.lineTo(p.x, p.y);
    }
    mctx.closePath(); mctx.stroke();
    // Garis finis di minimap (putih).
    var f0 = loopPoint(0);
    mctx.fillStyle = '#ffffff';
    mctx.fillRect(f0.x - 4, f0.y - 4, 8, 8);
    // Titik pembalap dari fraksi lap.
    function dot(frac, color, big) {
      var d = loopPoint(((frac % 1) + 1) % 1);
      mctx.fillStyle = color;
      mctx.beginPath(); mctx.arc(d.x, d.y, big ? 7 : 5, 0, 6.29); mctx.fill();
      mctx.strokeStyle = '#ffffff'; mctx.lineWidth = 1.5; mctx.stroke();
    }
    for (var ri = 0; ri < state.rivals.length; ri++) {
      var rv = state.rivals[ri];
      var rd = global.VV.RACERS[ri + 1];
      dot((rv.lap * global.VV.TRACK.length + rv.z) / global.VV.TRACK.length, rd.color, false);
    }
    dot((state.lap * global.VV.TRACK.length + state.z) / global.VV.TRACK.length, '#19e3ff', true);
    mctx.fillStyle = '#c9b8ff';
    mctx.font = 'bold 15px Arial';
    mctx.textAlign = 'left';
    mctx.fillText('VOID CIRCUIT · 3 LAPS', 10, mh - 8);
  }

  function render(state, time) {
    ctx.clearRect(0, 0, W, H);
    var baseSeg = global.VV.findSegment(state.z);
    var curveAccum = 0;
    for (var i = 0; i < 40; i++) curveAccum += global.VV.TRACK.segments[(baseSeg.index + i) % global.VV.TRACK.count].curve;
    drawSky(time, curveAccum);
    drawRoad(state, time);
    drawPlayer(state, time);
    drawMinimap(state);
  }

  global.VV.render = { init: init, render: render, drawCraftShape: drawCraftShape };
})(window);
