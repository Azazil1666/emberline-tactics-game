// render.js — isometric board, pattern-coded overlays, silhouette units, thread + intent art.
import { G, selected, moveRange, attackTiles, enemiesAlive, heroesAlive } from './state.js';
import { GRID_W, GRID_H, tileAt } from './maps.js';
import { isLinked } from './thread.js';

export const INK = '#241a12', PARCH = '#fff3d6', PANEL = '#3b2a1a', GOLD = '#ffb627', RED = '#d7261e';
// Board fills the 964px play area left of the 316px right panel (x 6..960).
export const TILE_W = 106, TILE_H = 55, ORIGIN_X = 430, ORIGIN_Y = 98;
export const proj = (gx, gy) => ({ x: ORIGIN_X + (gx - gy) * TILE_W / 2, y: ORIGIN_Y + (gx + gy) * TILE_H / 2 });
export function tileFromScreen(mx, my) {
  const dx = (mx - ORIGIN_X) / (TILE_W / 2), dy = (my - ORIGIN_Y) / (TILE_H / 2);
  const gx = Math.round((dx + dy) / 2), gy = Math.round((dy - dx) / 2);
  return (gx >= 0 && gy >= 0 && gx < GRID_W && gy < GRID_H) ? { x: gx, y: gy } : null;
}
const TERRAIN_COLORS = {
  plain: null, forest: '#5f7a4a', high: '#c08552', river: '#6fa8a0',
  vent: '#a85732', shrine: '#9a8ab5', wall: '#9a8f7a',
};
function diamond(ctx, cx, cy, w = TILE_W, h = TILE_H) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2); ctx.lineTo(cx + w / 2, cy); ctx.lineTo(cx, cy + h / 2); ctx.lineTo(cx - w / 2, cy);
  ctx.closePath();
}
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
export function text(ctx, str, x, y, size = 18, color = INK, align = 'left', bold = true) {
  ctx.font = (bold ? '700 ' : '500 ') + size + 'px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
function terrainIcon(ctx, kind, cx, cy) {
  ctx.save(); ctx.strokeStyle = INK; ctx.fillStyle = INK; ctx.lineWidth = 2.4;
  if (kind === 'forest') for (const ox of [-18, 0, 18]) {
    ctx.beginPath(); ctx.moveTo(cx + ox, cy - 16); ctx.lineTo(cx + ox + 10, cy + 4); ctx.lineTo(cx + ox - 10, cy + 4); ctx.closePath();
    ctx.fillStyle = '#274d2d'; ctx.fill(); ctx.stroke();
  } else if (kind === 'high') {
    ctx.beginPath(); ctx.moveTo(cx - 20, cy + 6); ctx.lineTo(cx, cy - 14); ctx.lineTo(cx + 20, cy + 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 12, cy + 10); ctx.lineTo(cx, cy - 2); ctx.lineTo(cx + 12, cy + 10); ctx.stroke();
  } else if (kind === 'river') {
    ctx.strokeStyle = '#123d4f';
    for (const oy of [-6, 4]) { ctx.beginPath(); for (let i = -24; i <= 24; i += 8) ctx.lineTo(cx + i, cy + oy + Math.sin(i / 6) * 3); ctx.stroke(); }
  } else if (kind === 'vent') {
    ctx.beginPath(); ctx.moveTo(cx, cy - 18); ctx.quadraticCurveTo(cx + 14, cy - 2, cx + 7, cy + 10);
    ctx.quadraticCurveTo(cx, cy + 16, cx - 7, cy + 10); ctx.quadraticCurveTo(cx - 14, cy - 2, cx, cy - 18);
    ctx.fillStyle = '#e4572e'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy + 4, 4, 0, 7); ctx.fillStyle = GOLD; ctx.fill();
  } else if (kind === 'shrine') {
    ctx.beginPath(); ctx.moveTo(cx - 14, cy + 12); ctx.lineTo(cx - 14, cy - 6); ctx.quadraticCurveTo(cx, cy - 20, cx + 14, cy - 6);
    ctx.lineTo(cx + 14, cy + 12); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy - 2, 5, 0, 7); ctx.fillStyle = PARCH; ctx.fill(); ctx.stroke();
  } else if (kind === 'wall') {
    ctx.fillStyle = '#7d7264'; ctx.strokeRect(cx - 24, cy - 16, 48, 26);
    ctx.fillRect(cx - 24, cy - 16, 48, 26);
    ctx.beginPath(); ctx.moveTo(cx - 24, cy - 3); ctx.lineTo(cx + 24, cy - 3);
    ctx.moveTo(cx - 8, cy - 16); ctx.lineTo(cx - 8, cy - 3); ctx.moveTo(cx + 8, cy - 3); ctx.lineTo(cx + 8, cy + 10); ctx.stroke();
  }
  ctx.restore();
}

