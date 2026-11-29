// Every pixel EMBER CLASH draws: the Cinder Rooftop arena, the two
// fighters in every pose, hit sparks and fireballs, and the HUD that tells
// a stranger in one glance that this is a complete two-player fighting
// game — health, meter, round pips, timer, combos, the six moves with
// their reach and damage, and what wins and loses a round.
//
// The playfield is a fixed 1280x720; draw() scales it to the canvas.

import { FIELD, FIGHTER, MOVES, MOVE_ORDER, MOVE_INFO, FIGHTERS, PALETTE, FONT, FONT_DISPLAY } from './config.js';
import { PHASE_INTRO, PHASE_FIGHT, PHASE_ROUND_END, PHASE_MATCH_END } from './combat.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Deterministic skyline: same buildings every frame, no RNG involved. */
const FAR_BUILDINGS = [
  [0, 300, 90, 210], [95, 330, 70, 180], [170, 290, 110, 220], [285, 340, 60, 170],
  [350, 300, 95, 210], [450, 330, 75, 180], [530, 285, 120, 225], [655, 325, 65, 185],
  [725, 295, 105, 215], [835, 335, 70, 175], [910, 300, 100, 210], [1015, 330, 80, 180],
  [1100, 290, 115, 220], [1220, 325, 60, 185],
];
const NEAR_BUILDINGS = [
  [0, 420, 150, 150], [160, 450, 110, 120], [280, 415, 140, 155],
  [430, 455, 100, 115], [540, 420, 160, 150], [710, 450, 120, 120],
  [840, 415, 150, 155], [1000, 450, 110, 120], [1120, 420, 160, 150],
];
const WINDOWS = [
  [30, 340, 8, 10], [120, 360, 8, 10], [200, 320, 8, 10], [310, 370, 8, 10],
  [380, 330, 8, 10], [470, 360, 8, 10], [560, 320, 8, 10], [680, 350, 8, 10],
  [760, 330, 8, 10], [860, 365, 8, 10], [940, 330, 8, 10], [1040, 360, 8, 10],
  [1130, 325, 8, 10], [1240, 355, 8, 10],
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, ratio, fill, back, edge) {
  ctx.fillStyle = back;
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  const inner = Math.max(0, Math.min(1, ratio)) * (w - 4);
  if (inner > 0) {
    ctx.fillStyle = fill;
    roundRect(ctx, x + 2, y + 2, inner, h - 4, 3);
    ctx.fill();
  }
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 4);
  ctx.stroke();
}

