// combat.js — the fight engine: turns, energy, intents, statuses.
//
// Pure logic, no DOM: the renderer feeds it clicks and paints the events it
// emits (damage numbers, blocks, deaths), which also makes the engine easy to
// test headlessly. The rules that create the planning:
//   - you draw 5, hold 3 Energy, and see every enemy's next move up front;
//   - Block vanishes at the start of your turn, so timing beats hoarding;
//   - Poison ticks before an enemy acts, Vulnerable rewards setup turns,
//     Weak blunts the hit you cannot block, Strength makes multi-hits sing.

import { cardView, makeCard } from './cards.js';
import { chooseIntent, encounterFor, spawnEnemy } from './enemies.js';

export function startCombat(run, kind, floor) {
  const rng = run.rng;
  const ids = encounterFor(rng, floor, kind);
  const enemies = ids.map((id) => spawnEnemy(rng, id, floor));
  if (run.relics.includes('second-flame')) {
    for (const e of enemies) { e.maxHp = Math.round(e.maxHp * 1.1); e.hp = e.maxHp; }
  }
  const combat = {
    run, kind, floor, rng,
    turn: 0,
    over: null, // 'won' | 'lost'
    enemies,
    player: {
      hp: run.hp, maxHp: run.maxHp, block: 0,
      strength: 0, weak: 0, vuln: 0,
      energy: 0, maxEnergy: 3 + (run.relics.includes('second-flame') ? 1 : 0),
    },
    powers: {},
    drawPile: [], hand: [], discard: [], exhaust: [],
    events: [],
    stormGlassReady: run.relics.includes('storm-glass'),
    phoenixUsed: false,
  };

  // Innate cards start in hand; the rest shuffles into the draw pile.
  const deck = run.deck.map((c) => makeCard(c.id, c.up));
  combat.hand = deck.filter((c) => cardView(c).keywords.includes('innate'));
  combat.drawPile = rng.shuffle(deck.filter((c) => !cardView(c).keywords.includes('innate')));

  if (run.relics.includes('venom-vial')) for (const e of enemies) e.poison += 3;
  if (run.relics.includes('drowned-bell')) for (const e of enemies) e.vuln += 1;
  beginPlayerTurn(combat, true);
  return combat;
}

function emit(combat, event) {
  combat.events.push(event);
}
export function drainEvents(combat) {
  const events = combat.events;
  combat.events = [];
  return events;
}

function beginPlayerTurn(combat, first = false) {
  const { run, player } = combat;
  combat.turn += 1;
  run.stats.turns += 1;
  if (!combat.powers.mirrorTides) player.block = 0;
  if (combat.powers.undyingWick) gainBlock(combat, combat.powers.undyingWick);
  if (run.relics.includes('iron-lantern')) gainBlock(combat, 3);
  player.energy = player.maxEnergy + (first && run.relics.includes('tide-pearl') ? 1 : 0);
  let draw = 5 + (combat.powers.deepPockets ?? 0);
  if (first && run.relics.includes('brass-compass')) draw += 2;
  drawCards(combat, draw);
  emit(combat, { type: 'turn', turn: combat.turn });
}

export function drawCards(combat, n) {
  for (let i = 0; i < n; i++) {
    if (combat.drawPile.length === 0) {
      if (combat.discard.length === 0) return;
      combat.drawPile = combat.rng.shuffle(combat.discard);
      combat.discard = [];
      emit(combat, { type: 'shuffle' });
    }
    if (combat.hand.length >= 10) return; // a full hand burns the draw
    combat.hand.push(combat.drawPile.pop());
  }
}

function gainBlock(combat, amount) {
  combat.player.block += amount;
  emit(combat, { type: 'block', who: 'player', amount });
}

function livingEnemies(combat) {
  return combat.enemies.filter((e) => e.hp > 0);
}

// Damage one enemy, honouring Weak (on the attacker), Vulnerable (on the
// target) and Block. Returns HP actually lost.
function hitEnemy(combat, enemy, base, { fromAttack = true } = {}) {
  if (enemy.hp <= 0) return 0;
  let amount = base + (fromAttack ? combat.player.strength : 0);
  if (fromAttack && combat.player.weak > 0) amount = Math.floor(amount * 0.75);
  if (enemy.vuln > 0) amount = Math.floor(amount * 1.5);
  amount = Math.max(0, amount);
  const blocked = Math.min(enemy.block, amount);
  enemy.block -= blocked;
  const lost = amount - blocked;
  enemy.hp -= lost;
  combat.run.stats.damageDealt += lost;
  emit(combat, { type: 'damage', who: combat.enemies.indexOf(enemy), amount: lost, blocked });
  if (enemy.hp <= 0) {
    combat.run.stats.slain += 1;
    emit(combat, { type: 'death', who: combat.enemies.indexOf(enemy), name: enemy.name });
  }
  return lost;
}

