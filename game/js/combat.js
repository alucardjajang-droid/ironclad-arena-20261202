// Ironclad Arena: World Fighter — the fight engine. A fixed-step, seeded
// fighting-game simulation: two fighters, frame data, guard (high/mid/low),
// launcher into air juggle, throws with tech, parry, wall splat and bounce,
// Rage Mode and a once-per-round Rage Art, rounds, timer, score and grades.
// Nothing here reads the DOM, the clock or Math.random: given the same seed
// and the same inputs, the same fight plays out, which is what makes the
// screenshot scenes repeatable and the smoke test meaningful.

import { FIELD, FIGHTER, MATCH, SCORE, STEP } from './config.js';
import { createRandom } from './random.js';

export const PHASE = { INTRO: 'intro', FIGHT: 'fight', ROUND_END: 'roundEnd', MATCH_END: 'matchEnd' };
export const STATE = {
  IDLE: 'idle', WALK: 'walk', CROUCH: 'crouch', JUMP: 'jump', ATTACK: 'attack',
  BLOCKSTUN: 'blockstun', HITSTUN: 'hitstun', LAUNCHED: 'launched', DOWN: 'down',
  KO: 'ko', WIN: 'win', RAGEART: 'rageart', THROW: 'throw', THROWN: 'thrown', INTRO: 'intro',
};

function emptyInput() {
  return { left: false, right: false, up: false, down: false, lp: false, rp: false, lk: false, rk: false, throw: false, rage: false, dash: false };
}

export function emptyHeld() {
  return emptyInput();
}

export class Fighter {
  constructor(def, side, x, facing) {
    this.def = def;
    this.side = side;
    this.x = x;
    this.y = 0;
    this.vy = 0;
    this.vx = 0;
    this.facing = facing;
    this.state = STATE.INTRO;
    this.frame = 0;
    this.move = null;
    this.moveFrame = 0;
    this.moveHitDone = false;
    this.hp = def.hp;
    this.maxHp = def.hp;
    this.roundsWon = 0;
    this.rage = false;
    this.rageArtUsed = false;
    this.rageArtHits = 0;
    this.parryTimer = 0;
    this.throwTechTimer = 0;
    this.combo = 0;
    this.juggle = 0;
    this.walkPhase = 0;
    this.damageTakenThisRound = 0;
    this.blocking = false;
    this.crouching = false;
    this.airborne = false;
    this.wallSplatTimer = 0;
    this.staggerTimer = 0;
  }

  get scale() {
    return this.def.scale;
  }

  get height() {
    return this.crouching || this.state === STATE.CROUCH ? FIGHTER.crouchHeight * this.scale : FIGHTER.height * this.scale;
  }

  get width() {
    return FIGHTER.width * this.scale;
  }

  hurtbox() {
    return { x: this.x - this.width / 2, y: FIELD.groundY - this.height, w: this.width, h: this.height };
  }

  /** The active attack's hitbox, or null when no attack is live. */
  attackHitbox() {
    if (this.state !== STATE.ATTACK || !this.move) return null;
    const f = this.moveFrame;
    if (f < this.move.startup || f >= this.move.startup + this.move.active) return null;
    const front = this.x + this.facing * (this.width / 2);
    const reach = this.move.range;
    const x = this.facing > 0 ? front : front - reach;
    let y = FIELD.groundY - this.height * 0.75;
    let h = this.height * 0.5;
    if (this.move.height === 'high') {
      y = FIELD.groundY - this.height;
      h = this.height * 0.42;
    } else if (this.move.height === 'low') {
      y = FIELD.groundY - this.height * 0.32;
      h = this.height * 0.32;
    }
    return { x, y, w: reach, h, height: this.move.height, move: this.move };
  }

  isGuarding() {
    return this.blocking;
  }

  canAct() {
    return this.state === STATE.IDLE || this.state === STATE.WALK || this.state === STATE.CROUCH;
  }

