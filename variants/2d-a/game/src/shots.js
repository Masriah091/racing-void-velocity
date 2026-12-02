// Void Velocity 2D — the screenshot scenes behind ?shot=start|play|finish|end.
// Each one plays the real rules forward from a fresh race for a fixed number of
// steps, steered by a simple autopilot (hold the centreline, brake on the
// tightest part of the loop), so the frame is what a short game really looks
// like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_FINISH, stepRace } from './car.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 2;
const PLAY_SECONDS = 14;
const FINISH_SECONDS = 90;

/** Steer toward the centreline; ease off when the craft drifts wide. */
function autopilot(race) {
  const player = race.player;
  const steer = Math.max(-1, Math.min(1, -player.d * 2.0));
  const brake = Math.abs(player.d) > 0.9 ? 1 : 0;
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
    drive(race, FINISH_SECONDS);
    return { screen: race.player.finished ? SCREEN_OVER : SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    drive(race, PLAY_SECONDS * 2);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // Start: idle on the grid for a couple of seconds so the loop, the craft,
  // the rivals ahead and the finish line all sit in one frame.
  for (let index = 0; index < START_SECONDS / STEP; index += 1) {
    stepRace(race, STEP, 0, 0, 0);
  }
  race.time = 0;
  return { screen: SCREEN_TITLE, best: 0 };
}