function hitPlayer(combat, base, attacker) {
  const player = combat.player;
  let amount = base + (attacker ? attacker.strength : 0);
  if (attacker && attacker.weak > 0) amount = Math.floor(amount * 0.75);
  if (player.vuln > 0) amount = Math.floor(amount * 1.5);
  amount = Math.max(0, amount);
  const blocked = Math.min(player.block, amount);
  player.block -= blocked;
  const lost = amount - blocked;
  player.hp -= lost;
  emit(combat, { type: 'damage', who: 'player', amount: lost, blocked });
  if (combat.powers.thorns && attacker && attacker.hp > 0 && amount > 0) {
    hitEnemy(combat, attacker, combat.powers.thorns, { fromAttack: false });
  }
  checkPlayerDeath(combat);
  return lost;
}

function checkPlayerDeath(combat) {
  const player = combat.player;
  if (player.hp > 0 || combat.over) return;
  if (combat.powers.phoenix && !combat.phoenixUsed) {
    combat.phoenixUsed = true;
    player.hp = Math.ceil(player.maxHp / 2);
    emit(combat, { type: 'phoenix' });
    return;
  }
  player.hp = 0;
  combat.over = 'lost';
  emit(combat, { type: 'defeat' });
}

function checkVictory(combat) {
  if (!combat.over && livingEnemies(combat).length === 0) {
    combat.over = 'won';
    emit(combat, { type: 'victory' });
  }
}

export function canPlay(combat, card) {
  return !combat.over && cardView(card).cost <= combat.player.energy;
}

// Play a card from hand. targetIndex is required only for cards that aim at
// one enemy; the UI asks the player to click a foe for those.
export function playCard(combat, uid, targetIndex = null) {
  const index = combat.hand.findIndex((c) => c.uid === uid);
  if (index === -1 || combat.over) return false;
  const card = combat.hand[index];
  const view = cardView(card);
  if (view.cost > combat.player.energy) return false;
  const target = targetIndex === null ? null : combat.enemies[targetIndex];
  if (view.ops.some((op) => op.target === 'enemy') && (!target || target.hp <= 0)) return false;

  combat.hand.splice(index, 1);
  combat.player.energy -= view.cost;
  combat.run.stats.cardsPlayed += 1;
  emit(combat, { type: 'play', name: view.displayName, cardType: view.type });

  for (const op of view.ops) applyOp(combat, op, target, view);

  if (view.type === 'power') {
    // Powers leave the deck for the rest of the fight; they are not exhausted.
  } else if (view.keywords.includes('exhaust')) {
    exhaustCard(combat, card);
  } else {
    combat.discard.push(card);
  }
  checkVictory(combat);
  return true;
}

function exhaustCard(combat, card) {
  combat.exhaust.push(card);
  emit(combat, { type: 'exhaust', name: cardView(card).displayName });
  if (combat.powers.ashenHeart) {
    combat.player.energy += 1;
    drawCards(combat, 1);
    emit(combat, { type: 'ashen-heart' });
  }
  if (combat.run.relics.includes('ashen-pocket')) gainBlock(combat, 2);
}

function applyOp(combat, op, target, view) {
  const player = combat.player;
  if (op.dmg || op.dmgFromBlock) {
    let base = op.dmgFromBlock ? player.block : op.dmg;
    if (view.type === 'attack' && combat.stormGlassReady) {
      base += 8;
      combat.stormGlassReady = false;
      emit(combat, { type: 'storm-glass' });
    }
    const hits = op.hits ?? 1;
    for (let h = 0; h < hits; h++) {
      const foes = livingEnemies(combat);
      if (!foes.length) break;
      if (op.target === 'all') for (const foe of foes) hitEnemy(combat, foe, base);
      else if (op.target === 'random') hitEnemy(combat, combat.rng.pick(foes), base);
      else hitEnemy(combat, target, base);
    }
    // Venom Wick: every attack card that connects leaves poison behind.
    if (view.type === 'attack' && combat.powers.venomWick) {
      const foes = op.target === 'all' ? livingEnemies(combat) : target && target.hp > 0 ? [target] : [];
      for (const foe of foes) applyStatus(combat, foe, 'poison', combat.powers.venomWick);
    }
  } else if (op.block) gainBlock(combat, op.block);
  else if (op.draw) drawCards(combat, op.draw);
  else if (op.energy) { player.energy += op.energy; emit(combat, { type: 'energy', amount: op.energy }); }
  else if (op.poison) applyStatus(combat, target, 'poison', op.poison);
  else if (op.vuln) for (const foe of targetsOf(combat, op, target)) applyStatus(combat, foe, 'vuln', op.vuln);
  else if (op.weak) for (const foe of targetsOf(combat, op, target)) applyStatus(combat, foe, 'weak', op.weak);
  else if (op.strength) { player.strength += op.strength; emit(combat, { type: 'status', who: 'player', label: `+${op.strength} STR` }); }
  else if (op.heal) {
    player.hp = Math.min(player.maxHp, player.hp + op.heal);
    emit(combat, { type: 'heal', amount: op.heal });
  } else if (op.loseHp) {
    player.hp -= op.loseHp;
    emit(combat, { type: 'damage', who: 'player', amount: op.loseHp, blocked: 0, self: true });
    checkPlayerDeath(combat);
  } else if (op.cleanse) {
    player.weak = 0;
    player.vuln = 0;
    emit(combat, { type: 'status', who: 'player', label: 'CLEANSED' });
  } else if (op.power) {
    combat.powers[op.power] = (combat.powers[op.power] ?? 0) + op.amount;
    if (op.power === 'ledger') player.strength += op.amount;
    emit(combat, { type: 'power', name: view.displayName });
  }
}

