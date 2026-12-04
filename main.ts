// Places this repository's entry.png into the grading output folder.
//
// The artwork itself lives beside this file as entry.png. This program does
// not draw anything: it reads that file, proves it is a whole PNG inside the
// competition limits, and writes the exact same bytes to
// <output dir>/entry.png, then reads the result back and confirms the two
// copies match byte for byte. Running it twice produces identical output
// because a copy has nothing in it that can vary.
//
// The output folder defaults to /output and can be pointed elsewhere with
// MAKEFUN_OUTPUT_DIR. Only the *contents* of that folder are cleared first;
// the folder itself is never removed.

import { createHash } from "node:crypto";
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);
const PNG_IEND_TAIL = Buffer.from([
  0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
]);
const BYTE_LIMIT = 1048576;
const PIXEL_LIMIT = 1024;
const ARTWORK_NAME = "entry.png";

function folderOfThisFile(): string {
  return fileURLToPath(new URL(".", import.meta.url));
}

function outputFolder(): string {
  const override = process.env.MAKEFUN_OUTPUT_DIR;
  return override && override.length > 0 ? override : "/output";
}

function fingerprint(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function confirmPngBytes(bytes: Buffer, label: string): void {
  if (bytes.length === 0) {
    throw new Error(`${label} is empty`);
  }
  if (bytes.length > BYTE_LIMIT) {
    throw new Error(
      `${label} is ${bytes.length} bytes, over the ${BYTE_LIMIT} byte cap`,
    );
  }
  if (
    bytes.length < PNG_SIGNATURE.length ||
    !bytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)
  ) {
    throw new Error(`${label} does not start with the PNG magic bytes`);
  }
  if (bytes.length < 33) {
    throw new Error(`${label} is too short to hold a PNG header`);
  }
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  if (width === 0 || height === 0) {
    throw new Error(`${label} declares a zero pixel dimension`);
  }
  if (width > PIXEL_LIMIT || height > PIXEL_LIMIT) {
    throw new Error(
      `${label} is ${width}x${height}, over the ${PIXEL_LIMIT}x${PIXEL_LIMIT} cap`,
    );
  }
  if (
    bytes.length < PNG_IEND_TAIL.length ||
    !bytes.subarray(bytes.length - PNG_IEND_TAIL.length).equals(PNG_IEND_TAIL)
  ) {
    throw new Error(`${label} does not end with a complete IEND chunk`);
  }
}

function vacateFolder(folder: string): void {
  mkdirSync(folder, { recursive: true });
  for (const name of readdirSync(folder)) {
    rmSync(join(folder, name), { recursive: true, force: true });
  }
}

function placeEntry(): void {
  const here = folderOfThisFile();
  const sourcePath = join(here, ARTWORK_NAME);
  const destFolder = outputFolder();
  const destPath = join(destFolder, ARTWORK_NAME);

  const artwork = readFileSync(sourcePath);
  confirmPngBytes(artwork, sourcePath);

  // Never clear the folder the artwork lives in: if the output folder were
  // the repository itself, emptying it first would delete the source.
  if (resolve(destFolder) === resolve(here)) {
    throw new Error(
      `output folder ${destFolder} is the same folder as ${sourcePath}; refusing to clear it`,
    );
  }

  vacateFolder(destFolder);
  writeFileSync(destPath, artwork);

  const written = readFileSync(destPath);
  if (!written.equals(artwork)) {
    throw new Error(`${destPath} differs from ${sourcePath} after writing`);
  }
  console.log(
    `wrote ${destPath} (${written.length} bytes, sha256 ${fingerprint(written)})`,
  );
}

try {
  placeEntry();
} catch (problem) {
  console.error(
    `entry failed: ${problem instanceof Error ? problem.message : problem}`,
  );
  process.exitCode = 1;
}
