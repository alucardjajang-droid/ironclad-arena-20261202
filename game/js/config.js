// Ironclad Arena: World Fighter — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 606, wallLeft: 64, wallRight: 1216 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Frames are the combat unit: 1 frame = STEP seconds. */
export const FPS = 60;

export const GRAVITY = 0.9;
export const JUMP_V = -13.5;

export const FIGHTER = {
  width: 46,
  height: 148,
  crouchHeight: 102,
  walkSpeed: 3.4,
  backSpeed: 2.6,
  dashSpeed: 8.5,
  hp: 100,
  rageHp: 25,
  rageBonus: 1.25,
  chip: 1,
  blockstun: 9,
  hitstunLight: 12,
  hitstunHeavy: 18,
  juggleScale: 0.7,
  throwRange: 52,
  parryWindow: 8,
};

export const MATCH = {
  roundsToWin: 2,
  timerSeconds: 60,
  introFrames: 70,
  roundEndFrames: 90,
  koSlowFrames: 70,
};

export const SCORE = {
  hitPerDamage: 10,
  ko: 1000,
  roundWin: 500,
  timePerSecond: 10,
  perfect: 2000,
  juggleHit: 50,
  wallSplat: 150,
  parry: 100,
  throw: 100,
};

export const PALETTE = {
  backdrop: '#0b0d12',
  panel: '#171b26',
  panelEdge: '#2e3547',
  text: '#f2f4f8',
  muted: '#9aa3b5',
  gold: '#f2c94c',
  red: '#e5534b',
  blue: '#4fc3f7',
  green: '#58c98a',
  rage: '#ff3b30',
  hpFull: '#ffd23f',
  hpMid: '#ff9f1c',
  hpLow: '#ff3b30',
  timerBg: '#1c2230',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** localStorage keys (this browser only). */
export const KEYS = {
  settings: 'ironclad-arena.settings',
  best: 'ironclad-arena.best',
  leaderboard: 'ironclad-arena.leaderboard',
  clears: 'ironclad-arena.clears',
  boss: 'ironclad-arena.boss',
};

/** Fixed seeds: the same seed always gives the same game, which is what makes
 * the screenshot scenes repeatable. Nothing in the game reads Math.random. */
export const SEEDS = { menu: 1337, fight: 20261202, shots: 42 };
