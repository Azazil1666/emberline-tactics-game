// combat.js — damage preview with miss reasons, attack resolution, skills, permadeath.
import { G, unitById, heroesAlive, enemiesAlive, log, floatText, burst, syncHeroRecords, inRange } from './state.js';
import { TERRAIN, tileAt, BATTLES } from './maps.js';
import { classById, BOONS } from './classes.js';
import { guardSplit, linkUnits, pruneThreads, isLinked } from './thread.js';
import { clamp, manhattan } from './random.js';
import { sfx } from './audio.js';

// The forecast the player sees BEFORE confirming: hit%, damage, crit, counter, guard split.
export function previewAttack(attacker, defender, power = 1, ignoreCover = false) {
  const reasons = [];
  let hit = 88;
  const defTile = TERRAIN[tileAt(G.map, defender.x, defender.y)] || TERRAIN.plain;
  const atkTile = TERRAIN[tileAt(G.map, attacker.x, attacker.y)] || TERRAIN.plain;
  if (!ignoreCover && defTile.cover) { hit -= defTile.cover; reasons.push(defTile.name + ' cover -' + defTile.cover + '%'); }
  if (atkTile.high) { hit += 10; reasons.push('high ground +10% hit, +3 dmg'); }
  if (manhattan(attacker, defender) >= 3) { hit -= 8; reasons.push('long shot -8%'); }
  if (defender.stun > 0) { hit += 15; reasons.push('target stunned +15%'); }
  hit = clamp(hit, 35, 98);
  let dmg = Math.max(1, Math.round(attacker.atk * power) - defender.def + (atkTile.high ? 3 : 0) + (defender.mark || 0));
  const split = guardSplit(defender, dmg);
  const crit = attacker.side === 'hero' ? 15 : 8;
  let counter = 0;
  if (!defender.dead && defender.stun <= 0 && inRange(defender, attacker)) {
    counter = Math.max(1, Math.round(defender.atk * 0.7) - attacker.def);
  }
  return {
    attackerId: attacker.id, defenderId: defender.id, hit, dmg, crit, counter,
    guardTaken: split.taken, guardShared: split.shared,
    guardPartner: split.partner ? split.partner.name : null,
    reasons, lethal: split.taken >= defender.hp + defender.shield,
  };
}

export function applyDamage(unit, amount, sourceName) {
  let left = amount;
  if (unit.shield > 0) { const absorbed = Math.min(unit.shield, left); unit.shield -= absorbed; left -= absorbed; }
  unit.hp -= left; unit.flash = 0.35;
  floatText(unit.x, unit.y, '-' + amount, unit.side === 'hero' ? '#d7261e' : '#241a12', amount >= 12);
  burst(unit.x, unit.y, unit.side === 'hero' ? '#d7261e' : '#8a5a2b', 12);
  if (unit.hp <= 0 && !unit.dead) killUnit(unit, sourceName);
  return left;
}
export function killUnit(unit, sourceName) {
  unit.dead = true; unit.hp = 0; sfx.death();
  burst(unit.x, unit.y, '#ffb627', 26);
  if (unit.side === 'hero') {
    // PERMADEATH: the name goes on the banner and never comes back this campaign.
    G.heroes[unit.classId].alive = false; G.heroes[unit.classId].hp = 0;
    if (!G.fallen.includes(unit.name)) G.fallen.push(unit.name);
    G.banner = unit.name + ' HAS FALLEN — PERMADEATH'; G.bannerT = 2.6; G.shake = 0.4;
    log(unit.name + ' fell to ' + (sourceName || 'the dark') + '. Gone for the campaign.');
  } else {
    G.gold += unit.boss ? 100 : 8;
    log(unit.name + ' defeated. +' + (unit.boss ? 100 : 8) + ' gold.');
    if (unit.boss) { G.banner = 'THE HOLLOW KING FALLS'; G.bannerT = 3; }
  }
  pruneThreads();
  checkBattleEnd();
}

