// Void Velocity 2D — the racers on the loop: the player's hover-craft and
// five rivals, all addressed by loop angle `t` and lateral offset `d`.
// Physics live here; drawing lives in render.js.
import { CRAFT, GATE, LAPS, PAD } from './config.js';
import { gateAngles, loopPoint, normAngle, onPad } from './track.js';

export const EVENT_GATE = 1;
export const EVENT_MISS = 2;
export const EVENT_PAD = 4;
export const EVENT_LAP = 8;
export const EVENT_FINISH = 16;
export const EVENT_OFFROAD = 32;

export const RIVAL_SHAPES = ['triangle', 'arrow', 'disc', 'dart', 'wedge'];
export const RIVAL_COLORS = ['#f87171', '#fbbf24', '#a78bfa', '#34d399', '#fb7185'];

const TWO_PI = Math.PI * 2;

// Loop speed: how fast angle `t` grows at a given road speed. The loop's
// radius varies, so this is an average — good enough for lap timing, and the
// renderer always uses the true centreline point for the craft's position.
const ANGLE_RATE = 1 / 1250;

function makeRival(index, random) {
  return {
    shape: RIVAL_SHAPES[index % RIVAL_SHAPES.length],
    color: RIVAL_COLORS[index % RIVAL_COLORS.length],
    // Rivals start staggered ahead of the grid so the opening lap is a chase.
    t: 0.06 + index * 0.03,
    d: (random() - 0.5) * 1.1,
    cruise: CRAFT.topSpeed * (0.86 + random() * 0.11),
    speed: 0,
    wobble: random() * TWO_PI,
    wobbleSpeed: 0.35 + random() * 0.45,
  };
}

/** Fresh race state for one seed. */
export function createRace(random) {
  const rivals = [];
  for (let i = 0; i < 5; i += 1) rivals.push(makeRival(i, random));
  return {
    player: {
      t: 0,
      d: 0,
      speed: 0,
      lap: 1,
      combo: 0,
      bestCombo: 0,
      gatesHit: 0,
      gatesMissed: 0,
      padsHit: 0,
      offroad: false,
      finished: false,
      finishTime: 0,
    },
    rivals,
    gates: gateAngles(),
    nextGate: 0,
    time: 0,
    position: 6,
    lastPad: false,
  };
}

function computePosition(race) {
  const playerProgress = (race.player.lap - 1) + race.player.t / TWO_PI;
  let ahead = 0;
  for (const rival of race.rivals) {
    const rivalLap = Math.floor(rival.t / TWO_PI) + 1;
    const progress = (rivalLap - 1) + normAngle(rival.t) / TWO_PI;
    if (progress > playerProgress) ahead += 1;
  }
  return ahead + 1;
}

/**
 * Advance the race one fixed step. `steer` is -1..1, `throttle` 0..1, `brake` 0..1.
 * Returns an event bitmask (gate hit/missed, pad, lap, finish, offroad).
 */
export function stepRace(race, dt, steer, throttle, brake) {
  const p = race.player;
  let events = 0;
  race.time += dt;

  const onRoad = Math.abs(p.d) <= 1;
  if (throttle > 0) p.speed += CRAFT.accel * throttle * dt;
  else p.speed -= CRAFT.decel * dt;
  if (brake > 0) p.speed -= CRAFT.brake * brake * dt;
  if (!onRoad) p.speed -= CRAFT.offroadDecel * dt;
  p.speed = Math.max(0, Math.min(CRAFT.topSpeed * 1.25, p.speed));

  // Steering slides the craft across the road; the road's grip pulls it back
  // toward the centreline, so holding a line through a sweeper costs speed.
  p.d += steer * CRAFT.steer * (p.speed / CRAFT.topSpeed) * dt;
  p.d -= p.d * CRAFT.grip * 0.12 * dt;
  p.d = Math.max(-2.4, Math.min(2.4, p.d));

  const wasOffroad = p.offroad;
  p.offroad = !onRoad && p.speed > 60;
  if (p.offroad && !wasOffroad) events |= EVENT_OFFROAD;

  // Falling off the floating road: the void catches the craft at the centreline.
  if (Math.abs(p.d) >= 2.4 - 0.01 && p.speed > 120) {
    p.d = 0;
    p.speed *= 0.4;
    p.combo = 0;
  }

  p.t += p.speed * ANGLE_RATE * dt;

  // Energy gates: the next gate angle the player crosses decides hit or miss.
  const totalGates = race.gates.length * LAPS;
  while (race.nextGate < totalGates) {
    const gateT = race.gates[race.nextGate % race.gates.length] + Math.floor(race.nextGate / race.gates.length) * TWO_PI;
    if (p.t < gateT) break;
    if (Math.abs(p.d) <= GATE.halfWidth) {
      p.combo += 1;
      p.bestCombo = Math.max(p.bestCombo, p.combo);
      p.gatesHit += 1;
      p.speed = Math.min(CRAFT.topSpeed * 1.25, p.speed + GATE.hitBoost);
      events |= EVENT_GATE;
    } else {
      p.combo = 0;
      p.gatesMissed += 1;
      p.speed = Math.max(0, p.speed - GATE.missPenalty);
      events |= EVENT_MISS;
    }
    race.nextGate += 1;
  }

  // Boost pads: driving over one pays speed, once per entry.
  const padNow = onPad(normAngle(p.t));
  if (padNow && !race.lastPad) {
    race.lastPad = true;
    p.padsHit += 1;
    p.speed = Math.min(CRAFT.topSpeed * 1.25, p.speed + PAD.boost);
    events |= EVENT_PAD;
  } else if (!padNow) {
    race.lastPad = false;
  }

  // Lap line: crossing angle 2π advances the lap; lap 3 done is the finish.
  const lapNow = Math.floor(p.t / TWO_PI) + 1;
  if (lapNow > p.lap) {
    p.lap = lapNow;
    events |= EVENT_LAP;
    if (p.lap > LAPS) {
      p.finished = true;
      p.finishTime = race.time;
      events |= EVENT_FINISH;
    }
  }

  // Rivals: cruise toward their target speed, wander gently across the road.
  for (const rival of race.rivals) {
    rival.wobble += rival.wobbleSpeed * dt;
    const target = rival.cruise * (0.97 + 0.03 * Math.sin(rival.wobble));
    rival.speed += (target - rival.speed) * Math.min(1, dt * 0.8);
    rival.t += rival.speed * ANGLE_RATE * dt;
    const desiredD = Math.sin(rival.wobble * 0.7) * 0.5;
    rival.d += (desiredD - rival.d) * Math.min(1, dt * 0.6);
    rival.d = Math.max(-1.1, Math.min(1.1, rival.d));
  }

  race.position = computePosition(race);
  return events;
}

/** Speed in km/h for the HUD. */
export function speedKmh(race) {
  return Math.round(race.player.speed * 0.62);
}

/** Race clock as M:SS.t for the HUD. */
export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

/** World position of the player's craft (for the camera). */
export function playerPosition(race) {
  return loopPoint(race.player.t);
}
