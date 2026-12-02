// Void Velocity — boot and the one loop: input is read every frame, the race
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast one),
// and the renderer paints what is there. The game moves between four screens:
// title, countdown + play, paused and race over.
//
// ?seed=N fixes the rival field. ?shot=start|play|finish|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, COUNTDOWN, LAPS, SEGMENT_LENGTH, STEP } from './config.js';
import { createRandom } from './random.js';
import { buildTrack } from './track.js';
import {
  EVENT_FINISH, EVENT_GATE, EVENT_LAP, EVENT_MISS, EVENT_PAD, createRace, formatTime,
  stepRace,
} from './car.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const track = buildTrack();
const race = createRace(createRandom(seed), track);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, race);
  let painted = 0;
  function paint() {
    renderer.draw(race, scene.screen, scene.best, null);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  // Countdown state: lights lit so far, and whether the GO flash is showing.
  let countdown = null;
  let countdownClock = 0;
  let lastLight = 0;
  let goClock = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    audio.unlock();
    const fresh = createRace(createRandom(seed), track);
    race.player = fresh.player;
    race.rivals = fresh.rivals;
    race.time = 0;
    race.nextGate = 0;
    race.lastPad = -1;
    race.position = 6;
    countdown = { lights: 0, go: false };
    countdownClock = 0;
    lastLight = 0;
    goClock = 0;
    screen = SCREEN_PLAY;
    announce('Void Velocity. Three laps. Thread the gates.');
  }

  function endRace() {
    screen = SCREEN_OVER;
    audio.engine(0, false);
    audio.finish();
    if (race.player.finishTime > 0 && (best === 0 || race.player.finishTime < best)) {
      best = race.player.finishTime;
      saveBest(best);
    }
    announce(`Race complete. Finish ${formatTime(race.player.finishTime)}. Position ${race.position} of 6.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) audio.toggleMute();
    if (actions & ACTION_CONFIRM) audio.unlock();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startRace();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.engine(0, false);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Racing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The title screen idles the world so the road and rivals drift behind it.
      stepRace(race, STEP, 0, 0.4, 0);
      race.time = 0;
      return;
    }
    if (countdown) {
      countdownClock += STEP;
      if (!countdown.go) {
        const lit = Math.min(COUNTDOWN.lights, Math.floor(countdownClock / COUNTDOWN.lightSeconds));
        if (lit > lastLight) {
          lastLight = lit;
          audio.countdownBeep(false);
        }
        countdown.lights = lit;
        if (countdownClock >= COUNTDOWN.lights * COUNTDOWN.lightSeconds) {
          countdown.go = true;
          audio.countdownBeep(true);
        }
      } else {
        // Hold the GO flash briefly so the start reads as a start.
        goClock += STEP;
        if (goClock > 0.6) countdown = null;
      }
      return;
    }
    const events = stepRace(race, STEP, input.direction(), input.throttle(), input.brake());
    audio.engine(race.player.speed / (SEGMENT_LENGTH * 62), true);
    if (events & EVENT_GATE) renderer.announce(`GATE  COMBO x${race.player.combo}`, '#22d3ee', race.time);
    if (events & EVENT_MISS) {
      renderer.announce('GATE MISSED', '#f87171', race.time);
      audio.miss();
    }
    if (events & EVENT_PAD) {
      renderer.announce('BOOST!', '#facc15', race.time, 1);
      audio.boost();
    }
    if (events & EVENT_LAP && race.player.lap <= LAPS) {
      renderer.announce(`LAP ${race.player.lap}/${LAPS}`, '#f1f5f9', race.time);
    }
    if (events & EVENT_FINISH) endRace();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(race, screen, best, countdown);
  }

  // Leaving the tab pauses a running race rather than letting rivals pull away unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.engine(0, false);
      announce('Paused.');
    }
  });

  announce('Void Velocity. Press Space or click to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
