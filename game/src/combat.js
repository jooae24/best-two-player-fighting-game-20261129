// The match: two fighters, projectiles, particles, the round clock and the
// rules that end a round. This file owns the scoreboard; fighter.js owns the
// bodies. Nothing here touches the DOM or the canvas, so the same step runs
// in the browser and in a screenshot scene.

import { FIELD, FIGHTER, MOVES, ROUND, STEP } from './config.js';
import { createFighter, isBusy, movePhase, takeHit, updateFighter } from './fighter.js';
import { createRandom } from './random.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

/** A fresh match. `seed` fixes every random choice the autopilot makes. */
export function createMatch(seed) {
  const rng = createRandom(seed);
  return {
    rng,
    phase: PHASE_INTRO,
    phaseTime: 0,
    round: 1,
    timer: ROUND.time,
    fighters: [
      createFighter(null, 0, 1), // defs filled in by resetMatch
      createFighter(null, 0, -1),
    ],
    projectiles: [],
    particles: [],
    popups: [],
    shake: 0,
    roundWinner: -1,   // 0 | 1 | -1 (draw) while a round is being decided
    matchWinner: -1,
    events: [],         // one-frame flags the renderer / announcer reads
    hitsThisRound: 0,
    // Cumulative stats across the match's rounds; the end screen reads these.
    totals: [
      { damageDealt: 0, maxCombo: 0, specialsLanded: 0, hitsLanded: 0 },
      { damageDealt: 0, maxCombo: 0, specialsLanded: 0, hitsLanded: 0 },
    ],
  };
}

/** Zero the cumulative stats (a fresh match, not a new round). */
export function resetTotals(match) {
  match.totals = [
    { damageDealt: 0, maxCombo: 0, specialsLanded: 0, hitsLanded: 0 },
    { damageDealt: 0, maxCombo: 0, specialsLanded: 0, hitsLanded: 0 },
  ];
}

/** Place both fighters for a round and reset the clock. */
export function resetMatch(match, defs) {
  match.fighters[0] = createFighter(defs[0], FIELD.width / 2 - 260, 1);
  match.fighters[1] = createFighter(defs[1], FIELD.width / 2 + 260, -1);
  // A new round's fighters carry the match's cumulative stats so far.
  for (let i = 0; i < 2; i += 1) {
    const f = match.fighters[i];
    const t = match.totals[i];
    f.damageDealt = t.damageDealt;
    f.maxCombo = t.maxCombo;
    f.specialsLanded = t.specialsLanded;
    f.hitsLanded = t.hitsLanded;
  }
  match.projectiles = [];
  match.particles = [];
  match.popups = [];
  match.timer = ROUND.time;
  match.roundWinner = -1;
  match.phase = PHASE_INTRO;
  match.phaseTime = 0;
  match.events = [];
  match.hitsThisRound = 0;
}

/** Keep each fighter's carried-over round wins when a new round is staged. */
export function carryWins(match, wins) {
  match.fighters[0].roundsWon = wins[0];
  match.fighters[1].roundsWon = wins[1];
}

function spawnHitSparks(match, x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    const a = match.rng() * Math.PI * 2;
    const sp = 120 + match.rng() * 260;
    match.particles.push({
      kind: 'spark', x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
      life: 0.28 + match.rng() * 0.22, maxLife: 0.5,
      color, size: 2 + match.rng() * 3,
    });
  }
}

function spawnDust(match, x, y, count) {
  for (let i = 0; i < count; i += 1) {
    match.particles.push({
      kind: 'dust', x: x + (match.rng() - 0.5) * 40, y: y - match.rng() * 6,
      vx: (match.rng() - 0.5) * 90, vy: -20 - match.rng() * 50,
      life: 0.4 + match.rng() * 0.25, maxLife: 0.65,
      color: '#b9a7b4', size: 3 + match.rng() * 4,
    });
  }
}

function addPopup(match, x, y, text, color) {
  match.popups.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
}

/**
 * A strike's hit box while its move is active: a rectangle reaching forward
 * from the fighter's centre, `reach` pixels long. Returns null outside the
 * active frames or after the strike already landed.
 */
export function strikeBox(f) {
  if (f.state !== 'attack' || !f.move || f.attackHasHit) return null;
  if (movePhase(f) !== 'active') return null;
  const move = MOVES[f.move];
  const front = f.x + f.facing * (FIGHTER.width / 2);
  const x0 = f.facing === 1 ? front : front - move.reach;
  const top = f.y - move.height;
  return { x: x0, y: top, w: move.reach, h: move.height, move };
}

