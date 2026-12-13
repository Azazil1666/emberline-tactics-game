// ai.js — enemy INTENT (shown before they act) and the animated enemy phase.
import { G, heroesAlive, enemiesAlive, moveRange, unitAt, log, floatText, inRange } from './state.js';
import { previewAttack, resolveAttack, terrainTick, checkBattleEnd } from './combat.js';
import { cutThreads, isLinked } from './thread.js';
import { manhattan } from './random.js';
import { sfx } from './audio.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Pick a target: taunt first; otherwise nearest reachable hero with a frailty
// lean (ranged foes lean harder), and a heavy penalty for heroes already
// claimed by another enemy's intent — the pack spreads instead of piling
// every red arrow onto the single frailest hero.
export function chooseTarget(enemy, claimed = {}) {
  const heroes = heroesAlive(); if (!heroes.length) return null;
  const taunter = heroes.find((h) => h.taunt);
  if (taunter) return taunter;
  const reachable = heroes.filter((h) => {
    const { dist } = moveRange(enemy);
    for (const k of dist.keys()) {
      const [x, y] = k.split(',').map(Number);
      const d = Math.abs(x - h.x) + Math.abs(y - h.y);
      if (d >= enemy.range[0] && d <= enemy.range[1] + 1) return true;
    }
    return false;
  });
  const pool = reachable.length ? reachable : heroes;
  const ranged = enemy.range[1] >= 2;
  const score = (h) =>
    manhattan(enemy, h) * (ranged ? 5 : 9)
    + (h.hp + h.shield) * (ranged ? 0.6 : 0.3)
    + (claimed[h.id] || 0) * 30
    + ((enemy.id * 31 + h.id * 17) % 7);
  return pool.slice().sort((a, b) => score(a) - score(b))[0];
}
// Intent is recomputed whenever the board changes, so red arrows never lie.
export function refreshIntents() {
  const claimed = {};
  for (const e of enemiesAlive()) {
    if (e.stun > 0) { e.intent = { text: 'stunned — skips turn', targetId: null, dmg: 0 }; continue; }
    const target = chooseTarget(e, claimed);
    if (!target) { e.intent = null; continue; }
    claimed[target.id] = (claimed[target.id] || 0) + 1;
    const willCut = isLinked(target) && manhattan(e, target) <= 2 && (e.id + G.turn) % 4 === 0;
    const pv = previewAttack(e, target);
    e.intent = {
      targetId: target.id, dmg: pv.guardTaken, hit: pv.hit, cut: willCut,
      text: willCut ? 'CUT ' + target.name + '\u2019s thread!'
        : 'strike ' + target.name + ' ~' + pv.guardTaken + ' (' + pv.hit + '%)',
    };
  }
}
function bestStepToward(enemy, target) {
  const { dist } = moveRange(enemy);
  let best = { x: enemy.x, y: enemy.y }, bestScore = Infinity;
  for (const k of dist.keys()) {
    const [x, y] = k.split(',').map(Number);
    const d = Math.abs(x - target.x) + Math.abs(y - target.y);
    const canHit = d >= enemy.range[0] && d <= enemy.range[1] + 1;
    const score = (canHit ? 0 : 100) + d * 4 + dist.get(k) * 0.1 + (unitAt(x, y) && unitAt(x, y).id !== enemy.id ? 999 : 0);
    if (score < bestScore) { bestScore = score; best = { x, y }; }
  }
  return best;
}
export async function runEnemyPhase(onDone) {
  G.phase = 'enemy'; G.preview = null; G.skillArm = -1;
  G.banner = 'ENEMY TURN'; G.bannerT = 1.1;
  await wait(650);
  const claimed = {};
  for (const enemy of enemiesAlive().slice().sort((a, b) => b.speed - a.speed)) {
    if (G.screen !== 'battle') break;
    if (enemy.dead) continue;
    if (enemy.stun > 0) {
      enemy.stun = 0; floatText(enemy.x, enemy.y, 'STUNNED — SKIPS', '#144a63', true);
      log(enemy.name + ' is stunned and skips its turn.');
      await wait(550); continue;
    }
    const target = chooseTarget(enemy, claimed); if (!target) break;
    claimed[target.id] = (claimed[target.id] || 0) + 1;
    // Boss phases: the Hollow King enrages and summons the court as he weakens.
    if (enemy.boss) bossPhase(enemy);
    const step = bestStepToward(enemy, target);
    enemy.x = step.x; enemy.y = step.y; sfx.move();
    await wait(520);
    if (enemy.dead || target.dead) continue;
    const wantsCut = isLinked(target) && manhattan(enemy, target) <= 2 && G.rng.chance(0.3);
    if (wantsCut) {
      cutThreads(target, true);
      await wait(600);
    } else if (inRange(enemy, target)) {
      resolveAttack(enemy, target, enemy.boss && enemy.hp < enemy.maxHp * 0.35 ? 1.3 : 1);
      await wait(700);
    } else {
      log(enemy.name + ' advances on ' + target.name + '.');
      await wait(300);
    }
    terrainTick(enemy);
    checkBattleEnd();
    if (G.screen !== 'battle') break;
  }
  if (G.screen === 'battle') {
    G.turn += 1; G.phase = 'player';
    for (const u of G.units) {
      u.acted = false; u.moved = false; u.taunt = false; u.mark = 0;
      u.cooldowns = u.cooldowns.map((c) => Math.max(0, c - 1));
      const cls = u.classId;
      if (cls) { /* move bonus from skills resets via base below */ }
    }
    for (const h of heroesAlive()) h.move = Math.max(h.move, 0); // skills re-add next turn
    resetHeroMove();
    G.ember = Math.min(12, G.ember + 2);
    const first = heroesAlive()[0];
    if (first) G.selectedId = first.id;
    G.banner = 'YOUR TURN — TURN ' + G.turn; G.bannerT = 1.1;
    log('Turn ' + G.turn + '. +2 EMBER. Enemy intents refreshed.');
    refreshIntents();
  }
  onDone && onDone();
}
function resetHeroMove() {
  // Restore base move (skill bonuses last one turn only).
  const base = { lantern: 4, warden: 3, archer: 4, weaver: 4, knight: 4, bell: 4, carto: 6, singer: 4 };
  for (const h of heroesAlive()) h.move = (base[h.classId] || 4) + G.moveBonus;
}
let bossPhaseSeen = 0;
function bossPhase(king) {
  const frac = king.hp / king.maxHp;
  const phase = frac < 0.35 ? 3 : frac < 0.65 ? 2 : 1;
  if (phase > bossPhaseSeen) {
    bossPhaseSeen = phase;
    if (phase === 2) { G.banner = 'THE KING CALLS HIS COURT'; G.bannerT = 2; log('The Hollow King summons reinforcements!'); summonCourt(king); }
    if (phase === 3) { G.banner = 'THE KING ENRAGES — +30% DMG'; G.bannerT = 2; king.atk += 3; sfx.bell(); }
  }
}
function summonCourt(king) {
  // Two court spears rise beside the throne (same factory shape as state.makeUnit).
  const spots = [{ x: king.x - 1, y: king.y - 2 }, { x: king.x - 1, y: king.y + 2 }];
  for (const s of spots) {
    if (s.x < 0 || s.y < 0 || s.y > 7 || unitAt(s.x, s.y)) continue;
    G.units.push({
      id: 9000 + G.units.length + Math.floor(G.rng.next() * 999), side: 'enemy', x: s.x, y: s.y, px: s.x, py: s.y,
      name: 'Hollow Spear', kind: 'Hollow Spear', classId: null, faction: 'court', glyph: 'crown',
      color: '#ede4d3', dark: '#6b5b7a', boss: false, maxHp: 26, hp: 26, atk: 11, def: 2, move: 4,
      range: [1, 1], speed: 5, acted: false, moved: false, shield: 0, stun: 0, mark: 0, taunt: false,
      cooldowns: [0, 0, 0], intent: null, flash: 0, lunge: 0, dead: false,
    });
  }
}
export function endPlayerTurn(onDone) {
  for (const h of heroesAlive()) terrainTick(h);
  checkBattleEnd();
  if (G.screen === 'battle') runEnemyPhase(onDone);
}
