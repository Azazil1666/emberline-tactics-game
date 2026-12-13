// classes.js — the 8 hero classes, their 24 priced skills, and the 3 enemy factions.
// Skill fields: ember cost, cooldown turns, target kind, range, effect kind, power.
export const CLASSES = [
  { id: 'lantern', name: 'Lanternbearer', hero: 'Mira', role: 'Heal + light', hp: 26, atk: 7, def: 2, move: 4, range: [1, 2], speed: 6, color: '#ffd166', dark: '#8a5a12', glyph: 'lantern',
    blurb: 'Her lamp pushes the dark back. Heals and reveals.',
    skills: [
      { name: 'Kindle Mend', ember: 2, cd: 2, target: 'ally', range: 3, kind: 'heal', power: 14, text: 'Heal ally 14' },
      { name: 'Flare Reveal', ember: 1, cd: 2, target: 'enemy', range: 3, kind: 'dmg', power: 1.2, text: 'Light dmg, no cover' },
      { name: 'Dawn Ward', ember: 3, cd: 3, target: 'self', range: 0, kind: 'ward', power: 8, text: 'All linked +8 shield' },
    ] },
  { id: 'warden', name: 'Warden', hero: 'Bram', role: 'Tank / guard', hp: 42, atk: 9, def: 5, move: 3, range: [1, 1], speed: 3, color: '#7fb069', dark: '#33511f', glyph: 'shield',
    blurb: 'A door that walks. Holds the line for everyone.',
    skills: [
      { name: 'Shield Slam', ember: 1, cd: 2, target: 'enemy', range: 1, kind: 'stun', power: 0.8, text: 'Dmg + stun 1 turn' },
      { name: 'Hold Fast', ember: 2, cd: 3, target: 'self', range: 0, kind: 'ward', power: 12, text: 'Self +12 shield' },
      { name: 'Taunt Bell', ember: 2, cd: 3, target: 'self', range: 0, kind: 'taunt', power: 0, text: 'Enemies target Bram' },
    ] },
  { id: 'archer', name: 'Ember Archer', hero: 'Sella', role: 'Range 3 sniper', hp: 24, atk: 11, def: 1, move: 4, range: [2, 3], speed: 7, color: '#ef8354', dark: '#7c3312', glyph: 'bow',
    blurb: 'Arrows tipped with coal. Deadly from high ground.',
    skills: [
      { name: 'Coal Shot', ember: 1, cd: 1, target: 'enemy', range: 3, kind: 'dmg', power: 1.4, text: '140% dmg shot' },
      { name: 'Spark Volley', ember: 3, cd: 3, target: 'enemy', range: 3, kind: 'aoe', power: 0.9, text: 'Splash around target' },
      { name: 'Ash Step', ember: 1, cd: 2, target: 'self', range: 0, kind: 'move', power: 3, text: '+3 move this turn' },
    ] },
  { id: 'weaver', name: 'Threadweaver', hero: 'Noor', role: 'Thread master', hp: 25, atk: 8, def: 2, move: 4, range: [1, 2], speed: 6, color: '#c77dff', dark: '#4a1d7a', glyph: 'needle',
    blurb: 'Sews golden thread between friends. Cuts it too.',
    skills: [
      { name: 'Reweave', ember: 0, cd: 2, target: 'ally', range: 4, kind: 'thread', power: 0, text: 'Link ally by thread' },
      { name: 'Snare Stitch', ember: 2, cd: 2, target: 'enemy', range: 3, kind: 'stun', power: 0.7, text: 'Dmg + root/stun' },
      { name: 'Ember Tithe', ember: 0, cd: 3, target: 'self', range: 0, kind: 'ember', power: 3, text: 'Gain +3 EMBER' },
    ] },
  { id: 'knight', name: 'Ash Knight', hero: 'Corvin', role: 'Melee striker', hp: 34, atk: 13, def: 3, move: 4, range: [1, 1], speed: 5, color: '#adb5bd', dark: '#343a40', glyph: 'sword',
    blurb: 'Sworn to a burned house. Still keeps the oath.',
    skills: [
      { name: 'Cinder Edge', ember: 1, cd: 1, target: 'enemy', range: 1, kind: 'dmg', power: 1.5, text: '150% dmg strike' },
      { name: 'Oath Rush', ember: 2, cd: 3, target: 'self', range: 0, kind: 'move', power: 4, text: '+4 move this turn' },
      { name: 'Last Stand', ember: 3, cd: 4, target: 'self', range: 0, kind: 'ward', power: 10, text: '+10 shield, +atk' },
    ] },
  { id: 'bell', name: 'Bellringer', hero: 'Tomas', role: 'Stun / control', hp: 28, atk: 8, def: 2, move: 4, range: [1, 2], speed: 4, color: '#4cc9f0', dark: '#144a63', glyph: 'bell',
    blurb: 'One toll to warn, two to wake, three to end it.',
    skills: [
      { name: 'Deep Toll', ember: 2, cd: 2, target: 'enemy', range: 2, kind: 'stun', power: 0.9, text: 'Dmg + stun 1 turn' },
      { name: 'Wake Peal', ember: 2, cd: 3, target: 'ally', range: 3, kind: 'heal', power: 8, text: 'Heal 8, clear stun' },
      { name: 'Shatter Note', ember: 3, cd: 3, target: 'enemy', range: 2, kind: 'aoe', power: 1.0, text: 'Ring dmg around foe' },
    ] },
  { id: 'carto', name: 'Cartographer', hero: 'Wren', role: 'Mobility / scout', hp: 25, atk: 9, def: 2, move: 6, range: [1, 2], speed: 8, color: '#95d5b2', dark: '#1b4332', glyph: 'compass',
    blurb: 'Maps roads that do not exist yet. Then walks them.',
    skills: [
      { name: 'Shortcut', ember: 1, cd: 2, target: 'self', range: 0, kind: 'move', power: 4, text: '+4 move this turn' },
      { name: 'Mark Weakness', ember: 1, cd: 2, target: 'enemy', range: 3, kind: 'mark', power: 4, text: 'Target takes +4 dmg' },
      { name: 'Survey Shot', ember: 2, cd: 2, target: 'enemy', range: 3, kind: 'dmg', power: 1.3, text: '130% dmg, ignores cover' },
    ] },
  { id: 'singer', name: 'Grave Singer', hero: 'Odile', role: 'Drain / doom', hp: 27, atk: 10, def: 2, move: 4, range: [1, 2], speed: 5, color: '#f15bb5', dark: '#6d1049', glyph: 'veil',
    blurb: 'Sings the fallen home. The enemy hears it too.',
    skills: [
      { name: 'Dirge Drain', ember: 2, cd: 2, target: 'enemy', range: 2, kind: 'drain', power: 1.2, text: 'Dmg, heal self half' },
      { name: 'Name the Dead', ember: 2, cd: 3, target: 'self', range: 0, kind: 'ember', power: 2, text: '+2 EMBER, +shield 6' },
      { name: 'Final Verse', ember: 4, cd: 4, target: 'enemy', range: 2, kind: 'dmg', power: 2.0, text: '200% dmg finisher' },
    ] },
];
export const classById = (id) => CLASSES.find((c) => c.id === id);

