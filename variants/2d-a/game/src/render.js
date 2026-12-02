// Void Velocity 2D — the top-down renderer: the camera follows the player's
// craft around the floating loop, drawing the void, the ribbon road, gates,
// pads, rivals, the craft itself, a minimap and the HUD. One canvas, one
// logical 1280x720 frame scaled to fit.
import { FONT, LAPS, PALETTE, TRACK_HALF_WIDTH } from './config.js';
import { formatTime, playerPosition, speedKmh } from './car.js';
import { craftPosition, gateAngles, loopHeading, loopNormal, loopPoint, normAngle, padRanges } from './track.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const LOGICAL_W = 1280;
const LOGICAL_H = 720;
// World units per screen pixel at the race camera.
const ZOOM = 0.5;
const TWO_PI = Math.PI * 2;

// Fixed starfield in world space: same stars every run, so screenshots are deterministic.
function makeStars() {
  const random = createRandom(4242);
  const stars = [];
  for (let i = 0; i < 320; i += 1) {
    stars.push({
      x: (random() - 0.5) * 5200,
      y: (random() - 0.5) * 3600,
      size: 0.8 + random() * 1.8,
      twinkle: random() * Math.PI * 2,
    });
  }
  return stars;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const stars = makeStars();
  let flash = null;
  let flashUntil = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = LOGICAL_W * dpr;
    canvas.height = LOGICAL_H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function announce(text, color, now, seconds = 1.4) {
    flash = { text, color };
    flashUntil = now + seconds;
  }

  // World -> screen through the follow camera centred on `focus`.
  function makeCamera(focus) {
    const cx = LOGICAL_W / 2 - focus.x * ZOOM;
    const cy = LOGICAL_H / 2 - focus.y * ZOOM;
    return {
      x: (wx) => wx * ZOOM + cx,
      y: (wy) => wy * ZOOM + cy,
      onScreen: (wx, wy, margin = 120) =>
        wx * ZOOM + cx > -margin && wx * ZOOM + cx < LOGICAL_W + margin &&
        wy * ZOOM + cy > -margin && wy * ZOOM + cy < LOGICAL_H + margin,
    };
  }

  function drawVoid(cam, time) {
    const sky = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
    sky.addColorStop(0, '#0a0618');
    sky.addColorStop(1, '#1c0f3d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    for (const [wx, wy, r, color] of [[-1400, -800, 700, PALETTE.nebulaA], [1500, 700, 600, PALETTE.nebulaB]]) {
      if (!cam.onScreen(wx, wy, r)) continue;
      const x = cam.x(wx);
      const y = cam.y(wy);
      const glow = ctx.createRadialGradient(x, y, 0, x, y, r * ZOOM);
      glow.addColorStop(0, color + '44');
      glow.addColorStop(1, color + '00');
      ctx.fillStyle = glow;
      ctx.fillRect(x - r * ZOOM, y - r * ZOOM, r * ZOOM * 2, r * ZOOM * 2);
    }
    for (const star of stars) {
      if (!cam.onScreen(star.x, star.y, 10)) continue;
      const alpha = 0.45 + 0.45 * Math.sin(time * 2 + star.twinkle);
      ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
      ctx.fillRect(cam.x(star.x), cam.y(star.y), star.size, star.size);
    }
  }

  /** The ribbon road: alternating light/dark bands along the loop. */
  function drawRoad(cam) {
    const samples = 240;
    const step = TWO_PI / samples;
    // Full ribbon underneath in the dark shade.
    ctx.beginPath();
    for (let i = 0; i <= samples; i += 1) {
      const t = i * step;
      const c = loopPoint(t);
      const n = loopNormal(t);
      const x = c.x + n.x * TRACK_HALF_WIDTH;
      const y = c.y + n.y * TRACK_HALF_WIDTH;
      if (i === 0) ctx.moveTo(cam.x(x), cam.y(y));
      else ctx.lineTo(cam.x(x), cam.y(y));
    }
    for (let i = samples; i >= 0; i -= 1) {
      const t = i * step;
      const c = loopPoint(t);
      const n = loopNormal(t);
      ctx.lineTo(cam.x(c.x - n.x * TRACK_HALF_WIDTH), cam.y(c.y - n.y * TRACK_HALF_WIDTH));
    }
    ctx.closePath();
    ctx.fillStyle = PALETTE.roadDark;
    ctx.fill();
    // Alternating light bands, eight samples at a time.
    for (let start = 0; start < samples; start += 16) {
      if ((start / 16) % 2 === 1) continue;
      ctx.beginPath();
      for (let i = start; i <= start + 8; i += 1) {
        const t = (i % samples) * step;
        const c = loopPoint(t);
        const n = loopNormal(t);
        const x = c.x + n.x * TRACK_HALF_WIDTH;
        const y = c.y + n.y * TRACK_HALF_WIDTH;
        if (i === start) ctx.moveTo(cam.x(x), cam.y(y));
        else ctx.lineTo(cam.x(x), cam.y(y));
      }
      for (let i = start + 8; i >= start; i -= 1) {
        const t = (i % samples) * step;
        const c = loopPoint(t);
        const n = loopNormal(t);
        ctx.lineTo(cam.x(c.x - n.x * TRACK_HALF_WIDTH), cam.y(c.y - n.y * TRACK_HALF_WIDTH));
      }
      ctx.closePath();
      ctx.fillStyle = PALETTE.roadLight;
      ctx.fill();
    }
    // Magnet rails: violet edges along both sides of the ribbon.
    for (const side of [1, -1]) {
      ctx.strokeStyle = PALETTE.rail;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i <= samples; i += 1) {
        const t = i * step;
        const c = loopPoint(t);
        const n = loopNormal(t);
        const x = c.x + n.x * TRACK_HALF_WIDTH * side;
        const y = c.y + n.y * TRACK_HALF_WIDTH * side;
        if (i === 0) ctx.moveTo(cam.x(x), cam.y(y));
        else ctx.lineTo(cam.x(x), cam.y(y));
      }
      ctx.stroke();
    }
  }

  function drawGatesAndPads(cam) {
    // Boost pads: yellow strips across the road.
    for (const range of padRanges()) {
      const mid = (range.from + range.to) / 2;
      const c = loopPoint(mid);
      if (!cam.onScreen(c.x, c.y, 200)) continue;
      const n = loopNormal(mid);
      const tan = { x: -n.y, y: n.x };
      const halfLen = 60;
      ctx.fillStyle = PALETTE.pad;
      ctx.beginPath();
      ctx.moveTo(cam.x(c.x + n.x * TRACK_HALF_WIDTH * 0.9 + tan.x * halfLen), cam.y(c.y + n.y * TRACK_HALF_WIDTH * 0.9 + tan.y * halfLen));
      ctx.lineTo(cam.x(c.x - n.x * TRACK_HALF_WIDTH * 0.9 + tan.x * halfLen), cam.y(c.y - n.y * TRACK_HALF_WIDTH * 0.9 + tan.y * halfLen));
      ctx.lineTo(cam.x(c.x - n.x * TRACK_HALF_WIDTH * 0.9 - tan.x * halfLen), cam.y(c.y - n.y * TRACK_HALF_WIDTH * 0.9 - tan.y * halfLen));
      ctx.lineTo(cam.x(c.x + n.x * TRACK_HALF_WIDTH * 0.9 - tan.x * halfLen), cam.y(c.y + n.y * TRACK_HALF_WIDTH * 0.9 - tan.y * halfLen));
      ctx.closePath();
      ctx.fill();
    }
    // Energy gates: two cyan posts and a beam across the road, labelled GATE.
    for (const t of gateAngles()) {
      const c = loopPoint(t);
      if (!cam.onScreen(c.x, c.y, 200)) continue;
      const n = loopNormal(t);
      const x1 = cam.x(c.x + n.x * TRACK_HALF_WIDTH);
      const y1 = cam.y(c.y + n.y * TRACK_HALF_WIDTH);
      const x2 = cam.x(c.x - n.x * TRACK_HALF_WIDTH);
      const y2 = cam.y(c.y - n.y * TRACK_HALF_WIDTH);
      ctx.strokeStyle = PALETTE.gatePost;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      for (const [px, py] of [[x1, y1], [x2, y2]]) {
        ctx.fillStyle = PALETTE.gatePost;
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = PALETTE.gateRing;
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('GATE', cam.x(c.x), cam.y(c.y) - 14);
    }
    // Finish line: a checkered band across the road at angle 0, labelled FINISH.
    {
      const c = loopPoint(0);
      const n = loopNormal(0);
      const tan = { x: -n.y, y: n.x };
      const halfLen = 26;
      const squares = 8;
      for (let k = 0; k < squares; k += 1) {
        ctx.fillStyle = k % 2 === 0 ? PALETTE.finishA : PALETTE.finishB;
        const f0 = -1 + (2 * k) / squares;
        const f1 = -1 + (2 * (k + 1)) / squares;
        ctx.beginPath();
        ctx.moveTo(cam.x(c.x + n.x * TRACK_HALF_WIDTH * f0 + tan.x * halfLen), cam.y(c.y + n.y * TRACK_HALF_WIDTH * f0 + tan.y * halfLen));
        ctx.lineTo(cam.x(c.x + n.x * TRACK_HALF_WIDTH * f1 + tan.x * halfLen), cam.y(c.y + n.y * TRACK_HALF_WIDTH * f1 + tan.y * halfLen));
        ctx.lineTo(cam.x(c.x + n.x * TRACK_HALF_WIDTH * f1 - tan.x * halfLen), cam.y(c.y + n.y * TRACK_HALF_WIDTH * f1 - tan.y * halfLen));
        ctx.lineTo(cam.x(c.x + n.x * TRACK_HALF_WIDTH * f0 - tan.x * halfLen), cam.y(c.y + n.y * TRACK_HALF_WIDTH * f0 - tan.y * halfLen));
        ctx.closePath();
        ctx.fill();
      }
      if (cam.onScreen(c.x, c.y, 200)) {
        ctx.fillStyle = PALETTE.finishA;
        ctx.font = `bold 20px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('FINISH', cam.x(c.x), cam.y(c.y) - 44);
      }
    }
  }

  /** One hover-craft silhouette, rotated to `heading` (radians, road direction). */
  function drawCraftShape(shape, x, y, size, color, heading) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading + Math.PI / 2);
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = Math.max(1, size * 0.06);
    ctx.beginPath();
    if (shape === 'disc') {
      ctx.ellipse(0, 0, size, size * 0.55, 0, 0, Math.PI * 2);
    } else if (shape === 'arrow') {
      ctx.moveTo(0, -size * 1.15);
      ctx.lineTo(size * 0.85, size * 0.55);
      ctx.lineTo(size * 0.3, size * 0.2);
      ctx.lineTo(-size * 0.3, size * 0.2);
      ctx.lineTo(-size * 0.85, size * 0.55);
      ctx.closePath();
    } else if (shape === 'dart') {
      ctx.moveTo(0, -size * 1.3);
      ctx.lineTo(size * 0.5, size * 0.6);
      ctx.lineTo(0, size * 0.25);
      ctx.lineTo(-size * 0.5, size * 0.6);
      ctx.closePath();
    } else if (shape === 'wedge') {
      ctx.moveTo(0, -size);
      ctx.lineTo(size, size * 0.7);
      ctx.lineTo(-size, size * 0.7);
      ctx.closePath();
    } else {
      ctx.moveTo(0, -size * 1.1);
      ctx.lineTo(size * 0.95, size * 0.7);
      ctx.lineTo(-size * 0.95, size * 0.7);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(0, -size * 0.25, size * 0.28, size * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawRacers(race, cam) {
    for (const rival of race.rivals) {
      const pos = craftPosition(normAngle(rival.t), rival.d);
      if (!cam.onScreen(pos.x, pos.y, 60)) continue;
      drawCraftShape(rival.shape, cam.x(pos.x), cam.y(pos.y), 22, rival.color, loopHeading(normAngle(rival.t)));
    }
    const p = race.player;
    const pos = craftPosition(normAngle(p.t), p.d);
    // Light trail: fading chevrons behind the player's craft.
    const heading = loopHeading(normAngle(p.t));
    const bx = Math.cos(heading + Math.PI / 2);
    const by = Math.sin(heading + Math.PI / 2);
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = `rgba(103,232,249,${(0.3 - i * 0.09).toFixed(2)})`;
      const tx = cam.x(pos.x) + bx * (26 + i * 14);
      const ty = cam.y(pos.y) + by * (26 + i * 14);
      ctx.beginPath();
      ctx.arc(tx, ty, 10 - i * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Glow pad under the craft.
    const glow = ctx.createRadialGradient(cam.x(pos.x), cam.y(pos.y), 4, cam.x(pos.x), cam.y(pos.y), 60);
    glow.addColorStop(0, 'rgba(34,211,238,0.45)');
    glow.addColorStop(1, 'rgba(34,211,238,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cam.x(pos.x) - 60, cam.y(pos.y) - 60, 120, 120);
    drawCraftShape('triangle', cam.x(pos.x), cam.y(pos.y), 26, PALETTE.craft, heading);
  }

  function hudChip(x, y, label, value, accent) {
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.beginPath();
    ctx.roundRect(x, y, 176, 58, 10);
    ctx.fill();
    ctx.fillStyle = '#a5b4fc';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 12, y + 20);
    ctx.fillStyle = accent || PALETTE.hudText;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText(value, x + 12, y + 48);
  }

  function drawMinimap(race) {
    const x0 = 1030;
    const y0 = 520;
    const w = 234;
    const h = 150;
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.beginPath();
    ctx.roundRect(x0, y0, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.rail;
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i <= 120; i += 1) {
      const t = (i / 120) * TWO_PI;
      const c = loopPoint(t);
      const mx = x0 + 14 + ((c.x + 1900) / 3800) * (w - 28);
      const my = y0 + 12 + ((c.y + 1300) / 2600) * (h - 24);
      if (i === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    }
    ctx.closePath();
    ctx.stroke();
    const dot = (t, d, color, r) => {
      const pos = craftPosition(normAngle(t), d);
      const mx = x0 + 14 + ((pos.x + 1900) / 3800) * (w - 28);
      const my = y0 + 12 + ((pos.y + 1300) / 2600) * (h - 24);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fill();
    };
    for (const rival of race.rivals) dot(rival.t, rival.d, rival.color, 4);
    dot(race.player.t, race.player.d, '#ffffff', 5);
    ctx.fillStyle = '#a5b4fc';
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('TRACK MAP', x0 + 12, y0 + 16);
  }

  function drawHud(race, best) {
    const p = race.player;
    hudChip(16, 14, 'LAP', `${Math.min(p.lap, LAPS)}/${LAPS}`, PALETTE.hudAccent);
    hudChip(204, 14, 'SPEED', `${speedKmh(race)} km/h`);
    hudChip(392, 14, 'POSITION', `${race.position}/6`, race.position <= 3 ? '#4ade80' : PALETTE.hudText);
    hudChip(580, 14, 'TIME', formatTime(race.time));
    hudChip(768, 14, 'GATE / COMBO', `${p.gatesHit}  x${p.combo}`, p.combo >= 3 ? PALETTE.hudAccent : PALETTE.hudText);
    drawMinimap(race);
    const barX = 16;
    const barY = LOGICAL_H - 30;
    const barW = LOGICAL_W - 32;
    const progress = ((p.lap - 1) + normAngle(p.t) / TWO_PI) / LAPS;
    ctx.fillStyle = 'rgba(10,6,24,0.72)';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, 14, 7);
    ctx.fill();
    ctx.fillStyle = PALETTE.nebulaB;
    ctx.beginPath();
    ctx.roundRect(barX, barY, Math.max(14, barW * Math.min(1, progress)), 14, 7);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('FINISH', LOGICAL_W - 16, barY - 8);
    ctx.textAlign = 'left';
    if (best > 0) {
      ctx.fillStyle = '#a5b4fc';
      ctx.fillText(`BEST ${formatTime(best)}`, 16, barY - 8);
    }
    if (flash && race.time < flashUntil) {
      ctx.fillStyle = flash.color;
      ctx.font = `bold 44px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(flash.text, LOGICAL_W / 2, 210);
    }
    if (p.offroad) {
      ctx.fillStyle = PALETTE.hudDanger;
      ctx.font = `bold 30px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('OFF TRACK — BACK ON THE ROAD!', LOGICAL_W / 2, 260);
    }
  }

  function drawCountdown(lightsLeft, go) {
    const cy = 300;
    ctx.textAlign = 'center';
    if (go) {
      ctx.fillStyle = '#4ade80';
      ctx.font = `bold 92px ${FONT}`;
      ctx.fillText('GO!', LOGICAL_W / 2, cy);
      return;
    }
    for (let i = 0; i < 3; i += 1) {
      const lit = i < lightsLeft;
      ctx.fillStyle = lit ? '#f87171' : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(LOGICAL_W / 2 - 90 + i * 90, cy - 30, 34, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText('GET READY', LOGICAL_W / 2, cy + 60);
  }

  function drawTitle(race, best) {
    ctx.fillStyle = 'rgba(10,6,24,0.32)';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.nebulaB;
    ctx.font = `bold 84px ${FONT}`;
    ctx.fillText('VOID VELOCITY', LOGICAL_W / 2, 190);
    ctx.fillStyle = PALETTE.craftTrim;
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText('— ANTI-GRAV GP —', LOGICAL_W / 2, 240);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '22px ' + FONT;
    ctx.fillText('Thread the energy gates. Chain the boost pads. 3 laps in the void.', LOGICAL_W / 2, 300);
    ctx.fillText('Arrows / WASD to steer · Space to start · P to pause · M to mute', LOGICAL_W / 2, 336);
    if (best > 0) {
      ctx.fillStyle = PALETTE.hudAccent;
      ctx.font = `bold 22px ${FONT}`;
      ctx.fillText(`BEST TIME  ${formatTime(best)}`, LOGICAL_W / 2, 380);
    }
    const pulse = 0.6 + 0.4 * Math.sin(race.time * 4);
    ctx.fillStyle = `rgba(250,204,21,${pulse.toFixed(2)})`;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText('PRESS SPACE OR CLICK TO RACE', LOGICAL_W / 2, 450);
  }

  function drawOver(race, best) {
    ctx.fillStyle = 'rgba(10,6,24,0.68)';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = `bold 72px ${FONT}`;
    ctx.fillText('RACE COMPLETE', LOGICAL_W / 2, 200);
    const p = race.player;
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '28px ' + FONT;
    ctx.fillText(`FINISH  ${formatTime(p.finishTime)}   ·   POSITION ${race.position}/6`, LOGICAL_W / 2, 270);
    ctx.fillText(`GATES ${p.gatesHit} HIT / ${p.gatesMissed} MISSED   ·   BEST COMBO x${p.bestCombo}   ·   BOOST PADS ${p.padsHit}`, LOGICAL_W / 2, 320);
    if (best > 0) ctx.fillText(`BEST TIME  ${formatTime(best)}`, LOGICAL_W / 2, 370);
    ctx.fillStyle = '#facc15';
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText('PRESS SPACE TO RACE AGAIN', LOGICAL_W / 2, 450);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10,6,24,0.6)';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText('PAUSED', LOGICAL_W / 2, 330);
    ctx.font = '24px ' + FONT;
    ctx.fillText('Press P to resume', LOGICAL_W / 2, 380);
  }

  return {
    announce,
    draw(race, screen, best, countdown) {
      const focus = playerPosition(race);
      // On the title screen the craft sits low in the frame, clear of the
      // title text, by aiming the camera above the player's position.
      const camFocus = screen === SCREEN_TITLE
        ? { x: focus.x, y: focus.y - 420 }
        : focus;
      const cam = makeCamera(camFocus);
      drawVoid(cam, race.time);
      drawRoad(cam);
      drawGatesAndPads(cam);
      drawRacers(race, cam);
      drawHud(race, best);
      if (screen === SCREEN_TITLE) drawTitle(race, best);
      if (screen === SCREEN_OVER) drawOver(race, best);
      if (screen === SCREEN_PAUSED) drawPaused();
      if (countdown) drawCountdown(countdown.lights, countdown.go);
    },
  };
}