  resetRound(x, facing) {
    this.x = x;
    this.y = 0;
    this.vy = 0;
    this.vx = 0;
    this.facing = facing;
    this.state = STATE.INTRO;
    this.frame = 0;
    this.move = null;
    this.moveFrame = 0;
    this.moveHitDone = false;
    this.hp = this.maxHp;
    this.rage = false;
    this.rageArtUsed = false;
    this.rageArtHits = 0;
    this.parryTimer = 0;
    this.throwTechTimer = 0;
    this.combo = 0;
    this.juggle = 0;
    this.damageTakenThisRound = 0;
    this.blocking = false;
    this.crouching = false;
    this.airborne = false;
    this.wallSplatTimer = 0;
    this.staggerTimer = 0;
  }

  /** Start an attack from the move table. */
  startAttack(move) {
    this.state = STATE.ATTACK;
    this.move = move;
    this.moveFrame = 0;
    this.moveHitDone = false;
    this.frame = 0;
  }

  takeHit(dmg, opts) {
    this.hp = Math.max(0, this.hp - dmg);
    this.damageTakenThisRound += dmg;
    // A hit interrupts whatever the fighter was doing: drop the stale move
    // so the pose and the attack state never disagree afterwards.
    this.move = null;
    this.moveFrame = 0;
    this.moveHitDone = false;
    if (this.hp <= 0) return 'ko';
    if (opts.launch) {
      this.state = STATE.LAUNCHED;
      this.vy = -11;
      this.airborne = true;
      this.juggle = 1;
    } else if (opts.knockdown) {
      this.state = STATE.DOWN;
      this.frame = 0;
      this.airborne = false;
    } else {
      this.state = STATE.HITSTUN;
      this.frame = 0;
      this.staggerTimer = opts.stagger || 0;
    }
    this.vx = opts.kb * (opts.dir || 1);
    this.frame = 0;
    return 'hit';
  }

  takeBlock(dmg, opts) {
    this.hp = Math.max(0, this.hp - dmg);
    this.damageTakenThisRound += dmg;
    if (this.hp <= 0) return 'ko';
    this.state = STATE.BLOCKSTUN;
    this.frame = 0;
    this.vx = opts.kb * 0.5 * (opts.dir || 1);
    return 'block';
  }

  update(input, foe) {
    this.frame += 1;
    if (this.parryTimer > 0) this.parryTimer -= 1;
    if (this.throwTechTimer > 0) this.throwTechTimer -= 1;
    if (this.wallSplatTimer > 0) {
      this.wallSplatTimer -= 1;
      if (this.wallSplatTimer === 0) {
        this.state = STATE.LAUNCHED;
        this.vy = -6;
        this.airborne = true;
      }
      return;
    }
    // Knockback slide decays on the ground.
    if (this.state !== STATE.LAUNCHED && this.state !== STATE.JUMP) {
      this.x += this.vx;
      this.vx *= 0.8;
      if (Math.abs(this.vx) < 0.2) this.vx = 0;
    }
    // Face the foe while standing.
    if (this.state === STATE.IDLE || this.state === STATE.WALK || this.state === STATE.CROUCH) {
      this.facing = foe.x >= this.x ? 1 : -1;
    }
    const away = this.facing > 0 ? input.left : input.right;
    const toward = this.facing > 0 ? input.right : input.left;
    this.blocking = false;
    this.crouching = false;
    switch (this.state) {
      case STATE.INTRO:
        if (this.frame > 50) {
          this.state = STATE.IDLE;
          this.frame = 0;
        }
        break;
      case STATE.IDLE:
      case STATE.WALK:
      case STATE.CROUCH: {
        this.crouching = !!input.down && this.state !== STATE.JUMP;
        if (input.up && this.canAct()) {
          this.state = STATE.JUMP;
          this.vy = -13.5;
          this.airborne = true;
          this.frame = 0;
          break;
        }
        if (away && !toward) this.blocking = true;
        if (toward && !away && !this.crouching) {
          this.state = STATE.WALK;
          this.x += this.facing * this.def.walk * FIGHTER.walkSpeed / 3.4;
          this.walkPhase += 0.22;
        } else if (this.crouching) {
          this.state = STATE.CROUCH;
        } else {
          this.state = STATE.IDLE;
        }
        break;
      }
      case STATE.JUMP: {
        this.vy += 0.9;
        this.y += this.vy;
        if (toward) this.x += this.facing * this.def.walk * 0.8;
        if (away) this.x -= this.facing * this.def.walk * 0.6;
        if (this.y >= 0) {
          this.y = 0;
          this.vy = 0;
          this.airborne = false;
          this.state = STATE.IDLE;
          this.frame = 0;
        }
        break;
      }
      case STATE.ATTACK: {
        this.moveFrame += 1;
        const total = this.move.startup + this.move.active + this.move.recovery;
        if (this.moveFrame >= total) {
          this.state = STATE.IDLE;
          this.move = null;
          this.frame = 0;
        }
        break;
      }
      case STATE.BLOCKSTUN:
        if (this.frame >= FIGHTER.blockstun) {
          this.state = STATE.IDLE;
          this.frame = 0;
        }
        break;
      case STATE.HITSTUN: {
        const stun = this.staggerTimer > 0 ? this.staggerTimer : (this.move && this.move.dmg >= 10 ? FIGHTER.hitstunHeavy : FIGHTER.hitstunLight);
        if (this.frame >= stun) {
          this.state = STATE.IDLE;
          this.frame = 0;
          this.staggerTimer = 0;
        }
        break;
      }
      case STATE.LAUNCHED: {
        this.vy += 0.9;
        this.y += this.vy;
        this.x += this.vx;
        this.vx *= 0.94;
        if (this.y >= 0) {
          this.y = 0;
          this.vy = 0;
          this.vx = 0;
          this.airborne = false;
          this.state = STATE.DOWN;
          this.frame = 0;
        }
        break;
      }
      case STATE.DOWN:
        if (this.frame >= 34) {
          this.state = STATE.IDLE;
          this.frame = 0;
          this.juggle = 0;
        }
        break;
      case STATE.THROWN: {
        this.vy += 0.9;
        this.y += this.vy;
        this.x += this.vx;
        if (this.y >= 0) {
          this.y = 0;
          this.vy = 0;
          this.airborne = false;
          this.state = STATE.DOWN;
          this.frame = 0;
        }
        break;
      }
      case STATE.RAGEART: {
        // The cinematic is driven by the match (rageArtTimer); the fighter
        // holds the pose until the match releases it.
        break;
      }
      case STATE.THROW: {
        if (this.frame >= 22) {
          this.state = STATE.IDLE;
          this.frame = 0;
        }
        break;
      }
      default:
        break;
    }
    this.x = Math.max(FIELD.wallLeft, Math.min(FIELD.wallRight, this.x));
  }
}

