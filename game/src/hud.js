// hud.js — turn-order strip, preview panel, priced skill bar, roster/boon/end screens.
import { G, selected, heroesAlive, enemiesAlive, kingIn, startBattle, newCampaign, COUNT_STRIP, unitById } from './state.js';
import { CLASSES, FACTIONS, BOONS, classById } from './classes.js';
import { BATTLES, TERRAIN, tileAt } from './maps.js';
import { INK, PARCH, PANEL, GOLD, RED, text, roundRect, drawFigure, unitArt, effectiveGlyph } from './render.js';
import { threadsOf, threadPartners, cutThreads } from './thread.js';
import { resolveAttack, useSkill, buyBoon } from './combat.js';
import { endPlayerTurn, refreshIntents } from './ai.js';
import { sfx, muted } from './audio.js';

export function button(x, y, w, h, label, fn, opts = {}) {
  G.buttons.push({ x, y, w, h, fn });
  return { x, y, w, h, label, ...opts };
}
function drawButton(ctx, b) {
  roundRect(ctx, b.x, b.y, b.w, b.h, 10);
  ctx.fillStyle = b.disabled ? '#8a7a5f' : (b.color || '#2f5d6b'); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.size || 18, b.disabled ? '#e8dcc0' : PARCH, 'center');
}
const shortName = (u) => u.boss ? 'KING' : u.side === 'hero' ? u.name : u.name.split(' ').pop();
// Shrink font until the string fits maxW — card/panel text never clips an edge.
function fitText(ctx, str, x, y, size, color, align, maxW, bold = true) {
  let sz = size;
  ctx.font = (bold ? '700 ' : '500 ') + sz + 'px "Segoe UI", system-ui, sans-serif';
  while (sz > 12 && ctx.measureText(str).width > maxW) {
    sz -= 0.5;
    ctx.font = (bold ? '700 ' : '500 ') + sz + 'px "Segoe UI", system-ui, sans-serif';
  }
  text(ctx, str, x, y, sz, color, align, bold);
}

