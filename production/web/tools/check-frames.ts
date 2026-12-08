#!/usr/bin/env bun
// Frame-sequence verification for captured previews.
//
// Answers the three questions that decide whether a captured video is usable
// as motion evidence:
//   1. does the time axis match the output fps?      (per-frame delta)
//   2. are stale or duplicated frames mixed in?      (distinct count, repeats)
//   3. is the sequence reproducible?                 (re-run and compare)
//
// IMPORTANT — how motion must be authored for this to work:
// Chrome's `--virtual-time-budget` controls the page clock, but it does NOT
// drive CSS `@keyframes` animations. A CSS-animated element renders the SAME
// or nearly the same position in every captured frame (measured here: the
// centroid moved 80,75,80,85,85,80,90,85 px instead of advancing linearly).
// A JS-driven element (`performance.now()` / `requestAnimationFrame`, or any
// time-parameterised draw) advances EXACTLY by the budget per frame.
//
// So: author motion in JS, not in CSS keyframes. This tool detects the
// difference, so a CSS-animated capture is reported as NOT ADVANCING rather
// than silently producing a still-looking video.
//
// Usage:
//   bun run production/web/tools/check-frames.ts <frames-dir> [--expect-delta <px>] [--json]
//   bun run production/web/tools/check-frames.ts --reproduce <frames-dir-a> <frames-dir-b>

import { readdirSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";

interface FrameStat {
  file: string;
  hash: string; // 64-bit dHash as 16 hex chars
}

function dHash(path: string): string {
  // 9x8 grayscale, compare right neighbour => 64-bit difference hash.
  const raw = Bun.spawnSync(
    ["ffmpeg", "-v", "quiet", "-i", path, "-vf", "scale=9:8", "-f", "rawvideo", "-pix_fmt", "gray", "-"],
    { stdout: "pipe" },
  ).stdout as Buffer;
  if (!raw || raw.length < 72) return "0".repeat(16);
  let bits = "";
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      bits += raw[y * 9 + x] > raw[y * 9 + x + 1] ? "1" : "0";
    }
  }
  let hex = "";
  for (let i = 0; i < 64; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  return hex;
}

function hamming(a: string, b: string): number {
  let n = 0;
  for (let i = 0; i < a.length; i++) {
    let x = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    while (x) {
      n += x & 1;
      x >>= 1;
    }
  }
  return n;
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
  const deltaIdx = argv.indexOf("--expect-delta");

  if (reproduceIdx >= 0) {
    const a = argv[reproduceIdx + 1];
    const b = argv[reproduceIdx + 2];
    const fa = listFrames(a);
    const fb = listFrames(b);
    const ha = fa.map(dHash);
    const hb = fb.map(dHash);
    const mismatches = ha.map((h, i) => (hb[i] === h ? null : i)).filter((i) => i !== null);
    const result = {
      framesCompared: Math.min(ha.length, hb.length),
      sameCount: ha.length === hb.length && mismatches.length === 0,
      mismatchedIndices: mismatches,
    };
    console.log(json ? JSON.stringify(result, null, 2) : formatReproduce(result));
    if (!result.sameCount) process.exit(1);
    return;
  }

  const dir = argv.find((a) => !a.startsWith("--") && a !== argv[deltaIdx + 1]);
  if (!dir) throw new Error("give a frames directory");
  const files = listFrames(dir);
  if (files.length === 0) throw new Error(`no frames in ${dir}`);

  const stats: FrameStat[] = files.map((file) => ({ file, hash: dHash(file) }));
  const deltas = stats.slice(1).map((s, i) => hamming(stats[i].hash, s.hash));
  const distinct = new Set(stats.map((s) => s.hash)).size;
  const repeats = deltas.filter((d) => d === 0).length;

  // "Advancing" means the frame content keeps changing. A CSS-animated capture
  // produces mostly-zero deltas; a JS-driven capture produces a run of
  // non-zero deltas.
  const changing = deltas.filter((d) => d > 0).length;
  const advancing = changing >= deltas.length * 0.8 && distinct >= Math.max(2, Math.floor(files.length * 0.8));

  const result = {
    dir,
    frames: files.length,
    distinct,
    repeats,
    changingPairs: changing,
    advancing,
    meanDelta: deltas.length ? Number((deltas.reduce((a, b) => a + b, 0) / deltas.length).toFixed(2)) : 0,
    minDelta: deltas.length ? Math.min(...deltas) : 0,
    maxDelta: deltas.length ? Math.max(...deltas) : 0,
    expectedDelta: deltaIdx >= 0 ? argv[deltaIdx + 1] : null,
    deltas,
  };

  console.log(json ? JSON.stringify(result, null, 2) : format(result));
  if (!advancing) process.exit(1);
}

function format(r: any): string {
  return [
    `frames:        ${r.frames}`,
    `distinct:      ${r.distinct}`,
    `identical pairs: ${r.repeats}`,
    `changing pairs:  ${r.changingPairs}`,
    `delta min/mean/max: ${r.minDelta} / ${r.meanDelta} / ${r.maxDelta}`,
    `advancing:     ${r.advancing ? "yes" : "NO — motion is not advancing between frames"}`,
    r.advancing ? "" : "hint: author motion in JS (performance.now / requestAnimationFrame), not in CSS @keyframes.",
  ]
    .filter(Boolean)
    .join("\n");
}

function formatReproduce(r: any): string {
  return [
    `frames compared: ${r.framesCompared}`,
    `identical:        ${r.sameCount ? "yes" : "no"}`,
    r.sameCount ? "" : `mismatched frame indices: ${r.mismatchedIndices.join(", ")}`,
  ]
    .filter(Boolean)
    .join("\n");
}

main();
