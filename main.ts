// "When the Mountain Calls" — hand-in program (Node 22, standard library only).
//
// Stages the entry for the judge: copies the playable game and its renders
// into the output directory, then writes the dossier that make.fun's game
// library derives from those two directories. The gate rebuilds the same
// dossier from the same files and requires the bytes to match, so this file
// does nothing clever — it copies, then asks the library to describe what
// it copied.

import { copyFileSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { buildDossier } from "./vendor/makefun-game.ts";

// Where the finished entry lands. The sandbox gives us a writable /output;
// a local run can point somewhere else with MAKEFUN_OUTPUT_DIR.
const outDir: string = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The repository root is the directory this file lives in, so the program
// works no matter which directory it is started from.
const repoRoot: string = dirname(fileURLToPath(import.meta.url));

// Copy one directory tree onto another, file by file, creating directories
// as needed. No symlinks, no extra files: the gate only accepts plain files.
function stageTree(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const src = join(from, entry.name);
    const dst = join(to, entry.name);
    if (entry.isDirectory()) {
      stageTree(src, dst);
    } else if (entry.isFile()) {
      copyFileSync(src, dst);
    }
    // Anything else (a symlink, a socket) is left out: the gate only
    // accepts plain files, so staging one could never help the entry.
  }
}

// The caps the gate judges by: at most 4 screenshots of 256 KiB each,
// game/ at most 993 entries and 48 MiB, paths at most 1000 bytes, and the
// dossier text capped at 160 KiB. Only the text cap shapes the dossier
// bytes; the rest only refuse input the gate would refuse too.
const dossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
stageTree(join(repoRoot, "game"), join(outDir, "game"));
stageTree(join(repoRoot, "screenshots"), join(outDir, "screenshots"));

writeFileSync(join(outDir, "dossier.json"), buildDossier(outDir, dossierCaps));
