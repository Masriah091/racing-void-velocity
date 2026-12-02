// Void Velocity 2D — the space circuit: a wobbled elliptical loop in world
// coordinates, with energy gates, boost pads and the hologram finish line.
//
// A point on the loop is addressed by angle `t` (0..2π). The centreline wobbles
// with two sine terms so the circuit has fast sweepers and a tight hairpin
// feel instead of a plain oval.
import { GATE, LOOP, TRACK_HALF_WIDTH } from './config.js';

const TWO_PI = Math.PI * 2;

/** Centreline point at angle `t`. */
export function loopPoint(t) {
  const wobble = 1 + 0.14 * Math.sin(2 * t) + 0.07 * Math.cos(3 * t);
  return {
    x: LOOP.cx + LOOP.rx * Math.cos(t) * wobble,
    y: LOOP.cy + LOOP.ry * Math.sin(t) * wobble,
  };
}

/** Unit tangent at angle `t` (numerical derivative, direction of travel). */
export function loopTangent(t) {
  const e = 0.001;
  const a = loopPoint(t - e);
  const b = loopPoint(t + e);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

/** Unit normal (left of travel) at angle `t`. */
export function loopNormal(t) {
  const tan = loopTangent(t);
  return { x: -tan.y, y: tan.x };
}

/** World position of a craft at loop angle `t` and lateral offset `d` (-1..1). */
export function craftPosition(t, d) {
  const c = loopPoint(t);
  const n = loopNormal(t);
  return { x: c.x + n.x * d * TRACK_HALF_WIDTH, y: c.y + n.y * d * TRACK_HALF_WIDTH };
}

/** Heading angle (radians) of the road at `t`, for drawing craft. */
export function loopHeading(t) {
  const tan = loopTangent(t);
  return Math.atan2(tan.y, tan.x);
}

/** Gate angles around the loop, skipping the finish straight's opening metres. */
export function gateAngles() {
  const gates = [];
  for (let t = GATE.every * 2; t < TWO_PI; t += GATE.every) gates.push(t);
  return gates;
}

/** Boost pad angle ranges (two rows on the long back straight). */
export function padRanges() {
  return [
    { from: Math.PI * 0.62, to: Math.PI * 0.68 },
    { from: Math.PI * 1.62, to: Math.PI * 1.68 },
  ];
}

/** Is angle `t` inside a boost pad range? */
export function onPad(t) {
  const norm = ((t % TWO_PI) + TWO_PI) % TWO_PI;
  return padRanges().some((r) => norm >= r.from && norm <= r.to);
}

/** Normalise an angle into 0..2π. */
export function normAngle(t) {
  return ((t % TWO_PI) + TWO_PI) % TWO_PI;
}
