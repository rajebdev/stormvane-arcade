// STORMVANE — make.fun entry packager (Node 22, standard library only).
// Copies static game/ files and screenshots/ into the output directory and writes
// dossier.json deterministically using vendor/makefun-game.ts.

import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const REPO_ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const OUTPUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const SUBMISSION_CAPS: DossierCaps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1_000,
};

function ensureWorldReadable(targetPath: string): void {
  const stat = lstatSync(targetPath);
  if (stat.isDirectory()) {
    chmodSync(targetPath, 0o755);
    const entries = readdirSync(targetPath).sort();
    for (const name of entries) {
      ensureWorldReadable(join(targetPath, name));
    }
  } else if (stat.isFile()) {
    chmodSync(targetPath, 0o644);
  }
}

function copyTreeDeterministic(srcDir: string, dstDir: string): void {
  mkdirSync(dstDir, { recursive: true, mode: 0o755 });
  cpSync(srcDir, dstDir, { recursive: true, force: true });
  ensureWorldReadable(dstDir);
}

function main(): void {
  process.umask(0o022);
  mkdirSync(OUTPUT_DIR, { recursive: true, mode: 0o755 });

  const gameSrc = join(REPO_ROOT, 'game');
  const shotsSrc = join(REPO_ROOT, 'screenshots');
  const gameDst = join(OUTPUT_DIR, 'game');
  const shotsDst = join(OUTPUT_DIR, 'screenshots');

  if (!existsSync(gameSrc)) {
    console.error('STORMVANE packager error: missing game/ directory');
    process.exitCode = 1;
    return;
  }
  copyTreeDeterministic(gameSrc, gameDst);

  mkdirSync(shotsDst, { recursive: true, mode: 0o755 });
  if (existsSync(shotsSrc)) {
    copyTreeDeterministic(shotsSrc, shotsDst);
  }

  try {
    const dossierPayload = buildDossier(OUTPUT_DIR, SUBMISSION_CAPS);
    const dossierPath = join(OUTPUT_DIR, 'dossier.json');
    writeFileSync(dossierPath, dossierPayload, { mode: 0o644 });
    chmodSync(dossierPath, 0o644);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`STORMVANE packager refused dossier: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

main();
