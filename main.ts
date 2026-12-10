// token-radar-01 entry for yzli9 — Node 22, standard library only.
//
// Run it the way the grader does (from this repository's root):
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json|dir>
//
// What it does, in order:
//   1. Reads the sealed snapshot (default /input/snapshot.json).
//   2. Scores it with the radar-2 model in lib/model.ts — 198 ranked rows:
//      all 40 watchlist protocols, every rankable pre-token protocol below the
//      $50M floor, and the largest rankable pre-token protocols above the floor
//      that the watchlist rule left out. Live-token protocols are never ranked.
//   3. Refuses to write anything if the board would fail the gate
//      (boardIssue in lib/model.ts: coverage, ranks 1..N, implied values
//      non-increasing, farm steps 3..12 of 20..600 chars).
//   4. Writes /output/board.json and /output/data.js (the dashboard's data,
//      same board, so page and file can never disagree).
//   5. Copies dashboard/ and screenshots/ into /output.
//   6. Writes /output/dossier.json last with the vendored buildDossier, so the
//      dossier the judge reads is byte-for-byte the one the scorer rebuilds.
//
// The run is deterministic: same snapshot in, same bytes out, so the grader's
// two runs match. Nothing here touches the network, the environment, or any
// other repository. Boost X (boost-x-daily-20261209-2000) is a separate entry
// and is not touched by this program.

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODEL_VERSION, boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildInsights, insightLines } from './lib/insights.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const TEXT_MAX_BYTES = 65_536;
const SCREENSHOT_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** Read `--name value` or `--name=value` from argv, else the fallback. */
function flag(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  if (i >= 0 && i + 1 < process.argv.length) return process.argv[i + 1]!;
  const eq = process.argv.find((a) => a.startsWith(`--${name}=`));
  return eq === undefined ? fallback : eq.slice(name.length + 3);
}

function fail(message: string, code = 1): never {
  process.stderr.write(`token radar: ${message}\n`);
  process.exit(code);
}

// --- input ---------------------------------------------------------------
const inputArg = flag('input', '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) {
  fail(`no snapshot at ${inputFile}: pass --input <snapshot.json|directory> or mount the sealed /input`, 2);
}
const outDir = flag('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
const { board, radar } = buildRadar(snapshot);
const issue = boardIssue(board, snapshot);
if (issue !== null) fail(`the model wrote a board the gate refuses: ${issue}`);

// --- outputs -------------------------------------------------------------
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
writeFileSync(join(outDir, 'data.js'), dataScript(radar));

/** Copy a directory's top-level regular files into `to`, skipping dot-names. */
function copyDir(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const names: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const path = join(from, name);
    if (!statSync(path).isFile()) continue;
    copyFileSync(path, join(to, name));
    names.push(name);
  }
  return names;
}

const dashFiles = copyDir(join(here, 'dashboard'), join(outDir, 'dashboard'));
if (!dashFiles.includes('index.html')) fail('dashboard/ has no index.html');
const shots = copyDir(join(here, 'screenshots'), join(outDir, 'screenshots'));
if (shots.length < 3) fail(`screenshots/ holds ${shots.length} image${shots.length === 1 ? '' : 's'}: hand in 3 — the board, a detail view and a filtered view`);
for (const name of shots) {
  if (!SCREENSHOT_NAME.test(name)) fail(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters`);
}

// --- dossier, written last so it describes exactly what is in /output ---
writeFileSync(
  join(outDir, 'dossier.json'),
  buildDossier(outDir, { text_max_bytes: TEXT_MAX_BYTES, screenshots: { max: 4, max_bytes: 524_288 }, dashboard: { max_files: 400, max_bytes: 4_194_304 } }),
);

const top = board[0]!;
const insights = buildInsights(board);
process.stdout.write(
  `token radar (${MODEL_VERSION}): ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ${board.length} rows scored (${radar.early_size} early below the floor, ${radar.above_floor_size} above the floor off the watchlist, ${radar.live_size} live-token set aside)\n` +
    `token radar (${MODEL_VERSION}): rank 1 is ${top.name} (${top.slug}) at $${top.implied_value_usd.toLocaleString('en-US')} implied value\n` +
    insightLines(insights).map((line) => `${line}\n`).join('') +
    `token radar (${MODEL_VERSION}): wrote ${join(outDir, 'board.json')}, ${join(outDir, 'data.js')}, ${join(outDir, 'dashboard')} (${dashFiles.length} files), ${join(outDir, 'screenshots')} (${shots.length} images) and ${join(outDir, 'dossier.json')}\n`,
);