/** True when the two fighters' bodies overlap (used to keep them apart). */
function bodiesOverlap(a, b) {
  return Math.abs(a.x - b.x) < FIGHTER.width * 0.8;
}

function resolveStrike(match, attacker, defender, box) {
  const move = box.move;
  const inRange = defender.x + FIGHTER.width / 2 > box.x
    && defender.x - FIGHTER.width / 2 < box.x + box.w
    && defender.y > box.y - 10
    && defender.y - FIGHTER.height < box.y + box.h;
  if (!inRange) return;
  const blocked = defender.blocking && defender.facing === -attacker.facing;
  const damage = Math.round(move.damage * attacker.def.damageMul);
  const knock = move.knockback * attacker.facing;
  takeHit(defender, damage, knock, move.hitstun, blocked);
  attacker.attackHasHit = true;
  attacker.hitsLanded += 1;
  attacker.damageDealt += blocked ? Math.max(1, Math.round(damage * FIGHTER.blockChip)) : damage;
  attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + FIGHTER.meterOnHit);
  defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + FIGHTER.meterOnHurt);
  attacker.combo += 1;
  attacker.comboTimer = 1.4;
  attacker.maxCombo = Math.max(attacker.maxCombo, attacker.combo);
  if (move.key === 'fireball') attacker.specialsLanded += 1;
  match.hitsThisRound += 1;
  match.shake = Math.max(match.shake, move.damage >= 9 ? 7 : 4);
  const hx = defender.x - defender.facing * 20;
  const hy = defender.y - 90;
  spawnHitSparks(match, hx, hy, blocked ? '#9be8ff' : '#ffd23f', blocked ? 6 : 12);
  if (attacker.combo >= 2) {
    addPopup(match, hx, hy - 46, `${attacker.combo} HIT COMBO`, '#ffcf3f');
  }
  match.events.push(blocked ? 'blocked' : 'hit');
}

/** Launch a fireball when its owner's move reaches its active frames. */
function maybeLaunchBolt(match, f) {
  if (f.state !== 'attack' || f.move !== 'fireball' || f.attackHasHit) return;
  if (movePhase(f) !== 'active') return;
  f.attackHasHit = true; // the bolt, not the fist, does the hitting
  match.projectiles.push({
    x: f.x + f.facing * 60, y: f.y - 92,
    vx: f.facing * f.def.boltSpeed, owner: f,
    life: 1.6, radius: 16, color: f.def.accent,
  });
  match.events.push('bolt');
}

function stepProjectiles(match, dt) {
  for (const p of match.projectiles) {
    p.x += p.vx * dt;
    p.life -= dt;
    match.particles.push({
      kind: 'spark', x: p.x, y: p.y, vx: -p.vx * 0.05, vy: (match.rng() - 0.5) * 40,
      life: 0.22, maxLife: 0.22, color: p.color, size: 3,
    });
  }
  const foeOf = (p) => (p.owner === match.fighters[0] ? match.fighters[1] : match.fighters[0]);
  match.projectiles = match.projectiles.filter((p) => {
    const foe = foeOf(p);
    const hit = Math.abs(p.x - foe.x) < FIGHTER.width / 2 + p.radius
      && p.y > foe.y - FIGHTER.height && p.y < foe.y + 10;
    if (hit && foe.state !== 'ko') {
      const blocked = foe.blocking && foe.facing === -p.owner.facing;
      takeHit(foe, 8, 130 * Math.sign(p.vx), 0.36, blocked);
      p.owner.damageDealt += blocked ? 2 : 8;
      p.owner.specialsLanded += 1;
      spawnHitSparks(match, p.x, p.y, blocked ? '#9be8ff' : p.color, 10);
      match.events.push(blocked ? 'blocked' : 'hit');
      return false;
    }
    return p.life > 0 && p.x > -40 && p.x < FIELD.width + 40;
  });
}

function stepParticles(match, dt) {
  for (const p of match.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 500 * dt;
    p.life -= dt;
  }
  match.particles = match.particles.filter((p) => p.life > 0);
  for (const p of match.popups) {
    p.y -= 42 * dt;
    p.life -= dt;
  }
  match.popups = match.popups.filter((p) => p.life > 0);
  match.shake = Math.max(0, match.shake - 26 * dt);
}

