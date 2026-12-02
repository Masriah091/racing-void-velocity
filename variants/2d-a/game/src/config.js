// Void Velocity 2D — top-down space circuit: tuning numbers and palette.
// The loop is a closed curve in world units; the camera follows the player.
export const STEP = 1 / 60;
export const LAPS = 3;
export const TRACK_HALF_WIDTH = 130;

// Loop size: the circuit is a wobbled ellipse about this big.
export const LOOP = { cx: 0, cy: 0, rx: 1500, ry: 950 };

export const CRAFT = {
  topSpeed: 620,
  accel: 430,
  brake: 900,
  decel: 120,
  offroadDecel: 520,
  steer: 2.4,
  grip: 3.2,
};

export const GATE = {
  every: Math.PI / 8,
  halfWidth: 0.55,
  hitBoost: 130,
  missPenalty: 170,
};

export const PAD = {
  boost: 200,
};

export const RIVAL_COUNT = 5;

export const PALETTE = {
  void: '#0a0618',
  nebulaA: '#7b2ff7',
  nebulaB: '#22d3ee',
  star: '#ffffff',
  roadDark: '#2c1f56',
  roadLight: '#3a2a6e',
  rail: '#8b5cf6',
  edgeLine: '#f0abfc',
  gatePost: '#22d3ee',
  gateRing: '#a5f3fc',
  pad: '#facc15',
  finishA: '#f8fafc',
  finishB: '#111827',
  craft: '#22d3ee',
  craftTrim: '#f0abfc',
  hudPanel: 'rgba(10, 6, 24, 0.72)',
  hudText: '#f1f5f9',
  hudAccent: '#facc15',
  hudDanger: '#f87171',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'void-velocity-2d.best';
