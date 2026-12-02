// Void Velocity — the floating circuit: a loop of road segments with curves,
// elevation, energy gates, boost pads and a light tunnel.
//
// The track is a closed loop. Each segment knows its curve (how sharply the road
// bends), its height, and whether it carries a gate or a boost pad. The renderer
// projects segments from far to near; the car module only needs the flat list.
import { GATE, PAD, SEGMENT_LENGTH } from './config.js';

// One leg of the circuit builder: enter/hold/leave lengths in segments, the bend
// applied while holding, and the height change across the leg.
function leg(enter, hold, leave, curve, dy) {
  return { enter, hold, leave, curve, dy };
}

// The circuit, leg by leg: a fast opener, an S-bend, a climb into the light
// tunnel, a magnet-rail hairpin, a downhill boost straight, and a final sweeper
// back to the hologram finish gate.
const LEGS = [
  leg(30, 50, 30, 0, 0),        // opening straight, grid + finish gate
  leg(20, 40, 20, 2, 0),        // gentle right sweeper
  leg(20, 30, 20, -3, 0),       // left S-bend
  leg(25, 35, 25, 0, 26),       // climb toward the light tunnel
  leg(10, 60, 10, 1, 0),        // light tunnel: long gentle right under arches
  leg(20, 25, 20, 4, -14),      // magnet-rail hairpin, dropping down
  leg(30, 60, 30, 0, -12),      // downhill boost straight (pad rows live here)
  leg(20, 40, 20, -2, 0),       // final left sweeper home
];

/** Ease a value from `from` to `to` across `t` in [0, 1] (smoothstep). */
function easeInOut(from, to, t) {
  const u = t * t * (3 - 2 * t);
  return from + (to - from) * u;
}

function addSegment(segments, curve, y) {
  const index = segments.length;
  segments.push({
    index,
    curve,
    y,
    // World position of the segment start; the renderer's projection needs it.
    p1: { world: { y, z: index * SEGMENT_LENGTH } },
    p2: { world: { y, z: (index + 1) * SEGMENT_LENGTH } },
    gate: false,
    pad: false,
    tunnel: false,
    clip: 0,
  });
}

function addLeg(segments, { enter, hold, leave, curve, dy }) {
  const startY = segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n += 1) {
    addSegment(segments, easeInOut(0, curve, n / enter), easeInOut(startY, startY + dy, n / total));
  }
  for (let n = 0; n < hold; n += 1) {
    addSegment(segments, curve, easeInOut(startY, startY + dy, (enter + n) / total));
  }
  for (let n = 0; n < leave; n += 1) {
    addSegment(segments, easeInOut(curve, 0, n / leave), easeInOut(startY, startY + dy, (enter + hold + n) / total));
  }
}

/** Place energy gates, boost pads and tunnel arches along the finished loop. */
function dressTrack(segments) {
  const total = segments.length;
  for (let i = 0; i < total; i += 1) {
    const seg = segments[i];
    // Gates: regular rhythm, never on the very first straight's opening metres.
    if (i > 60 && i % GATE.everySegments === 0) seg.gate = true;
    // Tunnel: the long gentle right leg (segments ~300-380) wears light arches.
    if (i >= 300 && i < 380) seg.tunnel = true;
  }
  // Boost pads in rows of three on the downhill straight, two rows per lap.
  for (const start of [470, 520]) {
    for (let k = 0; k < PAD.lengthSegments; k += 1) {
      segments[(start + k) % total].pad = true;
    }
  }
  return segments;
}

/** Build the whole circuit and return { segments, length }. */
export function buildTrack() {
  const segments = [];
  for (const l of LEGS) addLeg(segments, l);
  dressTrack(segments);
  return { segments, length: segments.length * SEGMENT_LENGTH };
}

/** The segment under world position `z` (wraps around the loop). */
export function segmentAt(track, z) {
  const n = track.segments.length;
  return track.segments[Math.floor(z / SEGMENT_LENGTH) % n];
}

/** Fraction of the lap completed at world position `z` (0..1). */
export function lapFraction(track, z) {
  return ((z % track.length) + track.length) % track.length / track.length;
}
