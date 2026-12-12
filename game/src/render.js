// render.js — painting the tower: cards, foes, intents, the map.
//
// Everything is DOM + inline SVG shapes (no image files): card faces are
// parchment with a painted glyph, enemies are bold silhouettes with glowing
// eyes, intents are badges a player can read across the room. The same glyph
// and body path data is reused by the screenshot renderer, so the pictures
// show exactly what the browser draws.

import { cardView, describeCard } from './cards.js';
import { intentLabel } from './enemies.js';
import { relicDef } from './relics.js';
import { NODE_KINDS, reachableNodes } from './state.js';
import { RARITY_COLOR, THEME, TYPE_COLOR } from './theme.js';

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// Simple bold glyphs in a 24x24 box, drawn with currentColor.
export const GLYPH_PATHS = {
  flame: 'M12 2 C14 7 18 9 18 14 a6 6 0 1 1 -12 0 C6 10 9 8 10 5 c1 2 2 3 3 3 C12.5 6 12 4 12 2 Z',
  shield: 'M12 2 L20 5 V12 C20 17 16.5 20.5 12 22 C7.5 20.5 4 17 4 12 V5 Z',
  sun: 'M12 7 a5 5 0 1 1 0 10 a5 5 0 1 1 0 -10 M12 1 v3 M12 20 v3 M1 12 h3 M20 12 h3 M4 4 l2 2 M18 18 l2 2 M20 4 l-2 2 M6 18 l-2 2',
  feather: 'M20 3 C12 4 5 10 4 19 L3 21 L5 20 C14 19 20 12 20 3 Z M4 20 C8 14 13 9 18 6',
  blade: 'M4 20 L16 4 C18 2 21 2 21 2 C21 2 21 6 19 8 L8 19 Z M3 16 l5 5 M6 13 l5 5',
  sparks: 'M12 2 l2 6 6 -2 -5 5 5 4 -6 -1 -2 7 -2 -7 -6 1 5 -4 -5 -5 6 2 Z',
  bell: 'M12 3 a7 7 0 0 1 7 7 c0 5 2 6 2 6 H3 s2 -1 2 -6 a7 7 0 0 1 7 -7 M10 20 a2 2 0 0 0 4 0',
  wave: 'M2 9 C6 5 10 13 14 9 C17 6 20 7 22 9 M2 16 C6 12 10 20 14 16 C17 13 20 14 22 16',
  cloak: 'M12 3 L19 8 L17 21 H7 L5 8 Z M12 3 v18',
  ash: 'M5 20 C5 13 9 8 12 4 C15 8 19 13 19 20 Z M9 20 c1 -3 5 -3 6 0',
  coals: 'M4 18 a4 4 0 0 1 4 -7 a5 5 0 0 1 9 1 a4 4 0 0 1 3 6 Z',
  twig: 'M5 21 C9 14 13 8 20 3 M11 13 l-5 -1 M14 9 l1 -5 M8 17 l-4 0',
  ward: 'M12 2 a8 8 0 1 0 0 16 a8 8 0 0 0 0 -16 M12 6 v8 M8 10 h8',
  venom: 'M12 3 C12 3 6 11 6 15 a6 6 0 0 0 12 0 C18 11 12 3 12 3 Z M9.5 15 a2.5 2.5 0 0 0 2.5 2.5',
  smoke: 'M6 19 a4 4 0 0 1 0 -8 a6 6 0 0 1 11 -2 a4 4 0 0 1 1 8 Z M8 22 h9',
  dagger: 'M18 3 L9 12 L5 11 L6 15 L3 21 L9 18 L10 14 Z M14 6 l4 4',
  anchor: 'M12 3 a2.5 2.5 0 1 1 0 5 a2.5 2.5 0 0 1 0 -5 M12 8 v12 M5 14 a7 7 0 0 0 14 0 M5 14 l-1 -4 M5 14 l4 -1 M19 14 l1 -4 M19 14 l-4 -1',
  mantle: 'M8 3 h8 l3 6 -3 12 H8 L5 9 Z M12 3 v18',
  boot: 'M7 3 h7 v9 l7 4 v5 H7 Z M7 17 h14',
  heart: 'M12 21 C5 15 3 11 3 7.5 A4.5 4.5 0 0 1 12 5 A4.5 4.5 0 0 1 21 7.5 C21 11 19 15 12 21 Z',
  pocket: 'M5 4 h14 l-2 16 a2 2 0 0 1 -2 2 H9 a2 2 0 0 1 -2 -2 Z M5 9 h14',
  shell: 'M12 3 a9 9 0 0 1 9 9 H3 a9 9 0 0 1 9 -9 M12 3 v9 M6 5 l3 7 M18 5 l-3 7 M3 15 h18 l-2 5 H5 Z',
  rain: 'M7 4 v6 M12 3 v7 M17 4 v6 M5 14 l-1 4 M10 14 l-1 4 M15 14 l-1 4 M20 14 l-1 4',
  flask: 'M10 3 h4 M11 3 v6 L6 18 a2.5 2.5 0 0 0 2 4 h8 a2.5 2.5 0 0 0 2 -4 L13 9 V3 M8 15 h8',
  beacon: 'M9 22 L11 8 h2 L15 22 Z M8 8 h8 M12 2 v3 M4 5 l3 2 M20 5 l-3 2 M10 14 h4',
  storm: 'M13 2 L5 13 h5 L9 22 L19 10 h-6 Z',
  tooth: 'M6 3 h12 c1 6 -1 9 -3 12 l-2 6 -2 -5 -2 5 -2 -6 C5 12 5 7 6 3 Z',
  wick: 'M12 2 c2 3 2 5 0 7 c-2 -2 -2 -4 0 -7 M8 22 h8 l-1 -9 h-6 Z',
  mirror: 'M12 3 a7 7 0 1 0 0 14 a7 7 0 0 0 0 -14 M12 17 v5 M8 22 h8 M9 8 l4 5',
  phoenix: 'M12 22 C7 17 4 13 4 8 c3 1 4 3 5 5 C9 8 10 4 14 2 c0 4 1 6 3 8 c1 -1 2 -3 3 -5 c1 7 -3 14 -8 17 Z',
  book: 'M5 3 h13 a1 1 0 0 1 1 1 v17 H6 a1 1 0 0 1 -1 -1 Z M5 17 a1 1 0 0 1 1 -1 h13 M9 7 h6',
  compass: 'M12 3 a9 9 0 1 0 0 18 a9 9 0 0 0 0 -18 M15 9 l-2 6 -4 -2 2 -6 Z',
  pearl: 'M12 7 a5 5 0 1 0 0 10 a5 5 0 0 0 0 -10 M4 18 a9 6 0 0 0 16 0',
  lantern: 'M9 3 h6 M10 3 v3 h4 V3 M8 6 h8 l1 12 H7 Z M12 10 c1.5 2 1.5 4 0 6 c-1.5 -2 -1.5 -4 0 -6 M9 21 h6',
  hook: 'M15 3 a5 5 0 0 1 5 5 c0 4 -4 5 -6 8 a5 5 0 0 1 -9 -3 l3 -1 a2.5 2.5 0 0 0 4 1 c1 -2 5 -3 5 -5 a2.5 2.5 0 0 0 -5 0',
  glass: 'M7 3 h10 l-1 8 a4 4 0 0 1 -8 0 Z M12 15 v5 M8 21 h8',
  key: 'M14 4 a6 6 0 1 0 3 10 L21 18 l-3 3 -3 -1 -1 -3 -3 -1 a6 6 0 0 0 3 -12 Z',
  sword: 'M5 19 L17 5 M17 5 l3 -3 -1 5 M14 8 l3 3 M4 15 l5 5 M3 21 l2 -2',
  curse: 'M12 3 a8 8 0 1 0 0 16 a8 8 0 0 0 0 -16 M9 10 h.1 M15 10 h.1 M9 16 c2 -1.5 4 -1.5 6 0',
  rally: 'M6 21 V4 M6 4 h11 l-3 4 3 4 H6',
  summon: 'M12 4 a5 5 0 1 0 0 10 a5 5 0 0 0 0 -10 M5 21 c1 -4 4 -6 7 -6 s6 2 7 6',
  charge: 'M12 3 a9 9 0 1 0 0 18 a9 9 0 0 0 0 -18 M12 7 v6 l4 2',
  coin: 'M12 3 a9 9 0 1 0 0 18 a9 9 0 0 0 0 -18 M12 7 v10 M15 9.5 c-.6 -1 -1.7 -1.5 -3 -1.5 c-1.8 0 -3 .9 -3 2.2 c0 3 6 1.6 6 4.3 c0 1.3 -1.4 2.2 -3 2.2 c-1.4 0 -2.6 -.6 -3.2 -1.7',
};

