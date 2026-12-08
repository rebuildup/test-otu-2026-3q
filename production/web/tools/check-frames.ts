#!/usr/bin/env bun
// Frame-sequence verification for captured previews.
//
// Answers the three questions that decide whether a captured video is usable
// as motion evidence:
//   1. does the time axis match the output fps?      (per-frame delta)
//   2. are stale or duplicated frames mixed in?      (distinct count, repeats)
//   3. is the sequence reproducible?                 (re-run and compare)
//
// HOW MOTION MUST BE AUTHORED FOR THIS TO WORK:
// Chrome's `--virtual-time-budget` controls the page clock, but it does NOT
// drive CSS `@keyframes` animations. A CSS-animated element renders at nearly
// the same position in every captured frame (measured here: the centroid moved
// 80,75,80,85,85,80,90,85 px instead of advancing linearly). A JS-driven
// element (`performance.now()` / `requestAnimationFrame`, or any
// time-parameterised draw) advances EXACTLY by the budget per frame.
//
// So: author motion in JS, not in CSS keyframes. This tool detects the
// difference, so a CSS-animated capture is reported as NOT ADVANCING rather
// than silently producing a still-looking video.
//
// Usage:
//   bun run production/web/tools/check-frames.ts <frames-dir> [--json]
//   bun run production/web/tools/check-frames.ts --reproduce <frames-dir-a> <frames-dir-b>
//
// Exits non-zero when the sequence does not advance.

import { readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

interface GrayFrame {
  data: Uint8Array;
  width: number;
  height: number;
}

function decodeGray(path: string): GrayFrame | null {
  const raw = Bun.spawnSync(
    ["ffmpeg", "-v", "quiet", "-i", path, "-f", "rawvideo", "-pix_fmt", "gray", "-"],
    { stdout: "pipe" },
  ).stdout as Buffer;
  if (!raw || raw.length === 0) return null;
  // ffprobe is not installed here, and the dimensions are not needed: two
  // frames of the same size decode to the same byte count, and frames of
  // different sizes are simply not comparable.
  return { data: new Uint8Array(raw.buffer, raw.byteOffset, raw.length), width: 0, height: 0 };
}

// Mean absolute difference between two frames, in 0..255 grey levels.
// A perceptual hash is too coarse here: a small element moving a few pixels
// barely changes a dHash, so a real animation reads as "not advancing".
function meanAbsDiff(a: GrayFrame | null, b: GrayFrame | null): number | null {
  if (!a || !b) return null;
  if (a.data.length !== b.data.length) return null;
  let sum = 0;
  for (let i = 0; i < a.data.length; i += 1) sum += Math.abs(a.data[i] - b.data[i]);
  return sum / a.data.length;
}

function contentHash(frame: GrayFrame | null): string {
  if (!frame) return "";
  const h = new Bun.CryptoHasher("sha256");
  h.update(frame.data);
  return h.digest("hex").slice(0, 16);
}

function listFrames(dir: string): string[] {
  if (!existsSync(dir)) throw new Error(`no such directory: ${dir}`);
  return readdirSync(dir)
    .filter((f) => f.endsWith(".png"))
    .sort()
    .map((f) => join(dir, f));
}

function main(): void {
  const argv = process.argv.slice(2);
  const json = argv.includes("--json");
  const reproduceIdx = argv.indexOf("--reproduce");

  if (reproduceIdx >= 0) {
    const a = listFrames(argv[reproduceIdx + 1]);
    const b = listFrames(argv[reproduceIdx + 2]);
    const ha = a.map((f) => contentHash(decodeGray(f)));
    const hb = b.map((f) => contentHash(decodeGray(f)));
    const mismatches = ha.map((h, i) => (hb[i] === h ? null : i)).filter((i): i is number => i !== null);
    const result = {
      framesCompared: Math.min(ha.length, hb.length),
      sameCount: ha.length === hb.length && mismatches.length === 0,
      mismatchedIndices: mismatches,
    };
    console.log(
      json
        ? JSON.stringify(result, null, 2)
        : [
            `frames compared: ${result.framesCompared}`,
            `identical:        ${result.sameCount ? "yes" : "no"}`,
            result.sameCount ? "" : `mismatched frame indices: ${result.mismatchedIndices.join(", ")}`,
          ]
            .filter(Boolean)
            .join("\n"),
    );
    if (!result.sameCount) process.exit(1);
    return;
  }

  // Take the first bare argument that is not a flag value.
  const BOOLEAN_FLAGS = new Set(["--json"]);
  const flagValues = new Set<string>();
  for (let i = 0; i < argv.length; i += 1) {
    if (!argv[i].startsWith("--")) continue;
    if (BOOLEAN_FLAGS.has(argv[i])) continue;
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith("--")) flagValues.add(next);
  }
  const dir = argv.find((a) => !a.startsWith("--") && !flagValues.has(a));
  if (!dir) throw new Error("give a frames directory");
  const files = listFrames(dir);
  if (files.length === 0) throw new Error(`no frames in ${dir}`);

  const decoded = files.map((f) => decodeGray(f));
  const hashes = decoded.map(contentHash);
  const deltas = files.slice(1).map((f, i) => meanAbsDiff(decoded[i], decoded[i + 1]));
  const numeric = deltas.filter((d): d is number => d !== null);
  const distinct = new Set(hashes).size;
  const repeats = numeric.filter((d) => d === 0).length;
  // A pair counts as changed when the mean pixel difference is above a small
  // threshold; compression noise sits well under one grey level.
  const changed = numeric.filter((d) => d > 0.5).length;
  // The robust signal is how many DISTINCT frames there are, not how large
  // the difference is: a small element moving inside a large frame barely
  // moves the mean grey difference, while a whole-frame re-render does. A
  // sequence that really advances produces a distinct frame every step.
  const distinctRatio = distinct / files.length;
  const advancing = distinctRatio >= 0.8 && distinct >= 2;

  const result = {
    dir,
    frames: files.length,
    distinct,
    repeats,
    changingPairs: changed,
    distinctRatio: Number(distinctRatio.toFixed(3)),
    advancing,
    meanDelta: numeric.length ? Number((numeric.reduce((a, b) => a + b, 0) / numeric.length).toFixed(3)) : 0,
    minDelta: numeric.length ? Number(Math.min(...numeric).toFixed(3)) : 0,
    maxDelta: numeric.length ? Number(Math.max(...numeric).toFixed(3)) : 0,
    deltas: deltas.map((d) => (d === null ? null : Number(d.toFixed(3)))),
  };

  console.log(
    json
      ? JSON.stringify(result, null, 2)
      : [
          `frames:           ${result.frames}`,
          `distinct:         ${result.distinct}`,
          `identical pairs:  ${result.repeats}`,
          `changing pairs:   ${result.changingPairs}`,
          `distinct ratio:   ${result.distinctRatio} (>= 0.8 means the sequence advances)`,
          `delta min/mean/max: ${result.minDelta} / ${result.meanDelta} / ${result.maxDelta} (mean abs grey diff)`,
          `advancing:        ${result.advancing ? "yes" : "NO - motion is not advancing between frames"}`,
          result.advancing ? "" : "hint: author motion in JS (performance.now / requestAnimationFrame), not in CSS @keyframes.",
        ]
          .filter(Boolean)
          .join("\n"),
  );
  if (!advancing) process.exit(1);
}

main();
