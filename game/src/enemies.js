// enemies.js — the things that live in the drowned tower, and what they plan
// to do next.
//
// Each enemy has a body (a silhouette kind the renderer paints), a health
// range, and a move table. A move is an intent the player can read before it
// lands: a sword with a number, a shield, a curse, a rally. Patterns mix
// fixed sequences (so a boss telegraphs its huge hit two turns early) with
// weighted choices (so no two fights run quite the same).

// Move shapes:
//   { kind:'attack', dmg, hits }        { kind:'block', amount }
//   { kind:'buff', strength }           { kind:'debuff', weak?, vuln? }
//   { kind:'attackDebuff', dmg, weak }  { kind:'summon', id }
//   { kind:'charge' } — telegraph; the following move is the payoff.
export const ENEMIES = {
  'brine-husk': {
    name: 'Brine Husk', body: 'husk', hp: [21, 27], tier: 'normal',
    moves: [
      { kind: 'attack', dmg: 6, weight: 3 },
      { kind: 'block', amount: 6, weight: 1 },
      { kind: 'attack', dmg: 4, hits: 2, weight: 2 },
    ],
  },
  'lantern-moth': {
    name: 'Lantern Moth', body: 'moth', hp: [18, 24], tier: 'normal',
    moves: [
      { kind: 'attack', dmg: 5, weight: 3 },
      { kind: 'debuff', weak: 1, weight: 2 },
      { kind: 'buff', strength: 2, weight: 1 },
    ],
  },
  'rust-crab': {
    name: 'Rust Crab', body: 'crab', hp: [28, 35], tier: 'normal',
    moves: [
      { kind: 'block', amount: 9, weight: 2 },
      { kind: 'attack', dmg: 8, weight: 3 },
      { kind: 'attackDebuff', dmg: 6, weak: 1, weight: 1 },
    ],
  },
  'cinder-imp': {
    name: 'Cinder Imp', body: 'imp', hp: [20, 26], tier: 'normal',
    moves: [
      { kind: 'attack', dmg: 6, weight: 3 },
      { kind: 'attack', dmg: 3, hits: 3, weight: 2 },
      { kind: 'buff', strength: 2, weight: 1 },
    ],
  },
  'drowned-acolyte': {
    name: 'Drowned Acolyte', body: 'acolyte', hp: [25, 32], tier: 'normal',
    moves: [
      { kind: 'debuff', vuln: 1, weight: 2 },
      { kind: 'attack', dmg: 8, weight: 3 },
      { kind: 'block', amount: 8, weight: 1 },
    ],
  },
  'gullwing-harrier': {
    name: 'Gullwing Harrier', body: 'gull', hp: [22, 28], tier: 'normal',
    moves: [
      { kind: 'attack', dmg: 4, hits: 2, weight: 3 },
      { kind: 'attack', dmg: 11, weight: 2 },
    ],
  },
  'bell-wraith': {
    name: 'Bell Wraith', body: 'wraith', hp: [30, 37], tier: 'normal',
    moves: [
      { kind: 'attackDebuff', dmg: 7, weak: 1, weight: 2 },
      { kind: 'attack', dmg: 10, weight: 2 },
      { kind: 'debuff', vuln: 2, weight: 1 },
    ],
  },
  'tide-serpent': {
    name: 'Tide Serpent', body: 'serpent', hp: [39, 47], tier: 'normal',
    moves: [
      { kind: 'attack', dmg: 9, weight: 3 },
      { kind: 'block', amount: 10, weight: 1 },
      { kind: 'attack', dmg: 6, hits: 2, weight: 2 },
    ],
  },
  'oil-slick': {
    name: 'Oil Slick', body: 'slick', hp: [16, 20], tier: 'normal',
    moves: [
      { kind: 'attack', dmg: 5, weight: 2 },
      { kind: 'debuff', weak: 2, weight: 2 },
    ],
  },
  // ---- elites -------------------------------------------------------------
  'anchor-golem': {
    name: 'Anchor Golem', body: 'golem', hp: [70, 82], tier: 'elite',
    sequence: [
      { kind: 'block', amount: 14 },
      { kind: 'attack', dmg: 13 },
      { kind: 'charge' },
      { kind: 'attack', dmg: 22, heavy: true },
      { kind: 'attack', dmg: 9, hits: 2 },
    ],
  },
  'keepers-shadow': {
    name: "Keeper's Shadow", body: 'shadow', hp: [60, 70], tier: 'elite',
    sequence: [
      { kind: 'debuff', weak: 2 },
      { kind: 'attack', dmg: 8, hits: 2 },
      { kind: 'buff', strength: 3 },
      { kind: 'attack', dmg: 13 },
    ],
  },
  'storm-petrel': {
    name: 'Storm Petrel', body: 'petrel', hp: [52, 62], tier: 'elite',
    sequence: [
      { kind: 'attack', dmg: 5, hits: 3 },
      { kind: 'debuff', vuln: 2 },
      { kind: 'attack', dmg: 14 },
      { kind: 'block', amount: 12 },
    ],
  },
  // ---- boss ---------------------------------------------------------------
  'hollow-beacon': {
    name: 'Vesskar, the Hollow Beacon', body: 'beacon', hp: [150, 150], tier: 'boss',
    sequence: [
      { kind: 'summon', id: 'lantern-moth' },
      { kind: 'attack', dmg: 12 },
      { kind: 'debuff', weak: 2, vuln: 1 },
      { kind: 'attack', dmg: 7, hits: 3 },
      { kind: 'charge' },
      { kind: 'attack', dmg: 30, heavy: true },
      { kind: 'buff', strength: 2 },
      { kind: 'attack', dmg: 14 },
    ],
  },
};

