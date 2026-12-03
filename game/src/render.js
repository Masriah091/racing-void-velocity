// render.js — pseudo-3D segment renderer, sky, sprites, HUD, minimap,
// running order, title + results overlays. Everything is drawn on one
// 1280x720 canvas so the screenshot IS the game frame.
(function () {
  "use strict";
  var CFG = window.VV_CONFIG, TRACK = window.VV_TRACK;
  var W = CFG.width, H = CFG.height;
  var STARS = [];
  (function () {
    var rng = window.VV_RNG(77);
    for (var i = 0; i < 170; i++)
      STARS.push({ x: rng(), y: rng() * 0.55, r: 0.6 + rng() * 1.7, a: 0.35 + rng() * 0.65 });
  })();

  function fmtTime(t) {
    if (!t || t <= 0) return "0:00.0";
    var m = Math.floor(t / 60), s = t - m * 60;
    return m + ":" + (s < 10 ? "0" : "") + s.toFixed(1);
  }
  function kmh(speed) { return Math.round(speed / CFG.maxSpeed * 320); }

  function project(p, cameraX, cameraY, cameraZ) {
    if (!p.camera) p.camera = {};
    if (!p.screen) p.screen = {};
    p.camera.x = (p.world.x || 0) - cameraX;
    p.camera.y = (p.world.y || 0) - cameraY;
    p.camera.z = (p.world.z || 0) - cameraZ;
    p.screen.scale = CFG.cameraDepth / p.camera.z;
    p.screen.x = Math.round(W / 2 + p.screen.scale * p.camera.x * W / 2);
    p.screen.y = Math.round(H / 2 - p.screen.scale * p.camera.y * H / 2);
    p.screen.w = Math.round(p.screen.scale * CFG.roadWidth * W / 2);
  }
  function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
    ctx.closePath(); ctx.fill();
  }

  function drawSky(ctx, curve, time) {
    var g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
    g.addColorStop(0, CFG.skyTop); g.addColorStop(0.55, CFG.skyMid); g.addColorStop(1, CFG.skyHorizon);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.62 + 2);
    // Nebula blobs.
    ctx.save(); ctx.globalAlpha = 0.5;
    var neb = ctx.createRadialGradient(300, 120, 10, 300, 120, 260);
    neb.addColorStop(0, "rgba(255,47,214,0.35)"); neb.addColorStop(1, "rgba(255,47,214,0)");
    ctx.fillStyle = neb; ctx.fillRect(0, 0, 640, 340);
    var neb2 = ctx.createRadialGradient(1020, 90, 10, 1020, 90, 220);
    neb2.addColorStop(0, "rgba(46,230,255,0.28)"); neb2.addColorStop(1, "rgba(46,230,255,0)");
    ctx.fillStyle = neb2; ctx.fillRect(760, 0, 520, 300);
    ctx.restore();
    // Stars (fixed seeded positions; slow parallax drift from curve only).
    for (var i = 0; i < STARS.length; i++) {
      var s = STARS[i];
      ctx.globalAlpha = s.a;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect((s.x * W - curve * 30 + W) % W, s.y * H, s.r, s.r);
    }
    ctx.globalAlpha = 1;
    // Ringed planet, upper right.
    ctx.save();
    ctx.translate(1055, 118);
    ctx.fillStyle = "#7a5cff";
    ctx.beginPath(); ctx.arc(0, 0, 58, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(122,92,255,0.45)";
    ctx.beginPath(); ctx.arc(-14, -10, 46, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(190,160,255,0.9)"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(0, 6, 96, 20, -0.28, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    // Void floor below the horizon.
    ctx.fillStyle = "#0d0224"; ctx.fillRect(0, H * 0.62, W, H * 0.38);
  }

  function drawRoad(ctx, state) {
    var baseSeg = TRACK.segmentAt(state.playerZ);
    var basePct = (state.playerZ % CFG.segmentLength) / CFG.segmentLength;
    var playerSeg = TRACK.segmentAt(state.playerZ + CFG.playerZ);
    var playerPct = ((state.playerZ + CFG.playerZ) % CFG.segmentLength) / CFG.segmentLength;
    var playerY = playerSeg.p1.y + (playerSeg.p2.y - playerSeg.p1.y) * playerPct;
    var maxy = H, x = 0, dx = -(baseSeg.curve * basePct);
    var segments = TRACK.segments, N = CFG.totalSegments;
    for (var n = 0; n < CFG.drawDistance; n++) {
      var seg = segments[(baseSeg.index + n) % N];
      seg.looped = seg.index < baseSeg.index;
      seg.clip = maxy;
      seg.p1.world = { x: 0, y: seg.p1.y, z: seg.p1.z };
      seg.p2.world = { x: 0, y: seg.p2.y, z: seg.p2.z };
      var camZ = state.playerZ - (seg.looped ? CFG.trackLength : 0);
      project(seg.p1, state.playerX * CFG.roadWidth - x, playerY + CFG.cameraHeight, camZ);
      project(seg.p2, state.playerX * CFG.roadWidth - x - dx, playerY + CFG.cameraHeight, camZ);
      x += dx; dx += seg.curve;
      seg.clip = maxy;
      if (seg.p1.camera.z <= CFG.cameraDepth || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) continue;
      drawSegment(ctx, seg);
      maxy = seg.p1.screen.y;
    }
    // Sprites, far to near so nearer ones paint over farther ones.
    for (var m = CFG.drawDistance - 1; m > 0; m--) {
      var s2 = segments[(baseSeg.index + m) % N];
      if (s2.p1.camera.z <= CFG.cameraDepth) continue;
      drawSprites(ctx, s2, state);
    }
  }

  function drawSegment(ctx, seg) {
    var p1 = seg.p1.screen, p2 = seg.p2.screen;
    var road = seg.color === "dark" ? CFG.roadDark : CFG.roadLight;
    // Rails: glowing energy edges.
    poly(ctx, p1.x - p1.w * 1.07, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w * 1.07, p2.y, CFG.edgeLeft);
    poly(ctx, p1.x + p1.w, p1.y, p1.x + p1.w * 1.07, p1.y, p2.x + p2.w * 1.07, p2.y, p2.x + p2.w, p2.y, CFG.edgeRight);
    // Road surface.
    poly(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, road);
    // Centre lane dashes.
    var lw1 = Math.max(2, p1.w * 0.02), lw2 = Math.max(1, p2.w * 0.02);
    if (seg.index % 2 === 0)
      poly(ctx, p1.x - lw1, p1.y, p1.x + lw1, p1.y, p2.x + lw2, p2.y, p2.x - lw2, p2.y, "rgba(190,140,255,0.55)");
    // Boost pad strip.
    if (seg.boost) {
      var lane = seg.boostLane || 0;
      var bw1 = p1.w * 0.34, bw2 = p2.w * 0.34;
      var cx1 = p1.x + lane * p1.w, cx2 = p2.x + lane * p2.w;
      poly(ctx, cx1 - bw1, p1.y, cx1 + bw1, p1.y, cx2 + bw2, p2.y, cx2 - bw2, p2.y, "rgba(255,210,62,0.85)");
      poly(ctx, cx1 - bw1 * 0.5, p1.y, cx1 + bw1 * 0.5, p1.y, cx2 + bw2 * 0.5, p2.y, cx2 - bw2 * 0.5, p2.y, "#fff3b0");
    }
    // Braking-zone chevrons (not when the segment is right under the camera).
    if (seg.brake && p1.w < 500) {
      var cw1 = p1.w * 0.5, cw2 = p2.w * 0.5;
      poly(ctx, p1.x - cw1, p1.y, p1.x - cw1 * 0.45, p1.y, p2.x - cw2 * 0.45, p2.y, p2.x - cw2, p2.y, "rgba(255,90,60,0.8)");
      poly(ctx, p1.x + cw1 * 0.45, p1.y, p1.x + cw1, p1.y, p2.x + cw2, p2.y, p2.x + cw2 * 0.45, p2.y, "rgba(255,90,60,0.8)");
    }
    // Finish line: chequer band across the road.
    if (seg.gate && seg.gate.finish) {
      var sq = Math.max(3, Math.floor(p1.w / 6));
      for (var i = 0; i < 6; i++) {
        var t = i / 6, bx = p1.x - p1.w + t * 2 * p1.w;
        ctx.fillStyle = i % 2 ? "#ffffff" : "#111111";
        ctx.fillRect(bx, p1.y - Math.max(2, sq * 0.4), 2 * p1.w / 6, Math.max(2, sq * 0.4));
      }
    }
  }

  function drawSprites(ctx, seg, state) {
    var p1 = seg.p1.screen;
    if (p1.y >= seg.clip) return;
    // Light arch over the road.
    if (seg.arch) {
      ctx.save(); ctx.globalAlpha = 0.85; ctx.strokeStyle = CFG.railGlow; ctx.lineWidth = Math.max(2, p1.w * 0.03);
      ctx.beginPath(); ctx.moveTo(p1.x - p1.w * 1.05, p1.y); ctx.lineTo(p1.x - p1.w * 1.05, p1.y - p1.w * 0.55);
      ctx.lineTo(p1.x + p1.w * 1.05, p1.y - p1.w * 0.55); ctx.lineTo(p1.x + p1.w * 1.05, p1.y); ctx.stroke();
      ctx.restore();
    }
    // Light post at the rail.
    if (seg.post) {
      var px = p1.x + seg.post * p1.w * 1.22, ph = p1.w * 0.7;
      ctx.save(); ctx.strokeStyle = seg.post < 0 ? CFG.edgeLeft : CFG.edgeRight;
      ctx.lineWidth = Math.max(2, p1.w * 0.02);
      ctx.beginPath(); ctx.moveTo(px, p1.y); ctx.lineTo(px, p1.y - ph); ctx.stroke();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(px, p1.y - ph, Math.max(2, p1.w * 0.045), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // Energy gate: two pillars + beam + label. Finish gate = hologram white.
    if (seg.gate) {
      var g = seg.gate, fin = !!g.finish;
      var gx = p1.x + g.x * p1.w, gw = p1.w * 0.95, gh = p1.w * 0.62;
      var col = fin ? CFG.finishColor : (g.hit < 0 ? CFG.gateMissColor : CFG.gateColor);
      ctx.save();
      ctx.shadowColor = col; ctx.shadowBlur = 18;
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(3, Math.min(14, p1.w * 0.045));
      ctx.beginPath();
      ctx.moveTo(gx - gw, p1.y); ctx.lineTo(gx - gw, p1.y - gh);
      ctx.lineTo(gx + gw, p1.y - gh); ctx.lineTo(gx + gw, p1.y); ctx.stroke();
      ctx.fillStyle = col; ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.arc(gx - gw, p1.y - gh, Math.max(3, p1.w * 0.06), 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(gx + gw, p1.y - gh, Math.max(3, p1.w * 0.06), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      if (p1.w > 26 && p1.w < 600) {
        ctx.save();
        ctx.font = "900 " + Math.max(13, Math.min(40, Math.round(p1.w * 0.16))) + "px Arial, sans-serif";
        ctx.textAlign = "center"; ctx.fillStyle = col;
        ctx.fillText(fin ? "FINISH" : "GATE " + g.id, gx, p1.y - gh - 8);
        ctx.restore();
      }
    }
    // Brake board on the right rail (only when close enough to read, and
    // not so close that its text collides with rival name labels).
    if (seg.brake && seg.index % 4 === 0 && p1.w > 70 && p1.w < 300) {
      ctx.save();
      ctx.font = "900 " + Math.max(12, Math.round(p1.w * 0.14)) + "px Arial, sans-serif";
      ctx.textAlign = "left"; ctx.fillStyle = "#ffb02e";
      ctx.fillText("BRAKE EARLY!", p1.x + p1.w * 1.3, p1.y - p1.w * 0.2);
      ctx.restore();
    }
  }

  function drawCraftShape(ctx, x, y, s, shape, color, glow, tilt) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt || 0);
    ctx.shadowColor = glow; ctx.shadowBlur = s * 0.55;
    ctx.fillStyle = color; ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = Math.max(1, s * 0.05);
    ctx.beginPath();
    if (shape === "disc") { ctx.arc(0, 0, s * 0.62, 0, Math.PI * 2); }
    else if (shape === "arrow") {
      ctx.moveTo(0, -s); ctx.lineTo(s * 0.72, s * 0.28); ctx.lineTo(s * 0.3, s * 0.05);
      ctx.lineTo(s * 0.3, s * 0.62); ctx.lineTo(-s * 0.3, s * 0.62); ctx.lineTo(-s * 0.3, s * 0.05);
      ctx.lineTo(-s * 0.72, s * 0.28); ctx.closePath();
    } else { // triangle hover-craft
      ctx.moveTo(0, -s); ctx.lineTo(s * 0.8, s * 0.7); ctx.lineTo(0, s * 0.32); ctx.lineTo(-s * 0.8, s * 0.7); ctx.closePath();
    }
    ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0; ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath(); ctx.arc(0, -s * 0.12, s * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawRivals(ctx, state) {
    var baseSeg = TRACK.segmentAt(state.playerZ);
    state.rivals.forEach(function (r) {
      var rel = r.z - state.playerZ;
      if (rel < -CFG.trackLength / 2) rel += CFG.trackLength;
      if (rel > CFG.trackLength / 2) rel -= CFG.trackLength;
      if (rel <= CFG.playerZ * 0.2 || rel > CFG.drawDistance * CFG.segmentLength) return;
      var seg = TRACK.segmentAt(state.playerZ + rel);
      var pct = ((state.playerZ + rel) % CFG.segmentLength) / CFG.segmentLength;
      // Anchor on the segment's own projected road centre: its screen x/w
      // already carry the curve offset and the player's lateral position.
      var ix = seg.p1.screen.x + (seg.p2.screen.x - seg.p1.screen.x) * pct;
      var iy = seg.p1.screen.y + (seg.p2.screen.y - seg.p1.screen.y) * pct;
      var iw = seg.p1.screen.w + (seg.p2.screen.w - seg.p1.screen.w) * pct;
      var sx = ix + r.x * iw;
      var size = Math.max(6, iw * 0.16);
      var sy = iy - size * 0.55;
      if (sx < -80 || sx > W + 80 || sy < 40 || sy > H) return;
      // Light trail.
      ctx.save(); ctx.globalAlpha = 0.5; ctx.strokeStyle = r.glow; ctx.lineWidth = Math.max(1, size * 0.08);
      ctx.beginPath(); ctx.moveTo(sx, sy + size * 0.7); ctx.lineTo(sx, sy + size * 1.9); ctx.stroke(); ctx.restore();
      drawCraftShape(ctx, sx, sy, size, r.shape, r.color, r.glow, Math.sin(r.wobble) * 0.12);
      if (size > 16) {
        ctx.save(); ctx.font = "900 " + Math.round(size * 0.42) + "px Arial, sans-serif";
        ctx.textAlign = "center"; ctx.fillStyle = "#ffffff";
        ctx.fillText(r.name, sx, sy - size * 1.25); ctx.restore();
      }
    });
  }

  function drawPlayer(ctx, state, steer) {
    var cx = W / 2 + state.playerX * 46, cy = H - 118, s = 46;
    // Light trail.
    var tg = ctx.createLinearGradient(cx, cy + s * 0.6, cx, H);
    tg.addColorStop(0, "rgba(46,230,255,0.75)"); tg.addColorStop(1, "rgba(46,230,255,0)");
    ctx.fillStyle = tg;
    ctx.beginPath(); ctx.moveTo(cx - 14, cy + s * 0.6); ctx.lineTo(cx + 14, cy + s * 0.6);
    ctx.lineTo(cx + 34, H); ctx.lineTo(cx - 34, H); ctx.closePath(); ctx.fill();
    drawCraftShape(ctx, cx, cy, s, "triangle", CFG.playerColor, "#9ff3ff", steer * 0.22);
    ctx.save(); ctx.font = "900 15px Arial, sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = "#dffaff";
    ctx.fillText("VOIDWING X1", cx, cy + s + 24); ctx.restore();
  }

  // ---- HUD ----
  function pill(ctx, x, y, w, h, label, value, valueColor, sub) {
    ctx.save();
    ctx.fillStyle = "rgba(8,2,26,0.78)";
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = "rgba(150,110,255,0.5)"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.textAlign = "left"; ctx.fillStyle = "#b9a7ff";
    ctx.font = "700 13px Arial, sans-serif";
    ctx.fillText(label, x + 12, y + 19);
    ctx.fillStyle = valueColor || "#ffffff";
    ctx.font = "900 28px Arial, sans-serif";
    ctx.fillText(value, x + 12, y + 48);
    if (sub) { ctx.font = "700 13px Arial, sans-serif"; ctx.fillStyle = "#9ff3ff"; ctx.fillText(sub, x + 12, y + h - 9); }
    ctx.restore();
  }
  function drawHUD(ctx, state, mode) {
    var top = 14, ph = 76, gap = 10, pw = 196;
    var x0 = 14;
    pill(ctx, x0, top, pw, ph, "LAP", state.lap + "/3", state.lap === 3 ? "#ffd23e" : "#ffffff");
    pill(ctx, x0 + (pw + gap), top, pw, ph, "SPEED", kmh(state.speed) + " km/h", "#2ee6ff");
    pill(ctx, x0 + (pw + gap) * 2, top, pw, ph, "POSITION", state.position + "/6",
      state.position <= 2 ? "#37ff9e" : "#ffffff");
    pill(ctx, x0 + (pw + gap) * 3, top, pw, ph, "TIME", fmtTime(state.time), "#ffffff",
      "BEST " + fmtTime(state.bestLap || state.time));
    pill(ctx, x0 + (pw + gap) * 4, top, pw, ph, "GATE / COMBO",
      state.gatesHit + "  x" + state.combo, "#37ff9e", "BOOST " + Math.round(state.boostMeter) + "%");
    // Craft name tag, top right.
    ctx.save(); ctx.textAlign = "right"; ctx.fillStyle = "#e8dcff";
    ctx.font = "900 17px Arial, sans-serif";
    ctx.fillText("VOID VELOCITY — ANTI-GRAV GP", W - 16, top + 24);
    ctx.font = "700 13px Arial, sans-serif"; ctx.fillStyle = "#9ff3ff";
    ctx.fillText("VOIDWING X1  ·  SECTOR: VOID CIRCUIT", W - 16, top + 44);
    ctx.restore();
    drawOrder(ctx, state);
    drawMinimap(ctx, state);
    drawSpeedBlock(ctx, state);
    // Centre flashes.
    if (state.gateFlashT > 0) {
      ctx.save(); ctx.globalAlpha = Math.min(1, state.gateFlashT);
      ctx.font = "900 34px Arial, sans-serif"; ctx.textAlign = "center";
      ctx.fillStyle = "#37ff9e"; ctx.shadowColor = "#37ff9e"; ctx.shadowBlur = 16;
      ctx.fillText(state.gateFlash, W / 2, 196); ctx.restore();
    }
    if (state.lap === 3 && mode === "race" && !state.finished) {
      ctx.save(); ctx.font = "900 30px Arial, sans-serif"; ctx.textAlign = "center";
      ctx.fillStyle = "#ffd23e"; ctx.shadowColor = "#ff9f1c"; ctx.shadowBlur = 14;
      ctx.fillText("★ FINAL LAP ★", W / 2, 118); ctx.restore();
    }
    if (state.brakeWarning && state.speed > CFG.maxSpeed * 0.45 && mode === "race") {
      ctx.save(); ctx.font = "900 26px Arial, sans-serif"; ctx.textAlign = "center";
      ctx.fillStyle = Math.floor(state.time * 4) % 2 ? "#ffb02e" : "#ff5a3c";
      ctx.fillText("⚠ BRAKE EARLY! — HARD CURVE AHEAD", W / 2, H - 196); ctx.restore();
    }
  }
  function drawOrder(ctx, state) {
    var x = W - 266, y = 96, w = 250, rh = 30;
    ctx.save();
    ctx.fillStyle = "rgba(8,2,26,0.78)";
    ctx.beginPath(); ctx.roundRect(x, y, w, rh * 6 + 34, 10); ctx.fill();
    ctx.strokeStyle = "rgba(150,110,255,0.5)"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.textAlign = "left"; ctx.fillStyle = "#b9a7ff"; ctx.font = "900 14px Arial, sans-serif";
    ctx.fillText("RUNNING ORDER", x + 12, y + 21);
    state.order.forEach(function (e, i) {
      var ry = y + 30 + i * rh;
      ctx.fillStyle = e.color;
      ctx.beginPath(); ctx.arc(x + 22, ry + 4, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = e.isPlayer ? "#ffffff" : "#d9ccff";
      ctx.font = (e.isPlayer ? "900 " : "700 ") + "16px Arial, sans-serif";
      ctx.fillText(e.pos + "  " + e.name + (e.isPlayer ? " (YOU)" : ""), x + 36, ry + 10);
      ctx.textAlign = "right";
      ctx.fillStyle = "#9ff3ff";
      ctx.fillText(i === 0 ? "LEADER" : "+" + e.gap.toFixed(1) + "s", x + w - 12, ry + 10);
      ctx.textAlign = "left";
    });
    ctx.restore();
  }
  function drawMinimap(ctx, state) {
    var bx = 14, by = H - 158, bw = 216, bh = 144;
    var pts = TRACK.minimap, minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    pts.forEach(function (p) {
      minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
      minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
    });
    var sc = Math.min((bw - 24) / (maxX - minX), (bh - 40) / (maxY - minY));
    function mapPt(p) { return [bx + 12 + (p[0] - minX) * sc, by + 28 + (p[1] - minY) * sc]; }
    ctx.save();
    ctx.fillStyle = "rgba(8,2,26,0.78)";
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 10); ctx.fill();
    ctx.strokeStyle = "rgba(150,110,255,0.5)"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = "#b9a7ff"; ctx.font = "900 13px Arial, sans-serif"; ctx.textAlign = "left";
    ctx.fillText("VOID CIRCUIT · 3 LAPS", bx + 12, by + 18);
    ctx.strokeStyle = "#8f6bff"; ctx.lineWidth = 3; ctx.beginPath();
    pts.forEach(function (p, i) { var q = mapPt(p); if (i === 0) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]); });
    ctx.closePath(); ctx.stroke();
    // Finish marker.
    var f0 = mapPt(pts[0]);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(f0[0] - 4, f0[1] - 4, 8, 8);
    function dot(progress, color, r) {
      var idx = Math.floor((progress / CFG.trackLength) % 1 * pts.length) % pts.length;
      var q = mapPt(pts[idx]);
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, Math.PI * 2); ctx.fill();
    }
    state.rivals.forEach(function (r) { dot(r.progress, r.color, 4); });
    var pProg = (state.lap - 1) * CFG.trackLength + state.playerZ;
    var pIdx = Math.floor((pProg / CFG.trackLength % 1) * pts.length) % pts.length;
    var pq = mapPt(pts[pIdx]);
    dot(pProg, "#ffffff", 6);
    ctx.strokeStyle = "#2ee6ff"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(pq[0], pq[1], 9, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  function drawSpeedBlock(ctx, state) {
    var x = W - 266, y = H - 158;
    ctx.save();
    ctx.textAlign = "right";
    ctx.font = "900 64px Arial, sans-serif"; ctx.fillStyle = "#2ee6ff";
    ctx.shadowColor = "#2ee6ff"; ctx.shadowBlur = 18;
    ctx.fillText(String(kmh(state.speed)), x + 250, y + 52);
    ctx.shadowBlur = 0; ctx.font = "900 20px Arial, sans-serif"; ctx.fillStyle = "#dffaff";
    ctx.fillText("km/h", x + 250, y + 80);
    // Boost bar.
    ctx.fillStyle = "rgba(8,2,26,0.78)";
    ctx.beginPath(); ctx.roundRect(x, y + 88, 250, 16, 8); ctx.fill();
    ctx.fillStyle = state.boostMeter > 30 ? "#ffd23e" : "#ff5a3c";
    ctx.beginPath(); ctx.roundRect(x + 2, y + 90, 246 * state.boostMeter / 100, 12, 6); ctx.fill();
    ctx.fillStyle = "#e8dcff"; ctx.font = "900 13px Arial, sans-serif"; ctx.textAlign = "left";
    ctx.fillText("BOOST — SPACE", x + 4, y + 84);
    ctx.restore();
  }

  function drawTitle(ctx, state) {
    ctx.save();
    ctx.fillStyle = "rgba(10,2,30,0.45)"; ctx.fillRect(0, 0, W, 300);
    ctx.textAlign = "center";
    ctx.font = "900 84px Arial, sans-serif"; ctx.fillStyle = "#2ee6ff";
    ctx.shadowColor = "#2ee6ff"; ctx.shadowBlur = 26;
    ctx.fillText("VOID VELOCITY", W / 2, 128);
    ctx.shadowBlur = 0; ctx.font = "900 30px Arial, sans-serif"; ctx.fillStyle = "#ff7ad9";
    ctx.fillText("— ANTI-GRAV GP —", W / 2, 172);
    ctx.font = "700 21px Arial, sans-serif"; ctx.fillStyle = "#e8dcff";
    ctx.fillText("Thread the energy gates. Chain the boost pads. 3 laps in the void.", W / 2, 214);
    ctx.font = "700 19px Arial, sans-serif"; ctx.fillStyle = "#b9a7ff";
    ctx.fillText("Arrows / WASD to steer · Space to boost · P to pause · M to mute", W / 2, 246);
    ctx.font = "900 30px Arial, sans-serif";
    ctx.fillStyle = Math.floor(state.time * 2) % 2 ? "#ffd23e" : "#fff3b0";
    ctx.fillText("PRESS SPACE OR CLICK TO RACE", W / 2, 300);
    ctx.restore();
  }

  function drawCountdown(ctx, n) {
    ctx.save(); ctx.textAlign = "center";
    for (var i = 0; i < 3; i++) {
      ctx.fillStyle = n > i ? "#ff3b5c" : "rgba(255,255,255,0.25)";
      ctx.beginPath(); ctx.arc(W / 2 - 70 + i * 70, 210, 26, 0, Math.PI * 2); ctx.fill();
    }
    ctx.font = "900 64px Arial, sans-serif"; ctx.fillStyle = "#ffffff";
    ctx.fillText(n > 0 ? String(n) : "GO!", W / 2, 330);
    ctx.restore();
  }

  function drawResults(ctx, state) {
    ctx.save();
    ctx.fillStyle = "rgba(6,1,20,0.82)"; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = "center";
    ctx.font = "900 56px Arial, sans-serif"; ctx.fillStyle = "#37ff9e";
    ctx.shadowColor = "#37ff9e"; ctx.shadowBlur = 20;
    ctx.fillText("RACE COMPLETE", W / 2, 110);
    ctx.shadowBlur = 0;
    ctx.font = "700 22px Arial, sans-serif"; ctx.fillStyle = "#e8dcff";
    ctx.fillText("VOID VELOCITY — ANTI-GRAV GP  ·  VOID CIRCUIT  ·  3 LAPS", W / 2, 150);
    var rows = state.results || [];
    var y = 200;
    ctx.font = "900 24px Arial, sans-serif";
    rows.forEach(function (r) {
      var label = r.isPlayer ? r.pos + ".  YOU — VOIDWING X1" : r.pos + ".  " + r.name;
      ctx.fillStyle = r.isPlayer ? "#2ee6ff" : "#d9ccff";
      ctx.fillText(label, W / 2 - 260, y);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(fmtTime(r.time), W / 2 + 260, y);
      y += 42;
    });
    ctx.font = "700 22px Arial, sans-serif"; ctx.fillStyle = "#9ff3ff";
    ctx.fillText("BEST LAP " + fmtTime(state.bestLap) + "   ·   GATES " + state.gatesHit + "/" +
      (state.gatesHit + state.gatesMissed) + "   ·   BEST COMBO x" + state.bestCombo +
      "   ·   BOOSTS " + state.boosts, W / 2, y + 30);
    ctx.font = "900 24px Arial, sans-serif"; ctx.fillStyle = "#ffd23e";
    ctx.fillText("PRESS SPACE TO RACE AGAIN", W / 2, y + 84);
    ctx.restore();
  }

  function render(ctx, state, mode, steer) {
    ctx.clearRect(0, 0, W, H);
    var baseSeg = TRACK.segmentAt(state.playerZ);
    drawSky(ctx, baseSeg.curve, state.time);
    drawRoad(ctx, state);
    drawRivals(ctx, state);
    drawPlayer(ctx, state, steer || 0);
    if (mode === "title") { drawHUD(ctx, state, mode); drawTitle(ctx, state); }
    else if (mode === "results") { drawResults(ctx, state); }
    else {
      drawHUD(ctx, state, mode);
      if (state.countdown > 0) drawCountdown(ctx, Math.ceil(state.countdown));
    }
  }

  window.VV_RENDER = { render: render, fmtTime: fmtTime, kmh: kmh };
})();
