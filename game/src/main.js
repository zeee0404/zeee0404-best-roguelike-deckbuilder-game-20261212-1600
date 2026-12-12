// main.js — Emberwick's conductor: screens, flow, and the space between them.
//
// Title → branching map → combat / rest / shop / strange room → reward →
// deeper, until the Hollow Beacon or the keeper falls. This file owns the
// run's state machine and translates clicks into engine calls; combat.js
// decides what happens, render.js paints it, audio.js makes it thock.

import { ensureAudio, isMuted, sfx, toggleMute } from './audio.js';
import { cardView, makeCard, needsTarget, rollRewardCard, shopPrice } from './cards.js';
import { canPlay, drainEvents, endTurn, playCard, settleCombat, startCombat } from './combat.js';
import { bindAudioUnlock, bindKeys } from './input.js';
import { relicDef, rollRelic } from './relics.js';
import { cardElement, el, enemyElement, floatText, glyphSvg, keeperElement, mapElement, mapLegend, topBar } from './render.js';
import { freshSeed } from './rng.js';
import { shotScenario } from './shots.js';
import { EVENTS, NODE_KINDS, enterNode, newRun } from './state.js';
import { THEME, applyTheme } from './theme.js';

applyTheme();
const app = document.getElementById('app');

const game = {
  run: null,
  screen: 'title',
  node: null, // room being resolved
  combat: null,
  selectedUid: null, // card waiting for a target click
  reward: null,
  shop: null,
  event: null,
  log: '',
  overlay: null, // { title, cards, onPick|null }
  restHealed: false,
};

const barHandlers = {
  get muted() { return isMuted(); },
  onDeck: () => openDeck(),
  onMute: () => { ensureAudio(); toggleMute(); render(); },
};

function floorLabel() {
  if (!game.node) return 'The Tower';
  return game.node.kind === 'boss' ? 'The Hollow Beacon' : `Floor ${game.node.floor} · ${NODE_KINDS[game.node.kind].label}`;
}

// ---- run flow ---------------------------------------------------------------

function startRun(seed) {
  game.run = newRun(seed);
  game.node = null;
  game.combat = null;
  game.screen = 'map';
  game.log = 'The stairs go down. Choose your first room.';
  sfx.bell();
  render();
}

function pickNode(node) {
  const run = game.run;
  enterNode(run, node);
  game.node = node;
  game.selectedUid = null;
  sfx.click();
  if (node.kind === 'combat' || node.kind === 'elite' || node.kind === 'boss') {
    game.combat = startCombat(run, node.kind, node.floor);
    game.screen = 'combat';
    game.log = node.kind === 'boss'
      ? 'Vesskar turns its hollow light toward you.'
      : `${game.combat.enemies.map((e) => e.name).join(' and ')} block${game.combat.enemies.length > 1 ? '' : 's'} the stair.`;
    if (node.kind === 'boss') sfx.bell();
  } else if (node.kind === 'rest') {
    game.screen = 'rest';
    game.restHealed = false;
  } else if (node.kind === 'shop') {
    game.shop = makeShop(run);
    game.screen = 'shop';
  } else if (node.kind === 'event') {
    game.event = { def: run.rng.pick(EVENTS), result: null };
    game.screen = 'event';
  }
  render();
}

function makeShop(run) {
  const ids = new Set();
  while (ids.size < 4) ids.add(rollRewardCard(run.rng, 1));
  return {
    cards: [...ids].map((id) => makeCard(id)),
    relic: rollRelic(run.rng, run.relics),
    relicPrice: 160,
    removePrice: 75,
    removed: false,
  };
}

function backToMap(message) {
  game.screen = 'map';
  game.combat = null;
  game.reward = null;
  if (message) game.log = message;
  render();
}

function gainRelic(id) {
  const run = game.run;
  if (!id || run.relics.includes(id)) return null;
  run.relics.push(id);
  if (id === 'salt-crust') { run.maxHp += 12; run.hp += 12; }
  return relicDef(id);
}

