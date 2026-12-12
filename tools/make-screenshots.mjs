// make-screenshots.mjs — render the four entry screenshots from the game.
//
// No browser is available in this workspace, so the shots are painted with
// @napi-rs/canvas using the game's own modules: the staged states from
// game/src/shots.js (the same ?shot= moments the page renders), the palette
// from theme.js, and the exact glyph/body SVG paths from render.js, laid out
// to mirror index.html's CSS at 1280x800. What the judge sees is what a
// player sees: same cards, same intents, same map.
//
// Run: node tools/make-screenshots.mjs   (needs @napi-rs/canvas installed
// somewhere on NODE_PATH or in ~/workspace/makefun/tools)

import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { cardView, describeCard } from '../game/src/cards.js';
import { intentLabel } from '../game/src/enemies.js';
import { relicDef } from '../game/src/relics.js';
import { BODY_PATHS, GLYPH_PATHS } from '../game/src/render.js';
import { shotScenario } from '../game/src/shots.js';
import { NODE_KINDS, reachableNodes } from '../game/src/state.js';
import { RARITY_COLOR, THEME, TYPE_COLOR } from '../game/src/theme.js';

const require = createRequire(import.meta.url);
let canvasLib;
for (const candidate of ['@napi-rs/canvas', '/home/hatch/workspace/makefun/tools/node_modules/@napi-rs/canvas']) {
  try { canvasLib = require(candidate); break; } catch { /* try next */ }
}
if (!canvasLib) throw new Error('@napi-rs/canvas not found');
const { createCanvas, Path2D } = canvasLib;

const W = 1280;
const H = 800;
const SERIF = 'Georgia, "DejaVu Serif", serif';
const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, '..', 'screenshots');
mkdirSync(outDir, { recursive: true });