/**
 * One fight between two fighters: rounds, timer, score, rage, wall splats,
 * juggles and all the events the renderer and the sound engine consume.
 * `options`: {roundsToWin, timerSeconds, mode, scoreP1, scoreP2, credits}.
 */
export class Match {
  constructor(defA, defB, options, seed) {
    this.defA = defA;
    this.defB = defB;
    this.options = { roundsToWin: 2, timerSeconds: 60, mode: 'versus', ...(options || {}) };
    this.rng = createRandom(seed === undefined ? 20261202 : seed);
    this.a = new Fighter(defA, 0, FIELD.width / 2 - 220, 1);
    this.b = new Fighter(defB, 1, FIELD.width / 2 + 220, -1);
    this.phase = PHASE.INTRO;
    this.phaseFrame = 0;
    this.round = 1;
    this.timerFrames = this.options.timerSeconds * 60;
    this.scoreA = 0;
    this.scoreB = 0;
    this.credits = this.options.credits === undefined ? 3 : this.options.credits;
    this.hitstop = 0;
    this.shake = 0;
    this.slowmo = 0;
    this.events = [];
    this.floaters = [];
    this.callout = null;
    this.calloutTimer = 0;
    this.rageArtTimer = 0;
    this.rageArtAttacker = null;
    this.winner = null;
    this.roundWinner = null;
    this.perfectRound = false;
    this.maxCombo = 0;
    this.totalDamage = 0;
    this.totalHits = 0;
  }

  resetPositions() {
    this.a.resetRound(FIELD.width / 2 - 220, 1);
    this.b.resetRound(FIELD.width / 2 + 220, -1);
    this.timerFrames = this.options.timerSeconds * 60;
    this.phase = PHASE.INTRO;
    this.phaseFrame = 0;
    this.hitstop = 0;
    this.shake = 0;
    this.slowmo = 0;
    this.rageArtTimer = 0;
    this.rageArtAttacker = null;
    this.roundWinner = null;
  }

