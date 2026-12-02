// Ironclad Arena: World Fighter — boot, screens and the one loop. The game
// moves between screens (title, mode, character select, stage select, fight,
// pause, game over, results) while the match itself advances in fixed 1/60 s
// steps. ?seed=N fixes the fight seed. ?shot=start|select|play|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.

import { FIELD, KEYS, MATCH, SEEDS, STEP } from './config.js';
import { createRandom, shuffle } from './random.js';
import { createRenderer, SCREEN } from './renderer.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { getFighter, playableFighters, moveList } from './fighters.js';
import { getStage, STAGES } from './stages.js';
import { Match, PHASE, STATE } from './combat.js';
import { createAI } from './ai.js';
import { setLanguage, getLanguage, t } from './i18n.js';
import { loadSettings, saveSettings, loadBest, saveBest, loadLeaderboard, addLeaderboardEntry, loadClears, addClear, isBossUnlocked, setBossUnlocked } from './storage.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : SEEDS.fight;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const settings = loadSettings();
setLanguage(settings.language);
const audio = createAudio(settings);

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const view = stageShot(name, { seed, settings });
  let painted = 0;
  function paint() {
    renderer.draw(view);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN.TITLE;
  let overlay = null;
  let mode = 'arcade';
  let best = loadBest();
  let leaderboard = loadLeaderboard();
  let clears = loadClears();
  let bossUnlocked = isBossUnlocked();
  let hover = null;
  let cursor = 0;
  let p1Fighter = getFighter('raka');
  let p2Fighter = getFighter('kenji');
  let stage = getStage('temple');
  let match = null;
  let aiA = null;
  let aiB = null;
  let difficulty = settings.difficulty;
  let frame = 0;
  let ladder = [];
  let ladderIndex = 0;
  let ladderScore = 0;
  let credits = 3;
  let training = null;
  let overData = null;
  let pending1 = [];
  let pending2 = [];
  let pickStep = 0;
  let rng = createRandom(seed);
  let demoFighters = { a: getFighter('raka'), b: getFighter('kenji') };

  const view = {
    screen, frame: 0, stage, match: null, mode: 'arcade', hover: null,
    best, leaderboard, clears, bossUnlocked, cursor: 0, fighters: playableFighters(bossUnlocked),
    stages: STAGES, demoA: demoFighters.a, demoB: demoFighters.b, overlay: null,
    score: 0, grade: null, newRecord: false, won: false, moves: [], fighter: p1Fighter,
    rows: [], training: null, showHitboxes: false,
  };

  function syncView() {
    view.screen = screen;
    view.frame = frame;
    view.stage = stage;
    view.match = match;
    view.mode = mode;
    view.hover = hover;
    view.best = best;
    view.leaderboard = leaderboard;
    view.clears = clears;
    view.bossUnlocked = bossUnlocked;
    view.cursor = cursor;
    view.fighters = playableFighters(true);
    view.stages = STAGES;
    view.demoA = demoFighters.a;
    view.demoB = demoFighters.b;
    view.overlay = overlay;
    view.showHitboxes = training ? training.showHitboxes : false;
    view.training = training;
    if (overData) {
      view.score = overData.score;
      view.grade = overData.grade;
      view.newRecord = overData.newRecord;
      view.won = overData.won;
    }
    view.moves = moveList(p1Fighter);
    view.fighter = p1Fighter;
    view.rows = [
      { label: t('language'), value: settings.language === 'en' ? 'ENGLISH' : 'INDONESIA' },
      { label: t('rounds'), value: String(settings.rounds) },
      { label: t('timer'), value: settings.timer === 0 ? '∞' : String(settings.timer) + 's' },
      { label: t('difficulty'), value: t(settings.difficulty) },
      { label: t('bgm'), value: Math.round(settings.bgmVolume * 100) + '%' },
      { label: t('sfx'), value: Math.round(settings.sfxVolume * 100) + '%' },
      { label: t('mute'), value: settings.muted ? 'ON' : 'OFF' },
      { label: t('unlockBoss'), value: bossUnlocked ? t('bossUnlocked') : 'LOCKED' },
    ];
  }

  function gradeFor(score, matchesWon, lost) {
    if (!lost && matchesWon >= 6) return score >= 25000 ? 'S' : 'A';
    if (matchesWon >= 5) return 'A';
    if (matchesWon >= 4) return 'B';
    if (score >= 12000) return 'B';
    return 'C';
  }

  function startLadder() {
    const others = playableFighters(true).filter((f) => f.id !== p1Fighter.id && !f.boss);
    ladder = shuffle(rng, others).slice(0, 5).map((f) => f.id);
    ladder.push('asura');
    ladderIndex = 0;
    ladderScore = 0;
    credits = 3;
    startLadderMatch();
  }

  function startLadderMatch() {
    const foeId = ladder[ladderIndex];
    p2Fighter = getFighter(foeId);
    stage = getStage(STAGES[ladderIndex % STAGES.length].id);
    match = new Match(p1Fighter, p2Fighter, { roundsToWin: 2, timerSeconds: settings.timer, mode: 'arcade', credits }, seed + ladderIndex * 101);
    match.scoreA = ladderScore;
    aiA = null;
    aiB = createAI(foeId === 'asura' ? 'hard' : (ladderIndex < 2 ? 'easy' : (ladderIndex < 4 ? 'normal' : 'hard')), createRandom(seed + ladderIndex * 77), foeId === 'asura');
    screen = SCREEN.FIGHT;
    pending1 = [];
    pending2 = [];
    audio.startMusic(stage.id);
    announce(t('round') + ' 1 — ' + p1Fighter.name + ' vs ' + p2Fighter.name);
  }

  function startVersus(vs2p) {
    mode = vs2p ? 'versus2p' : 'versus';
    match = new Match(p1Fighter, p2Fighter, { roundsToWin: Math.ceil(settings.rounds / 2), timerSeconds: settings.timer, mode }, seed + 7);
    aiA = null;
    aiB = vs2p ? null : createAI(difficulty, createRandom(seed + 13), false);
    screen = SCREEN.FIGHT;
    pending1 = [];
    pending2 = [];
    audio.startMusic(stage.id);
    announce(t('round') + ' 1 — ' + p1Fighter.name + ' vs ' + p2Fighter.name);
  }

  function startTraining() {
    mode = 'training';
    match = new Match(p1Fighter, getFighter('kenji'), { roundsToWin: 99, timerSeconds: 0, mode: 'training' }, seed + 21);
    aiA = null;
    aiB = null;
    training = { mode: 'stand', damage: 0, hits: 0, maxCombo: 0, showHitboxes: false };
    screen = SCREEN.TRAINING;
    pending1 = [];
    pending2 = [];
    audio.startMusic(stage.id);
    announce(t('training'));
  }

  function endLadderRun(won) {
    const score = ladderScore;
    const newRecord = score > best;
    if (newRecord) {
      best = score;
      saveBest(best);
    }
    const grade = gradeFor(score, won ? 6 : ladderIndex, !won);
    if (won) {
      addClear(p1Fighter.id);
      clears = loadClears();
      setBossUnlocked(true);
      bossUnlocked = true;
    }
    addLeaderboardEntry({ name: p1Fighter.name, score, grade, fighter: p1Fighter.id, date: ladderIndex });
    leaderboard = loadLeaderboard();
    overData = { score, grade, newRecord, won };
    screen = SCREEN.OVER;
    audio.stopMusic();
    announce(won ? t('champion') : t('gameOver'));
  }

  function endVersus() {
    const winner = match.winner;
    const score = winner === match.a ? match.scoreA : match.scoreB;
    const newRecord = score > best;
    if (newRecord) {
      best = score;
      saveBest(best);
    }
    overData = { score, grade: null, newRecord, won: winner === match.a };
    screen = SCREEN.OVER;
    audio.stopMusic();
    announce(winner === match.a ? t('youWin') : t('youLose'));
  }

  /** Logical (1280x720) coordinates of a mouse click, or null. */
  function clickLogical() {
    const click = input.consumeClick();
    if (!click) return null;
    const v = renderer.view;
    return { x: (click.x - v.x) / v.scale, y: (click.y - v.y) / v.scale };
  }

  function inRect(p, x, y, w, h) {
    return p && p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h;
  }

  function handleTitle(poll, click) {
    if (click && inRect(click, 440, 480, 400, 52)) {
      settings.language = settings.language === 'en' ? 'id' : 'en';
      setLanguage(settings.language);
      saveSettings(settings);
      audio.sfx('ui');
      return;
    }
    if (click && inRect(click, 440, 544, 400, 52)) {
      overlay = 'movelist';
      audio.sfx('ui');
      return;
    }
    if (poll.p1.fresh.indexOf('confirm') !== -1 || click) {
      audio.unlock();
      audio.sfx('select');
      screen = SCREEN.MODE;
      return;
    }
    hover = null;
  }

  function handleMode(poll, click) {
    const ids = ['arcade', 'versus', 'versus2p', 'training'];
    if (poll.p1.fresh.indexOf('left') !== -1 || poll.p1.fresh.indexOf('right') !== -1) {
      cursor = (cursor + (poll.p1.fresh.indexOf('left') !== -1 ? 3 : 1)) % 4;
      audio.sfx('ui');
    }
    if (poll.p1.fresh.indexOf('up') !== -1 || poll.p1.fresh.indexOf('down') !== -1) {
      cursor = (cursor + 2) % 4;
      audio.sfx('ui');
    }
    let picked = null;
    if (poll.p1.fresh.indexOf('confirm') !== -1) picked = ids[cursor];
    if (click) {
      for (let i = 0; i < 4; i += 1) {
        const x = 140 + (i % 2) * 520;
        const y = 180 + Math.floor(i / 2) * 190;
        if (inRect(click, x, y, 480, 150)) picked = ids[i];
      }
      if (inRect(click, 440, 580, 400, 48)) {
        screen = SCREEN.TITLE;
        audio.sfx('ui');
        return;
      }
    }
    if (picked) {
      audio.unlock();
      audio.sfx('select');
      mode = picked === 'versus2p' ? 'versus2p' : picked;
      pickStep = 0;
      cursor = 0;
      screen = SCREEN.SELECT;
    }
  }

  function handleSelect(poll, click) {
    const list = playableFighters(true);
    if (poll.p1.fresh.indexOf('left') !== -1) cursor = (cursor + list.length - 1) % list.length;
    if (poll.p1.fresh.indexOf('right') !== -1) cursor = (cursor + 1) % list.length;
    if (poll.p1.fresh.indexOf('up') !== -1) cursor = (cursor + list.length - 4) % list.length;
    if (poll.p1.fresh.indexOf('down') !== -1) cursor = (cursor + 4) % list.length;
    if (click) {
      for (let i = 0; i < list.length; i += 1) {
        const x = 100 + (i % 4) * 282;
        const y = 160 + Math.floor(i / 4) * 214;
        if (inRect(click, x, y, 270, 200)) cursor = i;
      }
      if (inRect(click, 440, 600, 400, 48)) {
        screen = pickStep === 0 ? SCREEN.MODE : SCREEN.SELECT;
        if (pickStep > 0) pickStep = 0;
        audio.sfx('ui');
        return;
      }
    }
    const confirm = poll.p1.fresh.indexOf('confirm') !== -1 || (click && inRect(click, 100 + (cursor % 4) * 282, 160 + Math.floor(cursor / 4) * 214, 270, 200));
    if (!confirm) return;
    const picked = list[cursor];
    if (picked.boss && !bossUnlocked) return;
    audio.sfx('select');
    if (mode === 'training') {
      p1Fighter = picked;
      screen = SCREEN.STAGE;
      cursor = 0;
      return;
    }
    if (pickStep === 0) {
      p1Fighter = picked;
      if (mode === 'arcade') {
        startLadder();
      } else {
        pickStep = 1;
        cursor = 0;
        announce(t('player2') + ' — ' + t('selectFighter'));
      }
    } else {
      p2Fighter = picked;
      screen = SCREEN.STAGE;
      cursor = 0;
    }
  }

  function handleStage(poll, click) {
    if (poll.p1.fresh.indexOf('left') !== -1) cursor = (cursor + STAGES.length - 1) % STAGES.length;
    if (poll.p1.fresh.indexOf('right') !== -1) cursor = (cursor + 1) % STAGES.length;
    if (poll.p1.fresh.indexOf('up') !== -1) cursor = (cursor + STAGES.length - 4) % STAGES.length;
    if (poll.p1.fresh.indexOf('down') !== -1) cursor = (cursor + 4) % STAGES.length;
    if (click && inRect(click, 440, 620, 400, 48)) {
      screen = SCREEN.SELECT;
      pickStep = mode === 'arcade' || mode === 'training' ? 0 : 1;
      audio.sfx('ui');
      return;
    }
    let picked = null;
    if (poll.p1.fresh.indexOf('confirm') !== -1) picked = cursor;
    if (click) {
      for (let i = 0; i < STAGES.length; i += 1) {
        const x = 100 + (i % 4) * 282;
        const y = 150 + Math.floor(i / 4) * 210;
        if (inRect(click, x, y, 262, 170)) picked = i;
      }
    }
    if (picked === null || picked === undefined) return;
    stage = getStage(STAGES[picked].id);
    audio.sfx('select');
    if (mode === 'training') startTraining();
    else startVersus(mode === 'versus2p');
  }

  function handlePause(poll, click) {
    if (poll.p1.fresh.indexOf('pause') !== -1 || poll.p1.fresh.indexOf('back') !== -1) {
      screen = SCREEN.FIGHT;
      audio.sfx('ui');
      return;
    }
    if (!click) return;
    if (inRect(click, 440, 290, 400, 48)) {
      screen = SCREEN.FIGHT;
      audio.sfx('ui');
    } else if (inRect(click, 440, 350, 400, 48)) {
      audio.sfx('select');
      if (mode === 'arcade') startLadderMatch();
      else if (mode === 'training') startTraining();
      else startVersus(mode === 'versus2p');
    } else if (inRect(click, 440, 410, 400, 48)) {
      overlay = 'options';
      audio.sfx('ui');
    } else if (inRect(click, 440, 470, 400, 48)) {
      screen = SCREEN.TITLE;
      match = null;
      audio.stopMusic();
      audio.sfx('ui');
    }
  }

  function handleOver(poll, click) {
    if (poll.p1.fresh.indexOf('confirm') !== -1) {
      audio.sfx('select');
      if (mode === 'arcade') startLadder();
      else if (mode === 'training') startTraining();
      else startVersus(mode === 'versus2p');
      return;
    }
    if (!click) return;
    if (inRect(click, 340, 550, 280, 52)) {
      audio.sfx('select');
      if (mode === 'arcade') startLadder();
      else if (mode === 'training') startTraining();
      else startVersus(mode === 'versus2p');
    } else if (inRect(click, 660, 550, 280, 52)) {
      screen = SCREEN.TITLE;
      match = null;
      audio.sfx('ui');
    }
  }

  function handleOverlay(poll, click) {
    if (poll.p1.fresh.indexOf('back') !== -1 || poll.p1.fresh.indexOf('confirm') !== -1) {
      if (overlay === 'options') saveSettings(settings);
      overlay = null;
      audio.sfx('ui');
      return;
    }
    if (!click) return;
    if (inRect(click, 440, 540, 400, 48)) {
      if (overlay === 'options') saveSettings(settings);
      overlay = null;
      audio.sfx('ui');
      return;
    }
    if (overlay !== 'options') return;
    // Options rows are clickable cycles.
    const rows = [
      { y: 200, apply: () => { settings.language = settings.language === 'en' ? 'id' : 'en'; setLanguage(settings.language); } },
      { y: 246, apply: () => { settings.rounds = settings.rounds === 1 ? 3 : (settings.rounds === 3 ? 5 : 1); } },
      { y: 292, apply: () => { settings.timer = settings.timer === 60 ? 99 : (settings.timer === 99 ? 0 : 60); } },
      { y: 338, apply: () => { settings.difficulty = settings.difficulty === 'easy' ? 'normal' : (settings.difficulty === 'normal' ? 'hard' : 'easy'); difficulty = settings.difficulty; } },
      { y: 384, apply: () => { settings.bgmVolume = settings.bgmVolume >= 1 ? 0 : Math.round((settings.bgmVolume + 0.25) * 100) / 100; audio.setVolumes(); } },
      { y: 430, apply: () => { settings.sfxVolume = settings.sfxVolume >= 1 ? 0 : Math.round((settings.sfxVolume + 0.25) * 100) / 100; audio.setVolumes(); } },
      { y: 476, apply: () => { settings.muted = !settings.muted; audio.setMuted(settings.muted); } },
      { y: 522, apply: () => { setBossUnlocked(true); bossUnlocked = true; } },
    ];
    for (let i = 0; i < rows.length; i += 1) {
      if (click.y >= rows[i].y - 16 && click.y <= rows[i].y + 16 && click.x >= 380 && click.x <= 900) {
        rows[i].apply();
        audio.sfx('ui');
        saveSettings(settings);
        return;
      }
    }
  }

  function handleFightKeys(poll) {
    if (poll.p1.fresh.indexOf('pause') !== -1) {
      screen = SCREEN.PAUSE;
      audio.sfx('ui');
      return true;
    }
    if (poll.p1.fresh.indexOf('back') !== -1) {
      screen = SCREEN.TITLE;
      match = null;
      audio.stopMusic();
      return true;
    }
    return false;
  }

  function playEvents(events) {
    for (let i = 0; i < events.length; i += 1) {
      const e = events[i];
      if (e.type === 'hit') audio.sfx(e.rageArt ? 'heavy' : (e.dmg >= 10 ? 'heavy' : 'hit'), e.dmg / 12);
      else if (e.type === 'block') audio.sfx('block');
      else if (e.type === 'parry') audio.sfx('parry');
      else if (e.type === 'ko') audio.sfx('ko');
      else if (e.type === 'rage') audio.sfx('rage');
      else if (e.type === 'rageArt') audio.sfx('rage');
      else if (e.type === 'fight' || e.type === 'roundStart') audio.sfx('round');
    }
  }

  function stepFight(poll) {
    // Merge fresh presses into the input buffers (dial-a-combo window).
    for (let i = 0; i < poll.p1.fresh.length; i += 1) pending1.push({ action: poll.p1.fresh[i], age: 0 });
    for (let i = 0; i < poll.p2.fresh.length; i += 1) pending2.push({ action: poll.p2.fresh[i], age: 0 });
    for (let i = 0; i < pending1.length; i += 1) pending1[i].age += 1;
    for (let i = 0; i < pending2.length; i += 1) pending2[i].age += 1;
    for (let i = pending1.length - 1; i >= 0; i -= 1) if (pending1[i].age > 10) pending1.splice(i, 1);
    for (let i = pending2.length - 1; i >= 0; i -= 1) if (pending2[i].age > 10) pending2.splice(i, 1);
    const fresh1 = pending1.map((p) => p.action);
    const fresh2 = pending2.map((p) => p.action);
    let inA;
    let inB;
    if (mode === 'training') {
      inA = { held: poll.p1.held, fresh: fresh1 };
      inB = trainingInput();
    } else if (mode === 'versus2p') {
      inA = { held: poll.p1.held, fresh: fresh1 };
      inB = { held: poll.p2.held, fresh: fresh2 };
    } else {
      inA = { held: poll.p1.held, fresh: fresh1 };
      const aiOut = aiB ? aiB.decide(match.b, match.a, match) : { held: {}, fresh: [] };
      inB = { held: aiOut.held, fresh: aiOut.fresh };
    }
    const beforeA = match.a.state;
    const beforeB = match.b.state;
    const events = match.step({ a: inA, b: inB });
    // A buffered press is spent only when its own fighter starts an attack.
    if (match.a.state !== beforeA && (match.a.state === STATE.ATTACK || match.a.state === STATE.THROW || match.a.state === STATE.RAGE_ART)) pending1 = [];
    if (match.b.state !== beforeB && (match.b.state === STATE.ATTACK || match.b.state === STATE.THROW || match.b.state === STATE.RAGE_ART)) pending2 = [];
    playEvents(events);
    if (mode === 'training') {
      const dmg = match.totalDamage - (training.baseDamage || 0);
      training.damage = dmg;
      training.hits = match.totalHits;
      training.maxCombo = match.maxCombo;
      if (poll.p1.fresh.indexOf('confirm') !== -1) training.showHitboxes = !training.showHitboxes;
    }
    if (match.phase === PHASE.MATCH_END && match.winner) {
      if (mode === 'arcade') {
        ladderScore = match.scoreA;
        if (match.winner === match.a) {
          ladderIndex += 1;
          if (ladderIndex >= ladder.length) {
            endLadderRun(true);
          } else {
            startLadderMatch();
          }
        } else {
          credits -= 1;
          match.credits = credits;
          if (credits > 0) {
            startLadderMatch();
          } else {
            endLadderRun(false);
          }
        }
      } else if (mode === 'training') {
        // Training never ends: restart the dummy.
        startTraining();
      } else {
        endVersus();
      }
    }
  }

  /** Training dummy input: stands, crouches or auto-guards, never attacks. */
  function trainingInput() {
    const held = {};
    if (training.mode === 'crouch') held.down = true;
    if (training.mode === 'autoGuard') {
      if (match.a.x >= match.b.x) held.left = true;
      else held.right = true;
    }
    return { held, fresh: [] };
  }

  function frameLoop(now) {
    requestAnimationFrame(frameLoop);
    frame += 1;
    const poll = input.poll();
    const click = clickLogical();
    if (overlay) {
      handleOverlay(poll, click);
    } else if (screen === SCREEN.TITLE) handleTitle(poll, click);
    else if (screen === SCREEN.MODE) handleMode(poll, click);
    else if (screen === SCREEN.SELECT) handleSelect(poll, click);
    else if (screen === SCREEN.STAGE) handleStage(poll, click);
    else if (screen === SCREEN.PAUSE) handlePause(poll, click);
    else if (screen === SCREEN.OVER || screen === SCREEN.RESULTS) handleOver(poll, click);
    else if (screen === SCREEN.FIGHT || screen === SCREEN.TRAINING) {
      if (!handleFightKeys(poll)) {
        if (match) stepFight(poll);
      }
    }
    syncView();
    renderer.draw(view);
  }

  announce('Ironclad Arena. Press Enter or click to start.');
  requestAnimationFrame(frameLoop);
}

if (shot) runShot(shot);
else runGame();
