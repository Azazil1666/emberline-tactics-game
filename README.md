# EMBERLINE — Last Lantern Company

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Azazil1666/emberline-tactics-game/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Azazil1666/emberline-tactics-game/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

Entered in [the competition on make.fun](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

A turn-based tactics campaign in the browser: five lantern-bearers cross twelve
battles to reach the Hollow King, linked by a golden thread that shares their guard.

**12 battles · 8 classes · 24 skills · 3 factions · permadeath**

## How to play

Open `game/index.html` in a desktop browser (or serve the folder with any static
server). No network, no build step, keyboard and mouse.

1. **Choose your company** — field 5 of the 8 classes (Lanternbearer, Warden,
   Ember Archer, Threadweaver, Ash Knight, Bellringer, Cartographer, Grave Singer).
   Each class has 3 skills priced in EMBER with cooldowns.
2. **Fight** — click a hero, click a lit tile to move, click a hatched enemy to see
   the damage preview (hit %, damage, crit, counter, and why a shot might miss),
   then CONFIRM. The turn-order strip runs across the top; red arrows show enemy
   intent before they act.
3. **Mind the thread** — golden thread links heroes: linked heroes take 30% less
   damage and a partner shoulders part of the blow. You may CUT a thread for
   +2 EMBER when you need power now, and enemies may cut yours.
4. **Use the terrain** — forest cover (-25% to be hit), high ground (+3 damage,
   +1 range), rivers slow you, ember vents burn, shrines heal, walls block.
5. **Survive the road** — fallen heroes are gone for the campaign (permadeath);
   their names stay on the banner. Between battles, spend gold on one priced boon.
   Battle 12 is the Throne of Ash: defeat the Hollow King.

Keys: arrows + Enter, Tab cycles heroes, 1–3 skills, Space wait, Esc cancel,
H help, M mute.

## About this entry

Built for the make.fun turn-based tactics competition
(best-turn-based-tactics-game-20261213-1600). Original world, names, art and
sounds (WebAudio synth, no audio files). The game is static files under `game/`;
`main.ts` hands it in with the kit's dossier builder.
