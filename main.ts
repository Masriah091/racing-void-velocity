// Void Velocity — the hand-in program (Node 22, standard library only).
//
// The game itself is the static files in game/ (game/index.html plus its ES
// modules, no library, no network request). This program hands it in: it
// copies game/ and screenshots/ from beside this file into the output
// directory (MAKEFUN_OUTPUT_DIR, or /output inside the grader) and writes
// output/dossier.json, the summary the judge reads, with the vendored make.fun
// library. It is deterministic: same files in, same dossier bytes out — no
// timestamps, no randomness anywhere in what it writes.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the game locally with any static server, e.g. from this directory:
//   python3 -m http.server 8135
// then open http://localhost:8135/game/index.html

import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import {
  DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES, type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the dossier's bytes; the
// rest refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in all).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Recursively list every entry under `dir`, as paths relative to it. */
function walkTree(dir: string, rel = ''): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(rel === '' ? dir : join(dir, rel), { withFileTypes: true })) {
    const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
    found.push(path);
    if (entry.isDirectory()) found.push(...walkTree(dir, path));
  }
  return found;
}

/** Format a byte count the way a person reads it. */
function prettyBytes(n: number): string {
  return n.toLocaleString('en-US');
}

/**
 * Every rule the hand-in breaks, one line each — the same checks buildDossier
 * enforces, listed all at once instead of stopping at the first, so a failed
 * local run tells the builder everything to fix in one pass.
 */
function listProblems(dir: string): string[] {
  const problems: string[] = [];
  const gameDir = join(dir, 'game');
  if (!existsSync(gameDir) || !lstatSync(gameDir).isDirectory()) {
    problems.push('dossier: game/ is missing or not a directory (it holds the static game files, index.html at its root)');
  } else {
    const entries = walkTree(gameDir);
    if (entries.length > caps.game_max_files) {
      problems.push(`dossier cap: game/ has ${prettyBytes(entries.length)} files and directories (max ${prettyBytes(caps.game_max_files)})`);
    }
    let totalBytes = 0;
    let indexBytes = -1;
    for (const rel of entries) {
      const full = join(gameDir, rel);
      const st = lstatSync(full);
      if (!st.isFile()) {
        if (!st.isDirectory()) problems.push(`dossier: game/${rel} is a symbolic link or special file (game/ holds plain files and directories only)`);
        continue;
      }
      totalBytes += st.size;
      if (Buffer.byteLength(rel) > GAME_PATH_MAX_BYTES) {
        problems.push(`dossier cap: game/${rel} is a path of ${prettyBytes(Buffer.byteLength(rel))} bytes (max ${prettyBytes(GAME_PATH_MAX_BYTES)})`);
      }
      if (rel === 'index.html') indexBytes = st.size;
    }
    if (totalBytes > caps.game_max_bytes) {
      problems.push(`dossier cap: game/'s files come to ${prettyBytes(totalBytes)} bytes (max ${prettyBytes(caps.game_max_bytes)})`);
    }
    if (indexBytes === -1) problems.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (indexBytes > INDEX_HTML_MAX_BYTES) {
      problems.push(`dossier cap: game/index.html is ${prettyBytes(indexBytes)} bytes (max ${prettyBytes(INDEX_HTML_MAX_BYTES)})`);
    }
  }
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir) || !lstatSync(shotsDir).isDirectory()) {
    problems.push('dossier: screenshots/ is missing or not a directory (it holds the PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
    if (shots.length > maxShots) {
      problems.push(`dossier cap: screenshots/ has ${prettyBytes(shots.length)} files (max ${prettyBytes(maxShots)}): ${shots.join(', ')}`);
    }
    const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const full = join(shotsDir, name);
      const size = lstatSync(full).size;
      if (size > maxShotBytes) {
        problems.push(`dossier cap: screenshots/${name} is ${prettyBytes(size)} bytes (max ${prettyBytes(maxShotBytes)})`);
      }
      const head = readFileSync(full).subarray(0, 8);
      const isPng = head.equals(pngMagic);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) {
        problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
      }
    }
  }
  return problems;
}

mkdirSync(outDir, { recursive: true });
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one found, each path
  // with the cap it is over, and exit 1. The grader keeps a run's output from
  // you, so a local run (above) is where you read this before you submit.
  const problems = listProblems(outDir);
  if (problems.length === 0) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
  } else {
    console.error(
      [
        `main.ts: no dossier.json written: buildDossier refuses this entry (${problems.length === 1 ? '1 reason' : `${problems.length} reasons`}):`,
        ...problems.map((line) => `  ${line}`),
        `(buildDossier stopped at the first it met: ${err.message})`,
      ].join('\n'),
    );
  }
  process.exitCode = 1;
}