// ---- combat interaction -----------------------------------------------------

function clickCard(card) {
  const combat = game.combat;
  if (!combat || combat.over || !canPlay(combat, card)) return;
  ensureAudio();
  if (needsTarget(card)) {
    game.selectedUid = game.selectedUid === card.uid ? null : card.uid;
    sfx.click();
    render();
    return;
  }
  resolvePlay(card.uid, null);
}

function clickEnemy(index) {
  if (game.selectedUid === null) return;
  const uid = game.selectedUid;
  game.selectedUid = null;
  resolvePlay(uid, index);
}

function resolvePlay(uid, targetIndex) {
  const combat = game.combat;
  const card = combat.hand.find((c) => c.uid === uid);
  if (!card || !playCard(combat, uid, targetIndex)) { render(); return; }
  const view = cardView(card);
  sfx.card();
  if (view.type === 'attack') sfx.attack();
  else if (view.type === 'power') sfx.power();
  game.log = `You play ${view.displayName}.`;
  afterCombatAction();
}

function pressEndTurn() {
  const combat = game.combat;
  if (game.screen !== 'combat' || !combat || combat.over) return;
  ensureAudio();
  game.selectedUid = null;
  endTurn(combat);
  sfx.turn();
  game.log = combat.over ? game.log : `Turn ${combat.turn}. The lantern gutters, then steadies.`;
  afterCombatAction();
}

// Paint the new state, then replay the engine's events as floating text,
// shakes and sounds over the fresh DOM.
function afterCombatAction() {
  const combat = game.combat;
  const events = drainEvents(combat);
  render();
  let hurt = false;
  for (const event of events) {
    const host = document.querySelector(`[data-who="${event.who}"]`);
    if (event.type === 'damage' && event.amount > 0) {
      floatText(host, `-${event.amount}`, event.who === 'player' ? '' : '');
      if (event.who === 'player') { hurt = true; sfx.hurt(); }
    } else if (event.type === 'damage' && event.blocked > 0) {
      floatText(host, 'BLOCKED', 'float-block');
      sfx.block();
    } else if (event.type === 'block') {
      floatText(host, `+${event.amount} BLOCK`, 'float-block');
    } else if (event.type === 'poison-tick') {
      floatText(host, `-${event.amount}`, 'float-poison');
      sfx.poison();
    } else if (event.type === 'status') {
      floatText(host, event.label, 'float-good');
    } else if (event.type === 'heal') {
      floatText(document.querySelector('[data-who="player"]'), `+${event.amount} HP`, 'float-good');
    } else if (event.type === 'death') {
      floatText(host, 'SLAIN', 'float-good');
      sfx.death();
      game.log = `${event.name} comes apart like wet paper.`;
      const logNode = document.querySelector('.log-line');
      if (logNode) logNode.textContent = game.log;
    } else if (event.type === 'phoenix') {
      floatText(document.querySelector('[data-who="player"]'), 'REKINDLED!', 'float-good');
      sfx.power();
    }
  }
  if (hurt) {
    app.classList.remove('shake');
    void app.offsetWidth;
    app.classList.add('shake');
  }
  if (combat.over) setTimeout(() => finishCombat(), 950);
}

function finishCombat() {
  const run = game.run;
  const combat = game.combat;
  settleCombat(combat);
  if (combat.over === 'lost') {
    run.over = 'defeat';
    game.screen = 'end';
    sfx.defeat();
    render();
    return;
  }
  sfx.victory();
  if (game.node.kind === 'boss') {
    run.over = 'victory';
    game.screen = 'end';
    render();
    return;
  }
  const rng = run.rng;
  let gold = game.node.kind === 'elite' ? rng.int(35, 52) : rng.int(12, 21);
  if (run.relics.includes('gilded-hook')) gold = Math.round(gold * 1.25);
  run.gold += gold;
  run.stats.goldEarned += gold;
  const luck = game.node.kind === 'elite' ? 1 : 0;
  const ids = new Set();
  while (ids.size < 3) ids.add(rollRewardCard(rng, luck));
  game.reward = {
    gold,
    cards: [...ids].map((id) => makeCard(id)),
    relic: game.node.kind === 'elite' ? rollRelic(rng, run.relics) : null,
  };
  game.screen = 'reward';
  render();
}