function hpColor(ratio) {
  if (ratio > 0.5) return PALETTE.hpHigh;
  if (ratio > 0.25) return PALETTE.hpMid;
  return PALETTE.hpLow;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const w = canvas.clientWidth || FIELD.width;
    const h = canvas.clientHeight || FIELD.height;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    offsetX = (canvas.width - FIELD.width * scale) / 2;
    offsetY = (canvas.height - FIELD.height * scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  // ---- arena ----

  function drawArena(time) {
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY + 2);

    // Setting sun with a glow.
    const sunX = 640;
    const sunY = 430;
    const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
    glow.addColorStop(0, 'rgba(255, 210, 120, 0.85)');
    glow.addColorStop(0.4, 'rgba(255, 170, 80, 0.35)');
    glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
    ctx.fillStyle = PALETTE.sunCore;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.sunCore;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 52, 0, Math.PI * 2);
    ctx.fill();

    // Far skyline, then near skyline with lit windows.
    ctx.fillStyle = PALETTE.farCity;
    for (const [x, top, w, h] of FAR_BUILDINGS) ctx.fillRect(x, top, w, h);
    ctx.fillStyle = 'rgba(255, 200, 110, 0.75)';
    for (const [x, y, w, h] of WINDOWS) ctx.fillRect(x, y, w, h);
    ctx.fillStyle = PALETTE.nearCity;
    for (const [x, top, w, h] of NEAR_BUILDINGS) ctx.fillRect(x, top, w, h);

    // Rooftop floor.
    ctx.fillStyle = PALETTE.roof;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.roofTop;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 10);
    ctx.fillStyle = PALETTE.roofEdge;
    ctx.fillRect(0, FIELD.groundY + 10, FIELD.width, 3);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    for (let x = 40; x < FIELD.width; x += 90) {
      ctx.beginPath();
      ctx.moveTo(x, FIELD.groundY + 13);
      ctx.lineTo(x - 14, FIELD.height);
      ctx.stroke();
    }

    // Neon sign on the far skyline, left side — clear of the HUD above it.
    ctx.save();
    ctx.font = `900 30px ${FONT_DISPLAY}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.neonPink;
    ctx.shadowColor = PALETTE.neonPink;
    ctx.shadowBlur = 16;
    ctx.fillText('EMBER', 36, 316);
    ctx.fillStyle = PALETTE.neonCyan;
    ctx.shadowColor = PALETTE.neonCyan;
    ctx.fillText('CLASH', 36, 350);
    ctx.restore();

    // String lights across the top.
    ctx.strokeStyle = 'rgba(20,10,25,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(300, 30);
    ctx.quadraticCurveTo(640, 90, 980, 30);
    ctx.stroke();
    for (let i = 0; i <= 12; i += 1) {
      const t = i / 12;
      const x = 300 + (980 - 300) * t;
      const y = 30 + Math.sin(t * Math.PI) * 34;
      const colors = [PALETTE.neonPink, PALETTE.neonAmber, PALETTE.neonCyan];
      ctx.fillStyle = colors[i % 3];
      ctx.beginPath();
      ctx.arc(x, y + 8, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Braziers: two flame pots flanking the arena, flames flickering.
    drawBrazier(150, time);
    drawBrazier(1130, time);
  }

  function drawBrazier(x, time) {
    const flick = Math.sin(time * 9 + x) * 3;
    ctx.fillStyle = '#2c2130';
    ctx.beginPath();
    ctx.moveTo(x - 26, FIELD.groundY);
    ctx.lineTo(x - 16, FIELD.groundY - 34);
    ctx.lineTo(x + 16, FIELD.groundY - 34);
    ctx.lineTo(x + 26, FIELD.groundY);
    ctx.closePath();
    ctx.fill();
    const flame = ctx.createRadialGradient(x, FIELD.groundY - 52, 2, x, FIELD.groundY - 52, 30);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 130, 40, 0.7)');
    flame.addColorStop(1, 'rgba(255, 80, 20, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.ellipse(x + flick, FIELD.groundY - 52, 20, 30 + flick, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- fighters ----

  /** Draw one fighter at its feet position, facing `f.facing`. */
  function drawFighter(f, time) {
    const def = f.def;
    ctx.save();
    ctx.translate(f.x, f.y);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 46, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    if (f.state === 'ko') {
      drawKoBody(f, def);
      ctx.restore();
      return;
    }

    ctx.scale(f.facing, 1);
    const bob = f.state === 'idle' ? Math.sin(time * 3 + f.x) * 2 : 0;
    const walkSwing = f.state === 'walk' ? Math.sin(f.stateTime * 11) * 16 : 0;
    const lean = f.state === 'hit' ? -0.22 : f.state === 'attack' && f.move === 'dashstrike' ? 0.3 : 0;
    ctx.translate(0, -bob);
    ctx.rotate(lean);

    const hipY = -58;
    const shoulderY = -102;
    const headY = -122;

    // Legs.
    ctx.strokeStyle = def.giDark;
    ctx.lineCap = 'round';
    ctx.lineWidth = 15;
    if (f.state === 'jump' || f.airborne) {
      leg(-8, hipY, -22, -18);
      leg(8, hipY, 26, -26);
    } else if (f.state === 'attack' && f.move === 'sweep') {
      leg(-10, hipY, -24, 0);
      leg(10, hipY, 52, -6); // sweeping leg stretched low forward
    } else {
      leg(-9, hipY, -18 + walkSwing * 0.5, 0);
      leg(9, hipY, 20 - walkSwing * 0.5, 0);
    }

    // Torso (gi) and belt.
    ctx.fillStyle = def.gi;
    roundRect(ctx, -24, shoulderY - 6, 48, 52, 10);
    ctx.fill();
    ctx.fillStyle = def.belt;
    ctx.fillRect(-24, -62, 48, 9);
    // Gi lapel.
    ctx.strokeStyle = def.giDark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-4, shoulderY - 4);
    ctx.lineTo(10, -78);
    ctx.moveTo(-4, shoulderY - 4);
    ctx.lineTo(-16, -80);
    ctx.stroke();

    // Head: skin, hair, headband with tails.
    ctx.fillStyle = def.skin;
    ctx.beginPath();
    ctx.arc(6, headY, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.hair;
    ctx.beginPath();
    ctx.arc(2, headY - 4, 15, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
    ctx.fillStyle = def.headband;
    ctx.fillRect(-8, headY - 12, 30, 6);
    const tailWave = Math.sin(time * 6 + f.x) * 4;
    ctx.strokeStyle = def.headband;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-8, headY - 9);
    ctx.quadraticCurveTo(-26, headY - 6 + tailWave, -34, headY + 2 + tailWave);
    ctx.stroke();

    // Eye (a determined slit) and mouth.
    ctx.fillStyle = '#1a1210';
    ctx.fillRect(12, headY - 3, 5, 2);
    ctx.strokeStyle = '#1a1210';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(10, headY + 7);
    ctx.lineTo(16, headY + 7);
    ctx.stroke();

    // Arms — the pose depends on the state and the move.
    drawArms(f, def, shoulderY, time);
    ctx.restore();
  }

  function leg(x0, y0, x1, y1) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  function arm(x0, y0, x1, y1, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    // Fist.
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath();
    ctx.arc(x1, y1, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawArms(f, def, shoulderY, time) {
    const s = { x: 2, y: shoulderY };
    const skin = def.skin;
    const gi = def.gi;
    if (f.state === 'block') {
      arm(s.x, s.y, 26, s.y + 4, gi);
      arm(s.x, s.y, 22, s.y - 16, gi);
      return;
    }
    if (f.state === 'hit') {
      arm(s.x, s.y, -16, s.y - 26, gi);
      arm(s.x, s.y, 20, s.y - 30, gi);
      return;
    }
    if (f.state === 'win') {
      arm(s.x, s.y, 26, s.y - 44, gi);
      arm(s.x, s.y, -14, s.y + 8, gi);
      return;
    }
    if (f.state === 'attack' && f.move) {
      const phase = f.moveTime * 60;
      const mv = MOVES[f.move];
      const extend = phase < mv.startup ? 0.35 : phase < mv.startup + mv.active ? 1 : 0.6;
      switch (f.move) {
        case 'jab':
          arm(s.x, s.y, 24 + 34 * extend, s.y - 2, gi);
          arm(s.x, s.y, -12, s.y + 12, gi);
          break;
        case 'heavy':
          arm(s.x, s.y, 26 + 44 * extend, s.y - 6, gi);
          arm(s.x, s.y, -18, s.y - 4, gi);
          break;
        case 'sweep':
          arm(s.x, s.y, 20, s.y - 22, gi);
          arm(s.x, s.y, -10, s.y + 14, gi);
          break;
        case 'uppercut':
          arm(s.x, s.y, 22, s.y - 30 - 30 * extend, gi);
          arm(s.x, s.y, -14, s.y + 10, gi);
          break;
        case 'fireball':
          arm(s.x, s.y, 24 + 22 * extend, s.y - 4, gi);
          arm(s.x, s.y, 20 + 18 * extend, s.y + 12, gi);
          // Charge glow between the palms.
          if (extend > 0.3) {
            const g = ctx.createRadialGradient(40, s.y + 4, 2, 40, s.y + 4, 26);
            g.addColorStop(0, 'rgba(255,220,120,0.95)');
            g.addColorStop(1, 'rgba(255,120,40,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(40, s.y + 4, 26, 0, Math.PI * 2);
            ctx.fill();
          }
          break;
        case 'dashstrike':
          arm(s.x, s.y, 24 + 40 * extend, s.y, gi);
          arm(s.x, s.y, -16, s.y - 18, gi);
          break;
        default:
          break;
      }
      return;
    }
    // Idle / walk guard: fists up.
    const guardBob = Math.sin(time * 3 + f.x) * 2;
    arm(s.x, s.y, 22, s.y - 14 + guardBob, gi);
    arm(s.x, s.y, 14, s.y + 6 + guardBob, gi);
    void skin;
  }

  function drawKoBody(f, def) {
    // Lying flat: torso horizontal, head to the side, limbs sprawled.
    // Raised a little so the body reads above the bottom HUD panel, which
    // overlaps the rooftop's lowest strip.
    ctx.translate(0, -34);
    const dir = f.facing;
    ctx.fillStyle = def.gi;
    roundRect(ctx, -52, -16, 92, 30, 12);
    ctx.fill();
    ctx.fillStyle = def.belt;
    ctx.fillRect(-14, -16, 9, 30);
    ctx.fillStyle = def.skin;
    ctx.beginPath();
    ctx.arc(52, -4, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.headband;
    ctx.fillRect(38, -16, 26, 5);
    ctx.strokeStyle = def.giDark;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    leg(-48, 8, -70, 12);
    leg(-44, 10, -30, 26);
    ctx.strokeStyle = def.gi;
    ctx.beginPath();
    ctx.moveTo(30, -6);
    ctx.lineTo(58, -26);
    ctx.stroke();
    void dir;
  }

  // ---- effects ----

  function drawProjectiles(match) {
    for (const p of match.projectiles) {
      const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 34);
      g.addColorStop(0, 'rgba(255,240,180,0.95)');
      g.addColorStop(0.35, p.color);
      g.addColorStop(1, 'rgba(255,90,30,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff6d8';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawParticles(match) {
    for (const p of match.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * a + 1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.font = `900 22px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    for (const p of match.popups) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.lineWidth = 4;
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  }

  // ---- HUD ----

  function drawHealthBars(match) {
    const [a, b] = match.fighters;
    // Player 1 (left) and Player 2 (right).
    ctx.textAlign = 'left';
    ctx.font = `900 24px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.p1;
    ctx.fillText(`${a.def.name} — ${a.def.title.toUpperCase()}`, 36, 44);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.p2;
    ctx.fillText(`${b.def.name} — ${b.def.title.toUpperCase()}`, FIELD.width - 36, 44);

    bar(ctx, 36, 54, 500, 22, a.hp / FIGHTER.maxHp, hpColor(a.hp / FIGHTER.maxHp), 'rgba(0,0,0,0.55)', '#2c2130');
    ctx.save();
    ctx.translate(FIELD.width - 36, 54);
    ctx.scale(-1, 1);
    bar(ctx, 0, 0, 500, 22, b.hp / FIGHTER.maxHp, hpColor(b.hp / FIGHTER.maxHp), 'rgba(0,0,0,0.55)', '#2c2130');
    ctx.restore();

    // Round pips.
    for (let i = 0; i < 2; i += 1) {
      ctx.fillStyle = i < a.roundsWon ? PALETTE.gold : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(48 + i * 26, 92, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i < b.roundsWon ? PALETTE.gold : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(FIELD.width - 48 - i * 26, 92, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = `700 15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'left';
    ctx.fillText('ROUNDS WON', 84, 97);
    ctx.textAlign = 'right';
    ctx.fillText('ROUNDS WON', FIELD.width - 84, 97);

    // Meter bars.
    ctx.textAlign = 'left';
    ctx.font = `700 13px ${FONT}`;
    ctx.fillStyle = PALETTE.meter;
    ctx.fillText('METER', 36, 122);
    bar(ctx, 36, 128, 300, 10, a.meter / FIGHTER.maxMeter, a.meter >= 50 ? PALETTE.meterFull : PALETTE.meter, 'rgba(0,0,0,0.55)', '#2c2130');
    ctx.textAlign = 'right';
    ctx.fillText('METER', FIELD.width - 36, 122);
    bar(ctx, FIELD.width - 336, 128, 300, 10, b.meter / FIGHTER.maxMeter, b.meter >= 50 ? PALETTE.meterFull : PALETTE.meter, 'rgba(0,0,0,0.55)', '#2c2130');
    if (a.meter >= 50) {
      ctx.fillStyle = PALETTE.meterFull;
      ctx.textAlign = 'left';
      ctx.fillText('BOLT READY', 344, 139);
    }
    if (b.meter >= 50) {
      ctx.fillStyle = PALETTE.meterFull;
      ctx.textAlign = 'right';
      ctx.fillText('BOLT READY', FIELD.width - 344, 139);
    }

    // Timer in the middle.
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, FIELD.width / 2 - 52, 40, 104, 62, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = match.timer <= 10 ? '#ff5a4e' : PALETTE.text;
    ctx.font = `900 40px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.max(0, Math.ceil(match.timer))), FIELD.width / 2, 86);
    ctx.font = `700 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`ROUND ${match.round} / 3`, FIELD.width / 2, 118);
  }

  function drawComboMeters(match) {
    const [a, b] = match.fighters;
    if (a.combo >= 2) {
      ctx.textAlign = 'left';
      ctx.font = `900 30px ${FONT_DISPLAY}`;
      ctx.fillStyle = PALETTE.gold;
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.lineWidth = 5;
      ctx.strokeText(`${a.combo} HITS`, 36, 210);
      ctx.fillText(`${a.combo} HITS`, 36, 210);
    }
    if (b.combo >= 2) {
      ctx.textAlign = 'right';
      ctx.font = `900 30px ${FONT_DISPLAY}`;
      ctx.fillStyle = PALETTE.gold;
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.lineWidth = 5;
      ctx.strokeText(`${b.combo} HITS`, FIELD.width - 36, 210);
      ctx.fillText(`${b.combo} HITS`, FIELD.width - 36, 210);
    }
  }

  function drawMoveRoster(match) {
    const panelY = FIELD.height - 118;
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    roundRect(ctx, 24, panelY, FIELD.width - 48, 106, 10);
    ctx.fill();
    ctx.stroke();
    ctx.font = `700 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'left';
    ctx.fillText('P1 KAI — A/D move · W jump · S block', 40, panelY + 20);
    ctx.textAlign = 'right';
    ctx.fillText('P2 MIRA — ←/→ move · ↑ jump · ↓ block', FIELD.width - 40, panelY + 20);
    ctx.font = `700 15px ${FONT}`;
    const p1Keys = ['F', 'G', 'H', 'J', 'K', 'L'];
    const p2Keys = [',', '.', '/', 'M', 'N', 'B'];
    // Two columns of three moves per side: the key, the name and the
    // reach/damage on one line, so the roster reads at a glance.
    MOVE_ORDER.forEach((key, i) => {
      const info = MOVE_INFO[key];
      const mv = MOVES[key];
      const col = i % 2;
      const row = Math.floor(i / 2);
      const ly = panelY + 46 + row * 24;
      drawMoveCell(40 + col * 310, ly, p1Keys[i], info, mv);
      drawMoveCell(660 + col * 310, ly, p2Keys[i], info, mv);
    });
    ctx.font = `700 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'center';
    ctx.fillText('WIN: drain the rival HP before 0:00  ·  LOSE: your HP hits 0  ·  Best of 3 rounds  ·  P pause · R rematch', FIELD.width / 2, FIELD.height - 6);
  }

  function drawMoveCell(x, y, keyLabel, info, mv) {
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `900 14px ${FONT_DISPLAY}`;
    ctx.fillText(`[${keyLabel}]`, x, y);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 14px ${FONT}`;
    const nameW = ctx.measureText(info.name).width;
    ctx.fillText(info.name, x + 36, y);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 12px ${FONT}`;
    ctx.fillText(`reach ${mv.reach} · dmg ${mv.damage}${mv.meterCost ? ' · 50m' : ''}`, x + 40 + nameW, y);
  }

  function drawAnnouncement(match) {
    const cx = FIELD.width / 2;
    ctx.textAlign = 'center';
    if (match.phase === PHASE_INTRO) {
      const showFight = match.phaseTime > ROUND.introSeconds - 0.6;
      ctx.font = `900 64px ${FONT_DISPLAY}`;
      ctx.fillStyle = PALETTE.text;
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.lineWidth = 8;
      const text = showFight ? 'FIGHT!' : `ROUND ${match.round}`;
      ctx.strokeText(text, cx, 330);
      ctx.fillText(text, cx, 330);
      if (!showFight) {
        ctx.font = `700 22px ${FONT}`;
        ctx.fillStyle = PALETTE.muted;
        ctx.fillText(`${match.fighters[0].def.name} vs ${match.fighters[1].def.name} — first to ${ROUND.winsNeeded} rounds`, cx, 368);
      }
      return;
    }
    if (match.phase === PHASE_ROUND_END) {
      const w = match.roundWinner;
      ctx.font = `900 72px ${FONT_DISPLAY}`;
      ctx.fillStyle = w >= 0 ? PALETTE.gold : PALETTE.text;
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.lineWidth = 8;
      const big = w === -1 ? 'DRAW' : (match.fighters[w].hp <= 0 || match.fighters[1 - w].hp <= 0 ? 'K.O.!' : 'TIME UP!');
      ctx.strokeText(big, cx, 320);
      ctx.fillText(big, cx, 320);
      if (w >= 0) {
        ctx.font = `700 26px ${FONT}`;
        ctx.fillStyle = PALETTE.text;
        ctx.fillText(`${match.fighters[w].def.name} takes round ${match.round}`, cx, 362);
      }
    }
  }

  // ---- screens ----

  function drawTitle(match, best) {
    drawArena(0);
    // Fighters posing clear of the controls panel in the middle.
    const [a, b] = match.fighters;
    a.x = 170; a.y = FIELD.groundY; a.facing = 1; a.state = 'idle';
    b.x = 1110; b.y = FIELD.groundY; b.facing = -1; b.state = 'idle';
    drawFighter(a, 0.6);
    drawFighter(b, 0.6);

    ctx.textAlign = 'center';
    ctx.font = `900 92px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#ff7a2f';
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 10;
    ctx.strokeText('EMBER', FIELD.width / 2, 210);
    ctx.fillText('EMBER', FIELD.width / 2, 210);
    ctx.fillStyle = '#2dd4bf';
    ctx.strokeText('CLASH', FIELD.width / 2, 300);
    ctx.fillText('CLASH', FIELD.width / 2, 300);

    ctx.font = `700 24px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('2 fighters · 6 moves each · best-of-3 rounds · 60-second rounds', FIELD.width / 2, 344);
    ctx.font = `400 19px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('KAI the Ember Fist  vs  MIRA the Storm Blade — one keyboard, one rooftop', FIELD.width / 2, 376);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 21px ${FONT}`;
    ctx.fillText('WIN: drain the rival HP before 0:00   ·   LOSE: your HP hits 0', FIELD.width / 2, 412);

    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, FIELD.width / 2 - 390, 440, 780, 96, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    ctx.font = `700 17px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('P1 KAI — A/D move · W jump · S block · F/G/H/J/K/L attacks', FIELD.width / 2, 472);
    ctx.fillText('P2 MIRA — ←/→ move · ↑ jump · ↓ block · , . / M N B attacks', FIELD.width / 2, 500);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 16px ${FONT}`;
    ctx.fillText('Jab · Cross · Sweep · Uppercut · Ember Bolt (50 meter) · Dash Strike', FIELD.width / 2, 526);

    ctx.font = `900 26px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('PRESS ENTER TO FIGHT', FIELD.width / 2, 592);
    if (best > 0) {
      ctx.font = `700 16px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`Best match yet: ${best} damage in one bout`, FIELD.width / 2, 622);
    }
  }

  function drawMatchEnd(match) {
    drawArena(0);
    const w = match.matchWinner;
    const winner = match.fighters[w];
    const loser = match.fighters[1 - w];
    winner.x = 300; winner.y = FIELD.groundY; winner.facing = 1; winner.state = 'win';
    loser.x = 980; loser.y = FIELD.groundY; loser.facing = -1; loser.state = 'ko';
    drawFighter(winner, 1.2);
    drawFighter(loser, 1.2);

    ctx.textAlign = 'center';
    ctx.font = `900 72px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.gold;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 9;
    ctx.strokeText(`${winner.def.name} WINS!`, FIELD.width / 2, 210);
    ctx.fillText(`${winner.def.name} WINS!`, FIELD.width / 2, 210);
    ctx.font = `700 24px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${winner.def.name} takes the match ${winner.roundsWon}–${loser.roundsWon} on the Cinder Rooftop`, FIELD.width / 2, 252);

    // Stats table.
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, FIELD.width / 2 - 320, 290, 640, 190, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    ctx.font = `900 20px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('MATCH STATS', FIELD.width / 2, 322);
    // Column headers: the winner's numbers on the left, the loser's right.
    ctx.font = `900 16px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(winner.def.name, FIELD.width / 2 - 90, 344);
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(loser.def.name, FIELD.width / 2 + 90, 344);
    const rows = [
      ['Damage dealt', winner.damageDealt, loser.damageDealt],
      ['Best combo', `${winner.maxCombo} hits`, `${loser.maxCombo} hits`],
      ['Ember Bolts landed', winner.specialsLanded, loser.specialsLanded],
      ['Rounds won', winner.roundsWon, loser.roundsWon],
    ];
    ctx.font = `700 18px ${FONT}`;
    rows.forEach(([label, aVal, bVal], i) => {
      const y = 372 + i * 28;
      ctx.textAlign = 'left';
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(label, FIELD.width / 2 - 300, y);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText(String(aVal), FIELD.width / 2 - 90, y);
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(String(bVal), FIELD.width / 2 + 90, y);
    });
    ctx.textAlign = 'center';
    ctx.font = `900 22px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('PRESS R TO REMATCH  ·  T FOR TITLE', FIELD.width / 2, 540);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10, 6, 18, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.font = `900 64px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('PAUSED', FIELD.width / 2, 330);
    ctx.font = `700 22px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('P to resume · R to restart the match · T for title', FIELD.width / 2, 372);
  }

  // ---- entry point ----

  function draw(state) {
    const { match, screen, best, time } = state;
    resize();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0d0817';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);

    // Screen shake: deterministic wobble from the clock, never random.
    const sh = match.shake;
    if (sh > 0.2) {
      const t = time * 91;
      ctx.translate(Math.sin(t) * sh * 0.5, Math.cos(t * 1.3) * sh * 0.4);
    }

    if (screen === SCREEN_TITLE) {
      drawTitle(match, best);
      return;
    }
    drawArena(time);
    drawProjectiles(match);
    drawFighter(match.fighters[0], time);
    drawFighter(match.fighters[1], time);
    drawParticles(match);
    drawHealthBars(match);
    drawComboMeters(match);
    drawMoveRoster(match);
    drawAnnouncement(match);
    if (screen === SCREEN_OVER) drawMatchEnd(match);
    if (screen === SCREEN_PAUSED) drawPaused();
  }

  return { draw, resize };
}
