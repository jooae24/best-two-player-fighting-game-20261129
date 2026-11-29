// The autopilot: a simple fighting-game brain that plays one fighter. It
// reads only the match state, never the canvas, and every choice it makes
// comes from the match's seeded RNG — so the same seed plays the same bout.
// Two autopilots fight each other for the demo, the screenshot scenes and
// the automated playtest; a human replaces either one by picking up the keys.

import { FIELD, FIGHTER, MOVES } from './config.js';
import { emptyInput } from './input.js';
import { isBusy, movePhase } from './fighter.js';
import { randomPick } from './random.js';

/** Per-fighter brain state: what it decided and when it may decide again. */
export function createBrain() {
  return { plan: null, planUntil: 0 };
}

/**
 * Decide this fighter's input for one step. `now` is the match clock in
 * seconds; `foe` is the other fighter. The brain keeps a short plan (walk
 * in, throw a move, back off) instead of twitching every frame.
 */
export function decideBrain(brain, match, me, foe, now) {
  const input = emptyInput();
  if (me.state === 'ko' || me.state === 'win') return input;
  if (isBusy(me) || me.hitstun > 0) return input;

  const dist = Math.abs(foe.x - me.x);
  const toward = foe.x > me.x ? 'right' : 'left';
  const away = foe.x > me.x ? 'left' : 'right';
  const rng = match.rng;

  // Keep the current plan until it expires.
  if (brain.plan && now < brain.planUntil) {
    applyPlan(input, brain.plan, toward, away);
    return input;
  }
  brain.plan = null;

  const foeAttacking = foe.state === 'attack' && movePhase(foe) !== 'recovery';
  const foeClose = dist < 130;

  // Sometimes block a telegraphed attack instead of trading.
  if (foeAttacking && foeClose && rng() < 0.45) {
    brain.plan = { kind: 'block', seconds: 0.35 + rng() * 0.3 };
    brain.planUntil = now + brain.plan.seconds;
    input.block = true;
    return input;
  }

  // Low health: back off and look for a fireball opening.
  if (me.hp <= 25 && dist < 200 && rng() < 0.35) {
    brain.plan = { kind: 'retreat', seconds: 0.5 + rng() * 0.4 };
    brain.planUntil = now + brain.plan.seconds;
    input[away] = true;
    return input;
  }

  // In range: throw a move. Which one depends on the distance and the meter.
  if (dist < 200) {
    const options = ['jab', 'jab', 'heavy', 'sweep'];
    if (dist < 90) options.push('uppercut', 'jab');
    if (dist > 120 && dist < 200) options.push('dashstrike');
    if (me.meter >= 50 && rng() < 0.5) options.push('fireball', 'fireball');
    const move = randomPick(rng, options);
    const reach = MOVES[move].reach;
    if (dist <= reach + 30 || move === 'dashstrike' || move === 'fireball') {
      input[move] = true;
      brain.plan = { kind: 'recover', seconds: 0.25 };
      brain.planUntil = now + 0.25;
      return input;
    }
  }

  // Out of range: close the gap, sometimes with a hop or a bolt.
  if (dist > 260) {
    if (me.meter >= 50 && rng() < 0.3) {
      input.fireball = true;
      brain.plan = { kind: 'recover', seconds: 0.3 };
      brain.planUntil = now + 0.3;
      return input;
    }
    if (rng() < 0.12) {
      input.jump = true;
      input[toward] = true;
    } else {
      input[toward] = true;
    }
    return input;
  }

  // Mid-range: shuffle, feint, or step in.
  const roll = rng();
  if (roll < 0.55) input[toward] = true;
  else if (roll < 0.7) input[away] = true;
  else if (roll < 0.8 && me.meter >= 50) input.fireball = true;
  return input;
}

function applyPlan(input, plan, toward, away) {
  if (plan.kind === 'block') input.block = true;
  else if (plan.kind === 'retreat') input[away] = true;
  // 'recover' plans hold no key: the fighter just waits out its recovery.
}