export function enemyDef(id) {
  const def = ENEMIES[id];
  if (!def) throw new Error(`unknown enemy ${id}`);
  return def;
}

// Which enemies can appear together, by depth. Early floors are gentle;
// later floors mix bodies that punish one-note decks.
export function encounterFor(rng, floor, kind) {
  if (kind === 'boss') return ['hollow-beacon'];
  if (kind === 'elite') return [rng.pick(['anchor-golem', 'keepers-shadow', 'storm-petrel'])];
  const early = [['brine-husk'], ['lantern-moth', 'lantern-moth'], ['cinder-imp'], ['oil-slick', 'brine-husk']];
  const mid = [
    ['rust-crab'], ['drowned-acolyte', 'lantern-moth'], ['gullwing-harrier', 'cinder-imp'],
    ['bell-wraith'], ['brine-husk', 'brine-husk', 'oil-slick'],
  ];
  const late = [
    ['tide-serpent'], ['bell-wraith', 'drowned-acolyte'], ['rust-crab', 'gullwing-harrier'],
    ['tide-serpent', 'lantern-moth'], ['bell-wraith', 'bell-wraith'],
  ];
  const table = floor <= 4 ? early : floor <= 9 ? mid : late;
  return rng.pick(table).slice();
}

// A live enemy in a fight: rolled HP (scaled a little by depth), statuses,
// and the intent it has already decided on for its next turn.
export function spawnEnemy(rng, id, floor) {
  const def = enemyDef(id);
  const scale = def.tier === 'boss' ? 1 : 1 + Math.max(0, floor - 4) * 0.03;
  const hp = Math.round(rng.int(def.hp[0], def.hp[1]) * scale);
  const enemy = {
    id, name: def.name, body: def.body, tier: def.tier,
    hp, maxHp: hp, block: 0,
    poison: 0, vuln: 0, weak: 0, strength: 0,
    intent: null, moveIndex: 0, lastKind: null,
  };
  enemy.intent = chooseIntent(rng, enemy);
  return enemy;
}

// Decide the next intent now, so the player always plans against a known
// threat. Sequenced enemies (elites, boss) cycle their pattern; the rest
// roll weighted, never repeating a buff or debuff twice in a row.
export function chooseIntent(rng, enemy) {
  const def = enemyDef(enemy.id);
  if (def.sequence) {
    const move = def.sequence[enemy.moveIndex % def.sequence.length];
    enemy.moveIndex += 1;
    return { ...move };
  }
  const options = def.moves.filter(
    (m) => !(m.kind === enemy.lastKind && (m.kind === 'buff' || m.kind === 'debuff')),
  );
  const move = rng.weighted(options.map((m) => [m, m.weight ?? 1]));
  enemy.lastKind = move.kind;
  return { ...move };
}

// The damage an attack intent will actually deal right now, after the
// enemy's Strength and Weak — the number printed over its head.
export function intentDamage(enemy) {
  const move = enemy.intent;
  if (!move || (move.kind !== 'attack' && move.kind !== 'attackDebuff')) return null;
  let per = move.dmg + enemy.strength;
  if (enemy.weak > 0) per = Math.floor(per * 0.75);
  return { per: Math.max(0, per), hits: move.hits ?? 1 };
}

export function intentLabel(enemy) {
  const move = enemy.intent;
  if (!move) return '';
  switch (move.kind) {
    case 'attack':
    case 'attackDebuff': {
      const { per, hits } = intentDamage(enemy);
      return hits > 1 ? `${per}×${hits}` : `${per}`;
    }
    case 'block': return `${move.amount}`;
    case 'buff': return `+${move.strength} STR`;
    case 'debuff': return move.vuln ? `VULN ${move.vuln}` : `WEAK ${move.weak}`;
    case 'charge': return 'CHARGING';
    case 'summon': return 'SUMMON';
    default: return '';
  }
}
