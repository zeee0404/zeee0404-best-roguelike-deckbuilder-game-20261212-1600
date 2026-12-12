// audio.js — lantern sounds from raw oscillators; no audio files.
//
// Short synthesized blips for cards, hits and coins, a low bell for the boss,
// and a slow two-note drone under everything once the player has clicked
// (browsers only allow audio after a gesture). M toggles mute.

let ctx = null;
let muted = false;
let droneNodes = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  startDrone();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  if (droneNodes) droneNodes.gain.gain.value = muted ? 0 : 0.035;
  return muted;
}
export function isMuted() {
  return muted;
}

function tone({ freq = 440, end = null, type = 'sine', dur = 0.15, vol = 0.12, delay = 0 }) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise({ dur = 0.12, vol = 0.1, delay = 0, lowpass = 1200 }) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t0);
}

// A quiet D–A drone, like wind through the tower stairwell.
function startDrone() {
  const gain = ctx.createGain();
  gain.gain.value = muted ? 0 : 0.035;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.012;
  lfo.connect(lfoGain).connect(gain.gain);
  for (const freq of [73.4, 110, 146.8]) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    osc.connect(gain);
    osc.start();
  }
  gain.connect(ctx.destination);
  lfo.start();
  droneNodes = { gain };
}

export const sfx = {
  card() { noise({ dur: 0.08, vol: 0.06, lowpass: 2400 }); tone({ freq: 520, end: 760, dur: 0.07, vol: 0.05 }); },
  attack() { noise({ dur: 0.14, vol: 0.16, lowpass: 900 }); tone({ freq: 180, end: 60, type: 'square', dur: 0.14, vol: 0.08 }); },
  block() { tone({ freq: 240, end: 180, type: 'triangle', dur: 0.12, vol: 0.12 }); },
  hurt() { tone({ freq: 320, end: 110, type: 'sawtooth', dur: 0.2, vol: 0.1 }); },
  poison() { tone({ freq: 700, end: 300, dur: 0.18, vol: 0.06 }); },
  power() { [392, 523, 659].forEach((f, i) => tone({ freq: f, dur: 0.22, vol: 0.08, delay: i * 0.07 })); },
  coin() { tone({ freq: 1320, dur: 0.09, vol: 0.07 }); tone({ freq: 1760, dur: 0.14, vol: 0.07, delay: 0.06 }); },
  bell() { tone({ freq: 196, dur: 1.4, vol: 0.16 }); tone({ freq: 294, dur: 1.0, vol: 0.06 }); },
  death() { tone({ freq: 400, end: 50, type: 'triangle', dur: 0.45, vol: 0.14 }); noise({ dur: 0.3, vol: 0.08, lowpass: 500 }); },
  turn() { tone({ freq: 660, dur: 0.08, vol: 0.05 }); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, dur: 0.35, vol: 0.1, delay: i * 0.12 })); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone({ freq: f, dur: 0.5, vol: 0.1, delay: i * 0.2 })); },
  click() { tone({ freq: 880, dur: 0.04, vol: 0.04 }); },
};
