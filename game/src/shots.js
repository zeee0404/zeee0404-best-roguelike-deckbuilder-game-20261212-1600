// shots.js — staged moments for screenshots (?shot=combat|map|reward|boss).
//
// Each scenario builds a real run and a real fight through the same engine
// the game uses, then nudges it into a readable mid-run moment: a hand worth
// planning with, intents worth fearing, a map with the road ahead visible.
// The screenshot renderer draws these exact states.

import { makeCard } from './cards.js';
import { startCombat } from './combat.js';
import { spawnEnemy } from './enemies.js';
import { newRun, enterNode } from './state.js';

function seasonedRun() {
  const run = newRun(481516);
  run.hp = 54;
  run.gold = 187;
  run.relics = ['brass-compass', 'venom-vial', 'iron-lantern'];
  run.deck = [
    ...run.deck,
    makeCard('brinevenom'), makeCard('bulwark-bash'), makeCard('twin-sparks', true),
    makeCard('oilskin-cloak'), makeCard('venom-wick'), makeCard('sweeping-arc'),
    makeCard('ashen-step'), makeCard('heavy-bell'),
  ];
  return run;
}

function combatShot() {
  const run = seasonedRun();
  const combat = startCombat(run, 'combat', 6);
  combat.enemies = [spawnEnemy(run.rng, 'bell-wraith', 6), spawnEnemy(run.rng, 'drowned-acolyte', 6)];
  const [wraith, acolyte] = combat.enemies;
  wraith.hp = 27; wraith.maxHp = 39; wraith.poison = 4; wraith.vuln = 2;
  wraith.intent = { kind: 'attack', dmg: 10 };
  acolyte.hp = 31; acolyte.maxHp = 33; acolyte.block = 8;
  acolyte.intent = { kind: 'debuff', vuln: 1 };
  combat.turn = 3;
  combat.player.hp = 54; combat.player.block = 9; combat.player.energy = 3;
  combat.powers = { venomWick: 1 };
  combat.hand = [
    makeCard('bulwark-bash'), makeCard('twin-sparks', true), makeCard('brinevenom'),
    makeCard('oilskin-cloak'), makeCard('lantern-flare'),
  ];
  combat.drawPile = Array.from({ length: 8 }, () => makeCard('ember-jab'));
  combat.discard = Array.from({ length: 5 }, () => makeCard('wick-guard'));
  combat.exhaust = [makeCard('kindling')];
  return { screen: 'combat', run, combat, floor: 6, kind: 'combat' };
}

function mapShot() {
  const run = seasonedRun();
  // Walk a plausible path down the first five floors.
  let node = run.map.rows[0][1] ?? run.map.rows[0][0];
  enterNode(run, node);
  for (let i = 0; i < 4; i++) {
    node = run.map.byId.get(node.next[0]);
    enterNode(run, node);
  }
  return { screen: 'map', run, floor: node.floor };
}

function rewardShot() {
  const run = seasonedRun();
  return {
    screen: 'reward', run, floor: 6, gold: 34,
    cards: [makeCard('ashen-heart'), makeCard('riptide'), makeCard('patient-flame')],
    relic: 'drowned-bell',
  };
}

function bossShot() {
  const run = seasonedRun();
  run.hp = 41;
  run.relics = [...run.relics, 'drowned-bell', 'ember-heart'];
  const combat = startCombat(run, 'boss', 15);
  combat.enemies = [spawnEnemy(run.rng, 'hollow-beacon', 15), spawnEnemy(run.rng, 'lantern-moth', 15)];
  const [boss, moth] = combat.enemies;
  boss.hp = 92; boss.maxHp = 150; boss.poison = 6; boss.vuln = 1; boss.strength = 2;
  boss.intent = { kind: 'attack', dmg: 30, heavy: true };
  moth.hp = 14; moth.maxHp = 21;
  moth.intent = { kind: 'attack', dmg: 5 };
  combat.turn = 7;
  combat.player.hp = 41; combat.player.block = 14; combat.player.energy = 3;
  combat.player.strength = 2;
  combat.powers = { venomWick: 1, undyingWick: 4 };
  combat.hand = [
    makeCard('heart-of-beacon'), makeCard('iron-mantle'), makeCard('leviathan-tooth'),
    makeCard('ashen-step'), makeCard('kindling'),
  ];
  combat.drawPile = Array.from({ length: 6 }, () => makeCard('ember-jab'));
  combat.discard = Array.from({ length: 9 }, () => makeCard('wick-guard'));
  combat.exhaust = [makeCard('tideglass')];
  return { screen: 'combat', run, combat, floor: 15, kind: 'boss' };
}

export const SHOT_NAMES = ['combat', 'map', 'reward', 'boss'];

export function shotScenario(name) {
  switch (name) {
    case 'combat': return combatShot();
    case 'map': return mapShot();
    case 'reward': return rewardShot();
    case 'boss': return bossShot();
    default: return null;
  }
}
