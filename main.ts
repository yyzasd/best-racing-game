// Ember Ridge GP — the entry program (Node 22, standard library only).
// The game is the static files in game/ beside this file, and the
// screenshots in screenshots/. This program hands them in: it copies
// both folders to the output directory and writes /output/dossier.json
// with the vendored make.fun library, which summarises the game for the
// judge. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The program runs twice in grading and both runs must write the same
// bytes, so it writes nothing but the copied files and the dossier —
// never the current time, never a random value, and it clears the output
// directory first so a stale file from an earlier run cannot leak in.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: the dossier text is capped at 160 KiB, at most
// 4 screenshots of at most 256 KiB each, game/ holds at most 993 files
// and directories and 48 MiB in all, and no path under game/ is longer
// than 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Clear the output directory's CONTENTS, never the directory itself:
// in the grading sandbox /output is a mount point — the program may
// write files inside it but may not delete, rename or recreate /output
// itself (rmSync('/output') fails with EACCES and the run exits 1).
// Locally MAKEFUN_OUTPUT_DIR=out is an ordinary directory, which is why
// the old rmSync(out) worked here but failed in the sandbox. Listing the
// entries and removing each one keeps the mount point intact while still
// guaranteeing no stale file from an earlier run can leak into the
// second, byte-identical run.
mkdirSync(out, { recursive: true });
for (const entry of readdirSync(out)) {
  rmSync(join(out, entry), { recursive: true, force: true });
}
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
