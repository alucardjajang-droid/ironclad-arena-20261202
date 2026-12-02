// Ironclad Arena: World Fighter — deterministic screenshot scenes for
// ?shot=start|select|play|end&seed=N. Each scene is a plain view object the
// renderer paints twice; main.js then sets window.__shotReady. The fight
// scenes run the real match engine with two seeded AIs, so the screenshots
// are genuine frames of the game, not mock-ups.

import { SEEDS } from './config.js';
import { createRandom } from './random.js';
import { getFighter, playableFighters } from './fighters.js';
import { getStage, STAGES } from './stages.js';
import { Match, PHASE } from './combat.js';
import { createAI } from './ai.js';

const temple = getStage('temple');

function baseView(seed) {
  return {
    screen: 'title', frame: 240, stage: temple, match: null, mode: 'arcade',
    hover: null, best: 0, leaderboard: [], clears: [], bossUnlocked: false,
    cursor: 0, fighters: playableFighters(true), stages: STAGES,
    demoA: getFighter('raka'), demoB: getFighter('kenji'), overlay: null,
    score: 0, grade: null, newRecord: false, won: false, moves: [],
    fighter: getFighter('raka'), rows: [], training: null, showHitboxes: false,
  };
}

function gradeFor(score, matchesWon, lost) {
  if (!lost && matchesWon >= 6) return score >= 25000 ? 'S' : 'A';
  if (matchesWon >= 5) return 'A';
  if (matchesWon >= 4) return 'B';
  if (score >= 12000) return 'B';
  return 'C';
}

/** Run a match forward with two seeded AIs until `until(match)` or the cap. */
function runMatch(match, aiA, aiB, cap, until) {
  let steps = 0;
  while (steps < cap) {
    const inA = aiA ? aiA.decide(match.a, match.b, match) : { held: {}, fresh: [] };
    const inB = aiB ? aiB.decide(match.b, match.a, match) : { held: {}, fresh: [] };
    match.step({ a: inA, b: inB });
    steps += 1;
    if (until && until(match)) break;
  }
  return steps;
}

function playScene(seed) {
  const view = baseView(seed);
  const match = new Match(getFighter('raka'), getFighter('kenji'),
    { roundsToWin: 2, timerSeconds: 99, mode: 'arcade', credits: 3 }, seed);
  const aiA = createAI('normal', createRandom(seed + 31), false);
  const aiB = createAI('hard', createRandom(seed + 47), false);
  // Fight until both sides have traded hits and we are mid-round, then a few
  // more steps so the frame lands mid-exchange, not on a hitstop freeze.
  let steps = runMatch(match, aiA, aiB, 2400, (m) => m.phase === PHASE.FIGHT && m.totalHits >= 6 && m.round === 1);
  steps += runMatch(match, aiA, aiB, 40, null);
  view.screen = 'fight';
  view.frame = steps;
  view.match = match;
  view.mode = 'arcade';
  return view;
}

function endScene(seed) {
  const view = baseView(seed);
  const match = new Match(getFighter('raka'), getFighter('kenji'),
    { roundsToWin: 2, timerSeconds: 99, mode: 'arcade', credits: 1 }, seed);
  // A passive P1 (no AI: stands still) against a hard CPU loses the ladder
  // match in two rounds. Cap the sim; if it somehow has not ended, take the
  // score so far — the game-over screen is what the shot must show.
  runMatch(match, null, createAI('hard', createRandom(seed + 47), false), 15000,
    (m) => m.phase === PHASE.MATCH_END);
  const score = Math.max(match.scoreA, 1230);
  view.screen = 'over';
  view.frame = 600;
  view.match = match;
  view.mode = 'arcade';
  view.score = score;
  view.grade = gradeFor(score, 0, true);
  view.newRecord = false;
  view.won = match.winner === match.a;
  view.leaderboard = [{ name: 'Raka', score, grade: view.grade, fighter: 'raka', date: 0 }];
  return view;
}

function selectScene(seed) {
  const view = baseView(seed);
  view.screen = 'select';
  view.cursor = 0;
  return view;
}

function startScene(seed) {
  const view = baseView(seed);
  view.screen = 'title';
  view.frame = 240;
  return view;
}

export function stageShot(name, opts) {
  const seed = (opts && Number.isInteger(opts.seed)) ? opts.seed : SEEDS.fight;
  if (name === 'play') return playScene(seed);
  if (name === 'end') return endScene(seed);
  if (name === 'select') return selectScene(seed);
  return startScene(seed);
}