  emit(type, data) {
    this.events.push({ type, ...(data || {}) });
  }

  floater(text, x, y, color) {
    this.floaters.push({ text, x, y, color: color || '#ffffff', ttl: 50 });
  }

  shout(text, color) {
    this.callout = { text, color: color || '#f2c94c' };
    this.calloutTimer = 55;
  }

  addScore(side, points) {
    if (side === 0) this.scoreA += points;
    else this.scoreB += points;
  }

  /** Try to start an attack for `f` from fresh inputs. Returns true if one started. */
  tryAttack(f, foe, fresh, held) {
    if (!f.canAct()) return false;
    const toward = f.facing > 0 ? held.right : held.left;
    const down = held.down;
    let move = null;
    let key = null;
    if (fresh.indexOf('lp') !== -1) { key = 'lp'; move = f.def.moves.lp; }
    else if (fresh.indexOf('rp') !== -1) {
      if (toward) { key = 'launcher'; move = f.def.moves.launcher; }
      else { key = 'rp'; move = f.def.moves.rp; }
    } else if (fresh.indexOf('lk') !== -1) {
      if (down) { key = 'sweep'; move = f.def.moves.sweep; }
      else { key = 'lk'; move = f.def.moves.lk; }
    } else if (fresh.indexOf('rk') !== -1) {
      if (toward) { key = 'overhead'; move = f.def.moves.overhead; }
      else { key = 'rk'; move = f.def.moves.rk; }
    }
    if (move) {
      f.startAttack(move);
      f.attackKey = key;
      return true;
    }
    if (fresh.indexOf('throw') !== -1) {
      if (toward) {
        f.parryTimer = FIGHTER.parryWindow;
        this.emit('parryReady', { side: f.side });
        return true;
      }
      const dist = Math.abs(foe.x - f.x);
      if (dist <= FIGHTER.throwRange + 14 && foe.state !== STATE.LAUNCHED && foe.state !== STATE.DOWN && foe.state !== STATE.KO) {
        f.state = STATE.THROW;
        f.frame = 0;
        f.throwTarget = foe;
        return true;
      }
      f.startAttack(f.def.moves.throw);
      f.attackKey = 'throw';
      return true;
    }
    if (fresh.indexOf('rage') !== -1 && f.rage && !f.rageArtUsed) {
      f.state = STATE.RAGEART;
      f.frame = 0;
      f.rageArtUsed = true;
      this.rageArtTimer = 85;
      this.rageArtAttacker = f;
      this.emit('rageArt', { side: f.side, name: f.def.rageArt.name });
      this.shout(f.def.rageArt.name.toUpperCase(), '#ff3b30');
      return true;
    }
    return false;
  }

  resolveThrow(att, foe) {
    // Tech: the foe pressed throw within the tech window.
    if (foe.throwTechTimer > 0 || (foe._freshThrow && foe._freshThrow > 0)) {
      att.state = STATE.IDLE;
      att.frame = 0;
      foe.x += foe.facing * 40;
      att.x -= att.facing * 40;
      this.emit('throwTech', { side: foe.side });
      this.shout('THROW TECH!', '#4fc3f7');
      return;
    }
    const dmg = att.def.moves.throw.dmg;
    foe.hp = Math.max(0, foe.hp - dmg);
    foe.damageTakenThisRound += dmg;
    foe.state = STATE.THROWN;
    foe.frame = 0;
    foe.vy = -8;
    foe.vx = att.facing * 5;
    foe.airborne = true;
    att.state = STATE.IDLE;
    att.frame = 0;
    this.addScore(att.side, SCORE.throw + dmg * SCORE.hitPerDamage);
    this.totalHits += 1;
    this.totalDamage += dmg;
    this.floater('-' + dmg, foe.x, FIELD.groundY - foe.height - 30, '#ff9f1c');
    this.emit('hit', { side: att.side, dmg, throw: true });
    this.hitstop = 6;
    this.shake = 6;
    if (foe.hp <= 0) this.finishRound(att, foe);
  }

