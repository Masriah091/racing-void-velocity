// Void Velocity — the screenshot scenes behind ?shot=start|play|finish|end.
// Each one plays the real rules forward from a fresh race for a fixed number of
// steps, steered by a simple autopilot (steer toward the road centre and the
// next gate, brake before sharp bends), so the frame is what a short game
// really looks like and the same seed always gives the same frame.
import { GATE, SEGMENT_LENGTH, STEP } from './config.js';
import { EVENT_FINISH, stepRace } from './car.js';
import { segmentAt } from './track.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 2;
const PLAY_SECONDS = 24;
const FINISH_SECONDS = 150;
const SAMPLE = 1 / 30;

/** Steer toward the centre of the road and toward the next gate's middle. */
function autopilot(race) {
  const player = race.player;
  const seg = segmentAt(race.track, player.z + SEGMENT_LENGTH * 6);
  // Ease off before a sharp bend: brake when the road ahead curves hard.
  const brake = Math.abs(seg.curve) >= 3 && player.speed > SEGMENT_LENGTH * 40 ? 1 : 0;
  // Aim for the gate centre when one is near, else the road centre.
  let target = 0;
  const gateSeg = race.track.segments[race.nextGate % race.track.segments.length];
  if (gateSeg && gateSeg.gate) target = 0;
  const error = target - player.x;
  const steer = Math.max(-1, Math.min(1, error * 2.2 - seg.curve * 0.12));
  return { steer, brake };
}

/** Run the race forward `seconds` with the autopilot; stop early on finish. */
function drive(race, seconds) {
  for (let index = 0; index < seconds / STEP; index += 1) {
    const { steer, brake } = autopilot(race);
    const events = stepRace(race, STEP, steer, 1, brake);
    if (events & EVENT_FINISH) break;
  }
}

/**
 * Set `race` to the named scene (start, play, finish or end; any other name is
 * start) and return the screen to draw over it and the best time to show.
 */
export function stageShot(name, race) {
  if (name === 'play') {
    drive(race, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'finish') {
    // Drive until the race is won (or the cap), then sit on the finish screen.
    drive(race, FINISH_SECONDS);
    return { screen: race.player.finished ? SCREEN_OVER : SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    drive(race, PLAY_SECONDS * 2);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // Start: idle on the grid for a couple of seconds so the road, the craft, the
  // rivals ahead and the finish gate all sit in one frame.
  for (let index = 0; index < START_SECONDS / STEP; index += 1) {
    stepRace(race, STEP, 0, 0, 0);
  }
  race.time = 0;
  return { screen: SCREEN_TITLE, best: 0 };
}

export { GATE };