export function glyphSvg(name, size = 24, color = 'currentColor') {
  const path = GLYPH_PATHS[name] ?? GLYPH_PATHS.flame;
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
}

// Enemy and keeper silhouettes in a 100x100 box. `eyes` are [x, y, r] glows.
export const BODY_PATHS = {
  keeper: { fill: '#1d4a63', eyes: [[50, 30, 3]],
    d: 'M50 12 a11 11 0 1 1 0 22 a11 11 0 0 1 0 -22 M34 92 L40 44 a12 12 0 0 1 20 0 L66 92 Z M62 52 L78 62 M78 50 h10 l2 16 H76 Z' },
  husk: { fill: '#3f6b5a', eyes: [[42, 34, 3.4], [58, 34, 3.4]],
    d: 'M50 14 a15 15 0 1 1 0 30 a15 15 0 0 1 0 -30 M28 94 L36 50 a16 16 0 0 1 28 0 L72 94 L60 88 L50 96 L40 88 Z M30 58 L14 78 M70 58 L86 78' },
  moth: { fill: '#7a5c9e', eyes: [[44, 42, 3], [56, 42, 3]],
    d: 'M50 34 a10 10 0 1 1 0 20 a10 10 0 0 1 0 -20 M44 44 C26 24 8 26 6 40 C4 56 26 62 44 56 M56 44 C74 24 92 26 94 40 C96 56 74 62 56 56 M42 60 L36 84 M58 60 L64 84 M44 30 C38 18 30 14 24 14 M56 30 C62 18 70 14 76 14' },
  crab: { fill: '#a04a3a', eyes: [[42, 38, 3.2], [58, 38, 3.2]],
    d: 'M22 62 a28 20 0 0 1 56 0 a28 14 0 0 1 -56 0 M18 44 a13 13 0 1 1 10 18 M82 44 a13 13 0 1 0 -10 18 M26 78 L12 92 M40 82 L34 96 M60 82 L66 96 M74 78 L88 92' },
  imp: { fill: '#c25e2e', eyes: [[43, 40, 3.2], [57, 40, 3.2]],
    d: 'M50 22 a14 14 0 1 1 0 28 a14 14 0 0 1 0 -28 M38 26 L26 8 L44 18 M62 26 L74 8 L56 18 M36 88 L42 54 h16 L64 88 L54 82 L46 88 Z M38 58 L18 70 M62 58 L82 70' },
  acolyte: { fill: '#2e5f7a', eyes: [[50, 36, 3.6]],
    d: 'M50 12 C62 20 66 34 64 48 L70 94 H30 L36 48 C34 34 38 20 50 12 Z M38 40 a12 12 0 0 1 24 0 a12 14 0 0 1 -24 0 M64 56 L84 44 M84 30 v28' },
  gull: { fill: '#8fa8b8', eyes: [[58, 34, 3]],
    d: 'M30 66 C34 44 52 30 66 32 L88 40 L68 46 C72 60 62 76 46 78 L30 84 L38 72 Z M38 58 C22 50 10 38 8 24 C24 28 36 38 42 50 M44 80 L40 94 M56 78 L56 94' },
  wraith: { fill: '#4a4a7a', eyes: [[42, 36, 3.4], [58, 36, 3.4]],
    d: 'M50 10 a17 17 0 0 1 17 17 L72 88 L60 78 L50 90 L40 78 L28 88 L33 27 A17 17 0 0 1 50 10 Z M70 44 a10 12 0 0 1 12 12 h-20 a10 12 0 0 1 8 -12' },
  serpent: { fill: '#2e7a6b', eyes: [[66, 26, 3.2]],
    d: 'M18 90 C10 64 34 58 30 40 C27 26 44 16 58 20 L82 12 L74 28 C84 34 78 48 64 46 C48 44 44 58 56 66 C70 76 62 92 44 92 Z' },
  slick: { fill: '#3a3f4a', eyes: [[40, 62, 3], [60, 62, 3]],
    d: 'M14 88 C12 64 30 50 50 50 C70 50 88 64 86 88 C70 82 62 92 50 86 C38 92 30 82 14 88 Z M38 50 C40 38 48 34 52 26 C58 36 62 42 62 50' },
  golem: { fill: '#5a6270', eyes: [[42, 30, 3.4], [58, 30, 3.4]],
    d: 'M34 16 h32 l6 30 -6 48 H34 L28 46 Z M28 30 L8 52 L18 62 L30 48 M72 30 L92 52 L82 62 L70 48 M42 94 v-22 h16 v22 M50 52 v26 M38 66 a12 12 0 0 0 24 0' },
  shadow: { fill: '#23233a', eyes: [[43, 32, 3.2], [57, 32, 3.2]],
    d: 'M50 12 a12 12 0 1 1 0 24 a12 12 0 0 1 0 -24 M32 94 L40 42 a12 12 0 0 1 20 0 L68 94 L58 86 L50 94 L42 86 Z M64 50 L86 34 L90 44 L68 62' },
  petrel: { fill: '#5a7a9e', eyes: [[50, 36, 3.2]],
    d: 'M50 26 a11 11 0 1 1 0 22 a11 11 0 0 1 0 -22 M42 44 C24 34 8 36 2 48 C16 58 32 58 44 54 M58 44 C76 34 92 36 98 48 C84 58 68 58 56 54 M40 62 L34 88 M60 62 L66 88 M44 50 h12 l-2 16 h-8 Z' },
  beacon: { fill: '#6b4a2e', eyes: [[50, 30, 5]],
    d: 'M36 96 L44 34 h12 L64 96 Z M34 34 h32 l-4 -14 H38 Z M50 4 v8 M22 14 l12 8 M78 14 L66 22 M40 58 h20 M38 76 h24 M64 44 L88 62 M36 44 L12 62' },
};