  resolveHit(att, foe, hitbox) {
    // A downed or KO'd fighter cannot be hit again — no juggling a corpse.
    if (foe.state === STATE.DOWN || foe.state === STATE.KO) return;
    const move = hitbox.move;
    const dir = att.facing;
    // Parry: the defender timed a forward+throw just before impact.
    if (foe.parryTimer > 0 && foe.state !== STATE.LAUNCHED && foe.state !== STATE.DOWN) {
      foe.parryTimer = 0;
      att.state = STATE.HITSTUN;
      att.frame = 0;
      att.staggerTimer = 32;
      att.move = null;
      this.addScore(foe.side, SCORE.parry);
      this.emit('parry', { side: foe.side });
      this.shout('PARRY!', '#4fc3f7');
      this.floater('PARRY', foe.x, FIELD.groundY - foe.height - 40, '#4fc3f7');
      this.hitstop = 8;
      return;
    }
    // Guard: standing guard stops high/mid, crouching guard stops low/mid.
    const guarding = foe.isGuarding() && foe.state !== STATE.LAUNCHED && foe.state !== STATE.DOWN && foe.state !== STATE.JUMP;
    let blocked = false;
    if (guarding) {
      if (move.height === 'low' && !foe.crouching) blocked = false;
      else if (move.height === 'high' && foe.crouching) blocked = false;
      else blocked = true;
    }
    if (blocked) {
      const result = foe.takeBlock(FIGHTER.chip, { kb: move.kb, dir });
      this.emit('block', { side: foe.side });
      this.floater('BLOCK', foe.x, FIELD.groundY - foe.height - 30, '#9aa3b5');
      this.hitstop = 3;
      if (result === 'ko') this.finishRound(att, foe);
      return;
    }
    // Counter hit: the foe was starting an attack of their own.
    const counter = foe.state === STATE.ATTACK && foe.moveFrame < foe.move.startup;
    let dmg = move.dmg;
    if (att.rage) dmg = Math.round(dmg * FIGHTER.rageBonus);
    if (counter) dmg = Math.round(dmg * 1.25);
    let juggleBonus = 0;
    if (foe.airborne || foe.state === STATE.LAUNCHED) {
      foe.juggle += 1;
      dmg = Math.max(1, Math.round(dmg * Math.pow(FIGHTER.juggleScale, foe.juggle - 1)));
      juggleBonus = SCORE.juggleHit;
    }
    const atWall = (foe.x <= FIELD.wallLeft + 4 && dir < 0) || (foe.x >= FIELD.wallRight - 4 && dir > 0);
    const heavy = move.kb >= 6 || move.launch === 1;
    const result = foe.takeHit(dmg, {
      kb: move.kb,
      dir,
      launch: move.launch === 1,
      knockdown: move.sweep === 1,
      stagger: 0,
    });
    att.combo += 1;
    if (att.combo > this.maxCombo) this.maxCombo = att.combo;
    this.totalHits += 1;
    this.totalDamage += dmg;
    this.addScore(att.side, dmg * SCORE.hitPerDamage + juggleBonus);
    this.floater('-' + dmg, foe.x, FIELD.groundY - foe.height - 30, counter ? '#ffd23f' : '#ffffff');
    if (counter) this.shout('COUNTER!', '#ffd23f');
    this.emit('hit', { side: att.side, dmg, counter });
    this.hitstop = move.dmg >= 10 ? 7 : 4;
    this.shake = move.dmg >= 10 ? 7 : 4;
    if (atWall && heavy && result === 'hit' && foe.hp > 0) {
      foe.wallSplatTimer = 22;
      foe.state = STATE.HITSTUN;
      foe.frame = 0;
      this.addScore(att.side, SCORE.wallSplat);
      this.emit('wallSplat', { side: foe.side });
      this.shout('WALL SPLAT!', '#ff9f1c');
    }
    if (result === 'ko') this.finishRound(att, foe);
  }

  resolveRageArt(att, foe) {
    const dist = Math.abs(foe.x - att.x);
    if (dist <= 240 && foe.state !== STATE.DOWN && foe.state !== STATE.KO) {
      const dmg = 30;
      foe.hp = Math.max(0, foe.hp - dmg);
      foe.damageTakenThisRound += dmg;
      foe.state = STATE.LAUNCHED;
      foe.vy = -12;
      foe.airborne = true;
      foe.vx = att.facing * 7;
      this.addScore(att.side, 30 * SCORE.hitPerDamage);
      this.totalHits += 1;
      this.totalDamage += dmg;
      this.floater('-' + dmg, foe.x, FIELD.groundY - foe.height - 50, '#ff3b30');
      this.emit('hit', { side: att.side, dmg, rageArt: true });
      this.hitstop = 10;
      this.shake = 12;
      if (foe.hp <= 0) this.finishRound(att, foe);
    } else {
      this.emit('rageArtWhiff', { side: att.side });
    }
    att.state = STATE.IDLE;
    att.frame = 0;
  }

