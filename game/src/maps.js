// maps.js — 12 campaign battles, terrain rules, and seeded map generation.
import { makeRng, key } from './random.js';

export const GRID_W = 10, GRID_H = 8;
export const TERRAIN = {
  plain:  { name: 'Plain',       cost: 1, color: '#4a5d3a', edge: '#2e3d24', note: 'Open ground' },
  forest: { name: 'Forest',      cost: 2, color: '#274d2d', edge: '#16301b', note: 'Cover: attackers -25% hit', cover: 25 },
  high:   { name: 'High Ground', cost: 2, color: '#8a6d3b', edge: '#5c471f', note: '+3 dmg, +1 range from here', high: true },
  river:  { name: 'River',       cost: 3, color: '#1d5f7a', edge: '#123d4f', note: 'Slow: costs 3 move', cover: 10 },
  vent:   { name: 'Ember Vent',  cost: 1, color: '#7a2e12', edge: '#4a1a08', note: 'Hazard: 4 dmg at turn end', hazard: 4 },
  shrine: { name: 'Shrine',      cost: 1, color: '#6d5a8a', edge: '#44355e', note: 'Heal 6 at turn end', heal: 6 },
  wall:   { name: 'Ruined Wall', cost: 99, color: '#5a5148', edge: '#38312a', note: 'Blocks movement', block: true },
};

export const BATTLES = [
  { name: 'Ember Ford',        faction: 'wolves', foes: 4, tier: 0, theme: 'river' },
  { name: 'The Toll Road',     faction: 'court',  foes: 5, tier: 0, theme: 'walls' },
  { name: 'Drowned Chapel',    faction: 'choir',  foes: 5, tier: 0, theme: 'shrine' },
  { name: 'Ashwood Ambush',    faction: 'wolves', foes: 6, tier: 1, theme: 'forest' },
  { name: 'Lantern Stair',     faction: 'court',  foes: 6, tier: 1, theme: 'high' },
  { name: 'The Sunken Choir',  faction: 'choir',  foes: 6, tier: 1, theme: 'river' },
  { name: 'Threadbare Bridge', faction: 'court',  foes: 7, tier: 1, theme: 'walls' },
  { name: 'Vent Fields',       faction: 'wolves', foes: 7, tier: 2, theme: 'vents' },
  { name: 'Grave Orchard',     faction: 'choir',  foes: 7, tier: 2, theme: 'forest' },
  { name: 'The Pale Gate',     faction: 'court',  foes: 8, tier: 2, theme: 'high' },
  { name: 'King\u2019s Approach', faction: 'wolves', foes: 8, tier: 2, theme: 'vents' },
  { name: 'Throne of Ash',     faction: 'court',  foes: 6, tier: 2, theme: 'throne', boss: true },
];

// Build one battle map: terrain grid plus hero/enemy spawn tiles, deterministic per seed.
export function buildMap(battleIndex, seed) {
  const rng = makeRng(seed * 7919 + battleIndex * 104729 + 13);
  const spec = BATTLES[battleIndex];
  const tiles = [];
  for (let y = 0; y < GRID_H; y++) { tiles.push([]); for (let x = 0; x < GRID_W; x++) tiles[y].push('plain'); }
  const put = (x, y, t) => { if (x >= 0 && y >= 0 && x < GRID_W && y < GRID_H) tiles[y][x] = t; };
  const scatter = (t, n, x0, x1) => {
    for (let i = 0; i < n; i++) put(rng.int(x0, x1), rng.int(0, GRID_H - 1), t);
  };
  // Themed feature first so every map plays differently.
  if (spec.theme === 'river') { const rx = rng.int(4, 5); for (let y = 0; y < GRID_H; y++) if (y !== 3 && y !== 4) put(rx, y, 'river'); }
  if (spec.theme === 'forest') scatter('forest', 14, 2, 8);
  if (spec.theme === 'walls') { for (let y = 1; y < 7; y++) if (y !== 3) put(5, y, 'wall'); put(3, 1, 'wall'); put(7, 6, 'wall'); }
  if (spec.theme === 'high') { scatter('high', 8, 3, 8); for (let y = 2; y < 6; y++) put(6, y, 'high'); }
  if (spec.theme === 'vents') scatter('vent', 9, 2, 8);
  if (spec.theme === 'shrine') { put(5, 3, 'shrine'); put(5, 4, 'shrine'); scatter('river', 6, 3, 7); }
  if (spec.theme === 'throne') {
    for (let y = 1; y < 7; y++) { put(8, y, 'high'); }
    put(9, 3, 'shrine'); put(9, 4, 'shrine'); scatter('vent', 5, 3, 7); scatter('forest', 4, 2, 6);
  }
  scatter('forest', 5, 2, 8);
  scatter('high', 3, 2, 8);
  if (battleIndex > 2) scatter('vent', 2, 3, 7);
  put(4, rng.int(1, 6), 'shrine');
  // Spawn columns stay clear so nobody starts trapped or burning.
  for (let y = 0; y < GRID_H; y++) { tiles[y][0] = 'plain'; tiles[y][1] = tiles[y][1] === 'wall' ? 'plain' : tiles[y][1]; tiles[y][GRID_W - 1] = tiles[y][GRID_W - 1] === 'wall' ? 'plain' : tiles[y][GRID_W - 1]; }
  const heroSpawns = [{ x: 0, y: 2 }, { x: 0, y: 4 }, { x: 1, y: 3 }, { x: 0, y: 6 }, { x: 1, y: 5 }];
  const foeSpots = [];
  for (let x = GRID_W - 1; x >= GRID_W - 3; x--) for (let y = 0; y < GRID_H; y++) {
    if (tiles[y][x] !== 'wall' && tiles[y][x] !== 'vent') foeSpots.push({ x, y });
  }
  const enemySpawns = rng.shuffle(foeSpots).slice(0, spec.foes);
  if (spec.boss) enemySpawns[0] = { x: 8, y: 3 };
  return { tiles, heroSpawns, enemySpawns, spec };
}
export const tileAt = (map, x, y) => (map && x >= 0 && y >= 0 && x < GRID_W && y < GRID_H) ? map.tiles[y][x] : null;
export { key };
