// cards.js — every card the lantern-keeper can hold, as data.
//
// A card definition is a cost, a type, a rarity, a little painted glyph, and a
// list of effect ops the combat engine interprets (damage, block, poison,
// draw...). The rules text on the card face is generated from those same ops,
// so what a card says is always what it does — including after an upgrade,
// which swaps in the `up` numbers. Synergies live in the pool on purpose:
// poison stacking, block turned into damage, exhaust feeding energy, retain
// holding a plan together, vulnerable setting up a heavy hit.

export const KEYWORD_TEXT = {
  exhaust: 'Exhaust.',
  retain: 'Retain.',
  ethereal: 'Ethereal.',
  innate: 'Innate.',
};

// target: 'enemy' (pick one), 'all', 'random', 'self' (no pick needed).
// needsTarget is derived: any op aimed at one enemy.
export const CARDS = [
  // ---- starter deck -------------------------------------------------------
  { id: 'ember-jab', name: 'Ember Jab', cost: 1, type: 'attack', rarity: 'starter', glyph: 'flame',
    ops: [{ dmg: 7, target: 'enemy' }], up: { ops: [{ dmg: 10, target: 'enemy' }] } },
  { id: 'wick-guard', name: 'Wick Guard', cost: 1, type: 'skill', rarity: 'starter', glyph: 'shield',
    ops: [{ block: 6 }], up: { ops: [{ block: 9 }] } },
  { id: 'lantern-flare', name: 'Lantern Flare', cost: 2, type: 'attack', rarity: 'starter', glyph: 'sun',
    ops: [{ dmg: 9, target: 'enemy' }, { vuln: 1, target: 'enemy' }],
    up: { ops: [{ dmg: 12, target: 'enemy' }, { vuln: 2, target: 'enemy' }] } },
  { id: 'trim-wick', name: 'Trim the Wick', cost: 1, type: 'skill', rarity: 'starter', glyph: 'feather',
    ops: [{ draw: 2 }], up: { cost: 0 } },

  // ---- common -------------------------------------------------------------
  { id: 'cinder-slash', name: 'Cinder Slash', cost: 1, type: 'attack', rarity: 'common', glyph: 'blade',
    ops: [{ dmg: 8, target: 'enemy' }], up: { ops: [{ dmg: 11, target: 'enemy' }] } },
  { id: 'twin-sparks', name: 'Twin Sparks', cost: 1, type: 'attack', rarity: 'common', glyph: 'sparks',
    ops: [{ dmg: 4, hits: 2, target: 'enemy' }], up: { ops: [{ dmg: 5, hits: 2, target: 'enemy' }] } },
  { id: 'heavy-bell', name: 'Heavy Bell', cost: 2, type: 'attack', rarity: 'common', glyph: 'bell',
    ops: [{ dmg: 14, target: 'enemy' }], up: { ops: [{ dmg: 19, target: 'enemy' }] } },
  { id: 'sweeping-arc', name: 'Sweeping Arc', cost: 1, type: 'attack', rarity: 'common', glyph: 'wave',
    ops: [{ dmg: 5, target: 'all' }], up: { ops: [{ dmg: 7, target: 'all' }] } },
  { id: 'gullfeather-dart', name: 'Gullfeather Dart', cost: 0, type: 'attack', rarity: 'common', glyph: 'feather',
    ops: [{ dmg: 3, target: 'enemy' }, { draw: 1 }], up: { ops: [{ dmg: 5, target: 'enemy' }, { draw: 1 }] } },
  { id: 'oilskin-cloak', name: 'Oilskin Cloak', cost: 1, type: 'skill', rarity: 'common', glyph: 'cloak',
    ops: [{ block: 8 }], up: { ops: [{ block: 11 }] } },
  { id: 'sift-ash', name: 'Sift the Ash', cost: 1, type: 'skill', rarity: 'common', glyph: 'ash',
    ops: [{ draw: 2 }, { block: 3 }], up: { ops: [{ draw: 3 }, { block: 3 }] } },
  { id: 'bank-coals', name: 'Bank the Coals', cost: 1, type: 'skill', rarity: 'common', glyph: 'coals', keywords: ['retain'],
    ops: [{ block: 7 }], up: { ops: [{ block: 10 }] } },
  { id: 'kindling', name: 'Kindling', cost: 0, type: 'skill', rarity: 'common', glyph: 'twig', keywords: ['exhaust'],
    ops: [{ energy: 1 }], up: { ops: [{ energy: 2 }] } },
  { id: 'salt-ward', name: 'Salt Ward', cost: 1, type: 'skill', rarity: 'common', glyph: 'ward',
    ops: [{ block: 5 }, { cleanse: 1 }], up: { ops: [{ block: 8 }, { cleanse: 1 }] } },
  { id: 'brinevenom', name: 'Brinevenom', cost: 1, type: 'skill', rarity: 'common', glyph: 'venom',
    ops: [{ poison: 5, target: 'enemy' }], up: { ops: [{ poison: 8, target: 'enemy' }] } },
  { id: 'smoke-veil', name: 'Smoke Veil', cost: 1, type: 'skill', rarity: 'common', glyph: 'smoke',
    ops: [{ weak: 2, target: 'enemy' }, { block: 4 }], up: { ops: [{ weak: 3, target: 'enemy' }, { block: 6 }] } },

  // ---- uncommon -----------------------------------------------------------
  { id: 'bulwark-bash', name: 'Bulwark Bash', cost: 1, type: 'attack', rarity: 'uncommon', glyph: 'shield',
    ops: [{ dmgFromBlock: true, target: 'enemy' }], up: { cost: 0 } },
  { id: 'glass-dagger', name: 'Glass Dagger', cost: 1, type: 'attack', rarity: 'uncommon', glyph: 'dagger',
    ops: [{ dmg: 13, target: 'enemy' }, { loseHp: 2 }], up: { ops: [{ dmg: 17, target: 'enemy' }, { loseHp: 2 }] } },
  { id: 'riptide', name: 'Riptide', cost: 2, type: 'attack', rarity: 'uncommon', glyph: 'wave',
    ops: [{ dmg: 9, target: 'all' }, { weak: 1, target: 'all' }],
    up: { ops: [{ dmg: 12, target: 'all' }, { weak: 2, target: 'all' }] } },
  { id: 'anchor-drop', name: 'Anchor Drop', cost: 2, type: 'attack', rarity: 'uncommon', glyph: 'anchor',
    ops: [{ dmg: 16, target: 'enemy' }, { block: 6 }], up: { ops: [{ dmg: 21, target: 'enemy' }, { block: 8 }] } },
  { id: 'venom-wick', name: 'Venom Wick', cost: 1, type: 'power', rarity: 'uncommon', glyph: 'venom',
    ops: [{ power: 'venomWick', amount: 1 }], up: { ops: [{ power: 'venomWick', amount: 2 }] } },
  { id: 'stoke', name: 'Stoke the Fire', cost: 1, type: 'power', rarity: 'uncommon', glyph: 'flame',
    ops: [{ strength: 2 }], up: { ops: [{ strength: 3 }] } },
  { id: 'iron-mantle', name: 'Iron Mantle', cost: 2, type: 'skill', rarity: 'uncommon', glyph: 'mantle',
    ops: [{ block: 14 }], up: { ops: [{ block: 19 }] } },
  { id: 'ashen-step', name: 'Ashen Step', cost: 1, type: 'skill', rarity: 'uncommon', glyph: 'boot',
    ops: [{ block: 7 }, { draw: 1 }], up: { ops: [{ block: 9 }, { draw: 2 }] } },
  { id: 'flare-signal', name: 'Flare Signal', cost: 1, type: 'skill', rarity: 'uncommon', glyph: 'sun',
    ops: [{ vuln: 2, target: 'all' }], up: { ops: [{ vuln: 3, target: 'all' }] } },
  { id: 'second-wind', name: 'Second Wind', cost: 1, type: 'skill', rarity: 'uncommon', glyph: 'heart', keywords: ['exhaust'],
    ops: [{ heal: 5 }, { block: 5 }], up: { ops: [{ heal: 8 }, { block: 7 }] } },
  { id: 'deep-pockets', name: 'Deep Pockets', cost: 2, type: 'power', rarity: 'uncommon', glyph: 'pocket',
    ops: [{ power: 'deepPockets', amount: 1 }], up: { cost: 1 } },
  { id: 'thorn-mail', name: 'Barnacle Mail', cost: 1, type: 'power', rarity: 'uncommon', glyph: 'shell',
    ops: [{ power: 'thorns', amount: 3 }], up: { ops: [{ power: 'thorns', amount: 5 }] } },
  { id: 'ember-rain', name: 'Ember Rain', cost: 2, type: 'attack', rarity: 'uncommon', glyph: 'rain',
    ops: [{ dmg: 4, hits: 3, target: 'random' }], up: { ops: [{ dmg: 4, hits: 4, target: 'random' }] } },
  { id: 'patient-flame', name: 'Patient Flame', cost: 2, type: 'attack', rarity: 'uncommon', glyph: 'flame', keywords: ['retain'],
    ops: [{ dmg: 18, target: 'enemy' }], up: { ops: [{ dmg: 24, target: 'enemy' }] } },
  { id: 'tideglass', name: 'Tideglass Draught', cost: 1, type: 'skill', rarity: 'uncommon', glyph: 'flask', keywords: ['exhaust'],
    ops: [{ energy: 1 }, { draw: 2 }], up: { ops: [{ energy: 2 }, { draw: 2 }] } },

  // ---- rare ---------------------------------------------------------------
  { id: 'heart-of-beacon', name: 'Heart of the Beacon', cost: 3, type: 'attack', rarity: 'rare', glyph: 'beacon', keywords: ['exhaust'],
    ops: [{ dmg: 24, target: 'all' }], up: { ops: [{ dmg: 32, target: 'all' }] } },
  { id: 'storm-of-embers', name: 'Storm of Embers', cost: 2, type: 'attack', rarity: 'rare', glyph: 'storm',
    ops: [{ dmg: 3, hits: 5, target: 'random' }], up: { ops: [{ dmg: 4, hits: 5, target: 'random' }] } },
  { id: 'leviathan-tooth', name: "Leviathan's Tooth", cost: 2, type: 'attack', rarity: 'rare', glyph: 'tooth',
    ops: [{ dmg: 16, target: 'enemy' }, { poison: 6, target: 'enemy' }],
    up: { ops: [{ dmg: 20, target: 'enemy' }, { poison: 9, target: 'enemy' }] } },
  { id: 'timekeepers-bell', name: "Timekeeper's Bell", cost: 3, type: 'skill', rarity: 'rare', glyph: 'bell', keywords: ['exhaust'],
    ops: [{ energy: 2 }, { draw: 3 }], up: { cost: 2 } },
  { id: 'undying-wick', name: 'Undying Wick', cost: 2, type: 'power', rarity: 'rare', glyph: 'wick',
    ops: [{ power: 'undyingWick', amount: 4 }], up: { ops: [{ power: 'undyingWick', amount: 6 }] } },
  { id: 'mirror-of-tides', name: 'Mirror of Tides', cost: 2, type: 'power', rarity: 'rare', glyph: 'mirror',
    ops: [{ power: 'mirrorTides', amount: 1 }], up: { cost: 1 } },
  { id: 'ashen-heart', name: 'Ashen Heart', cost: 1, type: 'power', rarity: 'rare', glyph: 'heart',
    ops: [{ power: 'ashenHeart', amount: 1 }], up: { cost: 0 } },
  { id: 'phoenix-mantle', name: 'Phoenix Mantle', cost: 3, type: 'power', rarity: 'rare', glyph: 'phoenix',
    ops: [{ power: 'phoenix', amount: 1 }, { heal: 6 }], up: { cost: 2 } },
  { id: 'keepers-ledger', name: "Keeper's Ledger", cost: 1, type: 'power', rarity: 'rare', glyph: 'book', keywords: ['innate'],
    ops: [{ power: 'ledger', amount: 1 }], up: { ops: [{ power: 'ledger', amount: 2 }] } },
];