  finishRound(winner, loser) {
    if (this.phase !== PHASE.FIGHT) return;
    this.phase = PHASE.ROUND_END;
    this.phaseFrame = 0;
    this.roundWinner = winner;
    winner.roundsWon += 1;
    loser.state = STATE.KO;
    loser.frame = 0;
    // A KO'd fighter comes down to the floor: no hanging in the air.
    loser.y = 0;
    loser.vy = 0;
    loser.vx = 0;
    loser.airborne = false;
    winner.state = STATE.WIN;
    winner.frame = 0;
    this.perfectRound = loser.damageTakenThisRound === 0;
    this.slowmo = MATCH.koSlowFrames;
    this.addScore(winner.side, SCORE.ko + SCORE.roundWin);
    if (this.perfectRound) {
      this.addScore(winner.side, SCORE.perfect);
      this.shout('PERFECT!', '#ffd23f');
    }
    this.emit('ko', { side: winner.side });
    this.shout('K.O.!', '#ff3b30');
  }

  finishRoundTimeout() {
    if (this.phase !== PHASE.FIGHT) return;
    const winner = this.a.hp === this.b.hp ? null : (this.a.hp > this.b.hp ? this.a : this.b);
    this.phase = PHASE.ROUND_END;
    this.phaseFrame = 0;
    this.perfectRound = false;
    if (winner) {
      const loser = winner === this.a ? this.b : this.a;
      winner.roundsWon += 1;
      winner.state = STATE.WIN;
      winner.frame = 0;
      loser.state = STATE.KO;
      loser.frame = 0;
      loser.y = 0;
      loser.vy = 0;
      loser.vx = 0;
      loser.airborne = false;
      this.roundWinner = winner;
      this.addScore(winner.side, SCORE.roundWin);
      this.emit('timeout', { side: winner.side });
      this.shout('TIME UP', '#f2c94c');
    } else {
      this.roundWinner = null;
      this.emit('draw', {});
      this.shout('DRAW', '#f2c94c');
    }
  }

