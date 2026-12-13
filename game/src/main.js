// main.js — Emberline boot, fixed-size canvas scaling, animation loop, input wiring.
import { G, newCampaign } from './state.js';
import { drawBoard } from './render.js';
import { drawHud } from './hud.js';
import { handleClick, handleKey, handleHover } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');
if (shot) stageShot(shot, seed);
else newCampaign(seed);

function fitCanvas() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  canvas.style.width = Math.floor(1280 * scale) + 'px';
  canvas.style.height = Math.floor(720 * scale) + 'px';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();
canvas.focus();
window.__emberline = G; // QA handle: lets headless tests verify real play state

function toGameCoords(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * 1280 / rect.width,
    y: (e.clientY - rect.top) * 720 / rect.height,
  };
}
canvas.addEventListener('mousedown', (e) => {
  canvas.focus();
window.__emberline = G; // QA handle: lets headless tests verify real play state
  const p = toGameCoords(e);
  handleClick(p.x, p.y);
});
canvas.addEventListener('mousemove', (e) => {
  const p = toGameCoords(e);
  handleHover(p.x, p.y);
});
window.addEventListener('keydown', handleKey);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  G.time += dt;
  // Smooth unit movement toward logical tiles; decay feedback effects.
  for (const u of G.units) {
    const speed = 5.5 * dt;
    u.px += Math.max(-speed, Math.min(speed, u.x - u.px));
    u.py += Math.max(-speed, Math.min(speed, u.y - u.py));
    if (u.flash > 0) u.flash -= dt;
    if (u.lunge > 0) u.lunge -= dt;
  }
  for (const f of G.floats) f.t += dt;
  G.floats = G.floats.filter((f) => f.t < 1.5);
  for (const p of G.particles) p.t += dt;
  G.particles = G.particles.filter((p) => p.t < p.life);
  if (G.bannerT > 0) G.bannerT -= dt;
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt);
  drawBoard(ctx);
  drawHud(ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