// ---- overlays (deck viewer / card pickers) ----------------------------------

function openDeck() {
  if (!game.run) return;
  game.overlay = { title: `Your deck (${game.run.deck.length} cards)`, cards: game.run.deck, onPick: null };
  render();
}
function openPicker(title, cards, onPick) {
  game.overlay = { title, cards, onPick };
  render();
}
function closeOverlay() {
  game.overlay = null;
  render();
}

function overlayElement() {
  const overlay = el('div', 'overlay');
  const panel = el('div', 'panel overlay-panel');
  const head = el('div', 'overlay-head');
  head.append(el('h2', '', game.overlay.title));
  const close = el('button', 'btn', 'Close (Esc)');
  close.onclick = closeOverlay;
  head.append(close);
  panel.append(head);
  const grid = el('div', 'deck-grid');
  const sorted = game.overlay.cards.slice().sort((a, b) => cardView(a).name.localeCompare(cardView(b).name));
  for (const card of sorted) {
    const node = cardElement(card, { small: true });
    if (game.overlay.onPick) {
      node.classList.add('card-pick');
      node.onclick = () => {
        const pick = game.overlay.onPick;
        game.overlay = null;
        pick(card);
      };
    }
    grid.append(node);
  }
  panel.append(grid);
  overlay.append(panel);
  overlay.onclick = (e) => { if (e.target === overlay) closeOverlay(); };
  return overlay;
}

// ---- screens ----------------------------------------------------------------

function titleScreen() {
  const wrap = el('div', 'title-screen');
  const lantern = el('div', 'title-lantern');
  lantern.innerHTML = glyphSvg('lantern', 110, THEME.ember);
  wrap.append(lantern);
  wrap.append(el('h1', 'game-title', 'EMBERWICK'));
  wrap.append(el('div', 'game-subtitle', 'The Lantern Descent'));
  const blurb = el('p', 'title-blurb');
  blurb.innerHTML = 'The great lighthouse drowned, but its light never went out — it went <b>down</b>. ' +
    'You are the last keeper. Descend fourteen floors of branching stairs, build a deck from ' +
    'ember, brine and bell-metal, read every enemy\'s intent before it lands, and snuff ' +
    '<b>Vesskar, the Hollow Beacon</b> — or be added to its light.';
  wrap.append(blurb);

  const seedRow = el('div', 'seed-row');
  seedRow.append(el('span', '', 'Run seed'));
  const seedInput = document.createElement('input');
  seedInput.type = 'number';
  seedInput.value = String(freshSeed());
  seedInput.setAttribute('aria-label', 'Run seed');
  seedRow.append(seedInput);
  wrap.append(seedRow);

  const start = el('button', 'big-btn', 'Begin the Descent');
  start.onclick = () => { ensureAudio(); startRun(Number(seedInput.value) || freshSeed()); };
  wrap.append(start);

  const how = el('div', 'how-to');
  how.innerHTML =
    '<span><b>Click</b> a card, then a foe</span>' +
    '<span><b>1–9</b> play cards · <b>E</b> end turn</span>' +
    '<span><b>D</b> deck · <b>M</b> mute</span>' +
    '<span>Every intent is shown. Plan around it.</span>';
  wrap.append(how);
  return wrap;
}

function mapScreen() {
  const wrap = el('div', 'screen');
  wrap.append(topBar(game.run, barHandlers, game.node ? `Floor ${game.node.floor}` : 'The Entrance'));
  wrap.append(el('h2', 'screen-title', game.node ? 'Deeper, Keeper' : 'The Stairs Down'));
  wrap.append(el('p', 'screen-sub', game.log || 'Choose a room. The glowing ones are within reach.'));
  const scroll = el('div', 'map-scroll');
  scroll.append(mapElement(game.run, pickNode));
  wrap.append(scroll);
  wrap.append(mapLegend());
  requestAnimationFrame(() => {
    const here = scroll.querySelector('.node-here') ?? scroll.querySelector('.node-open');
    if (here) scroll.scrollTop = Math.max(0, here.offsetTop - 190);
  });
  return wrap;
}

