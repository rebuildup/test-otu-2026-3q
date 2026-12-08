#!/usr/bin/env bun
// Measure a character's actual stroke geometry.
//
// The correspondence diagrams need the region and stroke boxes in fractions of
// the character's ink box. Eyeballing those produced wrong coordinates — and
// wrong coordinates hid wrong premises. This measures instead.
//
// It renders the character once, then reports, for each horizontal band, the
// x-ranges where ink is present, and for each vertical band the y-ranges.
// That is the stroke structure: which strokes exist, where they start and
// stop, and which are connected.
//
// Usage:
//   bun run production/web/proposals/_lib/glyph-measure.ts <char> [--bands 16] [--json]
//
// Example output:
//   char: し
//   ink box: x 0.283..1.000  y 0.055..0.906   (of the 520px em box)
//   rows (top to bottom), 16 bands, as fractions of the ink box:
//     band  0  y 0.000..0.063  x 0.406..0.463
//     band  1  y 0.063..0.125  x 0.398..0.455
//     ...
import { spawnSync } from "node:child_process";
import { mkdirSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const args = process.argv.slice(2);
const char = args[0];
if (!char) {
  console.error("usage: bun run production/web/proposals/_lib/glyph-measure.ts <char> [--bands N] [--json] [--save <dir>]");
  process.exit(2);
}
const bandsIdx = args.indexOf("--bands");
const BANDS = bandsIdx >= 0 ? Number(args[bandsIdx + 1]) : 16;
const asJson = args.includes("--json");
const saveIdx = args.indexOf("--save");
const SAVE_DIR = saveIdx >= 0 ? args[saveIdx + 1] : null;

const root = resolve(import.meta.dir, "../../../..");
const work = join(root, ".cache", "glyphmeasure", char);
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });

const capture = spawnSync(
  "bun",
  [
    "run",
    "production/web/tools/capture.ts",
    "--url",
    `production/web/proposals/_lib/glyph.html?g=${encodeURIComponent(char)}`,
    "--out",
    work,
    "--frames",
    "1",
    "--fps",
    "1",
    "--size",
    "520x520",
    "--step",
    "41",
  ],
  { cwd: root, encoding: "utf8", timeout: 180_000 },
);
if (capture.status !== 0) {
  console.error(capture.stdout ?? capture.stderr);
  process.exit(1);
}

const png = join(work, "frames", "frame_000.png");
if (!existsSync(png)) {
  console.error("no frame captured");
  process.exit(1);
}
const raw = spawnSync(
  "ffmpeg",
  ["-v", "quiet", "-i", png, "-f", "rawvideo", "-pix_fmt", "gray", "-"],
  { stdout: "pipe", encoding: "buffer" },
).stdout as Buffer;

const W = 520;
const H = 520;
const at = (x: number, y: number) => raw[y * W + x];
const isInk = (x: number, y: number) => at(x, y) < 128;

// ink box
let minX = W, minY = H, maxX = -1, maxY = -1;
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    if (isInk(x, y)) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
}
if (maxX < 0) {
  console.error("no ink found");
  process.exit(1);
}
const bw = maxX - minX + 1;
const bh = maxY - minY + 1;
const fx = (x: number) => Number(((x - minX) / bw).toFixed(4));
const fy = (y: number) => Number(((y - minY) / bh).toFixed(4));

// row profile: for each band, the contiguous x-ranges that carry ink
const rows: { band: number; y0: number; y1: number; spans: [number, number][] }[] = [];
for (let b = 0; b < BANDS; b++) {
  const y0 = minY + Math.floor((b * bh) / BANDS);
  const y1 = minY + Math.floor(((b + 1) * bh) / BANDS) - 1;
  const spans: [number, number][] = [];
  let runStart = -1;
  for (let x = minX; x <= maxX; x++) {
    let ink = false;
    for (let y = y0; y <= y1 && !ink; y++) if (isInk(x, y)) ink = true;
    if (ink && runStart < 0) runStart = x;
    if (!ink && runStart >= 0) {
      spans.push([fx(runStart), fx(x - 1)]);
      runStart = -1;
    }
  }
  if (runStart >= 0) spans.push([fx(runStart), fx(maxX)]);
  rows.push({ band: b, y0: fy(y0), y1: fy(y1), spans });
}

// column profile
const cols: { band: number; x0: number; x1: number; spans: [number, number][] }[] = [];
for (let b = 0; b < BANDS; b++) {
  const x0 = minX + Math.floor((b * bw) / BANDS);
  const x1 = minX + Math.floor(((b + 1) * bw) / BANDS) - 1;
  const spans: [number, number][] = [];
  let runStart = -1;
  for (let y = minY; y <= maxY; y++) {
    let ink = false;
    for (let x = x0; x <= x1 && !ink; x++) if (isInk(x, y)) ink = true;
    if (ink && runStart < 0) runStart = y;
    if (!ink && runStart >= 0) {
      spans.push([fy(runStart), fy(y - 1)]);
      runStart = -1;
    }
  }
  if (runStart >= 0) spans.push([fy(runStart), fy(maxY)]);
  cols.push({ band: b, x0: fx(x0), x1: fx(x1), spans });
}

const report = {
  char,
  inkBox: { x0: fx(minX), y0: fy(minY), x1: fx(maxX), y1: fy(maxY) },
  rows,
  cols,
};

if (SAVE_DIR) {
  // The measurement is committed. A correspondence diagram claims to place a
  // material on the character's own strokes, so the stroke geometry it claims
  // to use has to be on the record, reproducible from the tool that made it.
  const dir = resolve(SAVE_DIR);
  mkdirSync(dir, { recursive: true });
  const file = join(dir, "measurements.json");
  // One file for every character: the measurements are one kind of thing, and
  // a directory of them would grow past the repository's file-count limit.
  let all: Record<string, unknown> = {};
  if (existsSync(file)) {
    try {
      all = JSON.parse(readFileSync(file, "utf8"));
    } catch {
      all = {};
    }
  }
  all[char] = report;
  writeFileSync(file, JSON.stringify(all, null, 1) + "\n", "utf8");
  console.log(`saved ${file}`);
}

if (asJson) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`char: ${char}`);
  console.log(`ink box (fractions of the em box): x ${fx(minX)}..${fx(maxX)}  y ${fy(minY)}..${fy(maxY)}`);
  console.log("rows (top to bottom) — x spans of ink:");
  for (const r of rows) {
    const s = r.spans.map(([a, b]) => `${a}..${b}`).join("  ");
    console.log(`  band ${String(r.band).padStart(2)}  y ${r.y0.toFixed(3)}..${r.y1.toFixed(3)}  ${s || "(no ink)"}`);
  }
  console.log("columns (left to right) — y spans of ink:");
  for (const c of cols) {
    const s = c.spans.map(([a, b]) => `${a}..${b}`).join("  ");
    console.log(`  band ${String(c.band).padStart(2)}  x ${c.x0.toFixed(3)}..${c.x1.toFixed(3)}  ${s || "(no ink)"}`);
  }
}
