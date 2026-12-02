// Ironclad Arena: World Fighter — CPU opponents. Three difficulty levels
// decide with a seeded random function, so the same seed plays the same
// fight. Easy reacts slowly, guards rarely and never combos; Normal plays a
// solid neutral game; Hard spaces, combos, guards on reaction, parries and
// spends its Rage Art. The boss is a Hard brain with more aggression and a
// habit of throwing when you guard too long.

import { FIELD } from './config.js';
import { pick } from './random.js';

const DIFFICULTY = {
  easy: { thinkEvery: 26, react: 14, guard: 0.18, combo: 0.15, aggression: 0.35, jump: 0.04, parry: 0.0, rageArt: 0.0 },
  normal: { thinkEvery: 16, react: 9, guard: 0.38, combo: 0.45, aggression: 0.55, jump: 0.08, parry: 0.08, rageArt: 0.35 },
  hard: { thinkEvery: 9, react: 5, guard: 0.55, combo: 0.7, aggression: 0.72, jump: 0.12, parry: 0.2, rageArt: 0.7 },
};

const ATTACK_KEYS = ['lp', 'rp', 'lk', 'rk'];

export function createAI(difficulty, rng, isBoss) {
  const cfg = DIFFICULTY[difficulty] || DIFFICULTY.normal;
  const thinkEvery = isBoss ? Math.max(6, cfg.thinkEvery - 3) : cfg.thinkEvery;
  let timer = 0;
  let plan = { held: {}, fresh: [] };
  let guardUntil = 0;
  let frame = 0;

  function heldToward(me, foe) {
    return foe.x >= me.x ? { right: true } : { left: true };
  }

  function heldAway(me, foe) {
    return foe.x >= me.x ? { left: true } : { right: true };
  }

  /** Pick an attack that can actually reach from `dist` (jab range 58, kicks 74-82). */
  function pickAttack(dist, foe) {
    if (dist > 72) return pick(rng, ['rk', 'rk', 'lk', 'rp']);
    if (foe.state === 'crouch' && rng() < 0.35) return 'rk';
    if (rng() < 0.22) return 'rp';
    return pick(rng, ATTACK_KEYS);
  }

  function decide(me, foe, match) {
    frame += 1;
    timer -= 1;
    if (timer > 0) {
      // A plan's fresh press is sent exactly once: the first step after the
      // think. Re-sending it every step would re-fire the same move the
      // moment the first one recovers, and would count one decision as many.
      const out = { held: plan.held, fresh: plan.freshSent ? [] : plan.fresh };
      plan.freshSent = true;
      return out;
    }
    timer = thinkEvery;
    const held = {};
    const fresh = [];
    const dist = Math.abs(foe.x - me.x);
    const foeAttacking = foe.state === 'attack' && foe.move && foe.moveFrame < foe.move.startup + foe.move.active;
    const foeClose = dist < 70;
    const aggression = isBoss ? Math.min(0.9, cfg.aggression + 0.15) : cfg.aggression;
    // Guard when the foe is about to hit and we are not already attacking.
    if (foeAttacking && me.state !== 'attack' && rng() < cfg.guard) {
      Object.assign(held, heldAway(me, foe));
      if (foe.move && foe.move.height === 'low' && rng() < 0.6) held.down = true;
      guardUntil = frame + 12;
      plan = { held, fresh, freshSent: false };
      return plan;
    }
    if (frame < guardUntil) {
      Object.assign(held, heldAway(me, foe));
      plan = { held, fresh, freshSent: false };
      return plan;
    }
    // Rage Art: spend it when raging and close.
    if (me.rage && !me.rageArtUsed && dist < 200 && rng() < cfg.rageArt) {
      fresh.push('rage');
      plan = { held, fresh, freshSent: false };
      return plan;
    }
    // Throw when the foe keeps guarding up close.
    if (foeClose && foe.isGuarding() && rng() < 0.3) {
      fresh.push('throw');
      plan = { held, fresh, freshSent: false };
      return plan;
    }
    // Combo follow-up queued by the last attack: fire it as soon as the
    // fighter is free, before any fresh decision overwrites the plan.
    if (plan.comboNext && frame >= plan.comboAt && me.state !== 'attack') {
      fresh.push(plan.comboNext);
      plan = { held, fresh, freshSent: false };
      return plan;
    }
    // In range: attack, sometimes chaining a second hit.
    if (dist < 95 && me.state !== 'attack') {
      const roll = rng();
      if (roll < aggression) {
        // The launcher is slow (14f startup) and gets stuffed if thrown into
        // a live foe: use it only as a punish, when the foe is recovering
        // from a whiff or reeling from a hit.
        const foeRecovering = foe.state === 'attack' && foe.move && foe.moveFrame > foe.move.startup + foe.move.active;
        const foeStunned = foe.state === 'hitstun' || foe.state === 'blockstun';
        const key = pickAttack(dist, foe);
        if (key === 'rp' && dist > 55 && (foeRecovering || foeStunned) && rng() < 0.5) {
          Object.assign(held, heldToward(me, foe));
          fresh.push('rp'); // toward + RP = launcher
        } else {
          fresh.push(key);
        }
        if (rng() < cfg.combo) {
          // A queued second press, due at the next think after recovery.
          plan = { held, fresh, freshSent: false, comboNext: pick(rng, ATTACK_KEYS), comboAt: frame + thinkEvery };
          return plan;
        }
        plan = { held, fresh, freshSent: false };
        return plan;
      }
    }
    // Out of range: walk in until a jab can reach. The old threshold (110)
    // left both fighters hovering just outside attack range forever.
    if (dist > 82) {
      Object.assign(held, heldToward(me, foe));
      if (rng() < 0.08) held.dash = true;
      if (rng() < cfg.jump) held.up = true;
    } else if (dist < 55 && rng() < 0.12) {
      // Too close: step back out, then back in.
      Object.assign(held, heldAway(me, foe));
    }
    // Parry: a gamble when the foe starts a heavy move.
    if (foeAttacking && foe.move && foe.move.dmg >= 10 && rng() < cfg.parry) {
      Object.assign(held, heldToward(me, foe));
      fresh.push('throw');
    }
    plan = { held, fresh, freshSent: false };
    return plan;
  }

  return { decide };
}
