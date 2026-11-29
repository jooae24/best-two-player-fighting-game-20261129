// Boot and the one loop: input is read every frame, the match advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// title, play, paused and match over.
//
// ?seed=N fixes the autopilot's dice. ?shot=start|play|clash-a|clash-b|
// clash-c|end (with &seed=N) stages that scene instead of running the loop,
// paints it twice and sets window.__shotReady for a screenshot.
// ?autoplay=1 hands both fighters to the autopilot, so the game plays
// itself — for the demo and for the automated playtest.

import { BEST_KEY, FIGHTERS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createMatch, resetMatch, resetTotals, stepMatch, PHASE_FIGHT, PHASE_MATCH_END } from './combat.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, ACTION_TITLE, createInput } from './input.js';
import { createBrain, decideBrain } from './ai.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { playSound, primeAudio } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const autoplay = params.get('autoplay') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const defs = [FIGHTERS.kai, FIGHTERS.mira];
const match = createMatch(seed);
resetMatch(match, defs);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

/** One line describing the match, for the status element and the title. */
function describeMatch() {
  const [a, b] = match.fighters;
  const phase = match.phase;
  let line = `EMBER CLASH — Round ${match.round}: ${a.def.name} ${a.hp} HP (${a.roundsWon} rounds) vs ${b.def.name} ${b.hp} HP (${b.roundsWon} rounds), ${Math.ceil(match.timer)}s left, phase ${phase}`;
  if (phase === PHASE_MATCH_END) {
    line += ` — WINNER: ${match.fighters[match.matchWinner].def.name}`;
  }
  return line;
}

function runShot(name) {
  const scene = stageShot(name, match, defs);
  let painted = 0;
  function paint() {
    renderer.draw({ match, screen: scene.screen, best: 0, time: 1.2 });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      window.__shotReady = true;
      status.textContent = `Shot ${name}: ${describeMatch()}`;
      document.title = `EMBER CLASH — shot ${name}`;
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(window);
  const brains = [createBrain(), createBrain()];
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let clock = 0;

  // Screen readers (and anyone watching the page's text) hear the screen
  // changes and the round results.
  function announce(message) {
    status.textContent = message;
    document.title = `EMBER CLASH — ${message}`;
  }

  function startMatch() {
    resetTotals(match);
    resetMatch(match, defs);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Round 1. ${match.fighters[0].def.name} versus ${match.fighters[1].def.name}.`);
    playSound('select');
  }

  function quitToTitle() {
    resetMatch(match, defs);
    screen = SCREEN_TITLE;
    announce('Title screen. Press Enter to fight.');
  }

  function handleEvents(events) {
    for (const e of events) {
      if (e === 'hit') playSound('hit');
      else if (e === 'blocked') playSound('blocked');
      else if (e === 'bolt') playSound('bolt');
      else if (e === 'fight') { playSound('round'); announce(`Round ${match.round} — fight!`); }
      else if (e === 'p1-round' || e === 'p2-round') {
        const w = match.fighters[match.roundWinner];
        playSound('ko');
        announce(`${w.def.name} takes round ${match.round}.`);
      } else if (e === 'draw-round') {
        announce(`Round ${match.round} is a draw.`);
      } else if (e === 'match-end') {
        const w = match.fighters[match.matchWinner];
        const total = w.damageDealt + match.fighters[1 - match.matchWinner].damageDealt;
        if (total > best) {
          best = total;
          saveBest(best);
        }
        screen = SCREEN_OVER;
        announce(`${w.def.name} wins the match ${w.roundsWon}–${match.fighters[1 - match.matchWinner].roundsWon}. ${describeMatch()}`);
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    clock += elapsed;

    const read = input.read();
    if (read.actions.has(ACTION_CONFIRM)) primeAudio();
    if (read.actions.has(ACTION_TITLE) && screen !== SCREEN_TITLE) { quitToTitle(); }
    else if (read.actions.has(ACTION_RESTART) && screen !== SCREEN_TITLE) { startMatch(); }
    else if (read.actions.has(ACTION_PAUSE) && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
    else if (read.actions.has(ACTION_PAUSE) && screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Resumed.'); }
    else if (read.actions.has(ACTION_CONFIRM) && screen === SCREEN_TITLE) { startMatch(); }
    else if (read.actions.has(ACTION_CONFIRM) && screen === SCREEN_OVER) { startMatch(); }

    if (screen === SCREEN_PLAY) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const inputs = autoplay
          ? {
              p1: decideBrain(brains[0], match, match.fighters[0], match.fighters[1], clock),
              p2: decideBrain(brains[1], match, match.fighters[1], match.fighters[0], clock),
            }
          : { p1: read.p1, p2: read.p2 };
        const events = stepMatch(match, inputs);
        handleEvents(events);
      }
      // Keep the status line fresh while a bout runs (the playtest reads it).
      if (match.phase === PHASE_FIGHT && Math.floor(clock * 2) !== Math.floor((clock - elapsed) * 2)) {
        status.textContent = describeMatch();
      }
    }

    renderer.draw({ match, screen, best, time: clock });
  }

  announce('Title screen. Press Enter to fight.');
  // Autoplay starts the bout by itself: the demo and the automated
  // playtest never wait for a keypress.
  if (autoplay) startMatch();
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