export function resolveAttack(attacker, defender, power = 1, opts = {}) {
  const pv = previewAttack(attacker, defender, power, opts.ignoreCover);
  attacker.lunge = 0.3;
  const roll = G.rng.next() * 100;
  if (roll > pv.hit) {
    const why = pv.reasons.length ? pv.reasons.join(', ') : 'the blow went wide';
    G.lastMissReason = 'MISS — ' + why;
    floatText(defender.x, defender.y, 'MISS', '#5a4632', true);
    log(attacker.name + ' missed ' + defender.name + ' (' + pv.hit + '% hit: ' + why + ').');
    sfx.miss();
    return { hit: false, pv };
  }
  const crit = G.rng.next() * 100 < pv.crit;
  let dmg = crit ? Math.round(pv.dmg * 1.6) : pv.dmg;
  if (crit) { floatText(defender.x, defender.y, 'CRIT!', '#7a4a00', true); sfx.crit(); } else sfx.hit();
  const split = guardSplit(defender, dmg);
  if (split.partner) {
    log(defender.name + '\u2019s thread guard: ' + split.taken + ' taken, ' + split.shared + ' shared to ' + split.partner.name + '.');
    applyDamage(defender, split.taken, attacker.name);
    if (!split.partner.dead) applyDamage(split.partner, split.shared, 'shared guard');
  } else {
    applyDamage(defender, dmg, attacker.name);
  }
  if (opts.stun && !defender.dead) { defender.stun = 1; floatText(defender.x, defender.y, 'STUNNED', '#144a63', true); sfx.bell(); }
  if (opts.drain && !attacker.dead) healUnit(attacker, Math.ceil(dmg / 2));
  // Counterattack if the defender survives and can reach back.
  if (!defender.dead && pv.counter > 0 && !opts.noCounter && G.screen === 'battle') {
    setTimeout(() => {
      if (defender.dead || attacker.dead || G.screen !== 'battle') return;
      log(defender.name + ' counters ' + attacker.name + ' for ' + pv.counter + '.');
      const cs = guardSplit(attacker, pv.counter);
      applyDamage(attacker, cs.taken, defender.name);
      if (cs.partner && !cs.partner.dead) applyDamage(cs.partner, cs.shared, 'shared guard');
    }, 420);
  }
  return { hit: true, crit, pv };
}
export function healUnit(unit, amount) {
  const healed = Math.min(unit.maxHp - unit.hp, amount);
  unit.hp += healed;
  floatText(unit.x, unit.y, '+' + healed + ' HP', '#1b6b3a', true);
  burst(unit.x, unit.y, '#7fb069', 12); sfx.heal();
  return healed;
}

