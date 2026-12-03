// Void Velocity — Anti-Grav GP · main.ts (R4, @maseiah990)
// Entrypoint ditulis sendiri di sesi builder R4 ini (pola copy-pattern):
// salin game/ + screenshots/ ke MAKEFUN_OUTPUT_DIR, lalu bangun dossier.json
// deterministik dari pohon yang sudah disalin — tanpa timestamp / random.
// Jalur berbasis fileURLToPath: grader server menjalankan dari cwd asing,
// jadi TIDAK ADA path relatif terhadap cwd di mana pun di file ini.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const gameDir = join(repoRoot, "game");
const shotsDir = join(repoRoot, "screenshots");

const outDir = process.env.MAKEFUN_OUTPUT_DIR;
if (!outDir) {
  throw new Error("main.ts: MAKEFUN_OUTPUT_DIR belum diset — set ke direktori output yang writable.");
}

// Bersihkan ISI direktori output saja — jangan pernah menghapus direktorinya sendiri.
mkdirSync(outDir, { recursive: true });
for (const entry of readdirSync(outDir)) {
  rmSync(join(outDir, entry), { recursive: true, force: true });
}

// Salin game + screenshot apa adanya (copy-pattern; tanpa transformasi).
cpSync(gameDir, join(outDir, "game"), { recursive: true });
cpSync(shotsDir, join(outDir, "screenshots"), { recursive: true });

// Dossier dibangun dari pohon output (yang persis akan dinilai grader),
// supaya byte dossier cocok dengan isi submission — deterministik.
// Catatan R4: caps text 160 KiB / gambar 256 KiB mengikuti gate kit;
// buildDossier membaca game/ + screenshots/ dari root yang diberikan.
const caps = { text_max_bytes: 160 * 1024, images_max_bytes: 256 * 1024 };
const dossier = await buildDossier(outDir, caps);
const bytes: Uint8Array = dossier instanceof Uint8Array ? dossier : new TextEncoder().encode(String(dossier));
writeFileSync(join(outDir, "dossier.json"), bytes);

console.log("void-velocity r4: copied game/ + screenshots/ and wrote dossier.json (" + bytes.length + " bytes) to " + outDir);
