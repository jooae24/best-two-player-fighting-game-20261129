// EMBER CLASH — every tuning number, colour and move in one place.
// The arena is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 622 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A match is best of three rounds; each round lasts this many seconds. */
export const ROUND = { time: 60, winsNeeded: 2, introSeconds: 1.6, endSeconds: 2.2 };

export const FIGHTER = {
  width: 64,
  height: 132,
  walkSpeed: 300,
  jumpSpeed: 780,
  gravity: 2100,
  maxHp: 100,
  maxMeter: 100,
  /** Meter gained on landing a hit / taking one. */
  meterOnHit: 9,
  meterOnHurt: 6,
  /** Blocked hits still chip this fraction of the damage through. */
  blockChip: 0.25,
  /** Holding block halves the knockback and the hitstun. */
  blockStunFactor: 0.5,
};

/**
 * The six moves each fighter owns. Reach is the strike's forward reach in
 * pixels from the fighter's centre; recovery is the frames after the active
 * frames before the fighter can act again. A move is only as good as its
 * trade-off: the jab is fast and short, the dash strike crosses the arena
 * but leaves its user open for half a second.
 */
export const MOVES = {
  jab:       { key: 'jab',       reach: 78,  damage: 4,  startup: 5,  active: 3,  recovery: 9,  meterCost: 0,  knockback: 60,  hitstun: 0.22, height: 96 },
  heavy:     { key: 'heavy',     reach: 102, damage: 8,  startup: 11, active: 4,  recovery: 17, meterCost: 0,  knockback: 150, hitstun: 0.34, height: 104 },
  sweep:     { key: 'sweep',     reach: 92,  damage: 6,  startup: 13, active: 4,  recovery: 21, meterCost: 0,  knockback: 120, hitstun: 0.42, height: 52 },
  uppercut:  { key: 'uppercut',  reach: 66,  damage: 10, startup: 9,  active: 5,  recovery: 24, meterCost: 0,  knockback: 220, hitstun: 0.5,  height: 150 },
  fireball:  { key: 'fireball',  reach: 520, damage: 8,  startup: 15, active: 2,  recovery: 27, meterCost: 50, knockback: 130, hitstun: 0.36, height: 96 },
  dashstrike:{ key: 'dashstrike',reach: 170, damage: 9,  startup: 12, active: 6,  recovery: 26, meterCost: 0,  knockback: 260, hitstun: 0.44, height: 100 },
};
export const MOVE_ORDER = ['jab', 'heavy', 'sweep', 'uppercut', 'fireball', 'dashstrike'];

/** Human-readable move names and what each one is for (shown in the HUD roster). */
export const MOVE_INFO = {
  jab:        { name: 'Ember Jab',    note: 'Fast poke, short reach' },
  heavy:      { name: 'Cross',        note: 'Hard mid-range punch' },
  sweep:      { name: 'Low Sweep',    note: 'Trips a standing guard' },
  uppercut:   { name: 'Rising Upper', note: 'Anti-air, big damage' },
  fireball:   { name: 'Ember Bolt',   note: 'Projectile, costs 50 meter' },
  dashstrike: { name: 'Dash Strike',  note: 'Lunges across the floor' },
};

/**
 * The two fighters. Same move set, different bodies: KAI hits harder and
 * walks slower; MIRA is quicker on her feet and her bolt flies faster.
 * Nothing here copies any existing fighting game — names, looks and the
 * Cinder Rooftop arena are original.
 */
export const FIGHTERS = {
  kai: {
    id: 'kai', name: 'KAI', title: 'the Ember Fist',
    skin: '#c96a3b', gi: '#b33327', giDark: '#7e2019', belt: '#f2a541',
    headband: '#ffcf3f', hair: '#2b1a12', accent: '#ff7a2f',
    damageMul: 1.15, walkMul: 0.92, boltSpeed: 520,
    intro: 'A dockworker who learned to fight in the furnace halls.',
  },
  mira: {
    id: 'mira', name: 'MIRA', title: 'the Storm Blade',
    skin: '#d9a06f', gi: '#0f766e', giDark: '#0a4f4a', belt: '#7dd3c8',
    headband: '#9be8ff', hair: '#12262b', accent: '#2dd4bf',
    damageMul: 1.0, walkMul: 1.1, boltSpeed: 640,
    intro: 'A blade-runner from the rain districts, quick as the storm.',
  },
};

export const PALETTE = {
  skyTop: '#1c1033', skyMid: '#5b2350', skyLow: '#c65a3c', sun: '#ffb347',
  sunCore: '#ffe9a8', farCity: '#3a2350', nearCity: '#241733',
  roof: '#4a3448', roofTop: '#5d4356', roofEdge: '#7a5a70',
  neonPink: '#ff5da2', neonCyan: '#37e0c8', neonAmber: '#ffb347',
  panel: 'rgba(16, 10, 28, 0.82)', panelEdge: '#8a6d8f',
  text: '#f5ead9', muted: '#c9b3c4', gold: '#ffcf3f',
  hpHigh: '#7ee081', hpMid: '#ffcf3f', hpLow: '#ff5a4e',
  meter: '#37b6ff', meterFull: '#ffe14d',
  p1: '#ff7a2f', p2: '#2dd4bf',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const FONT_DISPLAY = '"Arial Black", "Trebuchet MS", sans-serif';

/** Best match score kept between visits (this browser only). */
export const BEST_KEY = 'ember-clash.best';
