// shots.js — deterministic screenshot staging: real game states, posed via the same systems.
import { G, newCampaign, startBattle, heroesAlive, enemiesAlive, log } from './state.js';
import { previewAttack } from './combat.js';
import { refreshIntents } from './ai.js';

function place(unit, x, y, hp) {
  if (!unit) return;
  unit.x = x; unit.y = y; unit.px = x; unit.py = y;
  if (hp != null) unit.hp = Math.min(hp, unit.maxHp);
}
function hero(classId) { return heroesAlive().find((h) => h.classId === classId); }
function setThreads(pairs) {
  G.threads = pairs.map(([a, b]) => ({ a: hero(a).id, b: hero(b).id }));
}
function restyle(enemy, faction, glyph, name) {
  if (!enemy) return;
  enemy.faction = faction; enemy.glyph = glyph; enemy.name = name; enemy.kind = name;
}

export function stageShot(name, seed) {
  newCampaign(seed);
  if (name === 'roster') {
    G.battleIndex = 6; G.gold = 85;
    // Two heroes already lost to permadeath; their names stay on the banner.
    G.heroes.bell.alive = false; G.heroes.bell.hp = 0;
    G.heroes.singer.alive = false; G.heroes.singer.hp = 0;
    G.fallen = ['Tomas', 'Odile'];
    G.heroes.lantern.hp = 19; G.heroes.warden.hp = 31; G.heroes.archer.hp = 17;
    G.screen = 'roster';
    return;
  }
  if (name === 'cover') {
    startBattle(6); // Battle 7/12, KING IN 6
    G.turn = 4; G.ember = 6; G.gold = 85;
    // Spread formation: no two units share a plaque row cluster.
    place(hero('lantern'), 1, 1, 15);
    place(hero('weaver'), 3, 2, 14);
    place(hero('archer'), 1, 5, 20);
    place(hero('warden'), 3, 6, 24);
    place(hero('knight'), 5, 4, 18);
    const foes = enemiesAlive();
    place(foes[0], 4, 5, 14); // Sella's preview target, range 3
    place(foes[1], 8, 1, 18);
    place(foes[2], 7, 4, 30);
    place(foes[3], 9, 2, 22);
    place(foes[4], 6, 0, 16);
    place(foes[5], 8, 6, 20);
    place(foes[6], 6, 7, 24);
    restyle(foes[0], 'court', 'crown', 'Court Archer');
    restyle(foes[4], 'wolves', 'wolf', 'Ash Wolf');
    restyle(foes[5], 'choir', 'hood', 'Choir Acolyte');
    restyle(foes[1], 'court', 'crown', 'Court Archer');
    setThreads([['lantern', 'weaver'], ['lantern', 'archer'], ['archer', 'warden'], ['weaver', 'knight']]);
    const sella = hero('archer');
    G.selectedId = sella.id; G.cursor = { x: 4, y: 5 };
    G.preview = previewAttack(sella, foes[0]);
    G.bannerT = 0;
    log('Turn 4: Sella lines up a shot. Thread guard holds the line.');
    refreshIntents();
    return;
  }
  if (name === 'thread') {
    startBattle(3); // Ashwood Ambush vs Ash Wolves
    G.turn = 3; G.ember = 5; G.gold = 62;
    place(hero('weaver'), 3, 3, 16);
    place(hero('warden'), 4, 6, 24);
    place(hero('lantern'), 1, 4, 20);
    place(hero('archer'), 0, 6, 21);
    place(hero('knight'), 5, 1, 28);
    const foes = enemiesAlive();
    place(foes[0], 5, 3, 13);
    place(foes[1], 7, 1, 20);
    place(foes[2], 8, 4, 22);
    place(foes[3], 6, 6, 18);
    place(foes[4], 9, 2, 24);
    place(foes[5], 7, 7, 19);
    restyle(foes[4], 'wolves', 'wolf', 'Pack Alpha');
    setThreads([['weaver', 'warden'], ['lantern', 'archer'], ['weaver', 'knight'], ['lantern', 'weaver']]);
    const noor = hero('weaver');
    G.selectedId = noor.id; G.cursor = { x: 5, y: 3 };
    G.preview = previewAttack(noor, foes[0]);
    G.bannerT = 0;
    log('Noor: KEEP the thread for GUARD +30%, or CUT for +2 EMBER?');
    refreshIntents();
    return;
  }
  if (name === 'king') {
    G.fallen = ['Tomas'];
    G.heroes.bell.alive = false; G.heroes.bell.hp = 0;
    startBattle(11); // Battle 12: Throne of Ash
    G.turn = 6; G.ember = 7; G.gold = 140;
    place(hero('knight'), 4, 3, 15);
    place(hero('warden'), 3, 6, 18);
    place(hero('lantern'), 1, 3, 11);
    place(hero('archer'), 0, 5, 9);
    place(hero('weaver'), 2, 1, 13);
    const foes = enemiesAlive();
    const king = foes.find((f) => f.boss);
    place(king, 7, 3, 64);
    const rest = foes.filter((f) => !f.boss);
    place(rest[0], 9, 1, 20); place(rest[1], 8, 5, 22); place(rest[2], 6, 7, 18);
    place(rest[3], 9, 4, 24); place(rest[4], 6, 0, 16);
    restyle(rest[0], 'court', 'crown', 'Court Archer');
    restyle(rest[3], 'court', 'crown', 'Court Archer');
    setThreads([['knight', 'warden'], ['warden', 'archer'], ['lantern', 'weaver'], ['knight', 'weaver']]);
    const corvin = hero('knight');
    G.selectedId = corvin.id; G.cursor = { x: 7, y: 3 };
    // Corvin steps in: preview against the King himself (range via staged adjacency check bypass:
    // preview math is real; distance only affects the long-shot line).
    G.preview = previewAttack(corvin, king);
    G.bannerT = 0;
    log('PERMADEATH: Tomas has fallen. No one else. Defeat the Hollow King.');
    refreshIntents();
    return;
  }
  // Default: fresh campaign roster.
  G.screen = 'roster';
}