// 3 enemy factions, distinct silhouettes: crowned court, wolf-eared pack, hooded choir.
export const FACTIONS = {
  court: { name: 'Hollow Court', color: '#e63946', dark: '#5c0f16', glyph: 'crown',
    kinds: [
      { kind: 'Hollow Spear', hp: 22, atk: 9, def: 2, move: 4, range: [1, 1], speed: 5 },
      { kind: 'Court Archer', hp: 18, atk: 9, def: 1, move: 4, range: [2, 3], speed: 6 },
      { kind: 'Pale Knight', hp: 34, atk: 12, def: 4, move: 3, range: [1, 1], speed: 4 },
    ] },
  wolves: { name: 'Ash Wolves', color: '#f4845f', dark: '#6e2b12', glyph: 'wolf',
    kinds: [
      { kind: 'Ash Wolf', hp: 20, atk: 10, def: 1, move: 6, range: [1, 1], speed: 8 },
      { kind: 'Ember Hound', hp: 24, atk: 11, def: 2, move: 5, range: [1, 1], speed: 7 },
      { kind: 'Pack Alpha', hp: 36, atk: 13, def: 3, move: 5, range: [1, 1], speed: 7 },
    ] },
  choir: { name: 'Drowned Choir', color: '#48cae4', dark: '#0b3b4d', glyph: 'hood',
    kinds: [
      { kind: 'Choir Acolyte', hp: 20, atk: 9, def: 1, move: 4, range: [1, 2], speed: 5 },
      { kind: 'Bell Drowned', hp: 28, atk: 10, def: 3, move: 3, range: [1, 2], speed: 4 },
      { kind: 'Cantor', hp: 26, atk: 12, def: 2, move: 4, range: [2, 3], speed: 6 },
    ] },
};
export const BOSS = { kind: 'THE HOLLOW KING', hp: 120, atk: 16, def: 5, move: 3, range: [1, 2], speed: 5, color: '#ffea00', dark: '#3d0c02', glyph: 'king' };

export const BOONS = [
  { name: 'Lantern Oil', price: 30, text: 'Heal whole party 12 HP', kind: 'heal' },
  { name: 'Iron Thread', price: 45, text: 'All heroes +4 max HP', kind: 'maxhp' },
  { name: 'Ember Cache', price: 25, text: 'Start battles +4 EMBER', kind: 'ember' },
  { name: 'Whetstone', price: 50, text: 'All heroes +1 ATK', kind: 'atk' },
  { name: 'Pilgrim Boots', price: 40, text: 'All heroes +1 MOVE', kind: 'move' },
  { name: 'Grave Flowers', price: 35, text: 'Heal 20, gain 2 EMBER', kind: 'flowers' },
];