function combatScreen() {
  const { run, combat } = game;
  const wrap = el('div', 'screen');
  wrap.append(topBar(run, barHandlers, floorLabel()));

  const stage = el('div', 'combat-stage');
  const powers = Object.entries(combat.powers).filter(([, n]) => n > 0);
  if (powers.length) {
    const row = el('div', 'powers-row');
    const names = {
      venomWick: 'Venom Wick', deepPockets: 'Deep Pockets', thorns: 'Barnacle Mail',
      undyingWick: 'Undying Wick', mirrorTides: 'Mirror of Tides', ashenHeart: 'Ashen Heart',
      phoenix: 'Phoenix Mantle', ledger: "Keeper's Ledger",
    };
    for (const [id, n] of powers) row.append(el('span', 'power-chip', `${names[id] ?? id}${n > 1 ? ` ×${n}` : ''}`));
    stage.append(row);
  }
  stage.append(el('div', 'turn-banner', `Turn ${combat.turn}`));

  const arena = el('div', 'arena');
  arena.append(keeperElement(combat.player));
  const enemies = el('div', 'enemies');
  combat.enemies.forEach((enemy, i) => {
    const node = enemyElement(enemy, i, { targetable: game.selectedUid !== null && enemy.hp > 0 });
    node.onclick = () => clickEnemy(i);
    enemies.append(node);
  });
  arena.append(enemies);
  stage.append(arena);
  wrap.append(stage);

  const log = el('p', 'log-line');
  if (game.selectedUid !== null) {
    log.innerHTML = '<span class="target-hint">Choose a foe for that card — or press Esc.</span>';
  } else {
    log.textContent = game.log;
  }
  wrap.append(log);

  const controls = el('div', 'combat-controls');
  const orb = el('div', 'energy-orb');
  orb.append(el('span', 'energy-num', `${combat.player.energy}/${combat.player.maxEnergy}`));
  orb.append(el('span', 'energy-word', 'ENERGY'));
  controls.append(orb);

  const drawPile = el('div', 'pile');
  drawPile.innerHTML = `<span class="pile-count">${combat.drawPile.length}</span>Draw pile`;
  controls.append(drawPile);

  const hand = el('div', 'hand');
  const n = combat.hand.length;
  combat.hand.forEach((card, i) => {
    const node = cardElement(card, {
      playable: canPlay(combat, card),
      selected: game.selectedUid === card.uid,
    });
    const tilt = n > 1 ? (i - (n - 1) / 2) * 4.2 : 0;
    const lift = n > 1 ? Math.abs(i - (n - 1) / 2) * 7 : 0;
    node.style.transform = `rotate(${tilt}deg) translateY(${lift}px)`;
    node.title = `Press ${i + 1} to play`;
    node.onclick = () => clickCard(card);
    hand.append(node);
  });
  controls.append(hand);

  const discardPile = el('div', 'pile');
  discardPile.innerHTML = `<span class="pile-count">${combat.discard.length}</span>Discard<br>${combat.exhaust.length} exhausted`;
  controls.append(discardPile);

  const endBtn = el('button', 'end-turn', 'End Turn ⏎');
  endBtn.title = 'End turn (E)';
  endBtn.onclick = pressEndTurn;
  controls.append(endBtn);
  wrap.append(controls);
  return wrap;
}

