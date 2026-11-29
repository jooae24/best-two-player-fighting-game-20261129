# best-two-player-fighting-game-20261129

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/jooae24/best-two-player-fighting-game-20261129/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/jooae24/best-two-player-fighting-game-20261129/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

**EMBER CLASH** — a two-player fighting game on one keyboard, on one rooftop: 2 fighters, 6 moves each, best-of-3 rounds, 60-second rounds.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step, no network: `game/` is plain static files.

## How to play

KAI the Ember Fist vs MIRA the Storm Blade on the Cinder Rooftop at dusk. Drain the rival's HP before the 60-second clock hits zero; lose if your HP hits zero. First to 2 rounds takes the match.

| | Player 1 — KAI | Player 2 — MIRA |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S | ↓ |
| Jab (reach 78, dmg 4) | F | , |
| Cross (reach 102, dmg 8) | G | . |
| Low Sweep (reach 92, dmg 6) | H | / |
| Rising Upper (reach 66, dmg 10) | J | M |
| Ember Bolt (reach 520, dmg 8, 50 meter) | K | N |
| Dash Strike (reach 170, dmg 9) | L | B |

Enter starts a fight, P pauses, R rematches, T returns to the title. Meter builds when you land or take hits; at 50 meter the Ember Bolt is ready. `?autoplay=1` hands both fighters to the autopilot for a demo bout.

## What is in the game

- 6 moves per fighter with distinct reach, damage, startup and recovery — a jab pokes, a sweep trips a standing guard, an uppercut answers jump-ins, a bolt crosses the arena, a dash strike closes distance and leaves you open.
- Blocking (hold back or the block key) halves the hitstun and lets only chip damage through.
- Combos, meter, round pips, a 60-second clock, KO / time-up / draw round ends, a match-end stats table (damage, best combo, bolts landed, rounds).
- Original art, names and arena (canvas-drawn dusk rooftop, neon sign, braziers, string lights); synthesised sound effects, no audio files.
- Deterministic screenshot scenes: `game/index.html?shot=clash-a|play|clash-b|end&seed=7` (see `shots.json`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=jooae24&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
