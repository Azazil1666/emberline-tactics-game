// state.js — campaign + battle state, unit factory, movement ranges, turn flow helpers.
import { CLASSES, FACTIONS, BOSS, classById } from './classes.js';
import { buildMap, BATTLES, TERRAIN, GRID_W, GRID_H, tileAt } from './maps.js';
import { makeRng, manhattan, key } from './random.js';

export const COUNT_STRIP = '12 BATTLES · 8 CLASSES · 24 SKILLS · 3 FACTIONS · PERMADEATH';
let nextId = 1;

export const G = {
  screen: 'roster', // roster | battle | boon | victory | defeat
  seed: 7, rng: makeRng(7),
  battleIndex: 0, turn: 1, phase: 'player', // player | enemy | anim
  party: ['lantern', 'warden', 'archer', 'weaver', 'knight'], // 5 fielded of 8 classes
  heroes: {}, // classId -> persistent hero record (permadeath lives here)
  fallen: [], gold: 60, ember: 4, emberBonus: 0, atkBonus: 0, moveBonus: 0, hpBonus: 0,
  map: null, units: [], threads: [], selectedId: null, hover: null, cursor: { x: 2, y: 3 },
  preview: null, skillArm: -1, log: [], floats: [], particles: [], buttons: [],
  boons: [], help: false, banner: '', bannerT: 0, shake: 0, time: 0, busy: false,
  objective: '', lastMissReason: '',
};

export function log(msg) { G.log.unshift(msg); G.log = G.log.slice(0, 5); }
export function floatText(x, y, text, color = '#241a12', big = false) {
  G.floats.push({ x, y, text, color, big, t: 0 });
}
export function burst(x, y, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = G.rng.range(0, Math.PI * 2), v = G.rng.range(20, 90);
    G.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, t: 0, life: G.rng.range(0.4, 0.9), color });
  }
}

export function newCampaign(seed = 7) {
  G.seed = seed; G.rng = makeRng(seed);
  G.battleIndex = 0; G.fallen = []; G.gold = 60; G.emberBonus = 0;
  G.atkBonus = 0; G.moveBonus = 0; G.hpBonus = 0; G.heroes = {};
  G.party = ['lantern', 'warden', 'archer', 'weaver', 'knight'];
  for (const c of CLASSES) G.heroes[c.id] = { classId: c.id, hp: c.hp, alive: true };
  G.screen = 'roster'; G.log = []; G.banner = '';
}

function makeUnit(base, side, x, y, extra = {}) {
  return {
    id: nextId++, side, x, y, px: x, py: y, // px/py = animated position in grid space
    name: extra.name || base.kind || base.hero, kind: base.kind || base.name,
    classId: base.id || null, faction: extra.faction || null, glyph: extra.glyph || base.glyph,
    color: base.color, dark: base.dark, boss: !!extra.boss,
    maxHp: base.hp, hp: base.hp, atk: base.atk, def: base.def, move: base.move,
    range: base.range.slice(), speed: base.speed,
    acted: false, moved: false, shield: 0, stun: 0, mark: 0, taunt: false,
    cooldowns: [0, 0, 0], intent: null, flash: 0, lunge: 0, dead: false,
  };
}