function rewardScreen() {
  const { run, reward } = game;
  const wrap = el('div', 'screen');
  wrap.append(topBar(run, barHandlers, floorLabel()));
  wrap.append(el('h2', 'screen-title', 'The Stair Is Clear'));
  const loot = el('p', 'loot-line');
  loot.innerHTML = `${glyphSvg('coin', 24, THEME.gold)} +${reward.gold} gold`;
  wrap.append(loot);
  if (reward.relic) {
    const def = relicDef(reward.relic);
    const offer = el('div', 'relic-offer');
    offer.innerHTML = `${glyphSvg(def.glyph, 40, THEME.ember)} <span><b>${def.name}</b> — ${def.text}</span>`;
    wrap.append(offer);
  }
  wrap.append(el('p', 'screen-sub', 'Add one card to your deck — or keep it lean and skip.'));
  const row = el('div', 'reward-row');
  for (const card of reward.cards) {
    const node = cardElement(card);
    node.classList.add('card-pick');
    node.onclick = () => {
      run.deck.push(makeCard(card.id, card.up));
      if (reward.relic) gainRelic(reward.relic);
      sfx.coin();
      backToMap(`${cardView(card).displayName} joins your deck (${run.deck.length} cards).`);
    };
    row.append(node);
  }
  wrap.append(row);
  const skip = el('button', 'btn', 'Skip — keep the deck lean');
  skip.onclick = () => {
    if (reward.relic) gainRelic(reward.relic);
    backToMap('You leave the spoils and take the stairs.');
  };
  const rowBtn = el('div', 'choice-row');
  rowBtn.append(skip);
  wrap.append(rowBtn);
  return wrap;
}

function restScreen() {
  const run = game.run;
  const wrap = el('div', 'screen');
  wrap.append(topBar(run, barHandlers, floorLabel()));
  wrap.append(el('h2', 'screen-title', 'A Dry Ledge'));
  const healAmount = Math.ceil(run.maxHp * 0.3);
  wrap.append(el('p', 'screen-sub',
    `For once, the water is below you instead of around you. (HP ${run.hp}/${run.maxHp})`));
  const choices = el('div', 'choice-row');
  const healBtn = el('button', 'btn btn-primary', `Rest — heal ${healAmount} HP`);
  healBtn.disabled = game.restHealed;
  healBtn.onclick = () => {
    run.hp = Math.min(run.maxHp, run.hp + healAmount);
    sfx.power();
    if (run.relics.includes('keepers-key') && run.deck.some((c) => !c.up)) {
      game.restHealed = true;
      openPicker("Keeper's Key — upgrade a card, free", run.deck.filter((c) => !c.up), (card) => {
        card.up = true;
        backToMap(`Rested, and ${cardView(card).displayName} is honed.`);
      });
    } else {
      backToMap(`You rest. HP ${run.hp}/${run.maxHp}.`);
    }
  };
  const upgradeBtn = el('button', 'btn', 'Hone — upgrade a card');
  upgradeBtn.disabled = !run.deck.some((c) => !c.up);
  upgradeBtn.onclick = () => {
    openPicker('Choose a card to upgrade', run.deck.filter((c) => !c.up), (card) => {
      card.up = true;
      sfx.power();
      backToMap(`${cardView(card).displayName} catches the light differently now.`);
    });
  };
  choices.append(healBtn, upgradeBtn);
  wrap.append(choices);
  return wrap;
}