// ---- drawing helpers --------------------------------------------------------

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, { size = 20, color = THEME.bone, bold = false, align = 'left', italic = false } = {}) {
  ctx.font = `${italic ? 'italic ' : ''}${bold ? 'bold ' : ''}${size}px ${SERIF}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, maxWidth) {
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

// Stroke a 24x24 glyph path centred at (cx, cy) with the given box size.
function glyph(ctx, name, cx, cy, size, color, lineWidth = 1.8) {
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(size / 24, size / 24);
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(new Path2D(GLYPH_PATHS[name] ?? GLYPH_PATHS.flame));
  ctx.restore();
}

// Fill a 100x100 enemy/keeper silhouette with glowing eyes.
function body(ctx, kind, cx, bottomY, size) {
  const def = BODY_PATHS[kind] ?? BODY_PATHS.husk;
  ctx.save();
  ctx.translate(cx - size / 2, bottomY - size);
  ctx.scale(size / 100, size / 100);
  ctx.fillStyle = def.fill;
  ctx.strokeStyle = 'rgba(0,0,0,.45)';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  const path = new Path2D(def.d);
  ctx.fill(path);
  ctx.stroke(path);
  ctx.fillStyle = THEME.ember;
  for (const [x, y, r] of def.eyes) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function background(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0a1e2e');
  grad.addColorStop(0.55, THEME.abyss);
  grad.addColorStop(1, '#040c13');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, -80, 60, W / 2, -80, 760);
  glow.addColorStop(0, 'rgba(255,179,71,.17)');
  glow.addColorStop(1, 'rgba(255,179,71,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
}

function topBar(ctx, run, floorLabel) {
  roundRect(ctx, 18, 10, W - 36, 54, 14);
  ctx.fillStyle = 'rgba(12,34,49,.92)';
  ctx.fill();
  ctx.strokeStyle = THEME.stoneEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  glyph(ctx, 'heart', 52, 37, 24, THEME.blood);
  text(ctx, `${run.hp}/${run.maxHp}`, 72, 38, { size: 23, bold: true, color: '#ffb3b5' });
  glyph(ctx, 'coin', 190, 37, 24, THEME.gold);
  text(ctx, String(run.gold), 210, 38, { size: 23, bold: true, color: THEME.gold });
  text(ctx, floorLabel, 290, 38, { size: 22, bold: true });
  text(ctx, `Seed ${run.seed}`, 560, 38, { size: 17, color: THEME.mist });
  let x = 752;
  for (const id of run.relics) {
    ctx.beginPath();
    ctx.arc(x, 37, 19, 0, Math.PI * 2);
    ctx.fillStyle = THEME.deep;
    ctx.fill();
    ctx.strokeStyle = THEME.emberDeep;
    ctx.lineWidth = 2;
    ctx.stroke();
    glyph(ctx, relicDef(id).glyph, x, 37, 24, THEME.ember);
    x += 44;
  }
  for (const [label, bx] of [[`Deck (${run.deck.length})`, 1058], ['Sound: on', 1172]]) {
    roundRect(ctx, bx - 52, 20, 104, 34, 9);
    ctx.fillStyle = THEME.stone;
    ctx.fill();
    ctx.strokeStyle = THEME.stoneEdge;
    ctx.stroke();
    text(ctx, label, bx, 38, { size: 16, align: 'center' });
  }
}

function hpBar(ctx, cx, y, hp, maxHp, block) {
  const w = 176;
  roundRect(ctx, cx - w / 2, y, w, 25, 8);
  ctx.fillStyle = '#2a1214';
  ctx.fill();
  const fillW = Math.max(0, Math.min(1, hp / maxHp)) * w;
  if (fillW > 4) {
    roundRect(ctx, cx - w / 2, y, fillW, 25, 8);
    const grad = ctx.createLinearGradient(0, y, 0, y + 25);
    grad.addColorStop(0, '#ff7a7e');
    grad.addColorStop(1, '#a81f24');
    ctx.fillStyle = grad;
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(0,0,0,.7)';
  ctx.stroke();
  text(ctx, `${hp} / ${maxHp}`, cx, y + 13, { size: 17, bold: true, color: '#ffffff', align: 'center' });
  if (block > 0) {
    const bx = cx + w / 2 + 38;
    roundRect(ctx, bx - 34, y - 1, 68, 27, 13);
    ctx.fillStyle = 'rgba(4,14,22,.9)';
    ctx.fill();
    ctx.strokeStyle = THEME.tide;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    glyph(ctx, 'shield', bx - 16, y + 12, 19, THEME.tide);
    text(ctx, String(block), bx + 12, y + 13, { size: 19, bold: true, color: '#bdeef8', align: 'center' });
  }
}

function statusChips(ctx, cx, y, fighter) {
  const chips = [];
  if (fighter.strength) chips.push([`STR ${fighter.strength > 0 ? '+' : ''}${fighter.strength}`, THEME.flame]);
  if (fighter.poison) chips.push([`POISON ${fighter.poison}`, THEME.venom]);
  if (fighter.vuln) chips.push([`VULN ${fighter.vuln}`, THEME.violet]);
  if (fighter.weak) chips.push([`WEAK ${fighter.weak}`, THEME.mist]);
  ctx.font = `bold 14px ${SERIF}`;
  const widths = chips.map(([label]) => ctx.measureText(label).width + 20);
  let x = cx - widths.reduce((a, b) => a + b + 6, -6) / 2;
  chips.forEach(([label, color], i) => {
    roundRect(ctx, x, y, widths[i], 25, 12);
    ctx.fillStyle = 'rgba(4,14,22,.9)';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, label, x + widths[i] / 2, y + 13, { size: 14, bold: true, color, align: 'center' });
    x += widths[i] + 6;
  });
}

const INTENT_ICON = {
  attack: 'sword', attackDebuff: 'sword', block: 'shield', buff: 'rally',
  debuff: 'curse', charge: 'charge', summon: 'summon',
};

function intentBadge(ctx, cx, y, enemy) {
  const move = enemy.intent;
  const danger = move.kind === 'attack' || move.kind === 'attackDebuff';
  const border = danger ? THEME.flame : move.kind === 'charge' ? THEME.blood : THEME.tide;
  const label = intentLabel(enemy);
  ctx.font = `bold 24px ${SERIF}`;
  const w = ctx.measureText(label).width + 58;
  roundRect(ctx, cx - w / 2, y, w, 42, 21);
  ctx.fillStyle = 'rgba(4,14,22,.92)';
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  glyph(ctx, INTENT_ICON[move.kind] ?? 'sword', cx - w / 2 + 24, y + 21, 26, danger ? THEME.flame : THEME.tide);
  text(ctx, label, cx + 14, y + 22, { size: 24, bold: true, color: danger ? '#ffc4b3' : '#bdeef8', align: 'center' });
}

// One parchment card, centred at (cx, cy), optionally tilted like the hand fan.
function drawCard(ctx, card, cx, cy, { w = 172, h = 244, tilt = 0, playable = true } = {}) {
  const view = cardView(card);
  const typeColor = TYPE_COLOR[view.type];
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  if (!playable) ctx.globalAlpha = 0.72;
  ctx.shadowColor = 'rgba(0,0,0,.55)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 10;
  roundRect(ctx, -w / 2, -h / 2, w, h, 14);
  const grad = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  grad.addColorStop(0, '#fbf0d2');
  grad.addColorStop(0.45, THEME.parchment);
  grad.addColorStop(1, THEME.parchmentDim);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = typeColor;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Name (wrapped, up to two lines)
  ctx.font = `bold 19px ${SERIF}`;
  const nameLines = wrapText(ctx, view.displayName, w - 34).slice(0, 2);
  nameLines.forEach((line, i) => {
    text(ctx, line, 0, -h / 2 + 26 + i * 21 - (nameLines.length - 1) * 10, { size: 19, bold: true, color: THEME.ink, align: 'center' });
  });

  // Art window with the card's glyph
  const artY = -h / 2 + 56;
  roundRect(ctx, -w / 2 + 11, artY, w - 22, 72, 9);
  const artGrad = ctx.createLinearGradient(0, artY, 0, artY + 72);
  artGrad.addColorStop(0, '#173d55');
  artGrad.addColorStop(1, '#0c2231');
  ctx.fillStyle = artGrad;
  ctx.fill();
  const artGlow = ctx.createRadialGradient(0, artY + 72, 6, 0, artY + 72, 86);
  artGlow.addColorStop(0, `${typeColor}66`);
  artGlow.addColorStop(1, `${typeColor}00`);
  ctx.fillStyle = artGlow;
  ctx.fill();
  ctx.strokeStyle = 'rgba(43,29,16,.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  glyph(ctx, view.glyph, 0, artY + 36, 56, typeColor, 1.7);

  text(ctx, `${view.type.toUpperCase()} · ${view.rarity.toUpperCase()}`, 0, artY + 88, { size: 13.5, bold: true, color: '#6b5320', align: 'center' });

  // Rules text from the same describeCard the page uses
  ctx.font = `16.5px ${SERIF}`;
  let ty = artY + 112;
  for (const clause of describeCard(card)) {
    for (const line of wrapText(ctx, clause, w - 26)) {
      text(ctx, line, 0, ty, { size: 16.5, color: THEME.ink, align: 'center' });
      ty += 20;
    }
  }

  // Rarity gem
  ctx.save();
  ctx.translate(0, h / 2 - 14);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = RARITY_COLOR[view.rarity];
  ctx.strokeStyle = 'rgba(43,29,16,.6)';
  ctx.lineWidth = 1.5;
  ctx.fillRect(-6.5, -6.5, 13, 13);
  ctx.strokeRect(-6.5, -6.5, 13, 13);
  ctx.restore();

  // Energy cost orb
  const orbX = -w / 2 + 2;
  const orbY = -h / 2 + 2;
  const orbGrad = ctx.createRadialGradient(orbX - 7, orbY - 8, 4, orbX, orbY, 24);
  orbGrad.addColorStop(0, '#ffe2ae');
  orbGrad.addColorStop(0.55, THEME.ember);
  orbGrad.addColorStop(1, THEME.emberDeep);
  ctx.beginPath();
  ctx.arc(orbX, orbY, 22, 0, Math.PI * 2);
  ctx.fillStyle = orbGrad;
  ctx.fill();
  ctx.strokeStyle = '#7a4a12';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  text(ctx, String(view.cost), orbX, orbY + 1, { size: 25, bold: true, color: '#3a2005', align: 'center' });
  ctx.restore();
}

// ---- screens ------------------------------------------------------------------

function combatShot(scenario, floorLabel, logLine) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const { run, combat } = scenario;
  background(ctx);
  topBar(ctx, run, floorLabel);

  // Stage
  roundRect(ctx, 18, 78, W - 36, 392, 18);
  const stageGrad = ctx.createLinearGradient(0, 78, 0, 470);
  stageGrad.addColorStop(0, '#102f45');
  stageGrad.addColorStop(0.58, '#0a2233');
  stageGrad.addColorStop(1, '#061722');
  ctx.fillStyle = stageGrad;
  ctx.fill();
  ctx.save();
  ctx.clip();
  const lanternGlow = ctx.createRadialGradient(250, 420, 30, 250, 420, 430);
  lanternGlow.addColorStop(0, 'rgba(255,179,71,.22)');
  lanternGlow.addColorStop(1, 'rgba(255,179,71,0)');
  ctx.fillStyle = lanternGlow;
  ctx.fillRect(18, 78, W - 36, 392);
  ctx.fillStyle = 'rgba(3,10,16,.85)';
  ctx.fillRect(18, 412, W - 36, 58);
  ctx.fillStyle = 'rgba(79,195,217,.3)';
  ctx.fillRect(18, 410, W - 36, 2);
  ctx.restore();
  roundRect(ctx, 18, 78, W - 36, 392, 18);
  ctx.strokeStyle = THEME.stoneEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Powers + turn banner
  const powerNames = {
    venomWick: 'Venom Wick', deepPockets: 'Deep Pockets', thorns: 'Barnacle Mail',
    undyingWick: 'Undying Wick', mirrorTides: 'Mirror of Tides', ashenHeart: 'Ashen Heart',
    phoenix: 'Phoenix Mantle', ledger: "Keeper's Ledger",
  };
  let px = 38;
  for (const [id, n] of Object.entries(combat.powers).filter(([, v]) => v > 0)) {
    const label = `${powerNames[id] ?? id}${n > 1 ? ` ×${n}` : ''}`;
    ctx.font = `bold 15px ${SERIF}`;
    const w = ctx.measureText(label).width + 28;
    roundRect(ctx, px, 94, w, 30, 15);
    ctx.fillStyle = 'rgba(30,16,52,.9)';
    ctx.fill();
    ctx.strokeStyle = THEME.violet;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, label, px + w / 2, 110, { size: 15, bold: true, color: '#e2d2ff', align: 'center' });
    px += w + 10;
  }
  roundRect(ctx, W - 168, 94, 132, 32, 16);
  ctx.fillStyle = 'rgba(4,14,22,.85)';
  ctx.fill();
  ctx.strokeStyle = THEME.emberDeep;
  ctx.stroke();
  text(ctx, `Turn ${combat.turn}`, W - 102, 111, { size: 19, bold: true, color: THEME.ember, align: 'center' });

  // Keeper
  const keeperX = 225;
  body(ctx, 'keeper', keeperX, 392, 200);
  text(ctx, 'The Lantern-Keeper', keeperX, 406, { size: 19, bold: true, align: 'center' });
  hpBar(ctx, keeperX, 418, Math.max(0, combat.player.hp), combat.player.maxHp, combat.player.block);
  statusChips(ctx, keeperX, 446, combat.player);

  // Enemies
  const enemies = combat.enemies;
  const spread = enemies.length === 1 ? [880] : enemies.length === 2 ? [760, 1040] : [640, 880, 1120];
  enemies.forEach((enemy, i) => {
    const cx = spread[i];
    const size = enemy.tier === 'boss' ? 248 : enemy.tier === 'elite' ? 205 : 186;
    intentBadge(ctx, cx, 118, enemy);
    body(ctx, enemy.body, cx, 392, size);
    text(ctx, enemy.name, cx, 406, { size: 19, bold: true, align: 'center' });
    hpBar(ctx, cx, 418, Math.max(0, enemy.hp), enemy.maxHp, enemy.block);
    statusChips(ctx, cx, 446, enemy);
  });

  text(ctx, logLine, W / 2, 492, { size: 18, italic: true, color: THEME.mist, align: 'center' });

  // Energy orb
  const orbGrad = ctx.createRadialGradient(66, 618, 10, 84, 648, 56);
  orbGrad.addColorStop(0, '#ffe9bb');
  orbGrad.addColorStop(0.52, THEME.ember);
  orbGrad.addColorStop(0.82, THEME.emberDeep);
  orbGrad.addColorStop(1, '#8a4d10');
  ctx.beginPath();
  ctx.arc(84, 648, 53, 0, Math.PI * 2);
  ctx.fillStyle = orbGrad;
  ctx.fill();
  ctx.strokeStyle = '#ffe2ae';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, `${combat.player.energy}/${combat.player.maxEnergy}`, 84, 640, { size: 38, bold: true, color: '#3a2005', align: 'center' });
  text(ctx, 'ENERGY', 84, 670, { size: 13, bold: true, color: '#3a2005', align: 'center' });

  // Piles
  text(ctx, String(combat.drawPile.length), 178, 632, { size: 30, bold: true, align: 'center' });
  text(ctx, 'Draw pile', 178, 660, { size: 15, color: THEME.mist, align: 'center' });
  text(ctx, String(combat.discard.length), 1052, 622, { size: 30, bold: true, align: 'center' });
  text(ctx, 'Discard', 1052, 648, { size: 15, color: THEME.mist, align: 'center' });
  text(ctx, `${combat.exhaust.length} exhausted`, 1052, 670, { size: 15, color: THEME.mist, align: 'center' });

  // Hand, fanned like the page
  const hand = combat.hand;
  const handCx = 618;
  const spacing = hand.length > 1 ? Math.min(146, 720 / hand.length) : 0;
  hand.forEach((card, i) => {
    const offset = i - (hand.length - 1) / 2;
    drawCard(ctx, card, handCx + offset * spacing, 652 + Math.abs(offset) * 8, {
      w: 160, h: 234,
      tilt: offset * 0.055,
      playable: cardView(card).cost <= combat.player.energy,
    });
  });

  // End turn
  roundRect(ctx, 1112, 606, 148, 72, 16);
  const endGrad = ctx.createLinearGradient(0, 606, 0, 678);
  endGrad.addColorStop(0, '#a8e6f5');
  endGrad.addColorStop(1, THEME.tide);
  ctx.fillStyle = endGrad;
  ctx.fill();
  ctx.strokeStyle = '#d6f4fb';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  text(ctx, 'End Turn', 1186, 643, { size: 24, bold: true, color: '#06222b', align: 'center' });

  return canvas;
}

function mapShot(scenario) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const { run } = scenario;
  background(ctx);
  topBar(ctx, run, `Floor ${scenario.floor}`);
  text(ctx, 'Deeper, Keeper', W / 2, 106, { size: 40, bold: true, color: THEME.ember, align: 'center' });
  text(ctx, 'Choose a room. The glowing ones are within reach — the Beacon waits below.', W / 2, 140, { size: 19, color: THEME.mist, align: 'center' });

  const panelX = 210;
  const panelY = 162;
  const panelW = W - panelX * 2;
  const panelH = 538;
  roundRect(ctx, panelX, panelY, panelW, panelH, 18);
  const grad = ctx.createLinearGradient(0, panelY, 0, panelY + panelH);
  grad.addColorStop(0, '#0d2a3f');
  grad.addColorStop(1, '#061722');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = THEME.stoneEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const rows = run.map.rows;
  const rowH = panelH / rows.length;
  const pos = (node) => ({ x: panelX + 70 + node.x * (panelW - 140), y: panelY + (node.floor - 0.5) * rowH });
  const reachable = new Set(reachableNodes(run).map((n) => n.id));
  const NODE_ICON = { combat: 'sword', elite: 'skull', rest: 'flame', shop: 'coin', event: 'curse', boss: 'beacon' };
  const NODE_COLOR = { combat: THEME.flame, elite: THEME.blood, rest: THEME.heal, shop: THEME.gold, event: THEME.violet, boss: THEME.ember };

  ctx.save();
  ctx.setLineDash([6, 5]);
  for (const row of rows) {
    for (const node of row) {
      for (const nextId of node.next) {
        const a = pos(node);
        const b = pos(run.map.byId.get(nextId));
        const lit = run.visited.includes(node.id) && run.visited.includes(nextId);
        ctx.strokeStyle = lit ? THEME.ember : 'rgba(42,90,122,.65)';
        ctx.lineWidth = lit ? 3.5 : 2.2;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  }
  ctx.restore();

  for (const row of rows) {
    for (const node of row) {
      const p = pos(node);
      const isBoss = node.kind === 'boss';
      const r = isBoss ? 34 : 19;
      const open = reachable.has(node.id);
      const visited = run.visited.includes(node.id);
      const here = run.at === node.id;
      ctx.globalAlpha = open || visited || isBoss ? 1 : 0.62;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      const nodeGrad = ctx.createRadialGradient(p.x - r / 3, p.y - r / 3, 4, p.x, p.y, r);
      nodeGrad.addColorStop(0, '#1d4a63');
      nodeGrad.addColorStop(1, THEME.deep);
      ctx.fillStyle = nodeGrad;
      ctx.fill();
      ctx.strokeStyle = here ? THEME.ember : open ? NODE_COLOR[node.kind] : visited ? THEME.emberDeep : THEME.stoneEdge;
      ctx.lineWidth = here || open ? 3.2 : 2.2;
      if (here || open) {
        ctx.shadowColor = here ? THEME.ember : NODE_COLOR[node.kind];
        ctx.shadowBlur = 16;
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      glyph(ctx, NODE_ICON[node.kind], p.x, p.y, isBoss ? 44 : 27, NODE_COLOR[node.kind]);
      ctx.globalAlpha = 1;
      if (isBoss) text(ctx, 'THE HOLLOW BEACON', p.x, p.y + r + 16, { size: 16, bold: true, color: THEME.ember, align: 'center' });
    }
  }

  // Legend
  const kinds = ['combat', 'elite', 'rest', 'shop', 'event', 'boss'];
  ctx.font = `16.5px ${SERIF}`;
  const widths = kinds.map((k) => ctx.measureText(NODE_KINDS[k].label).width + 34);
  let x = W / 2 - widths.reduce((a, b) => a + b + 22, -22) / 2;
  kinds.forEach((kind, i) => {
    glyph(ctx, NODE_ICON[kind], x + 10, 770, 21, NODE_COLOR[kind]);
    text(ctx, NODE_KINDS[kind].label, x + 26, 771, { size: 16.5, color: THEME.mist });
    x += widths[i] + 22;
  });
  return canvas;
}

function rewardShot(scenario) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const { run } = scenario;
  background(ctx);
  topBar(ctx, run, `Floor ${scenario.floor} · Elite`);
  text(ctx, 'The Stair Is Clear', W / 2, 122, { size: 44, bold: true, color: THEME.ember, align: 'center' });
  glyph(ctx, 'coin', W / 2 - 74, 168, 27, THEME.gold);
  text(ctx, `+${scenario.gold} gold`, W / 2 - 52, 169, { size: 25, bold: true, color: THEME.gold });
  if (scenario.relic) {
    const def = relicDef(scenario.relic);
    glyph(ctx, def.glyph, 268, 222, 42, THEME.ember);
    text(ctx, `${def.name} — ${def.text}`, 300, 223, { size: 21 });
  }
  text(ctx, 'Add one card to your deck — or keep it lean and skip.', W / 2, 272, { size: 20, color: THEME.mist, align: 'center' });
  scenario.cards.forEach((card, i) => {
    drawCard(ctx, card, W / 2 + (i - 1) * 252, 468, { w: 196, h: 278 });
  });
  roundRect(ctx, W / 2 - 170, 648, 340, 52, 11);
  ctx.fillStyle = THEME.stone;
  ctx.fill();
  ctx.strokeStyle = THEME.stoneEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, 'Skip — keep the deck lean', W / 2, 675, { size: 20, align: 'center' });
  return canvas;
}

// ---- render all four ----------------------------------------------------------

const shots = [
  ['1-combat.jpg', () => combatShot(shotScenario('combat'), 'Floor 6 · Combat',
    'Turn 3. The wraith means to hit for 10 — your Block and its Poison say otherwise.')],
  ['2-map.jpg', () => mapShot(shotScenario('map'))],
  ['3-reward.jpg', () => rewardShot(shotScenario('reward'))],
  ['4-boss.jpg', () => combatShot(shotScenario('boss'), 'The Hollow Beacon',
    'Vesskar gathers its hollow light. Thirty-two damage is coming — unless the Poison finishes first.')],
];

for (const [name, render] of shots) {
  const canvas = render();
  let quality = 86;
  let buffer = canvas.toBuffer('image/jpeg', quality);
  while (buffer.length > 250 * 1024 && quality > 40) {
    quality -= 8;
    buffer = canvas.toBuffer('image/jpeg', quality);
  }
  writeFileSync(join(outDir, name), buffer);
  console.log(`${name}: ${W}x${H}, ${buffer.length} bytes, jpeg q${quality}`);
}
