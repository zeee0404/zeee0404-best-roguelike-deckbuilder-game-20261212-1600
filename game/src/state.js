// state.js — a run of Emberwick: the keeper, the deck, and the tower map.
//
// The map is a branching descent of fourteen floors ending at the Hollow
// Beacon. Every run rolls a fresh map from the seed: which rooms exist, how
// the stairs connect, where the elites lurk and where the keeper can rest,
// trade, or gamble on a strange room. Choosing a route — safe rest or greedy
// elite — is half the game.

import { makeRng } from './rng.js';
import { starterDeck } from './cards.js';

export const FLOORS = 14; // rows of rooms; the boss waits below row 14
export const NODE_KINDS = {
  combat: { label: 'Combat', blurb: 'Something is moving in the dark.' },
  elite: { label: 'Elite', blurb: 'A named terror. Rich rewards.' },
  rest: { label: 'Rest', blurb: 'A dry ledge. Heal or hone a card.' },
  shop: { label: 'Shop', blurb: 'A peddler with a dry coat and dry prices.' },
  event: { label: 'Unknown', blurb: 'A door that was not there yesterday.' },
  boss: { label: 'The Hollow Beacon', blurb: 'The light that went out, still burning.' },
};

export function newRun(seed) {
  const rng = makeRng(seed);
  return {
    seed,
    rng,
    hp: 78,
    maxHp: 78,
    gold: 99,
    deck: starterDeck(),
    relics: [],
    map: generateMap(rng),
    at: null, // node id the keeper stands on; null = still at the entrance
    visited: [],
    stats: { slain: 0, cardsPlayed: 0, damageDealt: 0, turns: 0, goldEarned: 0 },
    over: null, // 'victory' | 'defeat'
  };
}

export function generateMap(rng) {
  const rows = [];
  for (let floor = 1; floor <= FLOORS; floor++) {
    const count = floor === 1 ? 3 : rng.weighted([[2, 2], [3, 5], [4, 2]]);
    const cols = rng.sample([0, 1, 2, 3], count).sort((a, b) => a - b);
    rows.push(cols.map((col) => ({
      id: `f${floor}c${col}`,
      floor,
      col,
      // Slight horizontal jitter so the tower does not look like graph paper.
      x: (col + 0.5) / 4 + (rng.next() - 0.5) * 0.05,
      kind: 'combat',
      next: [],
    })));
  }
  const boss = { id: 'boss', floor: FLOORS + 1, col: 1.5, x: 0.5, kind: 'boss', next: [] };
  rows.push([boss]);

  // Stairs: connect each room to nearby rooms below, then repair any room
  // that ended up unreachable or a dead end, so every path can finish.
  for (let r = 0; r < rows.length - 1; r++) {
    for (const node of rows[r]) {
      let below = rows[r + 1].filter((n) => Math.abs(n.col - node.col) <= 1.5);
      if (!below.length) {
        // A row rolled far from this column: stair to the nearest room anyway.
        below = [rows[r + 1].slice().sort((a, b) => Math.abs(a.col - node.col) - Math.abs(b.col - node.col))[0]];
      }
      const chosen = below.filter(() => rng.chance(0.75));
      node.next = (chosen.length ? chosen : [rng.pick(below)]).map((n) => n.id);
    }
    for (const target of rows[r + 1]) {
      if (!rows[r].some((n) => n.next.includes(target.id))) {
        const nearest = rows[r].slice().sort((a, b) => Math.abs(a.col - target.col) - Math.abs(b.col - target.col))[0];
        nearest.next.push(target.id);
      }
    }
  }

  assignKinds(rng, rows);
  const byId = new Map();
  for (const row of rows) for (const node of row) byId.set(node.id, node);
  return { rows, byId, bossId: 'boss' };
}

function assignKinds(rng, rows) {
  for (const row of rows) {
    for (const node of row) {
      if (node.kind === 'boss') continue;
      if (node.floor === 1) node.kind = 'combat';
      else if (node.floor === FLOORS) node.kind = 'rest'; // breathe before the Beacon
      else if (node.floor === 7) node.kind = rng.weighted([['shop', 3], ['combat', 2], ['event', 1]]);
      else {
        node.kind = rng.weighted([
          ['combat', 52],
          ['event', 16],
          ['rest', 12],
          ['shop', 8],
          ['elite', node.floor >= 5 ? 12 : 0],
        ]);
      }
    }
  }
  // Guarantee at least two elites and one shop somewhere on the way down.
  const flat = rows.flat().filter((n) => n.floor >= 5 && n.floor < FLOORS);
  if (flat.filter((n) => n.kind === 'elite').length < 2) {
    for (const node of rng.sample(flat.filter((n) => n.kind === 'combat'), 2)) node.kind = 'elite';
  }
  if (!rows.flat().some((n) => n.kind === 'shop')) {
    const mid = rows[6].find((n) => n.kind === 'combat') ?? rows[6][0];
    mid.kind = 'shop';
  }
}

// Rooms the keeper may enter next: the whole first row from the entrance,
// afterwards only where the stairs lead.
export function reachableNodes(run) {
  if (run.at === null) return run.map.rows[0];
  const here = run.map.byId.get(run.at);
  return here.next.map((id) => run.map.byId.get(id));
}

export function enterNode(run, node) {
  run.at = node.id;
  run.visited.push(node.id);
}

// Strange rooms. Each choice is a small wager: health, gold, deck quality.
export const EVENTS = [
  {
    id: 'tide-pool', title: 'The Tide Pool',
    text: 'A still pool reflects a ceiling that is not above you. Something glints at the bottom.',
    choices: [
      { label: 'Reach in (lose 6 HP, gain a relic)', effect: 'pool-relic' },
      { label: 'Drink (heal 10 HP)', effect: 'pool-heal' },
      { label: 'Walk on', effect: 'nothing' },
    ],
  },
  {
    id: 'old-keeper', title: "The Old Keeper's Cache",
    text: 'A previous keeper left supplies nailed above the waterline, and a note: "Take one. Leave the rest for the next fool."',
    choices: [
      { label: 'Take the gold (+75)', effect: 'cache-gold' },
      { label: 'Take the whetstone (upgrade a random card)', effect: 'cache-upgrade' },
      { label: 'Take the tonic (heal 14 HP)', effect: 'cache-heal' },
    ],
  },
  {
    id: 'singing-door', title: 'The Singing Door',
    text: 'Behind the door, a choir rehearses a song about you. They have the words almost right.',
    choices: [
      { label: 'Listen (gain a rare card, lose 8 HP)', effect: 'door-rare' },
      { label: 'Sing along (gain 40 gold)', effect: 'door-gold' },
      { label: 'Bar the door and leave', effect: 'nothing' },
    ],
  },
  {
    id: 'drowned-market', title: 'The Drowned Market',
    text: 'Stalls under black water, prices chalked on slate. A hand, patiently, holds out a card.',
    choices: [
      { label: 'Trade a card away (remove a random card, +60 gold)', effect: 'market-trade' },
      { label: 'Buy the mystery (pay 50 gold, gain a relic)', effect: 'market-relic' },
      { label: 'Keep your hands dry', effect: 'nothing' },
    ],
  },
];
