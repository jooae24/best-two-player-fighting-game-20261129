// The screenshot scenes behind ?shot=.... Each one stages a real match
// state — either played forward by the two autopilots from a fixed seed,
// or a hand-set late-game position — so the frame is what the game really
// looks like, and the same seed always gives the same frame.
//
//   start   title screen, fighters posing
//   play    mid-fight, round 1, both fighters trading
//   clash-a cover candidate: round 3, both low HP, heavy vs jab, combo live
//   clash-b cover candidate: round 3, both bolts in the air, meters full
//   clash-c cover candidate: round 3 just ended, K.O. banner, winner posing
//   end     a whole match played out to the winner screen

import { FIELD, FIGHTER, MOVES, ROUND, STEP } from './config.js';
import { createMatch, resetMatch, carryWins, stepMatch, PHASE_FIGHT, PHASE_MATCH_END, PHASE_ROUND_END } from './combat.js';
import { createBrain, decideBrain } from './ai.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const PLAY_SECONDS = 14;

/** Play the autopilots against each other for `seconds` of match time. */
function runBout(match, seconds) {
  const brains = [createBrain(), createBrain()];
  let now = 0;
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const inputs = {
      p1: decideBrain(brains[0], match, match.fighters[0], match.fighters[1], now),
      p2: decideBrain(brains[1], match, match.fighters[1], match.fighters[0], now),
    };
    stepMatch(match, inputs);
    now += STEP;
    if (match.phase === PHASE_MATCH_END) break;
  }
  return now;
}

/** Put a fighter into a frozen attack pose at its active frames. */
function poseAttack(f, moveKey, x) {
  const move = MOVES[moveKey];
  f.state = 'attack';
  f.stateTime = 0;
  f.move = moveKey;
  f.moveTime = (move.startup + 1) / 60;
  f.attackHasHit = false;
  f.x = x;
  f.y = FIELD.groundY;
  f.vx = 0;
  f.vy = 0;
  f.airborne = false;
}

function addSparks(match, x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2;
    match.particles.push({
      kind: 'spark', x: x + Math.cos(a) * 14, y: y + Math.sin(a) * 10,
      vx: Math.cos(a) * 180, vy: Math.sin(a) * 140,
      life: 0.4, maxLife: 0.5, color, size: 3,
    });
  }
}

/** Stage the named scene on a fresh match; returns the screen to draw. */
export function stageShot(name, match, defs) {
  const seed = 7;
  const fresh = createMatch(seed);
  // Reuse the caller's match object so the renderer keeps its reference.
  Object.assign(match, fresh);
  resetMatch(match, defs);

  if (name === 'start') {
    return { screen: SCREEN_TITLE, best: 0 };
  }

  if (name === 'play') {
    runBout(match, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, best: 0 };
  }

  if (name === 'end') {
    runBout(match, 220);
    return { screen: SCREEN_OVER, best: 0 };
  }

  // Cover candidates: a real bout played to round 3, then hand-set to the
  // densest late-game position. Every number below is fixed, so the frame
  // is identical on every run.
  runBout(match, 9);
  const [a, b] = match.fighters;
  match.round = 3;
  carryWins(match, [1, 1]);
  match.phase = PHASE_FIGHT;
  match.phaseTime = 5;
  // Clear the bout's leftover effects: the cover is staged, not mid-bout.
  match.projectiles = [];
  match.particles = [];
  match.popups = [];
  match.shake = 0;
  a.hp = 24; b.hp = 19;
  a.meter = 100; b.meter = 100;
  a.roundsWon = 1; b.roundsWon = 1;

  if (name === 'clash-b') {
    match.timer = 9;
    a.x = FIELD.width / 2 - 190; b.x = FIELD.width / 2 + 190;
    poseAttack(a, 'fireball', a.x);
    poseAttack(b, 'fireball', b.x);
    match.projectiles.push(
      { x: a.x + 130, y: FIELD.groundY - 92, vx: 520, owner: a, life: 1.2, radius: 16, color: a.def.accent },
      { x: b.x - 130, y: FIELD.groundY - 92, vx: -640, owner: b, life: 1.2, radius: 16, color: b.def.accent },
    );
    addSparks(match, FIELD.width / 2, FIELD.groundY - 96, '#ffd23f', 10);
    a.combo = 2; a.comboTimer = 1.2; a.maxCombo = 4;
    return { screen: SCREEN_PLAY, best: 0 };
  }

  if (name === 'clash-c') {
    match.timer = 4;
    b.hp = 0;
    b.state = 'ko'; b.stateTime = 0.4; b.x = FIELD.width / 2 + 150; b.y = FIELD.groundY;
    a.hp = 12;
    poseAttack(a, 'heavy', FIELD.width / 2 - 40);
    a.state = 'win'; a.stateTime = 0.4;
    a.combo = 5; a.comboTimer = 1.2; a.maxCombo = 5;
    a.damageDealt = 268; b.damageDealt = 231;
    match.phase = PHASE_ROUND_END;
    match.phaseTime = 0.8;
    match.roundWinner = 0;
    addSparks(match, FIELD.width / 2 + 120, FIELD.groundY - 90, '#ffd23f', 16);
    return { screen: SCREEN_PLAY, best: 0 };
  }

  // clash-a (default cover): both trading at close range, combo live.
  match.timer = 11;
  a.x = FIELD.width / 2 - 70; b.x = FIELD.width / 2 + 70;
  poseAttack(a, 'heavy', a.x);
  poseAttack(b, 'jab', b.x);
  a.combo = 3; a.comboTimer = 1.3; a.maxCombo = 4;
  b.combo = 2; b.comboTimer = 1.0;
  a.damageDealt = 214; b.damageDealt = 198;
  addSparks(match, FIELD.width / 2, FIELD.groundY - 96, '#ffd23f', 14);
  return { screen: SCREEN_PLAY, best: 0 };
}
