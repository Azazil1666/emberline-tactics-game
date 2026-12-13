// thread.js — the golden THREAD: linked heroes share guard; cutting is a priced choice.
import { G, unitById, log, floatText } from './state.js';
import { sfx } from './audio.js';

export const threadsOf = (unit) => G.threads.filter((t) => t.a === unit.id || t.b === unit.id);
export const isLinked = (unit) => threadsOf(unit).length > 0;
export function threadPartners(unit) {
  return threadsOf(unit).map((t) => unitById(t.a === unit.id ? t.b : t.a)).filter((u) => u && !u.dead);
}
export function linkUnits(a, b) {
  if (a.id === b.id) return false;
  if (G.threads.some((t) => (t.a === a.id && t.b === b.id) || (t.a === b.id && t.b === a.id))) return false;
  G.threads.push({ a: a.id, b: b.id });
  sfx.thread();
  log(a.name + ' and ' + b.name + ' linked by golden thread. GUARD +30%.');
  return true;
}
// Player choice: cut every thread on a unit for +2 EMBER, losing shared guard.
export function cutThreads(unit, byEnemy = false) {
  const mine = threadsOf(unit);
  if (!mine.length) return 0;
  G.threads = G.threads.filter((t) => t.a !== unit.id && t.b !== unit.id);
  if (!byEnemy) {
    G.ember += 2;
    floatText(unit.x, unit.y, '+2 EMBER', '#7a4a00', true);
    log(unit.name + ' CUT the thread: +2 EMBER, shared guard lost.');
  } else {
    log('Enemy severed ' + unit.name + '\u2019s thread! Guard lost.');
    floatText(unit.x, unit.y, 'THREAD CUT!', '#d7261e', true);
  }
  sfx.cut();
  return mine.length;
}
export function pruneThreads() {
  G.threads = G.threads.filter((t) => {
    const a = unitById(t.a), b = unitById(t.b);
    return a && b && !a.dead && !b.dead;
  });
}
// Shared guard: a linked hero takes 30% less; the partner shoulders part of the blow.
export function guardSplit(unit, rawDamage) {
  const partners = threadPartners(unit);
  if (!partners.length || unit.side !== 'hero') return { taken: rawDamage, shared: 0, partner: null };
  const shared = Math.max(1, Math.round(rawDamage * 0.15));
  return { taken: Math.max(1, rawDamage - Math.round(rawDamage * 0.3)), shared, partner: partners[0] };
}
