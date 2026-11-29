// One fighter: body, state machine and the move it is doing.
// A fighter is always in exactly one state:
//   idle | walk | jump | attack | block | hit | ko | win
// Attacks run on frames: startup (cannot hit yet) -> active (can hit) ->
// recovery (cannot act). Hitstun and blockstun lock the fighter out after
// being struck. The fighter knows nothing about the other one; combat.js
// decides when a strike lands.

import { FIGHTER, FIELD, MOVES } from './config.js';

/** A fresh fighter standing at `x`, facing `facing` (1 = right, -1 = left). */
export function createFighter(def, x, facing) {
  return {
    def,
    x, y: FIELD.groundY,
    vx: 0, vy: 0,
    facing,
    hp: FIGHTER.maxHp,
    meter: 0,
    state: 'idle',
    stateTime: 0,
    move: null,          // the move key while state === 'attack'
    moveTime: 0,         // seconds since the move started
    attackHasHit: false,
    airborne: false,
    blocking: false,
    hitstun: 0,
    roundsWon: 0,
    // Match statistics, shown on the end screen.
    damageDealt: 0,
    maxCombo: 0,
    combo: 0,
    comboTimer: 0,
    specialsLanded: 0,
    hitsLanded: 0,
  };
}

/** True while the fighter cannot be given a new order. */
export function isBusy(f) {
  return f.state === 'attack' || f.state === 'hit' || f.state === 'ko' || f.state === 'win';
}

/** Start a move: returns false when the fighter cannot act or cannot afford it. */
export function startMove(f, moveKey) {
  const move = MOVES[moveKey];
  if (!move || isBusy(f) || f.airborne) return false;
  if (move.meterCost > 0 && f.meter < move.meterCost) return false;
  if (move.meterCost > 0) f.meter -= move.meterCost;
  f.state = 'attack';
  f.stateTime = 0;
  f.move = moveKey;
  f.moveTime = 0;
  f.attackHasHit = false;
  f.vx = 0;
  if (moveKey === 'dashstrike') f.vx = f.facing * 620;
  return true;
}

/** The move's phase right now: 'startup' | 'active' | 'recovery' | null. */
export function movePhase(f) {
  if (f.state !== 'attack' || !f.move) return null;
  const move = MOVES[f.move];
  const t = f.moveTime * 60;
  if (t < move.startup) return 'startup';
  if (t < move.startup + move.active) return 'active';
  return 'recovery';
}

/** Apply a hit: damage, knockback, hitstun (halved while blocking). */
export function takeHit(f, damage, knockback, hitstun, blocked) {
  if (f.state === 'ko') return;
  const dealt = blocked ? Math.max(1, Math.round(damage * FIGHTER.blockChip)) : damage;
  f.hp = Math.max(0, f.hp - dealt);
  const stun = blocked ? hitstun * FIGHTER.blockStunFactor : hitstun;
  f.hitstun = stun;
  f.state = blocked ? 'block' : 'hit';
  f.stateTime = 0;
  f.move = null;
  f.vx = blocked ? knockback * 0.4 : knockback;
  if (f.hp <= 0) {
    f.state = 'ko';
    f.stateTime = 0;
    f.vx = knockback * 0.6;
  }
}

/**
 * Advance one fighter one fixed step from `input` (see input.js). The
 * opponent's position only decides which way this fighter faces; hits are
 * resolved by combat.js, never here.
 */
export function updateFighter(f, input, foeX, dt) {
  f.stateTime += dt;
  f.comboTimer -= dt;
  if (f.comboTimer <= 0) f.combo = 0;

  if (f.state === 'ko' || f.state === 'win') {
    // A knocked-out fighter slides to a stop and stays down.
    f.x += f.vx * dt;
    f.vx *= 0.86;
    f.x = Math.max(60, Math.min(FIELD.width - 60, f.x));
    return;
  }

  if (f.hitstun > 0) {
    f.hitstun -= dt;
    f.x += f.vx * dt;
    f.vx *= 0.88;
    if (f.hitstun <= 0 && f.state !== 'ko') {
      f.state = 'idle';
      f.stateTime = 0;
      f.vx = 0;
    }
    f.x = Math.max(60, Math.min(FIELD.width - 60, f.x));
    return;
  }

  // Face the opponent whenever free to act.
  if (!isBusy(f)) f.facing = foeX >= f.x ? 1 : -1;

  if (f.state === 'attack') {
    f.moveTime += dt;
    const move = MOVES[f.move];
    const total = (move.startup + move.active + move.recovery) / 60;
    if (f.move === 'dashstrike' && movePhase(f) !== 'recovery') f.x += f.vx * dt;
    if (f.moveTime >= total) {
      f.state = 'idle';
      f.stateTime = 0;
      f.move = null;
      f.vx = 0;
    }
    f.x = Math.max(60, Math.min(FIELD.width - 60, f.x));
    return;
  }

  // Blocking: hold back (away from the foe) or the block key.
  const away = f.facing === 1 ? input.left : input.right;
  f.blocking = !f.airborne && (input.block || away) && !isBusy(f);
  if (f.blocking) {
    f.state = 'block';
    f.vx = 0;
  } else if (f.state === 'block') {
    f.state = 'idle';
    f.stateTime = 0;
  }

  if (f.blocking) return;

  // Attacks, in priority order: only one can start per step.
  for (const key of ['jab', 'heavy', 'sweep', 'uppercut', 'fireball', 'dashstrike']) {
    if (input[key]) {
      if (startMove(f, key)) return;
      break;
    }
  }

  // Jump.
  if (input.jump && !f.airborne) {
    f.vy = -FIGHTER.jumpSpeed;
    f.airborne = true;
    f.state = 'jump';
    f.stateTime = 0;
  }

  // Walk.
  let dir = 0;
  if (input.left) dir -= 1;
  if (input.right) dir += 1;
  const speed = FIGHTER.walkSpeed * f.def.walkMul;
  f.vx = dir * speed;
  f.x += f.vx * dt;
  if (!f.airborne) f.state = dir !== 0 ? 'walk' : 'idle';

  // Gravity and landing.
  if (f.airborne) {
    f.vy += FIGHTER.gravity * dt;
    f.y += f.vy * dt;
    if (f.y >= FIELD.groundY) {
      f.y = FIELD.groundY;
      f.vy = 0;
      f.airborne = false;
      f.state = 'idle';
      f.stateTime = 0;
    }
  }
  f.x = Math.max(60, Math.min(FIELD.width - 60, f.x));
}