function shopScreen() {
  const { run, shop } = game;
  const wrap = el('div', 'screen');
  wrap.append(topBar(run, barHandlers, floorLabel()));
  wrap.append(el('h2', 'screen-title', "The Peddler's Dry Coat"));
  wrap.append(el('p', 'screen-sub', `"Everything's waterproof except the prices, keeper." You carry ${run.gold} gold.`));
  const grid = el('div', 'shop-grid');
  shop.cards.forEach((card, i) => {
    const price = shopPrice(card);
    const item = el('div', 'shop-item');
    const node = cardElement(card, { small: true, playable: run.gold >= price });
    node.classList.add('card-pick');
    node.onclick = () => {
      if (run.gold < price) return;
      run.gold -= price;
      run.deck.push(makeCard(card.id));
      shop.cards.splice(i, 1);
      sfx.coin();
      render();
    };
    item.append(node);
    const tag = el('span', 'price-tag');
    tag.innerHTML = `${glyphSvg('coin', 20, THEME.gold)} ${price}`;
    item.append(tag);
    grid.append(item);
  });
  wrap.append(grid);

  const choices = el('div', 'choice-row');
  if (shop.relic) {
    const def = relicDef(shop.relic);
    const relicBtn = el('button', 'btn', `${def.name} — ${shop.relicPrice} gold`);
    relicBtn.title = def.text;
    relicBtn.disabled = run.gold < shop.relicPrice;
    relicBtn.onclick = () => {
      run.gold -= shop.relicPrice;
      gainRelic(shop.relic);
      shop.relic = null;
      sfx.coin();
      render();
    };
    choices.append(relicBtn);
  }
  const removeBtn = el('button', 'btn', `Remove a card — ${shop.removePrice} gold`);
  removeBtn.disabled = shop.removed || run.gold < shop.removePrice || run.deck.length <= 5;
  removeBtn.onclick = () => {
    openPicker('Choose a card to leave with the peddler', run.deck, (card) => {
      run.gold -= shop.removePrice;
      run.deck = run.deck.filter((c) => c.uid !== card.uid);
      shop.removed = true;
      sfx.coin();
      render();
    });
  };
  const leaveBtn = el('button', 'btn btn-primary', 'Take the stairs');
  leaveBtn.onclick = () => backToMap('The peddler tips a dry hat as you descend.');
  choices.append(removeBtn, leaveBtn);
  wrap.append(choices);
  return wrap;
}

function eventScreen() {
  const run = game.run;
  const { def, result } = game.event;
  const wrap = el('div', 'screen');
  wrap.append(topBar(run, barHandlers, floorLabel()));
  wrap.append(el('h2', 'screen-title', def.title));
  const panel = el('div', 'panel');
  panel.append(el('p', 'event-text', result ?? def.text));
  wrap.append(panel);
  const choices = el('div', 'choice-row');
  if (result) {
    const go = el('button', 'btn btn-primary', 'Take the stairs');
    go.onclick = () => backToMap('The tower keeps its secrets. So do you.');
    choices.append(go);
  } else {
    for (const choice of def.choices) {
      const btn = el('button', 'btn', choice.label);
      btn.onclick = () => {
        game.event.result = applyEvent(choice.effect);
        if (run.hp <= 0) {
          run.over = 'defeat';
          game.screen = 'end';
          sfx.defeat();
        }
        render();
      };
      choices.append(btn);
    }
  }
  wrap.append(choices);
  return wrap;
}

function applyEvent(effect) {
  const run = game.run;
  const rng = run.rng;
  switch (effect) {
    case 'pool-relic': {
      run.hp -= 6;
      const def = gainRelic(rollRelic(rng, run.relics));
      return def ? `Cold to the elbow. Your fingers close on the ${def.name}. (${def.text})` : 'Cold to the elbow, and nothing but silt.';
    }
    case 'pool-heal':
      run.hp = Math.min(run.maxHp, run.hp + 10);
      return 'It tastes of rain that fell before the tower was built. You feel steadier.';
    case 'cache-gold':
      run.gold += 75;
      return 'Seventy-five gold, counted twice by a careful hand.';
    case 'cache-upgrade': {
      const candidates = run.deck.filter((c) => !c.up);
      if (!candidates.length) return 'Every card you own already gleams.';
      const card = rng.pick(candidates);
      card.up = true;
      return `The whetstone sings along the edge of ${cardView(card).displayName}.`;
    }
    case 'cache-heal':
      run.hp = Math.min(run.maxHp, run.hp + 14);
      return 'Bitter, warm, and exactly what you needed.';
    case 'door-rare': {
      run.hp -= 8;
      const id = rollRewardCard(rng, 3);
      run.deck.push(makeCard(id));
      return `The choir finishes your verse. ${cardView(makeCard(id)).displayName} is written on the door in condensation.`;
    }
    case 'door-gold':
      run.gold += 40;
      return 'They applaud with wet hands and pay the busker.';
    case 'market-trade': {
      const card = rng.pick(run.deck);
      run.deck = run.deck.filter((c) => c.uid !== card.uid);
      run.gold += 60;
      return `The hand takes ${cardView(card).displayName} and leaves sixty gold, still dripping.`;
    }
    case 'market-relic': {
      if (run.gold < 50) return 'The hand withdraws. It can count.';
      run.gold -= 50;
      const def = gainRelic(rollRelic(rng, run.relics));
      return def ? `Fifty gold sinks. The ${def.name} rises. (${def.text})` : 'Fifty gold sinks. Nothing rises.';
    }
    default:
      return 'You walk on. The tower does not mind.';
  }
}