export function bodySvg(kind, size = 150) {
  const body = BODY_PATHS[kind] ?? BODY_PATHS.husk;
  const eyes = body.eyes
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${THEME.ember}"/>`)
    .join('');
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true"><path d="${body.d}" fill="${body.fill}" stroke="rgba(0,0,0,.45)" stroke-width="2" stroke-linejoin="round"/>${eyes}</svg>`;
}

// ---- shared chrome ---------------------------------------------------------

export function topBar(run, handlers, floorLabel) {
  const bar = el('div', 'topbar');
  const left = el('div', 'topbar-left');
  left.innerHTML =
    `<span class="stat hp-stat">${glyphSvg('heart', 20, THEME.blood)} ${run.hp}/${run.maxHp}</span>` +
    `<span class="stat gold-stat">${glyphSvg('coin', 20, THEME.gold)} ${run.gold}</span>` +
    `<span class="stat">${floorLabel}</span>` +
    `<span class="stat seed-stat">Seed ${run.seed}</span>`;
  bar.append(left);

  const relics = el('div', 'relic-row');
  for (const id of run.relics) {
    const def = relicDef(id);
    const chip = el('span', 'relic-chip');
    chip.title = `${def.name} — ${def.text}`;
    chip.innerHTML = glyphSvg(def.glyph, 22, THEME.ember);
    relics.append(chip);
  }
  bar.append(relics);

  const right = el('div', 'topbar-right');
  const deckBtn = el('button', 'bar-btn', `Deck (${run.deck.length})`);
  deckBtn.onclick = () => handlers.onDeck();
  const muteBtn = el('button', 'bar-btn', handlers.muted ? 'Sound: off' : 'Sound: on');
  muteBtn.onclick = () => handlers.onMute();
  right.append(deckBtn, muteBtn);
  bar.append(right);
  return bar;
}

