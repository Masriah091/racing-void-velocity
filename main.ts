// Void Velocity — Anti-Grav GP (R2). Entry program for the
// best-racing-game-20261202-2000 competition.
//
// What it does, in order:
//   1. Reads MAKEFUN_OUTPUT_DIR (default /output).
//   2. Copies game/ and screenshots/ from this repository into it.
//   3. Writes /output/dossier.json with buildDossier from the vendored
//      kit module (vendor/makefun-game.ts, copied unchanged from the kit).
//   4. If buildDossier refuses the hand-in, prints its reason and exits 1.
//
// Node 22 stdlib only. No network, no clock, no randomness: two runs over
// the same repository produce byte-identical output. The dossier bytes
// returned by buildDossier are written verbatim; nothing here stamps a
// timestamp or a random value into the hand-in.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = resolve(import.meta.dirname ?? ".");
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

function cleanTarget(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const name of ["game", "screenshots", "dossier.json"]) {
    const target = join(dir, name);
    if (existsSync(target)) rmSync(target, { recursive: true, force: true });
  }
}

function main(): void {
  cleanTarget(outputDir);
  cpSync(join(repoRoot, "game"), join(outputDir, "game"), { recursive: true });
  cpSync(join(repoRoot, "screenshots"), join(outputDir, "screenshots"), { recursive: true });
  const dossier = buildDossier(outputDir, { text_max_bytes: 163840 });
  writeFileSync(join(outputDir, "dossier.json"), dossier);
  console.log("Void Velocity handed in: game/ + screenshots/ + dossier.json -> " + outputDir);
  console.log("dossier.json bytes: " + dossier.length);
}

try {
  main();
} catch (error) {
  console.error("buildDossier refused the hand-in: " + String(error));
  process.exit(1);
}
