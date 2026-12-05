// main.ts — hands in NUSANTARA ANTARIKSA: mirrors game/ and screenshots/ into the
// output folder, then writes the dossier the kit library builds from them.
//
// Written from scratch for this entry. The kit library lives at
// vendor/makefun-game.ts (copied from the kit, unchanged); its buildDossier
// reads game/ and screenshots/ out of the folder it is handed.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier as makeDossier } from './vendor/makefun-game.ts';

const KIB = 1024;
const MIB = KIB * KIB;

const TEXT_CAP = 160 * KIB;
const SHOT_CAP = 256 * KIB;
const SHOT_MAX = 4;
const GAME_FILE_CAP = 993;
const GAME_BYTE_CAP = 48 * MIB;

function repoRoot(): string {
  return resolve(dirname(fileURLToPath(import.meta.url)));
}

function outFolder(): string {
  const given = process.env.MAKEFUN_OUTPUT_DIR;
  if (given && given.trim().length > 0) return resolve(given);
  return '/output';
}

function mirrorTree(from: string, to: string): void {
  if (!existsSync(from)) throw new Error(`hand-in: missing folder ${from}`);
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

function handIn(): void {
  const root = repoRoot();
  const out = outFolder();
  mkdirSync(out, { recursive: true });
  mirrorTree(join(root, 'game'), join(out, 'game'));
  mirrorTree(join(root, 'screenshots'), join(out, 'screenshots'));
  const dossier = makeDossier(out, {
    text_max_bytes: TEXT_CAP,
    screenshots: { max: SHOT_MAX, max_bytes: SHOT_CAP },
    game_max_files: GAME_FILE_CAP,
    game_max_bytes: GAME_BYTE_CAP,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`hand-in: wrote ${join(out, 'dossier.json')} (${dossier.length} bytes)`);
}

handIn();
