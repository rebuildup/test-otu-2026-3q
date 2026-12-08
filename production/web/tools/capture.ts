#!/usr/bin/env bun
// Preview capture for Web assets.
//
// Produces the two preview kinds the asset registry expects:
//   - a still  (PNG)  for form / composition / design evaluation
//   - a video  (MP4)  for motion evaluation
//
// Both are produced from the same source, so the still is guaranteed to be a
// frame of the video. No npm dependency: it drives the Chrome that is already
// installed and shells out to ffmpeg.
//
// Usage:
//   bun run production/web/tools/capture.ts --url <url> --out <dir> \
//     [--frames 24] [--fps 24] [--size 1920x1080] [--step 100] [--still-out <png>]
//
//   --frames  number of frames to capture (default 24)
//   --fps     playback frame rate of the produced MP4 (default 24)
//   --size    viewport WxH (default 1920x1080)
//   --step    virtual-time milliseconds advanced per frame (default 100)
//   --url     page to capture; a local path is accepted and resolved to file://
//   --out     directory for the frames and the MP4 (created if absent)
//
// Reproducibility, measured: Chrome's --virtual-time-budget advances the
// page's clock without waiting in real time, so the captured SEQUENCE is
// equivalent run to run -- but it is NOT byte-identical. Re-running
// `plate-field`'s render produced a still and an mp4 with different sha256
// than the committed pair. Chrome's capture timing varies by a fraction of a
// frame, and the H.264 encoder is not bit-exact across runs.
//
// So a regenerated preview is equivalent, not identical. Provenance is carried
// by the regenerate command and by the evidence log, not by hash equality
// (docs/policies/evaluation.md §7 says the same).
//
// MOTION MUST BE AUTHORED IN JS, NOT IN CSS @keyframes.
//
// --virtual-time-budget controls the page clock. It does NOT drive CSS
// keyframe animations: a CSS-animated element renders at nearly the same
// position in every captured frame, so the video does not advance.
// Measured on this machine, 8 frames at --step 41:
//   JS-driven (transform derived from performance.now()):
//     x-centroid 64 86 110 126 149 170 187 211  -> +21px/frame, as expected
//   CSS @keyframes:
//     x-centroid 80 75 80 85 85 80 90 85        -> wobbles, does not advance
//
// So derive every moving value from an explicit elapsed time, e.g.
//   const t = performance.now() - t0;  element.style.transform = `translateX(${t * 0.5}px)`
// and drive it from requestAnimationFrame. CSS is fine for static styling.
//
// Use production/web/tools/check-frames.ts <frames-dir> to confirm a capture
// really advances; it exits non-zero when the sequence does not.

import { mkdirSync, existsSync, copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";

interface Options {
  url: string;
  out: string;
  frames: number;
  fps: number;
  size: string;
  step: number;
  stillOut: string | null;
}

function parseArgs(argv: string[]): Options {
  const raw = new Map<string, string>();
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) raw.set(key, "true");
    else {
      raw.set(key, next);
      i += 1;
    }
  }
  const url = raw.get("url");
  if (!url) {
    throw new Error("--url is required");
  }
  const out = raw.get("out");
  if (!out) {
    throw new Error("--out is required");
  }
  return {
    url,
    out,
    frames: Number(raw.get("frames") ?? 24),
    fps: Number(raw.get("fps") ?? 24),
    size: raw.get("size") ?? "1920x1080",
    step: Number(raw.get("step") ?? 100),
    stillOut: raw.get("still-out") ?? null,
  };
}

function chromeBinary(): string {
  const candidates = [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error("Chrome not found in the known install locations");
}

function ffmpegBinary(): string {
  const probe = spawnSync("ffmpeg", ["-version"], { encoding: "utf8" });
  if (probe.status === 0) return "ffmpeg";
  throw new Error("ffmpeg not found on PATH");
}

function normalizeUrl(url: string): string {
  if (/^[a-z]+:\/\//i.test(url)) return url;
  return `file:///${resolve(url).replace(/\\/g, "/")}`;
}

function main(): void {
  const options = parseArgs(process.argv.slice(2));
  const outDir = resolve(options.out);
  mkdirSync(outDir, { recursive: true });

  const chrome = chromeBinary();
  const ffmpeg = ffmpegBinary();
  const target = normalizeUrl(options.url);
  const framesDir = join(outDir, "frames");
  mkdirSync(framesDir, { recursive: true });

  for (let index = 0; index < options.frames; index += 1) {
    const file = join(framesDir, `frame_${String(index).padStart(3, "0")}.png`);
    // Chrome must be given a forward-slash path; a backslash path makes it
    // write nowhere (and hang on a zero budget).
    const screenshotArg = file.replace(/\\/g, "/");
    const budget = Math.max(1, index * options.step);

    // Each Chrome launch gets a virgin profile. Without this a capture can
    // fail intermittently — with no error message — while another Chrome is
    // running with the default profile, because the new launch hands itself to
    // the running instance instead of taking the screenshot. That happens
    // exactly when several asset lanes capture at once, so the capture path
    // has to be safe under parallel use.
    let lastError = "unknown error";
    let captured = false;
    for (let attempt = 0; attempt < 3 && !captured; attempt += 1) {
      const profile = mkdtempSync(join(tmpdir(), "capture-"));
      try {
        const result = spawnSync(
          chrome,
          [
            "--headless",
            "--disable-gpu",
            "--hide-scrollbars",
            "--force-device-scale-factor=1",
            "--no-first-run",
            "--no-default-browser-check",
            // The correspondence page calls into the material page it embeds
            // (window.MATERIAL.reconstruct), so file:// pages must be allowed
            // to reach each other.
            "--allow-file-access-from-files",
            "--disable-extensions",
            "--disable-background-networking",
            `--user-data-dir=${profile.replace(/\\/g, "/")}`,
            // Chrome expects WIDTH,HEIGHT with a comma; the CLI accepts WxH.
            `--window-size=${options.size.replace(/x/i, ",")}`,
            `--virtual-time-budget=${budget}`,
            `--screenshot=${screenshotArg}`,
            target,
          ],
          { encoding: "utf8", timeout: 120_000 },
        );
        // Chrome writes benign notices (e.g. the TFLite delegate line) to
        // stderr and may exit non-zero while still having written the image.
        // The image is the artefact that matters, so its presence is the pass
        // condition; absence is a real failure worth one more attempt.
        if (existsSync(file)) {
          captured = true;
        } else {
          lastError = result.stderr ?? result.stdout ?? "no image written";
        }
      } finally {
        rmSync(profile, { recursive: true, force: true });
      }
    }
    if (!captured) {
      throw new Error(`frame ${index} failed after 3 attempts: ${lastError}`);
    }
    process.stdout.write(`captured ${file}\n`);
  }

  const video = join(outDir, "preview.mp4");
  const encode = spawnSync(
    ffmpeg,
    [
      "-y",
      "-framerate",
      String(options.fps),
      "-i",
      join(framesDir, "frame_%03d.png"),
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      video,
    ],
    { encoding: "utf8", timeout: 300_000 },
  );
  if (encode.status !== 0) {
    throw new Error(`ffmpeg failed: ${encode.stderr ?? "unknown error"}`);
  }
  process.stdout.write(`video ${video}\n`);

  const still = options.stillOut ?? join(outDir, "preview.png");
  copyFileSync(join(framesDir, "frame_000.png"), still);
  process.stdout.write(`still ${still}\n`);
}

main();