  /** Advance one fixed step. `inputs` = {a: {held, fresh}, b: {held, fresh}}. */
  step(inputs) {
    this.events = [];
    for (let i = this.floaters.length - 1; i >= 0; i -= 1) {
      this.floaters[i].ttl -= 1;
      this.floaters[i].y -= 1;
      if (this.floaters[i].ttl <= 0) this.floaters.splice(i, 1);
    }
    if (this.calloutTimer > 0) {
      this.calloutTimer -= 1;
      if (this.calloutTimer === 0) this.callout = null;
    }
    if (this.shake > 0) this.shake -= 0.5;
    if (this.hitstop > 0) {
      this.hitstop -= 1;
      return this.events;
    }
    if (this.slowmo > 0) {
      this.slowmo -= 1;
      // Slow motion: fighters update every other step.
      if (this.slowmo % 2 === 0) return this.events;
    }
    this.phaseFrame += 1;
    if (this.phase === PHASE.INTRO) {
      this.a.update(emptyHeld(), this.b);
      this.b.update(emptyHeld(), this.a);
      if (this.phaseFrame >= MATCH.introFrames) {
        this.phase = PHASE.FIGHT;
        this.phaseFrame = 0;
        this.emit('fight', {});
        this.shout('FIGHT!', '#f2c94c');
      }
      return this.events;
    }
    if (this.phase === PHASE.ROUND_END) {
      this.a.update(emptyHeld(), this.b);
      this.b.update(emptyHeld(), this.a);
      if (this.phaseFrame >= MATCH.roundEndFrames) {
        if (this.a.roundsWon >= this.options.roundsToWin || this.b.roundsWon >= this.options.roundsToWin) {
          this.phase = PHASE.MATCH_END;
          this.phaseFrame = 0;
          this.winner = this.a.roundsWon > this.b.roundsWon ? this.a : this.b;
          this.emit('matchEnd', { side: this.winner.side });
        } else {
          this.round += 1;
          this.resetPositions();
          this.emit('roundStart', { round: this.round });
        }
      }
      return this.events;
    }
    if (this.phase === PHASE.MATCH_END) return this.events;

    // Fight phase.
    if (this.options.timerSeconds > 0) {
      this.timerFrames -= 1;
      if (this.timerFrames <= 0) {
        this.finishRoundTimeout();
        return this.events;
      }
    }
    // Rage Art cinematic: the attacker holds the pose, then strikes.
    if (this.rageArtTimer > 0) {
      this.rageArtTimer -= 1;
      if (this.rageArtTimer === 45 && this.rageArtAttacker) {
        const foe = this.rageArtAttacker === this.a ? this.b : this.a;
        this.resolveRageArt(this.rageArtAttacker, foe);
      }
      if (this.rageArtTimer === 0) this.rageArtAttacker = null;
      return this.events;
    }
    const inA = inputs.a || { held: emptyHeld(), fresh: [] };
    const inB = inputs.b || { held: emptyHeld(), fresh: [] };
    // Track fresh throw presses for tech windows.
    this.a._freshThrow = inA.fresh.indexOf('throw') !== -1 ? 6 : 0;
    this.b._freshThrow = inB.fresh.indexOf('throw') !== -1 ? 6 : 0;
    if (this.a._freshThrow > 0) this.a.throwTechTimer = 6;
    if (this.b._freshThrow > 0) this.b.throwTechTimer = 6;
    // Rage triggers.
    for (const f of [this.a, this.b]) {
      if (!f.rage && f.hp > 0 && f.hp <= Math.round(f.maxHp * FIGHTER.rageHp / 100)) {
        f.rage = true;
        this.emit('rage', { side: f.side });
        this.shout('RAGE!', '#ff3b30');
      }
    }
    // Attacks start before movement updates, so a fresh press lands this step.
    this.tryAttack(this.a, this.b, inA.fresh, inA.held);
    this.tryAttack(this.b, this.a, inB.fresh, inB.held);
    this.a.update(inA.held, this.b);
    this.b.update(inB.held, this.a);
    // Throws resolve when the thrower is in THROW state near the foe.
    for (const pair of [[this.a, this.b], [this.b, this.a]]) {
      const att = pair[0];
      const foe = pair[1];
      if (att.state === STATE.THROW && att.frame === 6) {
        this.resolveThrow(att, foe);
      }
    }
    // Hits resolve when an attack is in its active frames.
    for (const pair of [[this.a, this.b], [this.b, this.a]]) {
      const att = pair[0];
      const foe = pair[1];
      if (att.state !== STATE.ATTACK || att.moveHitDone) continue;
      if (foe.state === STATE.DOWN || foe.state === STATE.KO) continue;
      const hitbox = att.attackHitbox();
      if (!hitbox) continue;
      const hurt = foe.hurtbox();
      const overlap = hitbox.x < hurt.x + hurt.w && hitbox.x + hitbox.w > hurt.x && hitbox.y < hurt.y + hurt.h && hitbox.y + hitbox.h > hurt.y;
      if (overlap) {
        att.moveHitDone = true;
        this.resolveHit(att, foe, hitbox);
      }
    }
    // Keep fighters from passing through each other on the ground.
    if (this.a.state !== STATE.LAUNCHED && this.b.state !== STATE.LAUNCHED && this.a.state !== STATE.JUMP && this.b.state !== STATE.JUMP) {
      const minDist = (this.a.width + this.b.width) / 2 - 6;
      const dx = this.b.x - this.a.x;
      if (Math.abs(dx) < minDist) {
        const push = (minDist - Math.abs(dx)) / 2;
        const dir = dx >= 0 ? 1 : -1;
        this.a.x = Math.max(FIELD.wallLeft, this.a.x - push * dir);
        this.b.x = Math.min(FIELD.wallRight, this.b.x + push * dir);
      }
    }
    return this.events;
  }

  /** Seconds left on the round timer (0 when the timer is off). */
  get timerSeconds() {
    return Math.max(0, Math.ceil(this.timerFrames / 60));
  }
}