// Skills: priced in EMBER, gated by cooldown, resolved by effect kind.
export function useSkill(unit, skillIndex, target) {
  const cls = classById(unit.classId); if (!cls) return false;
  const skill = cls.skills[skillIndex];
  if (G.ember < skill.ember) { log('Not enough EMBER for ' + skill.name + ' (needs ' + skill.ember + ').'); return false; }
  if (unit.cooldowns[skillIndex] > 0) { log(skill.name + ' cooling down (' + unit.cooldowns[skillIndex] + ').'); return false; }
  G.ember -= skill.ember; unit.cooldowns[skillIndex] = skill.cd + 1;
  log(unit.name + ' uses ' + skill.name + ' (-' + skill.ember + ' EMBER).');
  const t = target || unit;
  if (skill.kind === 'heal') { healUnit(t, skill.power); t.stun = 0; }
  else if (skill.kind === 'dmg') resolveAttack(unit, t, skill.power, { ignoreCover: skill.name.includes('Reveal') || skill.name.includes('Survey') });
  else if (skill.kind === 'stun') resolveAttack(unit, t, skill.power, { stun: true });
  else if (skill.kind === 'drain') resolveAttack(unit, t, skill.power, { drain: true });
  else if (skill.kind === 'aoe') {
    resolveAttack(unit, t, skill.power, {});
    for (const u of G.units) {
      if (!u.dead && u.side !== unit.side && u.id !== t.id && manhattan(u, t) <= 1) {
        applyDamage(u, Math.max(2, Math.round(unit.atk * 0.5) - u.def), skill.name);
      }
    }
    burst(t.x, t.y, '#ef8354', 30);
  }
  else if (skill.kind === 'ward') {
    const targets = skill.name === 'Dawn Ward' ? heroesAlive().filter((h) => isLinked(h) || h.id === unit.id) : [unit];
    for (const h of targets) { h.shield += skill.power; floatText(h.x, h.y, '+' + skill.power + ' SHIELD', '#144a63'); }
    if (skill.name === 'Last Stand') unit.atk += 2;
    sfx.thread();
  }
  else if (skill.kind === 'taunt') { unit.taunt = true; floatText(unit.x, unit.y, 'TAUNT!', '#144a63', true); sfx.bell(); }
  else if (skill.kind === 'move') { unit.move += skill.power; unit.moved = false; floatText(unit.x, unit.y, '+' + skill.power + ' MOVE', '#1b6b3a', true); sfx.move(); }
  else if (skill.kind === 'ember') { G.ember += skill.power; if (skill.name === 'Name the Dead') unit.shield += 6; floatText(unit.x, unit.y, '+' + skill.power + ' EMBER', '#7a4a00', true); sfx.coin(); }
  else if (skill.kind === 'thread') { linkUnits(unit, t); }
  else if (skill.kind === 'mark') { t.mark = skill.power; floatText(t.x, t.y, 'MARKED +' + skill.power, '#6b3fa0', true); sfx.select(); }
  unit.acted = skill.kind !== 'move';
  checkBattleEnd();
  return true;
}

export function checkBattleEnd() {
  if (G.screen !== 'battle') return;
  if (enemiesAlive().length === 0) {
    syncHeroRecords();
    const reward = 30 + G.battleIndex * 5;
    G.gold += reward;
    log('Victory! +' + reward + ' gold. The road continues.');
    sfx.win();
    if (G.battleIndex >= BATTLES.length - 1) { G.screen = 'victory'; return; }
    G.boons = G.rng.shuffle(BOONS.slice()).slice(0, 3);
    G.screen = 'boon';
  } else if (heroesAlive().length === 0) {
    syncHeroRecords(); G.screen = 'defeat'; sfx.lose();
    log('The company is wiped out. The lanterns go dark.');
  }
}
export function buyBoon(boon) {
  if (boon && G.gold >= boon.price) {
    G.gold -= boon.price; sfx.coin();
    if (boon.kind === 'heal') for (const id in G.heroes) if (G.heroes[id].alive) G.heroes[id].hp = Math.min(classById(id).hp + G.hpBonus, G.heroes[id].hp + 12);
    if (boon.kind === 'maxhp') { G.hpBonus += 4; for (const id in G.heroes) if (G.heroes[id].alive) G.heroes[id].hp += 4; }
    if (boon.kind === 'ember') G.emberBonus += 4;
    if (boon.kind === 'atk') G.atkBonus += 1;
    if (boon.kind === 'move') G.moveBonus += 1;
    if (boon.kind === 'flowers') { G.emberBonus += 2; for (const id in G.heroes) if (G.heroes[id].alive) G.heroes[id].hp = Math.min(classById(id).hp + G.hpBonus, G.heroes[id].hp + 20); }
    log('Bought ' + boon.name + ' for ' + boon.price + ' gold.');
  } else if (boon) { log('Not enough gold for ' + boon.name + '.'); return false; }
  return true;
}
// Terrain effects at the end of a unit's activation.
export function terrainTick(unit) {
  if (unit.dead) return;
  const terr = TERRAIN[tileAt(G.map, unit.x, unit.y)];
  if (terr?.hazard) { log(unit.name + ' burns on the ember vent (-' + terr.hazard + ').'); applyDamage(unit, terr.hazard, 'ember vent'); }
  if (terr?.heal && unit.hp < unit.maxHp) { log(unit.name + ' rests at the shrine.'); healUnit(unit, terr.heal); }
}
