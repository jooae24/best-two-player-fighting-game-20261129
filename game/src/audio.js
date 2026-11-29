// Sound effects, synthesised with the Web Audio API — no audio files, no
// network. Created lazily on the first user gesture (browsers block audio
// before one); every call is guarded, so a headless run without audio
// simply stays silent.

let ctx = null;
let muted = false;

function audio() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

/** Prime the audio context from a user gesture. Safe to call any time. */
export function primeAudio() {
  const ac = audio();
  if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
}

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function blip(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  try {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  } catch {
    // Audio is decoration: never let it break the game.
  }
}

function noise(dur, gain, lowpass) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  try {
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const g = ac.createGain();
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    src.connect(filter).connect(g).connect(ac.destination);
    src.start();
  } catch {
    // Audio is decoration: never let it break the game.
  }
}

/** Play the named game sound: hit, blocked, bolt, ko, round, select. */
export function playSound(name) {
  switch (name) {
    case 'hit': blip(190, 0.09, 'square', 0.16, 90); noise(0.08, 0.12, 1800); break;
    case 'blocked': blip(320, 0.06, 'triangle', 0.1, 220); break;
    case 'bolt': blip(520, 0.16, 'sawtooth', 0.09, 180); break;
    case 'jump': blip(280, 0.08, 'sine', 0.07, 420); break;
    case 'ko': blip(140, 0.5, 'sawtooth', 0.2, 40); noise(0.4, 0.18, 900); break;
    case 'round': blip(660, 0.12, 'square', 0.1); blip(880, 0.18, 'square', 0.1); break;
    case 'select': blip(740, 0.07, 'sine', 0.09, 980); break;
    default: break;
  }
}