function targetsOf(combat, op, target) {
  if (op.target === 'all') return livingEnemies(combat);
  return target && target.hp > 0 ? [target] : [];
}

function applyStatus(combat, enemy, status, amount) {
  if (!enemy || enemy.hp <= 0) return;
  enemy[status] += amount;
  emit(combat, { type: 'status', who: combat.enemies.indexOf(enemy), label: `${status.toUpperCase()} +${amount}` });
}

// End the player's turn: hand is discarded (Retain stays, Ethereal burns),
// then each living enemy suffers its poison and acts on its intent.
export function endTurn(combat) {
  if (combat.over) return;
  const kept = [];
  for (const card of combat.hand) {
    const keywords = cardView(card).keywords;
    if (keywords.includes('retain')) kept.push(card);
    else if (keywords.includes('ethereal')) exhaustCard(combat, card);
    else combat.discard.push(card);
  }
  combat.hand = kept;
  if (combat.player.weak > 0) combat.player.weak -= 1;
  if (combat.player.vuln > 0) combat.player.vuln -= 1;
  emit(combat, { type: 'enemy-turn' });

  for (const enemy of combat.enemies) {
    if (combat.over) break;
    if (enemy.hp <= 0) continue;
    enemy.block = 0;
    if (enemy.poison > 0) {
      enemy.hp -= enemy.poison;
      combat.run.stats.damageDealt += enemy.poison;
      emit(combat, { type: 'poison-tick', who: combat.enemies.indexOf(enemy), amount: enemy.poison });
      enemy.poison -= 1;
      if (enemy.hp <= 0) {
        combat.run.stats.slain += 1;
        emit(combat, { type: 'death', who: combat.enemies.indexOf(enemy), name: enemy.name });
        continue;
      }
    }
    actOnIntent(combat, enemy);
    if (enemy.weak > 0) enemy.weak -= 1;
    if (enemy.vuln > 0) enemy.vuln -= 1;
  }
  checkVictory(combat);
  if (combat.over) return;
  for (const enemy of livingEnemies(combat)) enemy.intent = chooseIntent(combat.rng, enemy);
  beginPlayerTurn(combat);
}

function actOnIntent(combat, enemy) {
  const move = enemy.intent;
  if (!move) return;
  emit(combat, { type: 'enemy-act', who: combat.enemies.indexOf(enemy), kind: move.kind });
  switch (move.kind) {
    case 'attack':
      for (let h = 0; h < (move.hits ?? 1); h++) {
        if (combat.over) break;
        hitPlayer(combat, move.dmg, enemy);
      }
      break;
    case 'attackDebuff':
      hitPlayer(combat, move.dmg, enemy);
      if (move.weak) combat.player.weak += move.weak;
      if (move.vuln) combat.player.vuln += move.vuln;
      emit(combat, { type: 'status', who: 'player', label: move.weak ? `WEAK +${move.weak}` : `VULN +${move.vuln}` });
      break;
    case 'block':
      enemy.block += move.amount;
      emit(combat, { type: 'block', who: combat.enemies.indexOf(enemy), amount: move.amount });
      break;
    case 'buff':
      enemy.strength += move.strength;
      emit(combat, { type: 'status', who: combat.enemies.indexOf(enemy), label: `+${move.strength} STR` });
      break;
    case 'debuff':
      if (move.weak) combat.player.weak += move.weak;
      if (move.vuln) combat.player.vuln += move.vuln;
      emit(combat, { type: 'status', who: 'player', label: move.vuln ? `VULN +${move.vuln}` : `WEAK +${move.weak}` });
      break;
    case 'summon': {
      if (livingEnemies(combat).length < 3) {
        const minion = spawnEnemy(combat.rng, move.id, combat.floor);
        combat.enemies.push(minion);
        emit(combat, { type: 'summon', name: minion.name });
      }
      break;
    }
    case 'charge':
      emit(combat, { type: 'status', who: combat.enemies.indexOf(enemy), label: 'CHARGING!' });
      break;
  }
}

// Copy the fight's HP back onto the run when the dust settles.
export function settleCombat(combat) {
  combat.run.hp = Math.max(0, combat.player.hp);
  if (combat.over === 'won' && combat.run.relics.includes('ember-heart')) {
    combat.run.hp = Math.min(combat.run.maxHp, combat.run.hp + 6);
  }
}
