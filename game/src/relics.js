// relics.js — keepsakes the keeper picks up on the way down.
//
// Relics are run-long passive rules. Each one hooks a named moment in the
// combat engine (combat start, turn start, card exhausted, enemy slain...),
// so a relic plus the right cards bends a whole run around itself.

export const RELICS = [
  { id: 'brass-compass', name: 'Brass Compass', glyph: 'compass',
    text: 'At the start of combat, draw 2 extra cards.' },
  { id: 'ember-heart', name: 'Ember Heart', glyph: 'heart',
    text: 'Heal 6 HP after each combat.' },
  { id: 'tide-pearl', name: 'Tide Pearl', glyph: 'pearl',
    text: 'Gain 1 extra Energy on your first turn of each combat.' },
  { id: 'iron-lantern', name: 'Iron Lantern', glyph: 'lantern',
    text: 'At the start of each turn, gain 3 Block.' },
  { id: 'venom-vial', name: 'Venom Vial', glyph: 'flask',
    text: 'Enemies start combat with 3 Poison.' },
  { id: 'gilded-hook', name: 'Gilded Hook', glyph: 'hook',
    text: 'Gain 25% more gold from combat.' },
  { id: 'ashen-pocket', name: 'Ashen Pocket', glyph: 'pocket',
    text: 'Whenever a card Exhausts, gain 2 Block.' },
  { id: 'storm-glass', name: 'Storm Glass', glyph: 'glass',
    text: 'Your first Attack each combat deals 8 extra damage.' },
  { id: 'keepers-key', name: "Keeper's Key", glyph: 'key',
    text: 'Rest sites also let you upgrade a card for free after healing.' },
  { id: 'drowned-bell', name: 'Drowned Bell', glyph: 'bell',
    text: 'At the start of combat, apply 1 Vulnerable to ALL enemies.' },
  { id: 'salt-crust', name: 'Salt Crust', glyph: 'shell',
    text: 'Raise your max HP by 12.' },
  { id: 'second-flame', name: 'Second Flame', glyph: 'flame',
    text: 'Gain 1 extra Energy every turn. The tower notices you: enemies have +10% HP.' },
];

const BY_ID = new Map(RELICS.map((r) => [r.id, r]));
export function relicDef(id) {
  return BY_ID.get(id);
}

// Offer relics the player does not already own.
export function rollRelic(rng, owned) {
  const pool = RELICS.filter((r) => !owned.includes(r.id));
  return pool.length ? rng.pick(pool).id : null;
}
