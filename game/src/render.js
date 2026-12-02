// Void Velocity — the pseudo-3D renderer: projects the floating circuit from
// behind the player's craft, draws the void sky, gates, pads, rivals, the craft
// itself, and the HUD. One canvas, one logical 1280x720 frame scaled to fit.
import {
  CAMERA_DEPTH, CAMERA_HEIGHT, DRAW_DISTANCE, FONT, LAPS, PALETTE, PLAYER_Z,
  ROAD_WIDTH, SEGMENT_LENGTH,
} from './config.js';
import { formatTime, speedKmh } from './car.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const LOGICAL_W = 1280;
const LOGICAL_H = 720;

// Fixed starfield: same stars every run, so screenshots are deterministic.
function makeStars() {
  const random = createRandom(1337);
  const stars = [];
  for (let i = 0; i < 160; i += 1) {
    stars.push({ x: random(), y: random() * 0.55, size: 0.6 + random() * 1.8, twinkle: random() * Math.PI * 2 });
  }
  return stars;
}

function interpolate(a, b, t) {
  return a + (b - a) * t;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const stars = makeStars();
  let flash = null; // { text, color, until } — transient race messages.
  let flashUntil = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = LOGICAL_W * dpr;
    canvas.height = LOGICAL_H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  /** Show a short message (gate hit, boost, miss) for `seconds`. */
  function announce(text, color, now, seconds = 1.4) {
    flash = { text, color };
    flashUntil = now + seconds;
  }

  function drawSky(time) {
    const sky = ctx.createLinearGradient(0, 0, 0, LOGICAL_H * 0.62);
    sky.addColorStop(0, PALETTE.voidTop);
    sky.addColorStop(0.55, PALETTE.voidMid);
    sky.addColorStop(1, PALETTE.voidLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H * 0.62);

    // Nebula blobs: two soft radial glows, fixed in the sky.
    for (const [x, y, r, color] of [[220, 130, 260, PALETTE.nebulaA], [1050, 90, 220, PALETTE.nebulaB]]) {
      const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(0, color + '55');
      glow.addColorStop(1, color + '00');
      ctx.fillStyle = glow;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Stars, gently twinkling.
    for (const star of stars) {
      const alpha = 0.45 + 0.45 * Math.sin(time * 2 + star.twinkle);
      ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
      ctx.fillRect(star.x * LOGICAL_W, star.y * LOGICAL_H, star.size, star.size);
    }
    // A ringed planet hanging over the void, left of the road.
    ctx.save();
    ctx.translate(1010, 120);
    ctx.fillStyle = '#7c6bb3';
    ctx.beginPath();
    ctx.arc(0, 0, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(196,181,253,0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 6, 86, 18, -0.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    // The void below the horizon: deep purple, the road floats in it.
    ctx.fillStyle = '#12082b';
    ctx.fillRect(0, LOGICAL_H * 0.62, LOGICAL_W, LOGICAL_H * 0.38);
  }

  function project(point, cameraX, cameraY, cameraZ, width, height) {
    const camZ = point.world.z - cameraZ;
    const scale = CAMERA_DEPTH / Math.max(camZ, 0.001);
    return {
      x: Math.round(width / 2 + scale * (point.world.x - cameraX) * (width / 2)),
      y: Math.round(height / 2 - scale * (point.world.y - cameraY) * (height / 2)),
      w: Math.round(scale * ROAD_WIDTH * (width / 2)),
      scale,
    };
  }

  function polygon(x1, y1, x2, y2, x3, y3, x4, y4, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.lineTo(x4, y4);
    ctx.closePath();
    ctx.fill();
  }

  function drawRoad(race, time) {
    const track = race.track;
    const segments = track.segments;
    const total = segments.length;
    const player = race.player;
    // Absolute segment under the player (grows past the track length across
    // laps); baseIndex is the same segment inside one lap.
    const baseSegment = Math.floor(player.z / SEGMENT_LENGTH);
    const baseIndex = baseSegment % total;
    const base = segments[baseIndex];
    const basePercent = (player.z % SEGMENT_LENGTH) / SEGMENT_LENGTH;
    const playerY = interpolate(base.p1.world.y, base.p2.world.y, basePercent);
    const cameraX = player.x * ROAD_WIDTH;
    const cameraY = playerY + CAMERA_HEIGHT;
    const cameraZ = player.z - PLAYER_Z;

    let x = 0;
    let dx = -(base.curve * basePercent);
    // Highest screen y already painted: anything at or below it hides behind a
    // crest and is skipped (Lou's pseudo-3D clip rule).
    let maxY = LOGICAL_H;

    for (let n = 0; n < DRAW_DISTANCE; n += 1) {
      const seg = segments[(baseIndex + n) % total];
      // Absolute world z for this draw slot: the lap count stays in the
      // number, so segments past the track end stay ahead of the camera.
      const z1 = (baseSegment + n) * SEGMENT_LENGTH;
      const z2 = z1 + SEGMENT_LENGTH;
      const p1 = { world: { x, y: seg.p1.world.y, z: z1 } };
      const p2 = { world: { x: x + dx, y: seg.p2.world.y, z: z2 } };
      const s1 = project(p1, cameraX, cameraY, cameraZ, LOGICAL_W, LOGICAL_H);
      const s2 = project(p2, cameraX, cameraY, cameraZ, LOGICAL_W, LOGICAL_H);
      x += dx;
      dx += seg.curve;
      // Hidden behind a crest when the segment's far end sits at or below the
      // highest screen line already painted.
      if (s2.y >= maxY) continue;
      const alt = Math.floor(n / 3) % 2 === 0;
      const roadColor = alt ? PALETTE.roadLight : PALETTE.roadDark;
      // Road surface.
      polygon(s1.x - s1.w, s1.y, s1.x + s1.w, s1.y, s2.x + s2.w, s2.y, s2.x - s2.w, s2.y, roadColor);
      // Magnet rails: glowing violet edges floating just above the road.
      ctx.strokeStyle = PALETTE.rail;
      ctx.lineWidth = Math.max(1, s1.w * 0.02);
      ctx.beginPath();
      ctx.moveTo(s1.x - s1.w, s1.y);
      ctx.lineTo(s2.x - s2.w, s2.y);
      ctx.moveTo(s1.x + s1.w, s1.y);
      ctx.lineTo(s2.x + s2.w, s2.y);
      ctx.stroke();
      // Centre dashes: pink energy line down the middle of the road.
      if (alt) {
        const dashW = Math.max(1, s1.w * 0.02);
        polygon(
          s1.x - dashW, s1.y, s1.x + dashW, s1.y,
          s2.x + dashW, s2.y, s2.x - dashW, s2.y, PALETTE.edgeLine,
        );
      }
      // Boost pads: a yellow strip glowing across the road.
      if (seg.pad) {
        const padW = s1.w * 0.92;
        polygon(
          s1.x - padW, s1.y, s1.x + padW, s1.y,
          s2.x + padW, s2.y, s2.x - padW, s2.y, PALETTE.pad,
        );
      }
      // Energy gates and tunnel arches: two posts and a beam across the road.
      // Only drawn while the arch still fits on screen — a near arch's posts
      // sit off-screen and its beam would paint a giant frame over the HUD —
      // and tunnel arches are thinned to every fourth segment so the tunnel
      // reads as a corridor, not a solid wall of frames.
      const showArch = seg.gate || (seg.tunnel && seg.index % 4 === 0);
      if (showArch && s1.w < 420) {
        const postH = s1.w * 0.9;
        const isGate = seg.gate;
        ctx.strokeStyle = isGate ? PALETTE.gatePost : PALETTE.railGlow;
        ctx.lineWidth = Math.max(2, s1.w * 0.05);
        ctx.beginPath();
        ctx.moveTo(s1.x - s1.w, s1.y);
        ctx.lineTo(s1.x - s1.w, s1.y - postH);
        ctx.moveTo(s1.x + s1.w, s1.y);
        ctx.lineTo(s1.x + s1.w, s1.y - postH);
        ctx.moveTo(s1.x - s1.w, s1.y - postH);
        ctx.lineTo(s1.x + s1.w, s1.y - postH);
        ctx.stroke();
        if (isGate) {
          ctx.fillStyle = PALETTE.gateArch;
          ctx.font = `bold ${Math.min(42, Math.max(10, Math.round(s1.w * 0.28)))}px ${FONT}`;
          ctx.textAlign = 'center';
          ctx.fillText('GATE', s1.x, s1.y - postH - 6);
        }
      }
      // Finish line: a checkered band painted on the road at the start line,
      // always readable even when the line is right under the camera, plus the
      // hologram arch and FINISH text once the line is far enough to fit.
      if (seg.index === 0) {
        const squares = 8;
        for (let k = 0; k < squares; k += 1) {
          ctx.fillStyle = k % 2 === 0 ? PALETTE.finishA : PALETTE.finishB;
          const x1a = s1.x - s1.w + (k * s1.w * 2) / squares;
          const x1b = s1.x - s1.w + ((k + 1) * s1.w * 2) / squares;
          const x2a = s2.x - s2.w + (k * s2.w * 2) / squares;
          const x2b = s2.x - s2.w + ((k + 1) * s2.w * 2) / squares;
          ctx.beginPath();
          ctx.moveTo(x1a, s1.y);
          ctx.lineTo(x1b, s1.y);
          ctx.lineTo(x2b, s2.y);
          ctx.lineTo(x2a, s2.y);
          ctx.closePath();
          ctx.fill();
        }
        if (s1.w < 500) {
          const postH = s1.w * 1.1;
          ctx.strokeStyle = PALETTE.finishA;
          ctx.lineWidth = Math.max(3, s1.w * 0.06);
          ctx.beginPath();
          ctx.moveTo(s1.x - s1.w, s1.y);
          ctx.lineTo(s1.x - s1.w, s1.y - postH);
          ctx.moveTo(s1.x + s1.w, s1.y);
          ctx.lineTo(s1.x + s1.w, s1.y - postH);
          ctx.moveTo(s1.x - s1.w, s1.y - postH);
          ctx.lineTo(s1.x + s1.w, s1.y - postH);
          ctx.stroke();
          ctx.fillStyle = PALETTE.finishA;
          ctx.font = `bold ${Math.max(12, Math.round(s1.w * 0.3))}px ${FONT}`;
          ctx.textAlign = 'center';
          ctx.fillText('FINISH', s1.x, s1.y - postH - Math.max(14, s1.w * 0.2));
        }
        // When the line is right under the camera the checkered band above
        // carries the finish read; the progress bar's FINISH label backs it up.
      }
      // Rivals standing on this segment: offset from the segment's own centre.
      for (const rival of race.rivals) {
        const rIndex = Math.floor(rival.z / SEGMENT_LENGTH) % total;
        if (rIndex !== seg.index) continue;
        const rz = rival.z - cameraZ;
        if (rz <= 0) continue;
        const scale = CAMERA_DEPTH / rz;
        const rx = Math.round(s1.x + scale * rival.x * ROAD_WIDTH * (LOGICAL_W / 2));
        const size = Math.max(4, scale * ROAD_WIDTH * 0.09);
        drawCraftShape(rival.shape, rx, s1.y - size * 0.4, size, rival.color, false);
      }
      maxY = s1.y;
    }
  }

  /** One hover-craft silhouette: triangle / arrow / disc / dart / wedge. */
  function drawCraftShape(shape, x, y, size, color, isPlayer) {
    ctx.save();
    ctx.translate(x, y);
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
      // triangle (player default)
      ctx.moveTo(0, -size * 1.1);
      ctx.lineTo(size * 0.95, size * 0.7);
      ctx.lineTo(-size * 0.95, size * 0.7);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
    // Cockpit canopy.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(0, -size * 0.25, size * 0.28, size * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    if (isPlayer) {
      // Pink trim fins on the player's craft.
      ctx.fillStyle = PALETTE.craftTrim;
      ctx.beginPath();
      ctx.moveTo(-size * 0.95, size * 0.7);
      ctx.lineTo(-size * 1.15, size * 0.95);
      ctx.lineTo(-size * 0.55, size * 0.75);
      ctx.closePath();
      ctx.moveTo(size * 0.95, size * 0.7);
      ctx.lineTo(size * 1.15, size * 0.95);
      ctx.lineTo(size * 0.55, size * 0.75);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPlayerCraft(race, time) {
    const speedRatio = race.player.speed / (SEGMENT_LENGTH * 62);
    const cx = LOGICAL_W / 2;
    const cy = LOGICAL_H - 118;
    const size = 52 + speedRatio * 10;
    // Light trail: three fading chevrons streaming behind the craft.
    for (let i = 0; i < 3; i += 1) {
      const alpha = 0.35 - i * 0.1;
      const ty = cy + 34 + i * 16;
      const tw = size * (0.7 - i * 0.16);
      ctx.fillStyle = `rgba(103,232,249,${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(cx - tw, ty);
      ctx.lineTo(cx + tw, ty);
      ctx.lineTo(cx, ty + 12);
      ctx.closePath();
      ctx.fill();
    }
    // Speed lines at high speed.
    if (speedRatio > 0.55) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i += 1) {
        const lx = ((i * 211 + time * 900) % LOGICAL_W);
        const ly = LOGICAL_H * 0.45 + ((i * 97) % 200);
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx, ly + 26 + speedRatio * 30);
        ctx.stroke();
      }
    }
    // Hover bob + glow pad under the craft.
    const bob = Math.sin(time * 6) * 2;
    const glow = ctx.createRadialGradient(cx, cy + 44, 4, cx, cy + 44, 90);
    glow.addColorStop(0, 'rgba(34,211,238,0.5)');
    glow.addColorStop(1, 'rgba(34,211,238,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 100, cy - 10, 200, 110);
    drawCraftShape('triangle', cx, cy + bob, size, PALETTE.craft, true);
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

  function drawHud(race, best) {
    const p = race.player;
    hudChip(16, 14, 'LAP', `${Math.min(p.lap, LAPS)}/${LAPS}`, PALETTE.hudAccent);
    hudChip(204, 14, 'SPEED', `${speedKmh(race)} km/h`);
    hudChip(392, 14, 'POSITION', `${race.position}/6`, race.position <= 3 ? '#4ade80' : PALETTE.hudText);
    hudChip(580, 14, 'TIME', formatTime(race.time));
    hudChip(768, 14, 'GATE / COMBO', `${p.gatesHit}  x${p.combo}`, p.combo >= 3 ? PALETTE.hudAccent : PALETTE.hudText);
    // Race progress bar with the finish gate at the end.
    const barX = 16;
    const barY = LOGICAL_H - 30;
    const barW = LOGICAL_W - 32;
    const progress = ((p.lap - 1) + (p.z % race.track.length) / race.track.length) / LAPS;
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
    // Transient message centre-screen.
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
      drawSky(race.time);
      drawRoad(race, race.time);
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_TITLE) drawPlayerCraft(race, race.time);
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_OVER || screen === SCREEN_TITLE) {
        drawHud(race, best);
      }
      if (screen === SCREEN_TITLE) drawTitle(race, best);
      if (screen === SCREEN_OVER) drawOver(race, best);
      if (screen === SCREEN_PAUSED) drawPaused();
      if (countdown) drawCountdown(countdown.lights, countdown.go);
    },
  };
}