export function drawBoard(ctx) {
  // Lit warm stage — never near-black.
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, '#f7e7c3'); grad.addColorStop(1, '#e8d09e');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 720);
  ctx.save();
  if (G.shake > 0) ctx.translate((Math.random() - 0.5) * 10 * G.shake, (Math.random() - 0.5) * 8 * G.shake);
  if (!G.map) { ctx.restore(); return; }
  const sel = selected();
  const moveTiles = (sel && sel.side === 'hero' && !sel.acted && !sel.moved && G.phase === 'player')
    ? moveRange(sel).dist : new Map();
  const atkTiles = (sel && sel.side === 'hero' && !sel.acted && G.phase === 'player')
    ? attackTiles(sel) : [];
  const danger = new Set(enemiesAlive().filter((e) => e.intent?.targetId)
    .map((e) => { const t = G.units.find((u) => u.id === e.intent.targetId); return t ? t.x + ',' + t.y : ''; }));
  for (let gy = 0; gy < GRID_H; gy++) for (let gx = 0; gx < GRID_W; gx++) {
    const { x: cx, y: cy } = proj(gx, gy);
    const kind = tileAt(G.map, gx, gy);
    diamond(ctx, cx, cy);
    ctx.fillStyle = TERRAIN_COLORS[kind] || ((gx + gy) % 2 ? '#ead9a8' : '#dcc084');
    ctx.fill(); ctx.strokeStyle = 'rgba(36,26,18,.45)'; ctx.lineWidth = 1.6; ctx.stroke();
    if (kind !== 'plain') terrainIcon(ctx, kind, cx, cy);
    const k = gx + ',' + gy;
    if (moveTiles.has(k) && !(sel && gx === sel.x && gy === sel.y)) {
      diamond(ctx, cx, cy); ctx.fillStyle = 'rgba(64,176,214,.55)'; ctx.fill();
      ctx.strokeStyle = '#0f4c66'; ctx.lineWidth = 2.8; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, 6.5, 0, 7); ctx.fillStyle = '#0b3547'; ctx.fill();
      ctx.strokeStyle = PARCH; ctx.lineWidth = 2; ctx.stroke();
    }
    if (atkTiles.some((t) => t.x === gx && t.y === gy)) {
      // Violet cross-hatch, no fill: the board stays visible (criterion 4).
      ctx.save(); diamond(ctx, cx, cy); ctx.clip();
      ctx.strokeStyle = 'rgba(107,63,160,.72)'; ctx.lineWidth = 2.8;
      for (let o = -63; o <= 63; o += 14) {
        ctx.beginPath(); ctx.moveTo(cx + o, cy - 30); ctx.lineTo(cx + o + 30, cy + 30); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + o, cy + 30); ctx.lineTo(cx + o + 30, cy - 30); ctx.stroke();
      }
      ctx.restore();
      diamond(ctx, cx, cy); ctx.strokeStyle = '#6b3fa0'; ctx.lineWidth = 3.2; ctx.stroke();
    }
    if (danger.has(k)) {
      // Red striped border only — interior clear.
      ctx.save(); diamond(ctx, cx, cy); ctx.clip();
      ctx.strokeStyle = RED; ctx.lineWidth = 7; ctx.setLineDash([10, 7]);
      diamond(ctx, cx, cy, TILE_W - 4, TILE_H - 4); ctx.stroke(); ctx.restore();
    }
    if (G.cursor.x === gx && G.cursor.y === gy && G.phase === 'player') {
      diamond(ctx, cx, cy, TILE_W - 6, TILE_H - 6);
      ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.stroke();
      diamond(ctx, cx, cy, TILE_W - 14, TILE_H - 12);
      ctx.strokeStyle = PARCH; ctx.lineWidth = 2; ctx.stroke();
    }
  }
  // Units back-to-front, then the gold thread over bodies so the diagonal reads at a glance.
  const sorted = G.units.filter((u) => !u.dead).slice().sort((a, b) => (a.px + a.py) - (b.px + b.py));
  for (const u of sorted) drawUnitBody(ctx, u);
  drawThreads(ctx);
  for (const u of sorted) drawGuardBadge(ctx, u); // shields under plaques/pills
  const plaques = layoutPlaques(ctx, sorted);
  for (const u of sorted) drawPlaque(ctx, u, plaques.get(u.id));
  drawIntents(ctx, plaques);
  drawGuardLabel(ctx, plaques); // selected GUARD pill last, never clipped
  drawFx(ctx);
  ctx.restore();
}
function unitScreenPos(u) { return proj(u.px, u.py); }
function drawThreads(ctx) {
  for (const t of G.threads) {
    const a = G.units.find((u) => u.id === t.a), b = G.units.find((u) => u.id === t.b);
    if (!a || !b || a.dead || b.dead) continue;
    const pa = unitScreenPos(a), pb = unitScreenPos(b);
    const yOff = -46;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(pa.x, pa.y + yOff);
    ctx.quadraticCurveTo((pa.x + pb.x) / 2, (pa.y + pb.y) / 2 + yOff - 26, pb.x, pb.y + yOff);
    ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.stroke();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 5.5; ctx.stroke();
    // Lantern node at the midpoint.
    const mx = (pa.x + pb.x) / 2, my = (pa.y + pb.y) / 2 + yOff - 13;
    ctx.beginPath(); ctx.arc(mx, my, 9, 0, 7); ctx.fillStyle = GOLD; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.beginPath(); ctx.arc(mx, my, 3.4, 0, 7); ctx.fillStyle = PARCH; ctx.fill();
  }
}
function drawIntents(ctx, plaques) {
  if (G.phase !== 'player') return;
  const list = [];
  for (const e of enemiesAlive()) {
    if (!e.intent?.targetId) continue;
    const target = G.units.find((u) => u.id === e.intent.targetId);
    if (!target || target.dead) continue;
    list.push({ e, target, pa: unitScreenPos(e), pb: unitScreenPos(target) });
  }
  // Reserve the selected hero's GUARD pill so no intent pill ever covers it.
  const obstacles = [];
  const sel = selected();
  if (sel && !sel.dead && isLinked(sel)) {
    const r = guardPillRect(sel, plaques);
    if (r) obstacles.push(r);
  }
  // Soft obstacles: unit heads + plaques — pills avoid them when a spot exists.
  const soft = [];
  for (const u of G.units) {
    if (u.dead) continue;
    const sp = unitScreenPos(u), sc = unitScale(u);
    soft.push({ x: sp.x - 34 * sc, y: sp.y - 118 * sc, w: 68 * sc, h: 86 * sc });
    const pl = plaques.get(u.id);
    if (pl) soft.push({ x: pl.cx - pl.w / 2, y: pl.y, w: pl.w, h: 37 });
  }
  // Pills: at most 3 (hardest hits first), placed on staggered rows with a
  // collision search, so pills never overlap each other or the GUARD label.
  ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
  const pillFor = new Map();
  const placed = obstacles.slice();
  const hitAny = (list, r) => list.some((q) =>
    r.x < q.x + q.w + 6 && r.x + r.w + 6 > q.x && r.y < q.y + q.h + 4 && r.y + r.h + 4 > q.y);
  const ranked = list.slice().sort((a, b) => (b.e.intent.dmg || 0) - (a.e.intent.dmg || 0));
  for (const item of ranked.slice(0, 3)) {
    const w = ctx.measureText(item.e.intent.text).width + 20;
    const wantX = Math.max(w / 2 + 6, Math.min(958 - w / 2, (item.pa.x + item.pb.x) / 2));
    let spot = null;
    for (const avoidSoft of [true, false]) {
      outer: for (const rowY of [90, 126, 162, 198, 234]) {
        for (const dx of [0, -100, 100, -200, 200, -300, 300, -400, 400]) {
          const cx = Math.max(w / 2 + 6, Math.min(958 - w / 2, wantX + dx));
          const rect = { x: cx - w / 2, y: rowY - 14, w, h: 28 };
          if (!hitAny(placed, rect) && (!avoidSoft || !hitAny(soft, rect))) {
            spot = { cx, cy: rowY, rect }; break outer;
          }
        }
      }
      if (spot) break;
    }
    if (spot) { placed.push(spot.rect); pillFor.set(item.e.id, { ...spot, w }); }
  }
  // Pass 1: every enemy gets its dashed arrow (arrows under pills).
  for (const { e, pa, pb } of list) {
    const pill = pillFor.get(e.id);
    const mx = pill ? pill.cx : (pa.x + pb.x) / 2;
    const my = pill ? pill.cy : Math.min(pa.y, pb.y) - 96;
    ctx.save();
    ctx.strokeStyle = RED; ctx.fillStyle = RED; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    ctx.setLineDash([9, 6]);
    ctx.beginPath(); ctx.moveTo(pa.x, pa.y - 58);
    ctx.quadraticCurveTo(mx, my, pb.x, pb.y - 62); ctx.stroke();
    ctx.setLineDash([]);
    const ang = Math.atan2((pb.y - 62) - my, pb.x - mx);
    ctx.beginPath();
    ctx.moveTo(pb.x, pb.y - 62);
    ctx.lineTo(pb.x - 16 * Math.cos(ang - 0.45), pb.y - 62 - 16 * Math.sin(ang - 0.45));
    ctx.lineTo(pb.x - 16 * Math.cos(ang + 0.45), pb.y - 62 - 16 * Math.sin(ang + 0.45));
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Pass 2: the capped pills on top, text never crossed by an arrow.
  for (const { e } of list) {
    const pill = pillFor.get(e.id);
    if (!pill) continue;
    roundRect(ctx, pill.cx - pill.w / 2, pill.cy - 14, pill.w, 28, 14);
    ctx.fillStyle = RED; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, e.intent.text, pill.cx, pill.cy + 1, 15, '#ffffff', 'center');
  }
}
// Distinct silhouettes: outline + held object + headgear per class/faction.
export function drawFigure(ctx, cx, feetY, scale, glyph, body, dark, accent) {
  const s = scale;
  ctx.save(); ctx.translate(cx, feetY); ctx.scale(s, s);
  ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
  const cloak = (wTop, wBot, h, col) => {
    ctx.beginPath(); ctx.moveTo(-wTop, -h); ctx.lineTo(wTop, -h); ctx.lineTo(wBot, 0); ctx.lineTo(-wBot, 0);
    ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.stroke();
  };
  const head = (r, col, y = -58) => { ctx.beginPath(); ctx.arc(0, y, r, 0, 7); ctx.fillStyle = col; ctx.fill(); ctx.stroke(); };
  if (glyph === 'shield') { // Warden: widest, tower shield + lantern pole
    cloak(15, 22, 52, body); head(11, '#f2c99a');
    ctx.fillStyle = accent; ctx.fillRect(-26, -56, 30, 52); ctx.strokeRect(-26, -56, 30, 52);
    ctx.beginPath(); ctx.moveTo(-11, -56); ctx.lineTo(-11, -4); ctx.stroke();
    lantern(ctx, 24, -72);
  } else if (glyph === 'needle') { // Threadweaver: tall triangle hood, arms up
    ctx.beginPath(); ctx.moveTo(0, -92); ctx.lineTo(20, 0); ctx.lineTo(-20, 0); ctx.closePath();
    ctx.fillStyle = body; ctx.fill(); ctx.stroke(); head(9, '#f2c99a', -62);
    ctx.beginPath(); ctx.moveTo(-14, -44); ctx.lineTo(-30, -70); ctx.moveTo(14, -44); ctx.lineTo(30, -70); ctx.stroke();
    ctx.beginPath(); ctx.arc(30, -74, 7, 0, 7); ctx.fillStyle = GOLD; ctx.fill(); ctx.stroke();
  } else if (glyph === 'bow') { // Ember Archer: bow arc taller than body
    cloak(12, 17, 50, body); head(11, '#f2c99a');
    ctx.beginPath(); ctx.arc(24, -42, 34, -1.25, 1.25); ctx.strokeStyle = dark; ctx.lineWidth = 4.5; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(24 + 34 * Math.cos(-1.25), -42 + 34 * Math.sin(-1.25));
    ctx.lineTo(24 + 34 * Math.cos(1.25), -42 + 34 * Math.sin(1.25));
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
    lantern(ctx, -22, -30);
  } else if (glyph === 'lantern') { // Lanternbearer: big lantern held high
    cloak(13, 19, 52, body); head(11, '#f2c99a');
    ctx.beginPath(); ctx.moveTo(12, -44); ctx.lineTo(28, -64); ctx.stroke();
    lantern(ctx, 30, -76, 1.5);
  } else if (glyph === 'sword') { // Ash Knight: plume helm + greatsword
    cloak(14, 20, 52, body); head(12, '#c9ced6');
    ctx.beginPath(); ctx.moveTo(0, -70); ctx.quadraticCurveTo(16, -84, 22, -70); ctx.quadraticCurveTo(8, -72, 0, -64);
    ctx.fillStyle = accent; ctx.fill(); ctx.stroke();
    ctx.save(); ctx.rotate(0.5); ctx.fillStyle = '#e9edf2'; ctx.fillRect(16, -78, 7, 52); ctx.strokeRect(16, -78, 7, 52); ctx.restore();
    lantern(ctx, -24, -34);
  } else if (glyph === 'bell') { // Bellringer: dome helm + shoulder bell
    cloak(14, 20, 50, body);
    ctx.beginPath(); ctx.arc(0, -56, 15, Math.PI, 0); ctx.lineTo(15, -48); ctx.lineTo(-15, -48); ctx.closePath();
    ctx.fillStyle = accent; ctx.fill(); ctx.stroke(); head(9, '#f2c99a', -50);
    ctx.beginPath(); ctx.arc(26, -40, 12, Math.PI, 0); ctx.lineTo(38, -28); ctx.lineTo(14, -28); ctx.closePath();
    ctx.fillStyle = '#c9ced6'; ctx.fill(); ctx.stroke();
    lantern(ctx, -24, -36);
  } else if (glyph === 'compass') { // Cartographer: wing cape, crouched, map scroll
    ctx.beginPath(); ctx.moveTo(-34, -52); ctx.lineTo(-8, -40); ctx.lineTo(-16, -4); ctx.lineTo(-30, -10); ctx.closePath();
    ctx.fillStyle = accent; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(34, -52); ctx.lineTo(8, -40); ctx.lineTo(16, -4); ctx.lineTo(30, -10); ctx.closePath();
    ctx.fill(); ctx.stroke();
    cloak(12, 16, 44, body); head(11, '#f2c99a', -52);
    ctx.fillStyle = PARCH; ctx.fillRect(10, -38, 26, 14); ctx.strokeRect(10, -38, 26, 14);
    lantern(ctx, -20, -58);
  } else if (glyph === 'veil') { // Grave Singer: tall veil + candle staff
    cloak(12, 21, 58, body); head(10, '#f2c99a', -62);
    ctx.beginPath(); ctx.moveTo(-12, -70); ctx.quadraticCurveTo(0, -88, 12, -70); ctx.lineTo(16, -30); ctx.lineTo(-16, -30); ctx.closePath();
    ctx.fillStyle = 'rgba(36,26,18,.28)'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(24, -72); ctx.stroke();
    lantern(ctx, 24, -80, 0.9);
    } else if (glyph === 'courtbow') { // Court Archer: bone robe, small crown, bow + quiver
    ctx.beginPath(); ctx.moveTo(-16, -46); ctx.lineTo(-30, -66); ctx.lineWidth = 7; ctx.strokeStyle = dark; ctx.stroke();
    ctx.lineWidth = 3; ctx.strokeStyle = INK;
    for (const ox of [-34, -27]) {
      ctx.beginPath(); ctx.moveTo(ox, -78); ctx.lineTo(ox + 7, -68); ctx.lineTo(ox - 3, -64); ctx.closePath();
      ctx.fillStyle = accent; ctx.fill(); ctx.stroke();
    }
    cloak(12, 19, 52, body); head(10, '#ede4d3', -60);
    ctx.beginPath();
    ctx.moveTo(-11, -68); ctx.lineTo(-11, -80); ctx.lineTo(-5, -72); ctx.lineTo(0, -84);
    ctx.lineTo(5, -72); ctx.lineTo(11, -80); ctx.lineTo(11, -68); ctx.closePath();
    ctx.fillStyle = dark; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(22, -42, 36, -1.3, 1.3); ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 5; ctx.stroke();
    const bx1 = 22 + 36 * Math.cos(-1.3), by1 = -42 + 36 * Math.sin(-1.3);
    const bx2 = 22 + 36 * Math.cos(1.3), by2 = -42 + 36 * Math.sin(1.3);
    ctx.beginPath(); ctx.moveTo(bx1, by1); ctx.lineTo(14, -42); ctx.lineTo(bx2, by2);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, -42); ctx.lineTo(46, -42); ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(46, -42); ctx.lineTo(38, -47); ctx.lineTo(38, -37); ctx.closePath();
    ctx.fillStyle = '#c9ced6'; ctx.fill(); ctx.stroke();
  } else if (glyph === 'crown' || glyph === 'king') { // Hollow Court / King: crown spikes, bone robe
    cloak(13, 20, glyph === 'king' ? 62 : 54, body);
    head(11, '#ede4d3', glyph === 'king' ? -72 : -62);
    ctx.beginPath();
    const cy = glyph === 'king' ? -84 : -74, spread = glyph === 'king' ? 24 : 15;
    ctx.moveTo(-spread, cy + 10);
    ctx.lineTo(-spread, cy - 8); ctx.lineTo(-spread / 2, cy + 2); ctx.lineTo(0, cy - 14);
    ctx.lineTo(spread / 2, cy + 2); ctx.lineTo(spread, cy - 8); ctx.lineTo(spread, cy + 10);
    ctx.closePath();
    ctx.fillStyle = dark; ctx.fill(); ctx.stroke();
    if (glyph === 'king') { // hollow chest: the one black void on a lit board
      ctx.beginPath(); ctx.arc(0, -40, 13, 0, 7); ctx.fillStyle = '#0d0906'; ctx.fill();
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.save(); ctx.rotate(0.65); ctx.fillStyle = '#4a4a52'; ctx.fillRect(20, -70, 9, 74); ctx.strokeRect(20, -70, 9, 74); ctx.restore();
    } else {
      ctx.beginPath(); ctx.moveTo(20, -64); ctx.lineTo(20, -6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(20, -74); ctx.lineTo(14, -60); ctx.lineTo(26, -60); ctx.closePath();
      ctx.fillStyle = '#c9ced6'; ctx.fill(); ctx.stroke();
    }
  } else if (glyph === 'wolf') { // Ash Wolves: quadruped profile — snout, ears, tail, cream outline
    ctx.save(); ctx.scale(0.88, 1);
    ctx.lineCap = 'round';
    // Tail sweeping up behind.
    ctx.beginPath(); ctx.moveTo(-26, -40); ctx.quadraticCurveTo(-46, -48, -44, -66);
    ctx.strokeStyle = dark; ctx.lineWidth = 10; ctx.stroke();
    ctx.beginPath(); ctx.arc(-44, -67, 6, 0, 7); ctx.fillStyle = '#f2e3c2'; ctx.fill(); ctx.stroke();
    // Legs with paws.
    ctx.strokeStyle = dark; ctx.lineWidth = 8;
    for (const [lx, lean] of [[-20, -3], [-9, 2], [15, -2], [25, 3]]) {
      ctx.beginPath(); ctx.moveTo(lx, -22); ctx.lineTo(lx + lean, -1); ctx.stroke();
    }
    ctx.lineWidth = 3; ctx.strokeStyle = INK;
    // Body: cream halo first so the silhouette reads on any tile.
    ctx.beginPath(); ctx.ellipse(0, -36, 31, 18, -0.06, 0, 7);
    ctx.strokeStyle = '#f2e3c2'; ctx.lineWidth = 8; ctx.stroke();
    ctx.fillStyle = '#7d6f61'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
    // Back fur spikes.
    ctx.beginPath();
    for (const fx of [-22, -10, 2, 14]) { ctx.moveTo(fx, -50); ctx.lineTo(fx + 5, -62); ctx.lineTo(fx + 10, -50); }
    ctx.fillStyle = dark; ctx.fill(); ctx.stroke();
    // Cream chest.
    ctx.beginPath(); ctx.ellipse(20, -30, 11, 13, 0.3, 0, 7); ctx.fillStyle = '#e8dcc0'; ctx.fill(); ctx.stroke();
    // Head with ears + long snout.
    ctx.beginPath(); ctx.arc(30, -50, 15, 0, 7);
    ctx.strokeStyle = '#f2e3c2'; ctx.lineWidth = 7; ctx.stroke();
    ctx.fillStyle = '#7d6f61'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
    for (const [ex, tip] of [[19, -78], [32, -80]]) {
      ctx.beginPath(); ctx.moveTo(ex - 6, -60); ctx.lineTo(ex + 2, tip); ctx.lineTo(ex + 9, -59); ctx.closePath();
      ctx.fillStyle = dark; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ex - 1, -62); ctx.lineTo(ex + 2, tip + 8); ctx.lineTo(ex + 5, -61); ctx.closePath();
      ctx.fillStyle = '#c98a6b'; ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(38, -57); ctx.lineTo(60, -46); ctx.lineTo(57, -38); ctx.lineTo(38, -38); ctx.closePath();
    ctx.fillStyle = '#96876f'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(58, -45, 4, 0, 7); ctx.fillStyle = INK; ctx.fill();
    ctx.fillStyle = PARCH;
    for (const tx of [44, 51]) { ctx.beginPath(); ctx.moveTo(tx, -38); ctx.lineTo(tx + 3, -31); ctx.lineTo(tx + 6, -38); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(33, -52, 3.2, 0, 7); ctx.fillStyle = GOLD; ctx.fill(); ctx.stroke();
    ctx.restore();
  } else { // hood — Drowned Choir: floating veil, no feet
    ctx.beginPath(); ctx.moveTo(0, -78); ctx.quadraticCurveTo(24, -60, 18, -18);
    ctx.lineTo(8, -8); ctx.lineTo(0, -18); ctx.lineTo(-8, -8); ctx.lineTo(-18, -18);
    ctx.quadraticCurveTo(-24, -60, 0, -78); ctx.closePath();
    ctx.fillStyle = body; ctx.fill(); ctx.stroke();
    head(10, '#d8e6e2', -60);
    ctx.beginPath(); ctx.arc(0, -38, 8, 0, 7); ctx.fillStyle = dark; ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
function lantern(ctx, x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath(); ctx.arc(0, 0, 13, 0, 7); ctx.fillStyle = 'rgba(255,182,39,.35)'; ctx.fill();
  ctx.fillStyle = '#3b2a1a'; ctx.fillRect(-6, -9, 12, 18); ctx.strokeRect(-6, -9, 12, 18);
  ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, 7); ctx.fillStyle = GOLD; ctx.fill();
  ctx.restore();
}
const FACTION_ART = {
  court: { body: '#ede4d3', dark: '#6b5b7a', accent: '#6b5b7a' },
  wolves: { body: '#6e6259', dark: '#4a4a52', accent: '#4a4a52' },
  choir: { body: '#6b5b7a', dark: '#3d3350', accent: '#48cae4' },
};
export function unitArt(u) {
  if (u.boss) return { body: '#ede4d3', dark: '#241a12', accent: GOLD };
  if (u.side === 'enemy') return FACTION_ART[u.faction] || FACTION_ART.court;
  return { body: '#2f5d6b', dark: u.dark, accent: u.color };
}
export function unitScale(u) {
  if (u.boss) return 1.85;
  if (u.kind === 'Pack Alpha' || u.kind === 'Pale Knight') return 1.42;
  return 1.28;
}
// Enemy kind decides the silhouette: Court Archers carry a bow, not a spear.
export function effectiveGlyph(u) {
  if (u.kind === 'Court Archer') return 'courtbow';
  return u.glyph;
}
const SHORT_PLAQUE = {
  'Court Archer': 'Archer', 'Hollow Spear': 'Spear', 'Pale Knight': 'Knight',
  'Ember Hound': 'Hound', 'Ash Wolf': 'Wolf', 'Pack Alpha': 'Alpha',
  'Choir Acolyte': 'Acolyte', 'Bell Drowned': 'Drowned', 'Cantor': 'Cantor',
  'Hollow King': 'KING',
};
function plaqueLabel(u) {
  const name = u.side === 'hero' ? u.name : (SHORT_PLAQUE[u.name] || u.name);
  return name + ' ' + Math.max(0, u.hp) + '/' + u.maxHp;
}
// Plaque collision staggering: every name+HP plaque claims a rect; crowded
// plaques shift sideways/down with a leader line back to their unit's feet.
function layoutPlaques(ctx, units) {
  ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
  const placed = [];
  const out = new Map();
  const offsets = [];
  for (const dy of [0, 40, 80, 120]) for (const dx of [0, -64, 64, -128, 128, -192, 192])
    offsets.push([dx, dy]);
  offsets.sort((a, b) => (Math.abs(a[0]) + a[1] * 1.6) - (Math.abs(b[0]) + b[1] * 1.6));
  // Front units claim their natural spot first; back units stagger around them.
  const order = units.slice().sort((a, b) => (b.px + b.py) - (a.px + a.py));
  for (const u of order) {
    const { x: cx, y: cy } = unitScreenPos(u);
    const label = plaqueLabel(u);
    const w = ctx.measureText(label).width + 16;
    let spot = null;
    for (const [dx, dy] of offsets) {
      const px = Math.max(w / 2 + 4, Math.min(960 - w / 2, cx + dx));
      const py = cy + 15 + dy;
      if (py + 37 > 590) continue;
      const rect = { x: px - w / 2, y: py, w, h: 37 };
      const hit = placed.some((q) =>
        rect.x < q.x + q.w + 4 && rect.x + rect.w + 4 > q.x &&
        rect.y < q.y + q.h + 3 && rect.y + rect.h + 3 > q.y);
      if (!hit) { spot = { cx: px, y: py, w, label, moved: Math.abs(px - cx) > 6 || dy > 0 }; break; }
    }
    if (!spot) { // last resort: natural spot (dense melee), still readable on top
      const px = Math.max(w / 2 + 4, Math.min(960 - w / 2, cx));
      spot = { cx: px, y: Math.min(cy + 15, 553), w, label, moved: false };
    }
    placed.push({ x: spot.cx - w / 2, y: spot.y, w, h: 37 });
    out.set(u.id, spot);
  }
  return out;
}
function drawUnitBody(ctx, u) {
  const { x: cx, y: cy } = unitScreenPos(u);
  const scale = unitScale(u);
  // Shadow + selection ring at feet.
  ctx.beginPath(); ctx.ellipse(cx, cy + 4, 30 * scale, 11 * scale, 0, 0, 7);
  ctx.fillStyle = 'rgba(36,26,18,.3)'; ctx.fill();
  if (G.selectedId === u.id) {
    ctx.beginPath(); ctx.ellipse(cx, cy + 4, 42, 15, 0, 0, 7);
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, cy + 4, 35, 12, 0, 0, 7);
    ctx.strokeStyle = PARCH; ctx.lineWidth = 2.4; ctx.stroke();
  }
  if (u.acted && u.side === 'hero') ctx.globalAlpha = 0.55;
  const bob = Math.sin(G.time * 2.4 + u.id * 1.7) * 2;
  const art = unitArt(u);
  drawFigure(ctx, cx, cy + 2 + bob * 0.4, scale, effectiveGlyph(u), art.body, art.dark, art.accent);
  if (u.flash > 0) {
    ctx.globalAlpha = Math.min(0.7, u.flash * 2);
    ctx.beginPath(); ctx.ellipse(cx, cy - 36 * scale, 24 * scale, 38 * scale, 0, 0, 7);
    ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.globalAlpha = 1;
  }
  ctx.globalAlpha = 1;
  if (u.stun > 0) text(ctx, 'STUNNED', cx, cy - 104 * scale, 16, '#144a63', 'center');
  if (u.acted && u.side === 'hero') text(ctx, 'DONE', cx, cy - 104, 15, '#5a4632', 'center');
}
function drawPlaque(ctx, u, spot) {
  const { x: cx, y: cy } = unitScreenPos(u);
  if (spot.moved) { // leader line from staggered plaque back to the unit
    ctx.beginPath(); ctx.moveTo(spot.cx, spot.y + 2); ctx.lineTo(cx, cy + 10);
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy + 10, 3, 0, 7); ctx.fillStyle = INK; ctx.fill();
  }
  roundRect(ctx, spot.cx - spot.w / 2, spot.y, spot.w, 24, 7);
  ctx.fillStyle = u.side === 'hero' ? '#2f5d6b' : PANEL; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, spot.label, spot.cx, spot.y + 13, 15, PARCH, 'center');
  // HP bar with shield segment.
  const bw = Math.max(56, spot.w - 8), bx = spot.cx - bw / 2, by = spot.y + 27;
  ctx.fillStyle = INK; ctx.fillRect(bx - 1, by - 1, bw + 2, 9);
  ctx.fillStyle = u.side === 'hero' ? '#7fb069' : '#c9b458';
  ctx.fillRect(bx, by, bw * Math.max(0, u.hp) / u.maxHp, 7);
  if (u.shield > 0) { ctx.fillStyle = '#4cc9f0'; ctx.fillRect(bx, by, Math.min(bw, bw * u.shield / u.maxHp), 7); }
}
function drawGuardBadge(ctx, u) {
  if (!isLinked(u)) return;
  const { x: cx, y: cy } = unitScreenPos(u);
  const scale = unitScale(u);
  ctx.save(); ctx.translate(cx + 36 * scale, cy - 68 * scale);
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(9, -7); ctx.lineTo(9, 3); ctx.quadraticCurveTo(9, 10, 0, 14);
  ctx.quadraticCurveTo(-9, 10, -9, 3); ctx.lineTo(-9, -7); ctx.closePath();
  ctx.fillStyle = GOLD; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.restore();
}
// Selected hero's GUARD pill sits beside their name plaque (right, else left,
// else below) — clear of other plaques, reserved against intent pills.
function guardPillRect(u, plaques) {
  const spot = plaques.get(u.id);
  if (!spot) return null;
  const w = 104, h = 24;
  const candidates = [
    { x: spot.cx + spot.w / 2 + 6, y: spot.y },
    { x: spot.cx - spot.w / 2 - 6 - w, y: spot.y },
    { x: spot.cx - w / 2, y: spot.y + 42 },
    { x: spot.cx - w / 2, y: spot.y - 30 },
  ];
  for (const c of candidates) {
    if (c.x < 4 || c.x + w > 958 || c.y < 70 || c.y + h > 590) continue;
    const rect = { ...c, w, h };
    const hit = [...plaques.entries()].some(([id, pl]) => id !== u.id &&
      rect.x < pl.cx + pl.w / 2 + 4 && rect.x + w + 4 > pl.cx - pl.w / 2 &&
      rect.y < pl.y + 37 + 3 && rect.y + h + 3 > pl.y);
    if (!hit) return rect;
  }
  return { x: Math.max(4, Math.min(958 - w, spot.cx + spot.w / 2 + 6)), y: spot.y, w, h };
}
function drawGuardLabel(ctx, plaques) {
  const u = selected();
  if (!u || u.dead || !isLinked(u)) return;
  const r = guardPillRect(u, plaques);
  if (!r) return;
  roundRect(ctx, r.x, r.y, r.w, r.h, 12);
  ctx.fillStyle = GOLD; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
  text(ctx, 'GUARD +30%', r.x + r.w / 2, r.y + r.h / 2 + 1, 15, INK, 'center');
}
function drawFx(ctx) {
  for (const p of G.particles) {
    const s = proj(p.x, p.y);
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.beginPath(); ctx.arc(s.x + p.vx * p.t, s.y - 30 + p.vy * p.t + 90 * p.t * p.t, 4, 0, 7);
    ctx.fillStyle = p.color; ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of G.floats) {
    const s = proj(f.x, f.y);
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.5);
    const size = f.big ? 30 : 20;
    ctx.font = '800 ' + size + 'px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = PARCH;
    const yy = s.y - 96 - f.t * 42;
    ctx.strokeText(f.text, s.x, yy);
    ctx.fillStyle = f.color; ctx.fillText(f.text, s.x, yy);
  }
  ctx.globalAlpha = 1;
}
export { heroesAlive };