export function hpBar(hp, maxHp, block = 0) {
  const wrap = el('div', 'hp-wrap');
  const bar = el('div', 'hp-bar');
  const fill = el('div', 'hp-fill');
  fill.style.width = `${Math.max(0, Math.min(100, (hp / maxHp) * 100))}%`;
  const label = el('span', 'hp-label', `${hp} / ${maxHp}`);
  bar.append(fill, label);
  wrap.append(bar);
  if (block > 0) {
    const shield = el('span', 'block-badge');
    shield.innerHTML = `${glyphSvg('shield', 18, THEME.tide)} ${block}`;
    wrap.append(shield);
  }
  return wrap;
}

export function statusChips(fighter) {
  const chips = el('div', 'status-row');
  const add = (label, color) => {
    const chip = el('span', 'status-chip', label);
    chip.style.borderColor = color;
    chip.style.color = color;
    chips.append(chip);
  };
  if (fighter.strength) add(`STR ${fighter.strength > 0 ? '+' : ''}${fighter.strength}`, THEME.flame);
  if (fighter.poison) add(`POISON ${fighter.poison}`, THEME.venom);
  if (fighter.vuln) add(`VULN ${fighter.vuln}`, THEME.violet);
  if (fighter.weak) add(`WEAK ${fighter.weak}`, THEME.mist);
  return chips;
}