export function startBattle(index) {
  G.battleIndex = index; G.turn = 1; G.phase = 'player'; G.preview = null;
  G.skillArm = -1; G.threads = []; G.floats = []; G.particles = []; G.busy = false;
  G.ember = 4 + G.emberBonus;
  G.map = buildMap(index, G.seed);
  const spec = BATTLES[index];
  G.units = [];
  const fielded = G.party.filter((id) => G.heroes[id].alive);
  fielded.forEach((id, i) => {
    const c = classById(id), rec = G.heroes[id], s = G.map.heroSpawns[i];
    const u = makeUnit(c, 'hero', s.x, s.y, { name: c.hero });
    u.maxHp = c.hp + G.hpBonus; u.hp = Math.min(rec.hp, u.maxHp);
    u.atk = c.atk + G.atkBonus; u.move = c.move + G.moveBonus;
    G.units.push(u);
  });
  const fac = FACTIONS[spec.faction];
  G.map.enemySpawns.forEach((s, i) => {
    if (spec.boss && i === 0) {
      const boss = makeUnit(BOSS, 'enemy', s.x, s.y, { name: 'Hollow King', faction: spec.faction, boss: true });
      G.units.push(boss); return;
    }
    const kind = fac.kinds[Math.min(spec.tier, i % fac.kinds.length === 2 ? 2 : (G.rng.chance(0.35) ? 1 : 0))];
    const u = makeUnit(kind, 'enemy', s.x, s.y, { name: kind.kind, faction: spec.faction, glyph: fac.glyph });
    const scale = 1 + index * 0.07;
    u.maxHp = Math.round(kind.hp * scale); u.hp = u.maxHp;
    u.atk = kind.atk + Math.floor(index / 3);
    G.units.push(u);
  });
  // Opening threads: link each hero to the nearest ally within reach.
  const heroes = G.units.filter((u) => u.side === 'hero');
  for (let i = 0; i < heroes.length; i++) for (let j = i + 1; j < heroes.length; j++) {
    if (manhattan(heroes[i], heroes[j]) <= 3 && G.threads.length < 5) {
      G.threads.push({ a: heroes[i].id, b: heroes[j].id });
    }
  }
  G.selectedId = heroes[0]?.id ?? null;
  G.objective = spec.boss ? 'Defeat the Hollow King' : 'Defeat the ' + fac.name;
  G.screen = 'battle';
  G.banner = 'BATTLE ' + (index + 1) + ' — ' + spec.name; G.bannerT = 2.2;
  log('Battle ' + (index + 1) + ': ' + spec.name + '. ' + G.objective + '.');
}

export const unitById = (id) => G.units.find((u) => u.id === id);
export const heroesAlive = () => G.units.filter((u) => u.side === 'hero' && !u.dead);
export const enemiesAlive = () => G.units.filter((u) => u.side === 'enemy' && !u.dead);
export const unitAt = (x, y) => G.units.find((u) => !u.dead && u.x === x && u.y === y);
export const selected = () => unitById(G.selectedId);
export const kingIn = () => (G.battleIndex >= 11 ? 0 : 12 - G.battleIndex);

// BFS movement range with terrain costs; occupied tiles block, walls block.
export function moveRange(unit) {
  const dist = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const queue = [{ x: unit.x, y: unit.y, d: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.d - b.d);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      const t = tileAt(G.map, nx, ny); if (!t) continue;
      const terr = TERRAIN[t]; if (terr.block) continue;
      const occ = unitAt(nx, ny);
      if (occ && occ.id !== unit.id) continue;
      const nd = cur.d + terr.cost;
      if (nd > unit.move) continue;
      const k = key(nx, ny);
      if (dist.has(k) && dist.get(k) <= nd) continue;
      dist.set(k, nd); prev.set(k, key(cur.x, cur.y));
      queue.push({ x: nx, y: ny, d: nd });
    }
  }
  return { dist, prev };
}
export function pathTo(unit, tx, ty) {
  const { dist, prev } = moveRange(unit);
  if (!dist.has(key(tx, ty))) return null;
  const path = []; let k = key(tx, ty);
  while (k) { const [x, y] = k.split(',').map(Number); path.unshift({ x, y }); k = prev.get(k); }
  return path;
}
// Attack-range tiles for a unit standing at (x,y), honouring high-ground +1 range.
export function attackTiles(unit, x = unit.x, y = unit.y) {
  const bonus = tileAt(G.map, x, y) === 'high' ? 1 : 0;
  const [lo, hi] = [unit.range[0], unit.range[1] + bonus];
  const out = [];
  for (let gy = 0; gy < GRID_H; gy++) for (let gx = 0; gx < GRID_W; gx++) {
    const d = Math.abs(gx - x) + Math.abs(gy - y);
    if (d >= lo && d <= hi) out.push({ x: gx, y: gy });
  }
  return out;
}
export function inRange(unit, target, rangeOverride = null) {
  const bonus = tileAt(G.map, unit.x, unit.y) === 'high' ? 1 : 0;
  const d = manhattan(unit, target);
  if (rangeOverride != null) return d <= rangeOverride + bonus && d >= 1;
  return d >= unit.range[0] && d <= unit.range[1] + bonus;
}
export function syncHeroRecords() {
  for (const u of G.units) if (u.side === 'hero') {
    G.heroes[u.classId].hp = Math.max(0, u.hp);
    if (u.dead) G.heroes[u.classId].alive = false;
  }
}