export function drawHud(ctx) {
  G.buttons = [];
  if (G.screen === 'roster') return drawRoster(ctx);
  if (G.screen === 'boon') return drawBoon(ctx);
  if (G.screen === 'victory' || G.screen === 'defeat') return drawEnd(ctx);
  drawTurnStrip(ctx);
  drawSidePanel(ctx);
  drawSkillBar(ctx);
  drawCountStrip(ctx);
  if (G.bannerT > 0) {
    ctx.globalAlpha = Math.min(1, G.bannerT);
    roundRect(ctx, 222, 300, 520, 64, 14); ctx.fillStyle = PANEL; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, G.banner, 482, 333, 30, PARCH, 'center');
    ctx.globalAlpha = 1;
  }
  if (G.help) drawHelp(ctx);
}
function drawCountStrip(ctx) {
  ctx.fillStyle = PANEL; ctx.fillRect(0, 684, 1280, 36);
  text(ctx, COUNT_STRIP, 640, 703, 21, PARCH, 'center');
}
function drawTurnStrip(ctx) {
  ctx.fillStyle = PANEL; ctx.fillRect(0, 0, 1280, 66);
  text(ctx, 'EMBERLINE', 16, 24, 27, PARCH, 'left');
  text(ctx, 'Last Lantern Company', 16, 50, 15, '#e8d5ae', 'left');
  const order = G.units.filter((u) => !u.dead).slice().sort((a, b) => b.speed - a.speed);
  let x = 196;
  text(ctx, 'TURN ORDER', x, 13, 15, '#e8d5ae', 'left');
  for (const u of order) {
    if (x > 1010) break;
    const active = G.selectedId === u.id;
    roundRect(ctx, x, 22, 60, 42, 8);
    ctx.fillStyle = u.side === 'hero' ? '#2f5d6b' : '#6b5b7a'; ctx.fill();
    ctx.strokeStyle = active ? PARCH : INK; ctx.lineWidth = active ? 3.6 : 1.8; ctx.stroke();
    if (u.acted && u.side === 'hero') { ctx.fillStyle = 'rgba(36,26,18,.55)'; roundRect(ctx, x, 22, 60, 42, 8); ctx.fill(); }
    text(ctx, shortName(u), x + 30, 36, 15, PARCH, 'center');
    text(ctx, 'HP ' + Math.max(0, u.hp), x + 30, 54, 15, PARCH, 'center');
    x += 64;
  }
  text(ctx, 'BATTLE ' + (G.battleIndex + 1) + '/12', 1270, 18, 21, PARCH, 'right');
  text(ctx, 'TURN ' + G.turn + ' · ' + (kingIn() === 0 ? 'KING HERE' : 'KING IN ' + kingIn()), 1270, 44, 21, PARCH, 'right');
}
function panelBox(ctx, x, y, w, h, fill = PARCH) {
  roundRect(ctx, x, y, w, h, 12); ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
}
function drawSidePanel(ctx) {
  const x = 972, w = 296;
  panelBox(ctx, x, 74, w, 602);
  text(ctx, G.objective.toUpperCase(), x + w / 2, 94, 20, INK, 'center');
  text(ctx, enemiesAlive().length + ' enemies remain · defeat them all', x + w / 2, 116, 15, '#5a4632', 'center');
  const stats = [
    ['THREADS', 'x' + G.threads.length + ' GUARD +30%'], ['EMBER', String(G.ember)],
    ['GOLD', String(G.gold)], ['PHASE', G.phase === 'player' ? 'YOUR MOVE' : 'ENEMY MOVE'],
  ];
  stats.forEach(([k, v], i) => {
    const sx = x + 12 + (i % 2) * 142, sy = 126 + Math.floor(i / 2) * 42;
    roundRect(ctx, sx, sy, 134, 40, 8); ctx.fillStyle = '#f0dcb2'; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
    text(ctx, k, sx + 67, sy + 12, 15, '#5a4632', 'center');
    text(ctx, v, sx + 67, sy + 29, 17, INK, 'center');
  });
  let y = 214;
  if (G.preview) y = drawPreview(ctx, x, y, w);
  else y = drawUnitInfo(ctx, x, y, w);
  y = drawThreadChoice(ctx, x, y + 8, w);
  // Terrain legend with numbers — terrain that changes the plan.
  text(ctx, 'TERRAIN', x + 14, y + 12, 17, INK, 'left');
  const legend = ['forest', 'high', 'river', 'vent', 'shrine', 'wall'];
  legend.forEach((k, i) => {
    const lx = x + 12 + (i % 2) * 146, ly = y + 34 + Math.floor(i / 2) * 24;
    ctx.fillStyle = { forest: '#5f7a4a', high: '#c08552', river: '#6fa8a0', vent: '#a85732', shrine: '#9a8ab5', wall: '#9a8f7a' }[k];
    ctx.fillRect(lx, ly - 9, 20, 18); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.strokeRect(lx, ly - 9, 20, 18);
    text(ctx, { forest: 'Forest -25% hit', high: 'High +3 dmg', river: 'River cost 3', vent: 'Vent 4 dmg', shrine: 'Shrine heal 6', wall: 'Wall blocks' }[k], lx + 26, ly, 15, INK, 'left');
  });
  const ly = y + 34 + 3 * 24 + 6;
  (G.preview ? [] : G.log.slice(0, 2)).forEach((line, i) => {
    text(ctx, wrap(line, 34)[0] || '', x + 14, ly + i * 22, 15, '#5a4632', 'left', false);
  });
  text(ctx, 'H help · M sound ' + (muted ? 'OFF' : 'ON'), x + w / 2, 664, 15, '#5a4632', 'center');
}
function wrap(str, n) {
  const words = str.split(' '); const lines = []; let cur = '';
  for (const word of words) { if ((cur + ' ' + word).trim().length > n) { lines.push(cur.trim()); cur = word; } else cur += ' ' + word; }
  if (cur.trim()) lines.push(cur.trim());
  return lines;
}
function drawPreview(ctx, x, y, w) {
  const pv = G.preview;
  const atk = unitById(pv.attackerId), def = unitById(pv.defenderId);
  panelBox(ctx, x + 10, y, w - 20, 164, '#e9ddff');
  text(ctx, 'DAMAGE PREVIEW', x + w / 2, y + 20, 19, '#6b3fa0', 'center');
  fitText(ctx, atk.name + '  →  ' + def.name, x + w / 2, y + 46, 19, INK, 'center', w - 36);
  const rows = [
    ['HIT', pv.hit + '%'], ['DAMAGE', String(pv.guardTaken) + (pv.lethal ? '  LETHAL!' : '')],
    ['CRIT', pv.crit + '%'], ['COUNTER', pv.counter ? String(pv.counter) : 'none'],
  ];
  rows.forEach(([k, v], i) => {
    // Two fixed columns: label left, value right-aligned at the column edge,
    // with a guaranteed gap so e.g. COUNTER and its value never collide.
    const colX = x + 18 + (i % 2) * 140, ry = y + 72 + Math.floor(i / 2) * 30;
    text(ctx, k, colX, ry, 14, '#5a4632', 'left');
    text(ctx, v, colX + 122, ry, 18, k === 'DAMAGE' && pv.lethal ? RED : INK, 'right');
  });
  let ly = y + 138;
  if (pv.guardPartner) { fitText(ctx, 'Thread guard: ' + pv.guardShared + ' shared to ' + pv.guardPartner, x + w / 2, ly, 15, '#7a4a00', 'center', w - 32); ly += 22; }
  for (const r of pv.reasons.slice(0, 2)) { fitText(ctx, 'Why: ' + r, x + w / 2, ly, 15, '#5a4632', 'center', w - 32); ly += 22; }
  const confirm = button(x + 18, y + 172, 150, 44, 'CONFIRM ✓', () => {
    const a = unitById(pv.attackerId), d = unitById(pv.defenderId);
    G.preview = null;
    if (a && d && !a.dead && !d.dead) { resolveAttack(a, d); a.acted = true; refreshIntents(); }
  }, { color: '#6b3fa0', size: 19 });
  const cancel = button(x + 178, y + 172, 100, 44, 'CANCEL', () => { G.preview = null; sfx.select(); });
  drawButton(ctx, confirm); drawButton(ctx, cancel);
  return y + 224;
}
function drawUnitInfo(ctx, x, y, w) {
  const u = selected();
  panelBox(ctx, x + 10, y, w - 20, 150, '#f0dcb2');
  if (!u) { text(ctx, 'Select a hero', x + w / 2, y + 40, 19, INK, 'center'); return y + 158; }
  const art = unitArt(u);
  drawFigure(ctx, x + 52, y + 118, 1.05, effectiveGlyph(u), art.body, art.dark, art.accent);
  text(ctx, u.name, x + 96, y + 26, 24, INK, 'left');
  fitText(ctx, u.kind + (u.side === 'enemy' ? ' · ' + (FACTIONS[u.faction]?.name || '') : ''), x + 96, y + 52, 16, '#5a4632', 'left', w - 112);
  text(ctx, 'HP ' + Math.max(0, u.hp) + '/' + u.maxHp + (u.shield ? ' +' + u.shield + ' shield' : ''), x + 96, y + 78, 18, INK, 'left');
  fitText(ctx, 'ATK ' + u.atk + ' · DEF ' + u.def + ' · MOVE ' + u.move, x + 96, y + 102, 17, INK, 'left', w - 112);
  text(ctx, 'RANGE ' + u.range[0] + '-' + u.range[1] + (u.acted ? ' · DONE' : ''), x + 96, y + 126, 17, INK, 'left');
  const hoverTile = G.hover ? tileAt(G.map, G.hover.x, G.hover.y) : null;
  if (hoverTile) text(ctx, 'Tile: ' + TERRAIN[hoverTile].name + ' — ' + TERRAIN[hoverTile].note, x + w / 2, y + 140, 15, '#5a4632', 'center');
  if (G.lastMissReason) text(ctx, G.lastMissReason, x + w / 2, y + 140, 15, RED, 'center');
  return y + 158;
}
function drawThreadChoice(ctx, x, y, w) {
  const u = selected();
  if (!u || u.side !== 'hero' || !threadsOf(u).length || G.phase !== 'player') return y;
  const partners = threadPartners(u).map((p) => p.name).join(' + ');
  panelBox(ctx, x + 10, y, w - 20, 92, '#fff0c2');
  fitText(ctx, 'THREAD: ' + u.name + ' ↔ ' + partners, x + w / 2, y + 18, 16, INK, 'center', w - 36);
  const keep = button(x + 18, y + 34, 132, 48, 'KEEP GUARD +30%', () => { sfx.thread(); }, { color: '#7a4a00', size: 14 });
  const cut = button(x + 158, y + 34, 122, 48, 'CUT +2 EMBER', () => {
    cutThreads(u); refreshIntents();
  }, { color: '#8a3324', size: 16 });
  drawButton(ctx, keep); drawButton(ctx, cut);
  return y + 100;
}
function drawSkillBar(ctx) {
  const u = selected();
  ctx.fillStyle = PANEL; ctx.fillRect(0, 592, 964, 92);
  if (!u || u.side !== 'hero') {
    text(ctx, G.phase === 'enemy' ? 'Enemy turn — watch the red intents resolve…' : 'Click a hero to act. Lit tiles = move, hatched = attack range.', 482, 638, 20, PARCH, 'center');
  } else {
    const cls = classById(u.classId);
    text(ctx, u.name + ' · ' + cls.name, 16, 616, 20, PARCH, 'left');
    text(ctx, 'MOVE ' + u.move + ' · RANGE ' + u.range[0] + '-' + u.range[1] + ' · EMBER ' + G.ember, 16, 646, 17, '#e8d5ae', 'left');
    cls.skills.forEach((skill, i) => {
      const bx = 268 + i * 190;
      const cd = u.cooldowns[i], afford = G.ember >= skill.ember;
      const armed = G.skillArm === i;
      const b = button(bx, 602, 182, 72, '', () => {
        if (u.acted || cd > 0 || !afford) return;
        if (skill.target === 'self') { if (useSkill(u, i, u)) { G.skillArm = -1; refreshIntents(); } }
        else { G.skillArm = armed ? -1 : i; sfx.select(); }
      });
      roundRect(ctx, bx, 602, 182, 72, 10);
      ctx.fillStyle = armed ? '#6b3fa0' : (cd > 0 || !afford || u.acted) ? '#6e5f4a' : '#2f5d6b'; ctx.fill();
      ctx.strokeStyle = armed ? PARCH : INK; ctx.lineWidth = armed ? 3.4 : 2.2; ctx.stroke();
      text(ctx, (i + 1) + ' ' + skill.name, bx + 91, 620, 17, PARCH, 'center');
      text(ctx, skill.text, bx + 91, 642, 15, '#e8d5ae', 'center');
      text(ctx, cd > 0 ? 'COOLDOWN ' + cd : skill.ember + ' EMBER · CD ' + skill.cd, bx + 91, 662, 15, PARCH, 'center');
      void b;
    });
  }
  const end = button(852, 602, 100, 72, 'END TURN', () => {
    if (G.phase === 'player' && !G.busy) { G.busy = true; endPlayerTurn(() => { G.busy = false; }); }
  }, { color: '#8a3324', size: 17 });
  drawButton(ctx, end);
}
function drawHelp(ctx) {
  panelBox(ctx, 290, 110, 700, 500);
  text(ctx, 'HOW TO PLAY — EMBERLINE', 640, 150, 30, INK, 'center');
  const lines = [
    'Goal: defeat the enemy force on each of 12 maps. Battle 12: slay the Hollow King.',
    'Click a hero, click a lit tile to move, click a hatched enemy to preview damage,',
    'then CONFIRM. Preview shows hit %, damage, crit, counter and why a shot may miss.',
    'Golden THREAD links heroes: linked heroes take 30% less damage, partner shares part.',
    'CUT a thread for +2 EMBER when you need power now — enemies may cut yours too.',
    'Skills cost EMBER (keys 1-3). Terrain matters: forest cover, high ground, vents,',
    'rivers, shrines, walls. Red arrows show enemy INTENT before they act.',
    'PERMADEATH: fallen heroes are gone for the campaign; their names stay on the banner.',
    'Between battles, spend gold on one priced boon. Field 5 of 8 classes each battle.',
    'Keys: arrows + Enter move cursor/confirm · Tab cycle heroes · Space wait ·',
    'Esc cancel · H help · M mute. Mouse works for everything.',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 200 + i * 36, 19, INK, 'center', false));
  const close = button(560, 540, 160, 50, 'CLOSE (H)', () => { G.help = false; });
  drawButton(ctx, close);
}
// ---- Roster / campaign screen ----
function drawRoster(ctx) {
  G.buttons = [];
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, '#f7e7c3'); grad.addColorStop(1, '#e8d09e');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = PANEL; ctx.fillRect(0, 0, 1280, 74);
  text(ctx, 'EMBERLINE — LAST LANTERN COMPANY', 640, 28, 32, PARCH, 'center');
  text(ctx, 'Choose 5 of 8 classes · 12 battles to the Hollow King · permadeath is forever', 640, 58, 17, '#e8d5ae', 'center');
  // Campaign map: 12 battle nodes on a road.
  text(ctx, 'CAMPAIGN ROAD', 24, 96, 18, INK, 'left');
  for (let i = 0; i < 12; i++) {
    const nx = 70 + i * 102, ny = 132 + Math.sin(i * 1.1) * 16;
    if (i > 0) {
      const px = 70 + (i - 1) * 102, py = 132 + Math.sin((i - 1) * 1.1) * 16;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(nx, ny);
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.setLineDash([7, 6]); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.beginPath(); ctx.arc(nx, ny, i === 11 ? 27 : 21, 0, 7);
    ctx.fillStyle = i < G.battleIndex ? '#7fb069' : i === G.battleIndex ? '#2f5d6b' : '#e9d8ae'; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
    text(ctx, i === 11 ? 'KING' : String(i + 1), nx, ny + 1, i === 11 ? 15 : 19, i === G.battleIndex ? PARCH : INK, 'center');
    text(ctx, ['Ford','Toll Rd','Chapel','Ashwood','Stair','Choir','Bridge','Vents','Orchard','Pale Gate','Approach','Throne'][i], nx, ny + 36, 15, '#5a4632', 'center');
  }
  // 8 class cards.
  CLASSES.forEach((cls, i) => {
    const cx = 16 + (i % 4) * 316, cy = 196 + Math.floor(i / 4) * 196;
    const rec = G.heroes[cls.id], fielded = G.party.includes(cls.id);
    panelBox(ctx, cx, cy, 304, 186, rec && !rec.alive ? '#cbb99a' : fielded ? '#fff3d6' : '#efe0ba');
    if (rec && !rec.alive) { ctx.fillStyle = 'rgba(36,26,18,.35)'; roundRect(ctx, cx, cy, 304, 186, 12); ctx.fill(); }
    drawFigure(ctx, cx + 34, cy + 124, 0.9, cls.glyph, '#2f5d6b', cls.dark, cls.color);
    const tx = cx + 88, tw = 304 - 88 - 12; // text column, guaranteed inside the card
    fitText(ctx, cls.hero + ' · ' + cls.name, tx, cy + 23, 19, INK, 'left', tw);
    fitText(ctx, cls.role + ' · HP ' + (rec ? Math.max(0, rec.hp) : cls.hp) + '/' + (cls.hp + G.hpBonus), tx, cy + 46, 15, '#5a4632', 'left', tw);
    fitText(ctx, 'MOVE ' + (cls.move + G.moveBonus) + ' · RANGE ' + cls.range[0] + '-' + cls.range[1] + ' · ATK ' + (cls.atk + G.atkBonus), tx, cy + 67, 15, INK, 'left', tw);
    cls.skills.forEach((s, j) => {
      fitText(ctx, '• ' + s.name + ' — ' + s.ember + ' EMBER', tx, cy + 90 + j * 21, 15, INK, 'left', tw);
    });
    const label = !rec?.alive ? 'FALLEN — PERMADEATH' : fielded ? '✓ FIELDED (click to bench)' : 'BENCHED (click to field)';
    const b = button(cx + 12, cy + 146, 280, 32, label, () => {
      if (!rec?.alive) return;
      if (fielded) G.party = G.party.filter((id) => id !== cls.id);
      else if (G.party.length < 5) G.party.push(cls.id);
      sfx.select();
    }, { color: fielded ? '#2f5d6b' : '#8a6d3b', size: 16 });
    drawButton(ctx, b);
  });
  // Fallen banner + factions + priced boons preview.
  const by = 596;
  ctx.fillStyle = PANEL; ctx.fillRect(0, by, 1280, 52);
  text(ctx, G.fallen.length ? 'FALLEN (permadeath): ' + G.fallen.join(' · ') : 'FALLEN: none yet — keep it that way. Permadeath is forever.',
    24, by + 26, 19, PARCH, 'left');
  text(ctx, 'Factions: Hollow Court · Ash Wolves · Drowned Choir', 1256, by + 26, 17, '#e8d5ae', 'right');
  const ready = G.party.length === 5;
  const start = button(440, 654, 400, 0, '', () => {}); void start;
  G.buttons.pop();
  const sb = button(430, 652, 420, 30, ready ? '▶ START BATTLE ' + (G.battleIndex + 1) + ' — ' + BATTLES[G.battleIndex].name.toUpperCase()
    : 'FIELD EXACTLY 5 HEROES (' + G.party.length + '/5)', () => {
    if (!ready) return;
    startBattle(G.battleIndex); refreshIntents(); sfx.bell();
  }, { color: ready ? '#8a3324' : '#8a7a5f', size: 18 });
  // Boon prices shown beside the start button (priced choice preview).
  text(ctx, 'Boons: Oil 30g · Thread 45g · Cache 25g · Gold ' + G.gold, 24, 667, 16, INK, 'left');
  drawButton(ctx, sb);
  drawCountStrip(ctx);
}
function drawBoon(ctx) {
  G.buttons = [];
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, '#f7e7c3'); grad.addColorStop(1, '#e8d09e');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 720);
  text(ctx, 'VICTORY — BATTLE ' + (G.battleIndex + 1) + ' OF 12 WON', 640, 80, 40, INK, 'center');
  text(ctx, 'Choose ONE priced boon (gold: ' + G.gold + ') · next: ' + BATTLES[G.battleIndex + 1].name +
    ' · KING IN ' + (12 - (G.battleIndex + 2)), 640, 126, 21, '#5a4632', 'center');
  if (G.fallen.length) text(ctx, 'FALLEN (permadeath): ' + G.fallen.join(' · '), 640, 160, 19, RED, 'center');
  G.boons.forEach((boon, i) => {
    const cx = 130 + i * 360;
    panelBox(ctx, cx, 210, 320, 300);
    text(ctx, boon.name, cx + 160, 262, 28, INK, 'center');
    wrap(boon.text, 24).forEach((line, j) => text(ctx, line, cx + 160, 310 + j * 30, 20, '#5a4632', 'center', false));
    text(ctx, boon.price + ' GOLD', cx + 160, 410, 30, '#7a4a00', 'center');
    const b = button(cx + 40, 440, 240, 52, G.gold >= boon.price ? 'BUY — ' + boon.price + ' GOLD' : 'NEED ' + boon.price + ' GOLD', () => {
      if (buyBoon(boon)) advanceAfterBoon();
    }, { color: G.gold >= boon.price ? '#2f5d6b' : '#8a7a5f', size: 19 });
    drawButton(ctx, b);
  });
  const skip = button(520, 548, 240, 52, 'SKIP — SAVE GOLD', () => advanceAfterBoon(), { color: '#8a6d3b', size: 19 });
  drawButton(ctx, skip);
  // Party status so permadeath + bench swaps are visible between battles.
  const alive = CLASSES.filter((c) => G.heroes[c.id].alive);
  text(ctx, 'Company: ' + alive.map((c) => c.hero + ' ' + Math.max(0, G.heroes[c.id].hp) + 'HP').join(' · '), 640, 640, 18, INK, 'center');
  drawCountStrip(ctx);
}
function advanceAfterBoon() {
  // Refill the party from living bench classes if heroes fell.
  G.party = G.party.filter((id) => G.heroes[id].alive);
  for (const c of CLASSES) {
    if (G.party.length >= 5) break;
    if (G.heroes[c.id].alive && !G.party.includes(c.id)) G.party.push(c.id);
  }
  if (G.party.length === 0) { G.screen = 'defeat'; return; }
  G.battleIndex += 1;
  G.screen = 'roster';
}
function drawEnd(ctx) {
  G.buttons = [];
  const won = G.screen === 'victory';
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, won ? '#f7e7c3' : '#e8d8c8'); grad.addColorStop(1, '#dcc084');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 720);
  text(ctx, won ? 'THE ROAD IS LIT AGAIN' : 'THE LANTERNS GO DARK', 640, 170, 52, INK, 'center');
  text(ctx, won ? 'The Hollow King is defeated. All 12 battles won — the company comes home.'
    : 'The company fell in battle ' + (G.battleIndex + 1) + ' of 12. Permadeath keeps their names.', 640, 230, 22, '#5a4632', 'center');
  const survivors = CLASSES.filter((c) => G.heroes[c.id].alive);
  survivors.forEach((cls, i) => {
    const cx = 640 + (i - (survivors.length - 1) / 2) * 130;
    drawFigure(ctx, cx, 420, 1.5, cls.glyph, '#2f5d6b', cls.dark, cls.color);
    text(ctx, cls.hero, cx, 448, 19, INK, 'center');
  });
  if (G.fallen.length) {
    ctx.fillStyle = PANEL; ctx.fillRect(0, 486, 1280, 54);
    text(ctx, 'FALLEN (permadeath): ' + G.fallen.join(' · '), 640, 514, 22, PARCH, 'center');
  }
  text(ctx, 'Gold ' + G.gold + ' · Battles won ' + (won ? 12 : G.battleIndex) + '/12', 640, 580, 21, INK, 'center');
  const again = button(490, 610, 300, 56, '↻ NEW CAMPAIGN', () => { newCampaign(G.seed + 1); }, { color: '#8a3324', size: 21 });
  drawButton(ctx, again);
  drawCountStrip(ctx);
}
export { drawCountStrip };