// ---- cards -----------------------------------------------------------------

export function cardElement(card, { playable = true, selected = false, small = false } = {}) {
  const view = cardView(card);
  const node = el('div', `card card-${view.type}${playable ? '' : ' card-unplayable'}${selected ? ' card-selected' : ''}${small ? ' card-small' : ''}`);
  node.dataset.uid = card.uid;
  node.style.setProperty('--type-color', TYPE_COLOR[view.type]);
  node.style.setProperty('--rarity-color', RARITY_COLOR[view.rarity]);

  const cost = el('div', 'card-cost', String(view.cost));
  const name = el('div', 'card-name', view.displayName);
  const art = el('div', 'card-art');
  art.innerHTML = glyphSvg(view.glyph, small ? 44 : 58, TYPE_COLOR[view.type]);
  const kind = el('div', 'card-kind', `${view.type} · ${view.rarity}`);
  const text = el('div', 'card-text');
  for (const line of describeCard(card)) text.append(el('div', '', line));
  const gem = el('div', 'card-gem');
  node.append(cost, name, art, kind, text, gem);
  return node;
}

// ---- combat ----------------------------------------------------------------

const INTENT_ICON = {
  attack: 'sword', attackDebuff: 'sword', block: 'shield', buff: 'rally',
  debuff: 'curse', charge: 'charge', summon: 'summon',
};

export function intentBadge(enemy) {
  const move = enemy.intent;
  const badge = el('div', `intent intent-${move.kind}`);
  const danger = move.kind === 'attack' || move.kind === 'attackDebuff';
  badge.innerHTML = `${glyphSvg(INTENT_ICON[move.kind] ?? 'sword', 24, danger ? THEME.flame : THEME.tide)}<span>${intentLabel(enemy)}</span>`;
  badge.title = {
    attack: 'Intends to attack', attackDebuff: 'Intends to attack and weaken you',
    block: 'Intends to gain Block', buff: 'Intends to grow stronger',
    debuff: 'Intends to curse you', charge: 'Charging a devastating blow',
    summon: 'Intends to summon help',
  }[move.kind] ?? '';
  return badge;
}

export function enemyElement(enemy, index, { targetable = false } = {}) {
  const node = el('div', `enemy${enemy.hp <= 0 ? ' enemy-dead' : ''}${targetable ? ' enemy-targetable' : ''}`);
  node.dataset.who = String(index);
  node.append(intentBadge(enemy));
  const body = el('div', 'enemy-body');
  body.innerHTML = bodySvg(enemy.body, enemy.tier === 'boss' ? 210 : enemy.tier === 'elite' ? 180 : 150);
  node.append(body);
  node.append(el('div', 'enemy-name', enemy.name));
  node.append(hpBar(Math.max(0, enemy.hp), enemy.maxHp, enemy.block));
  node.append(statusChips(enemy));
  return node;
}

