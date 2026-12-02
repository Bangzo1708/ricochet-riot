// RICOCHET RIOT — make.fun entrypoint (Node 22, standard library only).
//
// What this program does, in order:
//   1. Preflight: refuse early, with plain words, when the entry is not
//      shippable (wrong Node, game/index.html missing, no screenshots,
//      a screenshot over the scorer's cap, or a non-image in
//      screenshots/). A bad entry is caught here, on this machine, not
//      by the grader.
//   2. Stage: copy this directory's game/ and screenshots/ into the
//      output directory (/output in the grader, MAKEFUN_OUTPUT_DIR
//      locally), wiping a previous staging first so stale files can
//      never leak into a submission.
//   3. Dossier: build /output/dossier.json with the vendored make.fun
//      library, which is what the judge reads, then print a short
//      summary (game files, screenshots, dossier bytes) to stdout.
//
// Serve the game locally with any static server over game/ (for
// example `python3 -m http.server` from game/), then open
// http://localhost:8000. Screenshots live in screenshots/; the first
// by name is the cover.

import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const MAX_SCREENSHOT_BYTES = 262144;
const MAX_SCREENSHOTS = 4;

// The scorer's own caps (from the kit's reference/gate.json): only
// text_max_bytes shapes the dossier bytes; the rest refuse an entry the
// scorer would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: DOSSIER_MAX_IMAGES, max_bytes: DOSSIER_MAX_BYTES },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const problems: string[] = [];

/** Node 22.18+ is required: the kit's library uses it, and so does this file. */
function checkNode(): void {
  const [major, minor] = process.version.slice(1).split('.').map(Number);
  if (major < 22 || (major === 22 && minor < 18)) {
    problems.push(`node ${process.version} is too old: Node 22.18 or later is required`);
  }
}

/** game/index.html must exist, and game/ must hold only plain files. */
function checkGameTree(): void {
  const gameDir = join(here, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) {
    problems.push('game/index.html is missing: the page a browser opens, at game/\'s root');
    return;
  }
  let files = 0;
  const stack = [gameDir];
  while (stack.length > 0) {
    const dir = stack.pop()!;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) stack.push(path);
      else if (entry.isFile()) files += 1;
      else problems.push(`game/${path.slice(gameDir.length + 1)} is not a plain file`);
    }
  }
  if (files === 0) problems.push('game/ holds no files');
}

/** screenshots/: 3 or 4 real images, each under the scorer's cap. */
function checkScreenshots(): string[] {
  const shotsDir = join(here, 'screenshots');
  const names = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((n) => !n.startsWith('.') && lstatSync(join(shotsDir, n)).isFile()).sort()
    : [];
  if (names.length < 3) problems.push(`screenshots/ holds ${names.length} image(s): 3 or 4 are required`);
  if (names.length > MAX_SCREENSHOTS) problems.push(`screenshots/ holds ${names.length} images: at most ${MAX_SCREENSHOTS}`);
  for (const name of names) {
    const path = join(shotsDir, name);
    const bytes = statSync(path).size;
    if (bytes > MAX_SCREENSHOT_BYTES) {
      problems.push(`screenshots/${name} is ${bytes.toLocaleString('en-US')} bytes (max ${MAX_SCREENSHOT_BYTES.toLocaleString('en-US')})`);
    }
    const head = readFileSync(path).subarray(0, 8);
    const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
  }
  return names;
}

/** game/ must be playable offline: no external URL in any source file. */
function checkNoExternalReferences(): void {
  const gameDir = join(here, 'game');
  const urlPattern = /https?:\/\/|src\s*=\s*["']\/\/|href\s*=\s*["']\/\/|fetch\s*\(|XMLHttpRequest/;
  const stack = [gameDir];
  while (stack.length > 0) {
    const dir = stack.pop()!;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        stack.push(path);
        continue;
      }
      if (!/\.(html|js|mjs|css|json)$/.test(entry.name)) continue;
      const text = readFileSync(path, 'utf8');
      const hit = text.match(urlPattern);
      if (hit) problems.push(`game/${path.slice(gameDir.length + 1)} references the network (${hit[0].trim()}): the game must load only files under game/`);
    }
  }
}

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

checkNode();
checkGameTree();
checkNoExternalReferences();
const shotNames = checkScreenshots();
if (problems.length > 0) {
  fail(`entry is not shippable (${problems.length} problem${problems.length === 1 ? '' : 's'}):\n${problems.map((p) => `  - ${p}`).join('\n')}`);
}

// Stage a clean copy: empty only the CONTENTS of the output directory
// so no stale file survives. The output directory itself (/output in the
// grader) is a mount owned by root and must never be removed, re-created,
// or chmodded — only its entries may be deleted.
if (!existsSync(out)) {
  mkdirSync(out, { recursive: true });
}
for (const entry of readdirSync(out)) {
  rmSync(join(out, entry), { recursive: true, force: true });
}
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
// Normalise modes: cpSync keeps the source's read-only modes (444/555),
// which would block a later run from clearing the staging, and the
// process umask may leave files/dirs unreadable to the judge. Only
// entries inside the output directory are touched, never the directory
// itself.
{
  const stack = [out];
  while (stack.length > 0) {
    const dir = stack.pop()!;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        chmodSync(path, 0o755);
        stack.push(path);
      } else if (entry.isFile()) {
        chmodSync(path, 0o644);
      }
    }
  }
}

// The dossier is the judge's view of the entry; buildDossier refuses
// anything over the scorer's caps, and its error names the first refusal.
let dossier: string;
try {
  dossier = buildDossier(out, caps);
} catch (err) {
  fail(`no dossier.json written: ${err instanceof Error ? err.message : String(err)}`);
}
writeFileSync(join(out, 'dossier.json'), dossier);
chmodSync(join(out, 'dossier.json'), 0o644);

// Summary, so a local run shows at a glance what will be submitted.
let gameFiles = 0;
let gameBytes = 0;
const stack = [join(out, 'game')];
while (stack.length > 0) {
  const dir = stack.pop()!;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) stack.push(path);
    else if (entry.isFile()) {
      gameFiles += 1;
      gameBytes += statSync(path).size;
    }
  }
}
console.log('RICOCHET RIOT staged for submission:');
console.log(`  game/: ${gameFiles} files, ${gameBytes.toLocaleString('en-US')} bytes`);
console.log(`  screenshots/: ${shotNames.join(', ')} (cover: ${shotNames[0]})`);
console.log(`  dossier.json: ${Buffer.byteLength(dossier).toLocaleString('en-US')} bytes -> ${join(out, 'dossier.json')}`);
