// Kinetic Clash: World Circuit — main.ts (Node 22, standard library only)
// Hands the game in: copies game/ and screenshots/ from beside this file to
// /output (or MAKEFUN_OUTPUT_DIR outside the grader) and writes
// /output/dossier.json with the vendored make.fun library, as the kit asks.
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest refuse
// an entry the scorer would refuse (too many/large screenshots, game/ too big,
// or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, err));
  process.exitCode = 1;
}

// ---- What main.ts prints when buildDossier refuses ----
// Walk the handed-in tree the way buildDossier does and list every refusal,
// so a local run shows all of them instead of only the first one.

type Entry = { path: string; bytes: number; dir: boolean };

function walkTree(root: string): Entry[] {
  const found: Entry[] = [];
  const stack: string[] = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    const dir = rel === '' ? root : join(root, rel);
    let listing: ReturnType<typeof readdirSync>;
    try {
      listing = readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of listing) {
      const path = rel === '' ? e.name : `${rel}/${e.name}`;
      const full = join(root, path);
      const st = lstatSync(full);
      if (st.isDirectory()) {
        found.push({ path, bytes: 0, dir: true });
        stack.push(path);
      } else if (st.isFile()) {
        found.push({ path, bytes: st.size, dir: false });
      } else {
        found.push({ path, bytes: -1, dir: false });
      }
    }
  }
  return found;
}

function refusalReport(dir: string, err: Error): string {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');

  const gameDir = join(dir, 'game');
  const game = walkTree(gameDir);
  const gameFiles = game.filter((e) => !e.dir);
  if (game.length === 0) found.push('dossier: game/ is missing or not a directory');
  if (game.length > caps.game_max_files) {
    found.push(`dossier cap: game/ has ${n(game.length)} files and directories (max ${n(caps.game_max_files)})`);
  }
  const gameBytes = gameFiles.reduce((sum, f) => sum + Math.max(0, f.bytes), 0);
  if (gameBytes > caps.game_max_bytes) {
    found.push(`dossier cap: game/'s files come to ${n(gameBytes)} bytes (max ${n(caps.game_max_bytes)})`);
  }
  for (const e of game) {
    if (Buffer.byteLength(e.path) > caps.game_path_max_bytes) {
      found.push(`dossier cap: game/${e.path} is a path of ${n(Buffer.byteLength(e.path))} bytes (max ${n(caps.game_path_max_bytes)})`);
    }
    if (e.bytes === -1) found.push(`dossier: game/${e.path} is a symbolic link or special file`);
  }
  const index = gameFiles.find((f) => f.path === 'index.html');
  if (!index) found.push('dossier: game/index.html is missing');
  else if (index.bytes > INDEX_HTML_MAX_BYTES) {
    found.push(`dossier cap: game/index.html is ${n(index.bytes)} bytes (max ${n(INDEX_HTML_MAX_BYTES)})`);
  }

  const shotsDir = join(dir, 'screenshots');
  let shots: string[] = [];
  try {
    shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    found.push('dossier: screenshots/ is missing or not a directory');
  }
  if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > 4) found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max 4): ${shots.join(', ')}`);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const bytes = lstatSync(path).size;
    if (bytes > DOSSIER_MAX_BYTES) {
      found.push(`dossier cap: screenshots/${name} is ${n(bytes)} bytes (max ${n(DOSSIER_MAX_BYTES)})`);
    }
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  void DOSSIER_MAX_IMAGES;

  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
