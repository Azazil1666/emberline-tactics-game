// input.js — mouse + keyboard: select, move, preview, skills, cursor, help, mute.
import { G, selected, unitAt, moveRange, pathTo, heroesAlive, inRange, log } from './state.js';
import { tileFromScreen } from './render.js';
import { previewAttack, useSkill } from './combat.js';
import { refreshIntents, endPlayerTurn } from './ai.js';
import { classById } from './classes.js';
import { sfx, toggleMute } from './audio.js';
import { manhattan } from './random.js';

export function handleClick(mx, my) {
  for (const b of G.buttons) {
    if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) { b.fn(); return; }
  }
  if (G.screen !== 'battle' || G.phase !== 'player' || G.busy) return;
  const tile = tileFromScreen(mx, my);
  if (!tile) return;
  G.cursor = tile;
  activateTile(tile.x, tile.y);
}
export function activateTile(tx, ty) {
  const sel = selected();
  const clicked = unitAt(tx, ty);
  // Armed skill targeting.
  if (sel && G.skillArm >= 0 && clicked) {
    const skill = classById(sel.classId).skills[G.skillArm];
    const validSide = skill.target === 'enemy' ? clicked.side === 'enemy' : clicked.side === 'hero';
    if (validSide && manhattan(sel, clicked) <= skill.range + 1) {
      if (useSkill(sel, G.skillArm, clicked)) { G.skillArm = -1; refreshIntents(); maybeAutoAdvance(); }
      return;
    }
    log('Skill target out of range or wrong side.');
    return;
  }
  if (clicked && clicked.side === 'hero') {
    G.selectedId = clicked.id; G.preview = null; G.skillArm = -1; sfx.select();
    return;
  }
  if (!sel || sel.side !== 'hero' || sel.acted) return;
  if (clicked && clicked.side === 'enemy') {
    if (inRange(sel, clicked)) {
      G.preview = previewAttack(sel, clicked);
      sfx.select();
      log('Preview: ' + sel.name + ' → ' + clicked.name + ', ' + G.preview.hit + '% for ' + G.preview.guardTaken + '.');
    } else {
      log(clicked.name + ' is out of ' + sel.name + '\u2019s range ' + sel.range[0] + '-' + sel.range[1] + '. Move closer.');
      G.selectedId = sel.id;
    }
    return;
  }
  // Move to a lit tile.
  if (!sel.moved) {
    const { dist } = moveRange(sel);
    if (dist.has(tx + ',' + ty) && !(tx === sel.x && ty === sel.y)) {
      const path = pathTo(sel, tx, ty);
      sel.x = tx; sel.y = ty; sel.moved = true;
      sfx.move();
      log(sel.name + ' moves (' + (path ? path.length - 1 : 0) + ' steps). Now attack, use a skill, or wait.');
      refreshIntents();
    }
  }
}
function maybeAutoAdvance() {
  const next = heroesAlive().find((h) => !h.acted);
  if (next) G.selectedId = next.id;
}
export function handleKey(e) {
  const k = e.key;
  if (k === 'h' || k === 'H') { G.help = !G.help; return; }
  if (k === 'm' || k === 'M') { log('Sound ' + (toggleMute() ? 'muted' : 'on') + '.'); return; }
  if (G.screen !== 'battle') return;
  if (k === 'Escape') { G.preview = null; G.skillArm = -1; G.help = false; return; }
  if (G.phase !== 'player' || G.busy) return;
  const sel = selected();
  if (k === 'Tab') {
    e.preventDefault();
    const heroes = heroesAlive();
    const idx = heroes.findIndex((h) => h.id === G.selectedId);
    const next = heroes[(idx + 1) % heroes.length];
    if (next) { G.selectedId = next.id; G.cursor = { x: next.x, y: next.y }; sfx.select(); }
  } else if (k.startsWith('Arrow')) {
    e.preventDefault();
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
    G.cursor = {
      x: Math.max(0, Math.min(9, G.cursor.x + d[0])),
      y: Math.max(0, Math.min(7, G.cursor.y + d[1])),
    };
  } else if (k === 'Enter') {
    if (G.preview) {
      const b = G.buttons[0];
      // Confirm via the same path as the CONFIRM button.
      const confirmBtn = G.buttons.find((bb) => bb.w === 150 && bb.h === 46);
      if (confirmBtn) confirmBtn.fn(); else if (b) b.fn();
    } else activateTile(G.cursor.x, G.cursor.y);
  } else if (k === ' ') {
    e.preventDefault();
    if (sel && sel.side === 'hero' && !sel.acted) {
      sel.acted = true; log(sel.name + ' waits.');
      if (heroesAlive().every((h) => h.acted)) { G.busy = true; endPlayerTurn(() => { G.busy = false; }); }
      else maybeAutoAdvance();
    }
  } else if (['1', '2', '3'].includes(k) && sel && sel.side === 'hero' && !sel.acted) {
    const i = Number(k) - 1;
    const skill = classById(sel.classId).skills[i];
    if (skill.target === 'self') { if (useSkill(sel, i, sel)) { refreshIntents(); maybeAutoAdvance(); } }
    else { G.skillArm = G.skillArm === i ? -1 : i; sfx.select(); log(skill.name + ' armed — click a target in range ' + skill.range + '.'); }
  }
}
export function handleHover(mx, my) {
  if (G.screen !== 'battle') return;
  const tile = tileFromScreen(mx, my);
  G.hover = tile;
  if (tile) G.cursor = tile;
}
