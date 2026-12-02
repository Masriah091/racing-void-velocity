// Void Velocity — tuning numbers and palette in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no gameplay rule below depends on the screen size.

// Fixed simulation step: 60 updates a second whatever the display rate.
export const STEP = 1 / 60;

// One road segment is this long (world units); the camera looks this far ahead.
export const SEGMENT_LENGTH = 200;
export const ROAD_WIDTH = 2200;
export const CAMERA_HEIGHT = 1150;
export const CAMERA_DEPTH = 0.84;
export const DRAW_DISTANCE = 240;
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;

// How far the player may drift sideways before the void swallows the craft.
export const OFFROAD_LIMIT = 2.6;

export const LAPS = 3;
export const RIVAL_COUNT = 5;

// Player hover-craft tuning.
export const CRAFT = {
  // Top speed in world units per second; HUD shows km/h = speed * 0.36 roughly.
  topSpeed: SEGMENT_LENGTH * 62,
  accel: SEGMENT_LENGTH * 34,
  brake: SEGMENT_LENGTH * 70,
  decel: SEGMENT_LENGTH * 9,
  offroadDecel: SEGMENT_LENGTH * 42,
  offroadLimit: OFFROAD_LIMIT,
  steer: 2.9,
  centrifugal: 0.32,
};

// Energy gate tuning: threading a gate feeds the combo; missing one bleeds speed.
export const GATE = {
  everySegments: 42,
  halfWidth: 0.55,
  hitBoost: SEGMENT_LENGTH * 9,
  missPenalty: SEGMENT_LENGTH * 14,
  comboWindow: 6,
};

// Boost pad tuning: pads chained in a row multiply the bonus.
export const PAD = {
  boost: SEGMENT_LENGTH * 16,
  lengthSegments: 3,
};

// Rival craft tuning: each rival holds a cruise speed near the player's top speed,
// so the field stays tight all race long.
export const RIVAL = {
  speedMin: 0.86,
  speedMax: 0.97,
  wander: 0.5,
};

export const COUNTDOWN = { lights: 3, lightSeconds: 0.75 };

export const PALETTE = {
  voidTop: '#0a0618',
  voidMid: '#1c0f3d',
  voidLow: '#3b1a63',
  star: '#ffffff',
  nebulaA: '#7b2ff7',
  nebulaB: '#22d3ee',
  roadDark: '#33235e',
  roadLight: '#46327e',
  rail: '#8b5cf6',
  railGlow: '#c4b5fd',
  edgeLine: '#f0abfc',
  gatePost: '#22d3ee',
  gateArch: '#a5f3fc',
  pad: '#facc15',
  padGlow: '#fde68a',
  finishA: '#f8fafc',
  finishB: '#111827',
  craft: '#22d3ee',
  craftTrim: '#f0abfc',
  trail: '#67e8f9',
  hudPanel: 'rgba(10, 6, 24, 0.72)',
  hudText: '#f1f5f9',
  hudAccent: '#facc15',
  hudDanger: '#f87171',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'void-velocity.best';
