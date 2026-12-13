// audio.js — WebAudio synth blips, no audio files. M toggles mute.
let ctx = null;
export let muted = false;
export function toggleMute() { muted = !muted; return muted; }
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}
export function tone(freq, dur = 0.12, type = 'triangle', vol = 0.12, slide = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, c.currentTime);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), c.currentTime + dur);
  g.gain.setValueAtTime(vol, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
  o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + dur);
}
export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.08),
  move: () => tone(330, 0.1, 'sine', 0.08, 120),
  hit: () => { tone(180, 0.16, 'sawtooth', 0.14, -90); tone(90, 0.2, 'square', 0.08, -40); },
  miss: () => tone(900, 0.14, 'sine', 0.07, -500),
  crit: () => { tone(1200, 0.1, 'square', 0.1, -600); tone(240, 0.22, 'sawtooth', 0.14, -120); },
  heal: () => { tone(523, 0.14, 'sine', 0.1); setTimeout(() => tone(784, 0.18, 'sine', 0.1), 90); },
  thread: () => tone(1046, 0.2, 'sine', 0.09, 300),
  cut: () => tone(1400, 0.16, 'sawtooth', 0.1, -1100),
  death: () => tone(220, 0.5, 'triangle', 0.14, -160),
  bell: () => { tone(880, 0.5, 'sine', 0.12); tone(1318, 0.4, 'sine', 0.06); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.12), i * 130)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.12), i * 160)),
  coin: () => { tone(988, 0.08, 'square', 0.07); setTimeout(() => tone(1319, 0.14, 'square', 0.07), 70); },
};
