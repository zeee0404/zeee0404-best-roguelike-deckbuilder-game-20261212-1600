// theme.js — the lantern-lit palette, shared by the page and the screenshot
// renderer so both draw the same game in the same colours.
//
// Deep sea-teal stone, warm ember light, parchment cards. Rarity and intent
// colours are chosen to stay legible when a screenshot shrinks to a thumbnail.

export const THEME = {
  abyss: '#07131c', // page background, darkest water
  deep: '#0c2231', // panel background
  stone: '#14344a', // raised stone
  stoneEdge: '#2a5a7a',
  parchment: '#f3e5c3', // card face
  parchmentDim: '#e2cf9f',
  ink: '#2b1d10', // text on parchment
  ember: '#ffb347', // lantern light, energy, highlights
  emberDeep: '#e07b2a',
  flame: '#ff6b4a', // attack red-orange
  tide: '#4fc3d9', // skill teal
  violet: '#b388ff', // power purple
  venom: '#8ee06a', // poison green
  gold: '#ffd94d',
  blood: '#e5484d', // HP
  heal: '#57d977',
  bone: '#e8e3d5', // light text on dark
  mist: '#9db8c6', // secondary text on dark
  common: '#b8c4cc',
  uncommon: '#4fc3d9',
  rare: '#ffd94d',
};

export const RARITY_COLOR = {
  starter: THEME.common,
  common: THEME.common,
  uncommon: THEME.uncommon,
  rare: THEME.rare,
};

export const TYPE_COLOR = {
  attack: THEME.flame,
  skill: THEME.tide,
  power: THEME.violet,
};

// Push the palette into CSS custom properties; index.html styles against them.
export function applyTheme(doc = document) {
  const root = doc.documentElement;
  for (const [name, value] of Object.entries(THEME)) {
    root.style.setProperty(`--${name}`, value);
  }
}
