// Void Velocity — the racers: the player's hover-craft plus five rival craft.
// Physics live here; drawing lives in render.js. All positions are lateral
// offsets in road-width units (-1..1 is on the road) and `z` along the loop.
import { CRAFT, GATE, LAPS, PAD, RIVAL, ROAD_WIDTH, SEGMENT_LENGTH } from './config.js';
import { lapFraction, segmentAt } from './track.js';

// Rival silhouettes: triangle, arrow, disc, dart, wedge — readable at a glance.
export const RIVAL_SHAPES = ['triangle', 'arrow', 'disc', 'dart', 'wedge'];
export const RIVAL_COLORS = ['#f87171', '#fbbf24', '#a78bfa', '#34d399', '#fb7185'];

export const EVENT_GATE = 1;
export const EVENT_MISS = 2;
export const EVENT_PAD = 4;
export const EVENT_LAP = 8;
export const EVENT_FINISH = 16;
export const EVENT_OFFROAD = 32;

function makeRival(index, random, track) {
  const spread = RIVAL.speedMax - RIVAL.speedMin;
  return {
    shape: RIVAL_SHAPES[index % RIVAL_SHAPES.length],
    color: RIVAL_COLORS[index % RIVAL_COLORS.length],
    // Rivals start staggered ahead of the grid so the opening lap is a chase.
    z: track.length * 0.02 + index * SEGMENT_LENGTH * 14,
    x: (random() - 0.5) * 1.2,
    cruise: CRAFT.topSpeed * (RIVAL.speedMin + random() * spread),
    speed: 0,
    wobble: random() * Math.PI * 2,
    wobbleSpeed: 0.4 + random() * 0.5,
    finished: false,
  };
}

/** Fresh race state for one seed. */
export function createRace(random, track) {
  const rivals = [];
  for (let i = 0; i < 5; i += 1) rivals.push(makeRival(i, random, track));
  return {
    track,
    player: {
      x: 0,
      z: 0,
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
    time: 0,
    // Next gate segment index the player has not yet reached.
    nextGate: 0,
    // Last pad segment rewarded, so one pad pays once.
    lastPad: -1,
    // Position among all six craft, 1 is first.
    position: 6,
  };
}

/** The player's race position: count rivals ahead of the player by lap progress. */
function computePosition(race) {
  const playerProgress = (race.player.lap - 1) + lapFraction(race.track, race.player.z);
  let ahead = 0;
  for (const rival of race.rivals) {
    const rivalLap = Math.floor(rival.z / race.track.length) + 1;
    const progress = (rivalLap - 1) + lapFraction(race.track, rival.z);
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
  const track = race.track;
  let events = 0;
  race.time += dt;

  const segment = segmentAt(track, p.z + SEGMENT_LENGTH * 2);
  const speedRatio = p.speed / CRAFT.topSpeed;

  // Longitudinal: accelerate, brake, coast, and the void's drag off the road.
  const onRoad = Math.abs(p.x) <= 1;
  if (throttle > 0) p.speed += CRAFT.accel * throttle * dt;
  else p.speed -= CRAFT.decel * dt;
  if (brake > 0) p.speed -= CRAFT.brake * brake * dt;
  if (!onRoad) p.speed -= CRAFT.offroadDecel * dt;
  p.speed = Math.max(0, Math.min(CRAFT.topSpeed * 1.25, p.speed));

  // Lateral: steering bites harder at speed; the road's curve shoves the craft out.
  p.x += steer * CRAFT.steer * speedRatio * dt * 2;
  p.x -= dt * CRAFT.centrifugal * speedRatio * segment.curve * 0.45;
  p.x = Math.max(-CRAFT.offroadLimit, Math.min(CRAFT.offroadLimit, p.x));

  const wasOffroad = p.offroad;
  p.offroad = !onRoad && p.speed > SEGMENT_LENGTH * 4;
  if (p.offroad && !wasOffroad) events |= EVENT_OFFROAD;

  // Falling off the floating road: the void catches the craft at the checkpoint.
  if (Math.abs(p.x) >= CRAFT.offroadLimit - 0.01 && p.speed > SEGMENT_LENGTH * 8) {
    p.x = 0;
    p.speed *= 0.4;
    p.combo = 0;
  }

  p.z += p.speed * dt;

  // Energy gates: judge every gate segment the player crosses, in order. The
  // while loop matters at top speed, when one step can cross more than one
  // segment — a single if would fall behind and judge stale gates.
  while (
    race.nextGate < track.segments.length * LAPS &&
    p.z >= (race.nextGate + 1) * SEGMENT_LENGTH
  ) {
    const gateSeg = track.segments[race.nextGate % track.segments.length];
    if (gateSeg.gate) {
      if (Math.abs(p.x) <= GATE.halfWidth) {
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
    }
    race.nextGate += 1;
  }

  // Boost pads: driving over one pays speed; chained pads keep the combo alive.
  const crossed = segmentAt(track, p.z);
  if (crossed.pad && crossed.index !== race.lastPad) {
    race.lastPad = crossed.index;
    p.padsHit += 1;
    p.speed = Math.min(CRAFT.topSpeed * 1.25, p.speed + PAD.boost);
    events |= EVENT_PAD;
  }

  // Lap line: crossing the loop start advances the lap; lap 3 done is the finish.
  const lapNow = Math.floor(p.z / track.length) + 1;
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
    rival.z += rival.speed * dt;
    const desiredX = Math.sin(rival.wobble * 0.7) * RIVAL.wander;
    rival.x += (desiredX - rival.x) * Math.min(1, dt * 0.6);
    const rSeg = segmentAt(track, rival.z);
    rival.x -= dt * CRAFT.centrifugal * (rival.speed / CRAFT.topSpeed) * rSeg.curve * 0.3;
    rival.x = Math.max(-1.1, Math.min(1.1, rival.x));
  }

  race.position = computePosition(race);
  return events;
}

/** Speed in km/h for the HUD (world units scaled to a believable road speed). */
export function speedKmh(race) {
  return Math.round((race.player.speed / SEGMENT_LENGTH) * 5.4);
}

/** Race clock as M:SS.t for the HUD. */
export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