function endScreen() {
  const run = game.run;
  const won = run.over === 'victory';
  const wrap = el('div', 'title-screen');
  const icon = el('div', 'title-lantern');
  icon.innerHTML = glyphSvg(won ? 'sun' : 'wick', 100, won ? THEME.gold : THEME.mist);
  wrap.append(icon);
  const title = el('h1', `game-title${won ? ' victory-title' : ''}`, won ? 'THE LIGHT GOES OUT' : 'THE LIGHT KEEPS YOU');
  wrap.append(title);
  wrap.append(el('p', 'title-blurb', won
    ? 'Vesskar folds like a closing eye. Above you, impossibly far, the sea lets go of the tower. Dawn does the rest.'
    : `On floor ${game.node?.floor ?? '?'} the water closes over another keeper. Somewhere below, the Beacon burns a little brighter.`));
  const stats = el('div', 'end-stats');
  const stat = (value, label) => {
    const node = el('span');
    node.innerHTML = `<b>${value}</b>${label}`;
    return node;
  };
  stats.append(
    stat(run.stats.slain, 'foes slain'),
    stat(run.deck.length, 'cards in deck'),
    stat(run.relics.length, 'relics kept'),
    stat(run.stats.turns, 'turns fought'),
    stat(run.seed, 'run seed'),
  );
  wrap.append(stats);
  const again = el('button', 'big-btn', 'Descend Again');
  again.onclick = () => { ensureAudio(); startRun(freshSeed()); };
  const sameSeed = el('button', 'btn', `Retry seed ${run.seed}`);
  sameSeed.onclick = () => { ensureAudio(); startRun(run.seed); };
  const row = el('div', 'choice-row');
  row.append(again, sameSeed);
  wrap.append(row);
  return wrap;
}

// ---- render root --------------------------------------------------------------

function render() {
  app.replaceChildren();
  const screens = {
    title: titleScreen, map: mapScreen, combat: combatScreen, reward: rewardScreen,
    rest: restScreen, shop: shopScreen, event: eventScreen, end: endScreen,
  };
  app.append((screens[game.screen] ?? titleScreen)());
  if (game.overlay) app.append(overlayElement());
}

bindAudioUnlock(ensureAudio);
bindKeys({
  onCardSlot(i) {
    if (game.screen === 'combat' && game.combat && game.combat.hand[i]) clickCard(game.combat.hand[i]);
  },
  onEndTurn: pressEndTurn,
  onCancel() {
    if (game.overlay) closeOverlay();
    else if (game.selectedUid !== null) { game.selectedUid = null; render(); }
  },
  onDeck() {
    if (game.overlay) closeOverlay();
    else openDeck();
  },
  onMute: barHandlers.onMute,
});

// Screenshot staging: ?shot=combat|map|reward|boss renders that exact moment.
const shotName = new URLSearchParams(location.search).get('shot');
const scenario = shotName ? shotScenario(shotName) : null;
if (scenario) {
  game.run = scenario.run;
  game.combat = scenario.combat ?? null;
  game.node = { floor: scenario.floor, kind: scenario.kind ?? 'combat' };
  game.reward = scenario.cards ? { gold: scenario.gold, cards: scenario.cards, relic: scenario.relic } : null;
  game.screen = scenario.screen;
  game.log = 'Turn 3. The wraith means to hit for 10 — your Block and its Poison say otherwise.';
}
render();