export function keeperElement(player) {
  const node = el('div', 'keeper');
  node.dataset.who = 'player';
  const body = el('div', 'keeper-body');
  body.innerHTML = bodySvg('keeper', 170);
  node.append(body);
  node.append(el('div', 'enemy-name', 'The Lantern-Keeper'));
  node.append(hpBar(Math.max(0, player.hp), player.maxHp, player.block));
  node.append(statusChips(player));
  return node;
}

// ---- map -------------------------------------------------------------------

const NODE_ICON = { combat: 'sword', elite: 'skull', rest: 'flame', shop: 'coin', event: 'curse', boss: 'beacon' };
GLYPH_PATHS.skull = 'M12 3 a8 8 0 0 1 8 8 c0 3 -1.5 4.5 -3 5.5 V20 H7 v-3.5 C5.5 15.5 4 14 4 11 a8 8 0 0 1 8 -8 M9 12 h.1 M15 12 h.1 M12 15 v3';
const NODE_COLOR = {
  combat: THEME.flame, elite: THEME.blood, rest: THEME.heal,
  shop: THEME.gold, event: THEME.violet, boss: THEME.ember,
};

// The branching descent, boss at the bottom. Reachable rooms glow and are
// buttons; visited rooms dim; the road ahead stays visible.
export function mapElement(run, onPick) {
  const wrap = el('div', 'map-wrap');
  const reachable = new Set(reachableNodes(run).map((n) => n.id));
  const rows = run.map.rows;
  const height = rows.length * 64;
  const svgParts = [`<svg class="map-lines" viewBox="0 0 1000 ${height}" preserveAspectRatio="none">`];
  const pos = (node) => ({ x: node.x * 1000, y: (node.floor - 0.5) * 64 });
  for (const row of rows) {
    for (const node of row) {
      for (const nextId of node.next) {
        const a = pos(node);
        const b = pos(run.map.byId.get(nextId));
        const lit = run.visited.includes(node.id) && run.visited.includes(nextId);
        svgParts.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${lit ? THEME.ember : '#2a5a7a'}" stroke-width="${lit ? 4 : 2.5}" stroke-dasharray="7 6" opacity="${lit ? 0.95 : 0.55}"/>`);
      }
    }
  }
  svgParts.push('</svg>');
  const lines = el('div', 'map-lines-holder');
  lines.innerHTML = svgParts.join('');
  lines.style.height = `${height}px`;
  wrap.append(lines);

  const layer = el('div', 'map-nodes');
  layer.style.height = `${height}px`;
  for (const row of rows) {
    for (const node of row) {
      const p = pos(node);
      const isHere = run.at === node.id;
      const canPick = reachable.has(node.id) && !run.over;
      const btn = el('button', `map-node node-${node.kind}${canPick ? ' node-open' : ''}${run.visited.includes(node.id) ? ' node-visited' : ''}${isHere ? ' node-here' : ''}`);
      btn.style.left = `${(p.x / 1000) * 100}%`;
      btn.style.top = `${p.y}px`;
      btn.style.setProperty('--node-color', NODE_COLOR[node.kind]);
      btn.innerHTML = glyphSvg(NODE_ICON[node.kind], node.kind === 'boss' ? 40 : 28, NODE_COLOR[node.kind]);
      btn.title = `${NODE_KINDS[node.kind].label} — ${NODE_KINDS[node.kind].blurb}`;
      btn.disabled = !canPick;
      if (canPick) btn.onclick = () => onPick(node);
      if (node.kind === 'boss') btn.append(el('span', 'boss-label', 'THE HOLLOW BEACON'));
      layer.append(btn);
    }
  }
  wrap.append(layer);
  return wrap;
}

export function mapLegend() {
  const legend = el('div', 'map-legend');
  for (const kind of ['combat', 'elite', 'rest', 'shop', 'event', 'boss']) {
    const item = el('span', 'legend-item');
    item.innerHTML = `${glyphSvg(NODE_ICON[kind], 20, NODE_COLOR[kind])} ${NODE_KINDS[kind].label}`;
    legend.append(item);
  }
  return legend;
}

// Floating combat text over a fighter element.
export function floatText(host, text, className = '') {
  if (!host) return;
  const node = el('div', `float-text ${className}`, text);
  node.style.left = `${38 + Math.random() * 24}%`;
  host.append(node);
  setTimeout(() => node.remove(), 1150);
}
