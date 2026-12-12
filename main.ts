// Emberwick — The Lantern Descent: hand-in program for the make.fun roguelike
// deckbuilder bounty.
//
// The game itself is the static site in game/ (index.html plus ES modules, no
// build step, no network). This program's only job is delivery: copy game/ and
// screenshots/ next to this file into the output directory, then ask the
// vendored make.fun library to summarise them as dossier.json for the judge.
//
// Node 22, standard library only — nothing is installed before this runs.
// Locally, MAKEFUN_OUTPUT_DIR stands in for the grader's /output:
//   MAKEFUN_OUTPUT_DIR=out node main.ts
// To play: node serve.ts  (then open the printed localhost address)

import { closeSync, cpSync, existsSync, mkdirSync, openSync, readdirSync, readSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const root = dirname(fileURLToPath(import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's ceilings. Only text_max_bytes shapes the dossier's bytes; the
// rest make buildDossier refuse an entry the gate would refuse anyway, so a
// local run surfaces the problem before submission instead of after.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

// Sanity-check the two input trees before copying anything, so a broken
// checkout fails with a sentence a human can act on.
const gameDir = join(root, 'game');
const shotsDir = join(root, 'screenshots');
if (!existsSync(join(gameDir, 'index.html'))) fail('game/index.html is missing — nothing to hand in.');
const indexBytes = statSync(join(gameDir, 'index.html')).size;
if (indexBytes > 1024 * 1024) fail(`game/index.html is ${indexBytes} bytes, over the 1 MiB cap.`);
if (!existsSync(shotsDir)) fail('screenshots/ is missing — the judge needs pictures of the game.');
const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
if (shots.length === 0) fail('screenshots/ holds no image; the first by name is the cover.');
if (shots.length > caps.screenshots!.max) fail(`screenshots/ holds ${shots.length} images, over the cap of ${caps.screenshots!.max}.`);
for (const name of shots) {
  const bytes = statSync(join(shotsDir, name)).size;
  if (bytes > caps.screenshots!.max_bytes) fail(`screenshots/${name} is ${bytes} bytes, over the ${caps.screenshots!.max_bytes}-byte cap.`);
  // The gate only accepts PNG or JPEG; check the magic bytes now, not later.
  const head = Buffer.alloc(8);
  const fd = openSync(join(shotsDir, name), 'r');
  try { readSync(fd, head, 0, 8, 0); } finally { closeSync(fd); }
  const isPng = head.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  if (!isPng && !isJpeg) fail(`screenshots/${name} is neither a PNG nor a JPEG.`);
}

// Copy fresh: remove any previous hand-in first so stale files from an older
// build can never leak into this one, and two runs write identical bytes.
mkdirSync(output, { recursive: true });
for (const tree of ['game', 'screenshots']) {
  rmSync(join(output, tree), { recursive: true, force: true });
  cpSync(join(root, tree), join(output, tree), { recursive: true });
}

try {
  writeFileSync(join(output, 'dossier.json'), buildDossier(output, caps));
} catch (err) {
  if (err instanceof DossierError) fail(`buildDossier refused this entry: ${err.message}`);
  throw err;
}

console.log(`Handed in game/ plus ${shots.length} screenshots (${shots.join(', ')}) and wrote dossier.json to ${output}.`);
