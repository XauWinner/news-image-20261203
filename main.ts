// news-image-20261203 — "Sum up 3 December's world news in one image".
//
// The entry image is a front page drawn at build time (Python/PIL, fully
// controlled text — no generated text to garble) and stored beside this file
// as entry.png. At run time this program only copies it to the output
// directory, so both graded runs write byte-identical output with no network.
//
// Run locally as:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// (Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.)

import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const IMAGE = 'entry.png';
const LIMIT_BYTES = 1_048_576;
const LIMIT_SIDE = 1024;

// ---- image audit (written for this entry) -------------------------------
//
// Reads the whole file once, works out what it is from its magic bytes,
// then walks every PNG chunk verifying its CRC, or every JPEG marker
// through to the end marker, and reports anything that would fail the
// gate: too many bytes, too many pixels, a bad checksum, a truncated
// file, or a format that is neither PNG nor JPEG.

const CRC_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer, start: number, end: number): number {
  let c = 0xffffffff;
  for (let i = start; i < end; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function u32be(buf: Buffer, at: number): number {
  return buf.readUInt32BE(at);
}

interface Audit {
  kind: 'png' | 'jpeg';
  width: number;
  height: number;
  whole: boolean;
}

/** Parse a PNG or JPEG buffer; null when the bytes are neither format. */
function parseImage(buf: Buffer): Audit | null {
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buf.length >= 8 && buf.subarray(0, 8).equals(pngMagic)) {
    let at = 8;
    let width = 0;
    let height = 0;
    let seenEnd = false;
    let whole = true;
    while (at + 12 <= buf.length) {
      const len = u32be(buf, at);
      const type = buf.toString('ascii', at + 4, at + 8);
      const dataEnd = at + 8 + len;
      if (dataEnd + 4 > buf.length) {
        whole = false;
        break;
      }
      const stored = u32be(buf, dataEnd);
      if (crc32(buf, at + 4, dataEnd) !== stored) whole = false;
      if (type === 'IHDR') {
        width = u32be(buf, at + 8);
        height = u32be(buf, at + 12);
      }
      if (type === 'IEND') {
        seenEnd = true;
        at = dataEnd + 4;
        break;
      }
      at = dataEnd + 4;
    }
    return {
      kind: 'png',
      width,
      height,
      whole: whole && seenEnd && at === buf.length,
    };
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    let at = 2;
    let width = 0;
    let height = 0;
    let seenEnd = false;
    while (at + 4 <= buf.length && buf[at] === 0xff) {
      const marker = buf[at + 1]!;
      if (marker === 0xd9) {
        seenEnd = true;
        at += 2;
        break;
      }
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        at += 2;
        continue;
      }
      const len = buf.readUInt16BE(at + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        height = buf.readUInt16BE(at + 5);
        width = buf.readUInt16BE(at + 7);
      }
      if (marker === 0xda) {
        // Start of scan: entropy data follows. Walk it looking for the
        // end marker, skipping stuffed 0xFF00 bytes and restart markers.
        let i = at + 2 + len;
        while (i + 1 < buf.length) {
          if (buf[i] !== 0xff) {
            i += 1;
            continue;
          }
          const next = buf[i + 1]!;
          if (next === 0x00 || (next >= 0xd0 && next <= 0xd7)) {
            i += 2;
            continue;
          }
          if (next === 0xd9) {
            seenEnd = true;
            at = i + 2;
          }
          break;
        }
        break;
      }
      at += 2 + len;
    }
    return { kind: 'jpeg', width, height, whole: seenEnd && at === buf.length };
  }
  return null;
}

/** One line per gate limit the picture breaks; empty when it is fine. */
function auditImage(buf: Buffer): string[] {
  const problems: string[] = [];
  if (buf.length > LIMIT_BYTES) {
    problems.push(
      `${IMAGE} is ${buf.length.toLocaleString('en-US')} bytes (max ${LIMIT_BYTES.toLocaleString('en-US')})`,
    );
  }
  const pic = parseImage(buf);
  if (pic === null) {
    problems.push(`${IMAGE} is neither a PNG nor a JPEG`);
  } else {
    if (!pic.whole) problems.push(`${IMAGE} is truncated or has a bad checksum`);
    if (pic.width < 1 || pic.height < 1) {
      problems.push(`${IMAGE} has no readable dimensions`);
    } else if (pic.width > LIMIT_SIDE || pic.height > LIMIT_SIDE) {
      problems.push(`${IMAGE} is ${pic.width}x${pic.height} pixels (max ${LIMIT_SIDE}x${LIMIT_SIDE})`);
    }
  }
  if (problems.length === 0) return [];
  const facts =
    pic === null
      ? `${buf.length.toLocaleString('en-US')} bytes`
      : `${buf.length.toLocaleString('en-US')} bytes, ${pic.width}x${pic.height} ${pic.kind.toUpperCase()}`;
  return [`main.ts: copied ${IMAGE} (${facts}), but the gate refuses it:`, ...problems.map((p) => `  ${p}`)];
}

// ---- run ------------------------------------------------------------

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, IMAGE);
// An empty MAKEFUN_OUTPUT_DIR is the same as an unset one: fall back to
// the grader's /output instead of crashing on an empty path.
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
mkdirSync(outDir, { recursive: true });
copyFileSync(source, join(outDir, IMAGE));

// Advisory self-audit: if the picture broke a gate limit, say so on stderr
// now instead of finding out at grading time. The copy above already
// succeeded, so this never changes the exit code.
for (const line of auditImage(readFileSync(source))) console.error(line);