const BY_ID = new Map(CARDS.map((c) => [c.id, c]));
export function cardDef(id) {
  const def = BY_ID.get(id);
  if (!def) throw new Error(`unknown card ${id}`);
  return def;
}

// A card in a deck/hand is an instance: which definition, upgraded or not,
// plus a uid so the UI can track one physical card across piles.
let nextUid = 1;
export function makeCard(id, upgraded = false) {
  return { id, up: upgraded, uid: nextUid++ };
}

export function starterDeck() {
  return [
    ...Array.from({ length: 4 }, () => makeCard('ember-jab')),
    ...Array.from({ length: 4 }, () => makeCard('wick-guard')),
    makeCard('lantern-flare'),
    makeCard('trim-wick'),
  ];
}

// The effective numbers for an instance (upgrade overrides cost and/or ops).
export function cardView(card) {
  const def = cardDef(card.id);
  const up = card.up ? def.up ?? {} : {};
  return {
    ...def,
    cost: up.cost ?? def.cost,
    ops: up.ops ?? def.ops,
    keywords: def.keywords ?? [],
    upgraded: card.up,
    displayName: def.name + (card.up ? '+' : ''),
  };
}

export function needsTarget(card) {
  return cardView(card).ops.some((op) => op.target === 'enemy');
}

