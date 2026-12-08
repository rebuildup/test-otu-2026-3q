#!/usr/bin/env bun
// Per-asset capture for experimental-type-field.
//
// Drives the shared Web capture tool against this asset's own page and places
// the preview artefacts in assets/previews/materials/experimental-type-field/. Nothing outside this
// asset's own directory and its own preview folder is written.
//
//   bun run production/web/experimental-type-field/capture.ts

import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, rmSync, existsSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const ASSET = "experimental-type-field";
// The still is one specific phase of the loop: the most legible moment of the
// generative rule, not simply the first frame.
const STILL_PHASE = "0.5";

const repoRoot = resolve(import.meta.dir, "../../../..");
const work = join(repoRoot, "tmp", `capture-${ASSET}`);
const out = join(repoRoot, "assets", "previews", "materials", ASSET);
const tool = join(repoRoot, "production", "web", "tools", "capture.ts");
const page = join(repoRoot, "production", "web", ASSET, "index.html");

rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
mkdirSync(out, { recursive: true });

function capture(url, dir, frames) {
  const run = spawnSync(
    "bun",
    [
      "run", tool,
      "--url", url,
      "--out", dir,
      "--frames", frames,
      "--fps", "24",
      "--size", "1280x720",
      "--step", "41",
    ],
    { cwd: repoRoot, stdio: "inherit" },
  );
  if (run.status !== 0) process.exit(run.status ?? 1);
}

// 1. motion: the whole loop at 24 fps
capture(page, work, "48");

// 2. still: one frame at the chosen phase
capture(`${page}?phase=${STILL_PHASE}`, join(work, "still"), "1");

copyFileSync(join(work, "still", "preview.png"), join(out, "still.png"));
copyFileSync(join(work, "preview.mp4"), join(out, "motion-source.mp4"));
rmSync(work, { recursive: true, force: true });

// 3. delivery video size: 960x540 / 24 fps
const encode = spawnSync(
  "ffmpeg",
  ["-y", "-i", join(out, "motion-source.mp4"), "-vf", "scale=960:540:flags=lanczos",
   "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-r", "24",
   join(out, "motion.mp4")],
  { cwd: repoRoot, stdio: "inherit" },
);
if (encode.status !== 0) process.exit(encode.status ?? 1);
rmSync(join(out, "motion-source.mp4"), { force: true });

for (const f of ["still.png", "motion.mp4"]) {
  const p = join(out, f);
  if (!existsSync(p)) {
    console.error(`missing preview: ${f}`);
    process.exit(1);
  }
  console.log(`${f}: ${(statSync(p).size / 1024).toFixed(0)} KB`);
}
console.log(`previews written to assets/previews/materials/${ASSET}/`);