/** Decide the round's winner: KO, or the higher HP when the clock hits zero. */
function decideRound(match) {
  const [a, b] = match.fighters;
  if (a.hp <= 0 && b.hp <= 0) return -1;
  if (a.hp <= 0) return 1;
  if (b.hp <= 0) return 0;
  if (match.timer <= 0) {
    if (a.hp === b.hp) return -1;
    return a.hp > b.hp ? 0 : 1;
  }
  return null;
}

function endRound(match, winner) {
  match.roundWinner = winner;
  match.phase = PHASE_ROUND_END;
  match.phaseTime = 0;
  // Fold this round's stats into the match totals before the fighters are
  // replaced for the next round.
  for (let i = 0; i < 2; i += 1) {
    const f = match.fighters[i];
    const t = match.totals[i];
    t.damageDealt = f.damageDealt;
    t.maxCombo = Math.max(t.maxCombo, f.maxCombo);
    t.specialsLanded = f.specialsLanded;
    t.hitsLanded = f.hitsLanded;
  }
  if (winner >= 0) {
    const w = match.fighters[winner];
    const l = match.fighters[1 - winner];
    w.roundsWon += 1;
    w.state = 'win';
    w.stateTime = 0;
    l.state = l.hp <= 0 ? 'ko' : 'idle';
    l.stateTime = 0;
    match.events.push(winner === 0 ? 'p1-round' : 'p2-round');
  } else {
    match.events.push('draw-round');
  }
}

/**
 * Advance the match one fixed step. `inputs` is { p1, p2 } from input.js
 * (or the autopilot). Returns the events raised this step.
 */
export function stepMatch(match, inputs, dt = STEP) {
  match.events = [];
  match.phaseTime += dt;

  if (match.phase === PHASE_INTRO) {
    if (match.phaseTime >= ROUND.introSeconds) {
      match.phase = PHASE_FIGHT;
      match.phaseTime = 0;
      match.events.push('fight');
    }
    return match.events;
  }

  if (match.phase === PHASE_ROUND_END) {
    if (match.phaseTime >= ROUND.endSeconds) {
      const [a, b] = match.fighters;
      if (a.roundsWon >= ROUND.winsNeeded || b.roundsWon >= ROUND.winsNeeded) {
        match.matchWinner = a.roundsWon > b.roundsWon ? 0 : 1;
        // The end screen reads the fighters: hand them the match totals.
        for (let i = 0; i < 2; i += 1) {
          const f = match.fighters[i];
          const t = match.totals[i];
          f.damageDealt = t.damageDealt;
          f.maxCombo = t.maxCombo;
          f.specialsLanded = t.specialsLanded;
          f.hitsLanded = t.hitsLanded;
        }
        match.phase = PHASE_MATCH_END;
        match.phaseTime = 0;
        match.events.push('match-end');
      } else {
        match.round += 1;
        const wins = [a.roundsWon, b.roundsWon];
        const defs = [a.def, b.def];
        resetMatch(match, defs);
        carryWins(match, wins);
      }
    }
    stepParticles(match, dt);
    return match.events;
  }

  if (match.phase === PHASE_MATCH_END) {
    stepParticles(match, dt);
    return match.events;
  }

  // PHASE_FIGHT
  match.timer -= dt;
  const [a, b] = match.fighters;
  updateFighter(a, inputs.p1, b.x, dt);
  updateFighter(b, inputs.p2, a.x, dt);

  // Push the fighters apart when their bodies overlap.
  if (bodiesOverlap(a, b) && a.state !== 'ko' && b.state !== 'ko') {
    const mid = (a.x + b.x) / 2;
    const push = (FIGHTER.width * 0.8) / 2;
    if (a.x < b.x) { a.x = Math.min(a.x, mid - push); b.x = Math.max(b.x, mid + push); }
    else { a.x = Math.max(a.x, mid + push); b.x = Math.min(b.x, mid - push); }
  }

  maybeLaunchBolt(match, a);
  maybeLaunchBolt(match, b);
  const boxA = strikeBox(a);
  const boxB = strikeBox(b);
  if (boxA) resolveStrike(match, a, b, boxA);
  if (boxB) resolveStrike(match, b, a, boxB);
  stepProjectiles(match, dt);
  stepParticles(match, dt);

  const winner = decideRound(match);
  if (winner !== null) endRound(match, winner);
  return match.events;
}
