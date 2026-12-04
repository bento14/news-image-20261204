// News-image entry: Friday 4 December 2026.
// The finished front page ships beside this file as entry.png; this
// program only places an exact copy of it at the grader's output path.
// Run locally with:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const BYTE_CAP = 1048576;

function paths() {
  const here = dirname(fileURLToPath(import.meta.url));
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  return { source: join(here, "entry.png"), target: join(outDir, "entry.png"), outDir };
}

function checkCap(bytes: Buffer, target: string): void {
  if (bytes.length > BYTE_CAP) {
    throw new Error(`${target} is ${bytes.length} bytes, over the ${BYTE_CAP} byte cap`);
  }
}

function placeEntry(): number {
  const { source, target, outDir } = paths();
  const bytes = readFileSync(source);
  // Fail fast: never write an oversized file to the output directory.
  checkCap(bytes, target);
  mkdirSync(outDir, { recursive: true });
  writeFileSync(target, bytes);
  console.error(`wrote ${target} (${bytes.length} bytes)`);
  return 0;
}

process.exitCode = placeEntry();