const POWER_TEXT = {
  venomWick: (n) => `Your Attacks apply ${n} Poison.`,
  deepPockets: (n) => `Draw ${n} extra card${n > 1 ? 's' : ''} each turn.`,
  thorns: (n) => `Attackers take ${n} damage.`,
  undyingWick: (n) => `At the start of your turn, gain ${n} Block.`,
  mirrorTides: () => 'Your Block is not removed at the start of your turn.',
  ashenHeart: () => 'Whenever a card Exhausts, gain 1 Energy and draw 1 card.',
  phoenix: () => 'The first time you would die, heal to half health instead.',
  ledger: (n) => `Gain ${n} Strength.`,
};

// Rules text generated from the ops, one clause per line.
export function describeCard(card) {
  const view = cardView(card);
  const lines = [];
  for (const op of view.ops) {
    if (op.dmg) {
      const hits = op.hits ?? 1;
      const amount = hits > 1 ? `${op.dmg} damage ${hits} times` : `${op.dmg} damage`;
      lines.push(`Deal ${amount}${op.target === 'all' ? ' to ALL enemies' : op.target === 'random' ? ' to random enemies' : ''}.`);
    } else if (op.dmgFromBlock) lines.push('Deal damage equal to your Block.');
    else if (op.block) lines.push(`Gain ${op.block} Block.`);
    else if (op.draw) lines.push(`Draw ${op.draw} card${op.draw > 1 ? 's' : ''}.`);
    else if (op.energy) lines.push(`Gain ${op.energy} Energy.`);
    else if (op.poison) lines.push(`Apply ${op.poison} Poison.`);
    else if (op.vuln) lines.push(`Apply ${op.vuln} Vulnerable${op.target === 'all' ? ' to ALL enemies' : ''}.`);
    else if (op.weak) lines.push(`Apply ${op.weak} Weak${op.target === 'all' ? ' to ALL enemies' : ''}.`);
    else if (op.strength) lines.push(`Gain ${op.strength} Strength.`);
    else if (op.heal) lines.push(`Heal ${op.heal} HP.`);
    else if (op.loseHp) lines.push(`Lose ${op.loseHp} HP.`);
    else if (op.cleanse) lines.push('Remove all Weak and Vulnerable from yourself.');
    else if (op.power) lines.push(POWER_TEXT[op.power](op.amount));
  }
  for (const kw of view.keywords) lines.push(KEYWORD_TEXT[kw]);
  return lines;
}

// Reward pool by rarity (starter cards are never offered).
export function rewardPool(rarity) {
  return CARDS.filter((c) => c.rarity === rarity);
}

// Roll one reward card id: mostly common, sometimes uncommon, rarely rare.
// Elite and boss fights shift the odds upward via `luck` (0..2).
export function rollRewardCard(rng, luck = 0) {
  const rarity = rng.weighted([
    ['common', Math.max(20, 62 - luck * 22)],
    ['uncommon', 30 + luck * 10],
    ['rare', 8 + luck * 12],
  ]);
  return rng.pick(rewardPool(rarity)).id;
}

export function shopPrice(card) {
  const base = { common: 45, uncommon: 75, rare: 150, starter: 30 }[cardDef(card.id).rarity];
  return base;
}
