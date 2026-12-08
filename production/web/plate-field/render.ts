#!/usr/bin/env bun
// Regenerate the preview pair for the `plate-field` material.
//
//   bun run production/web/plate-field/render.ts
//
// Renders the asset page with the shared capture tool (48 frames, 24 fps,
// 1280x720 still) and writes the two preview artefacts the asset registry
// expects:
//
//   assets/previews/materials/plate-field/still.png   1280x720 PNG
//   assets/previews/materials/plate-field/motion.mp4  960x540 / 24 fps H.264

import { mkdirSync, copyFileSync, existsSync, rmSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const ASSET_ID = "plate-field";
const FRAMES = 48;
const FPS = 24;
const STEP = 41; // virtual ms per frame -> one 2000 ms loop over the 48 frames

const assetDir = import.meta.dir;
const repoRoot = resolve(assetDir, "../../../..");
const pagePath = join(assetDir, "index.html");
const workDir = join(repoRoot, ".cache", "capture", ASSET_ID);
const previewDir = join(repoRoot, "assets", "previews", "materials", ASSET_ID);

function run(command: string, args: string[]): void {
  const result = spawnSync(command, args, { encoding: "utf8", cwd: repoRoot });
  if (result.status !== 0) {
    throw new Error(`${command} failed:\n${result.stderr ?? result.stdout ?? ""}`);
  }
}

rmSync(workDir, { recursive: true, force: true });
mkdirSync(workDir, { recursive: true });
mkdirSync(previewDir, { recursive: true });

run("bun", [
  "production/web/tools/capture.ts",
  "--url",
  pagePath,
  "--out",
  workDir,
  "--frames",
  String(FRAMES),
  "--fps",
  String(FPS),
  "--size",
  "1280x720",
  "--step",
  String(STEP),
]);

const stillSource = join(workDir, "frames", "frame_000.png");
if (!existsSync(stillSource)) throw new Error("still frame missing");
copyFileSync(stillSource, join(previewDir, "still.png"));

const videoOut = join(previewDir, "motion.mp4");
run("ffmpeg", [
  "-y",
  "-framerate",
  String(FPS),
  "-i",
  join(workDir, "frames", "frame_%03d.png"),
  "-vf",
  "scale=960:540:flags=lanczos",
  "-c:v",
  "libx264",
  "-crf",
  "22",
  "-preset",
  "slow",
  "-pix_fmt",
  "yuv420p",
  "-movflags",
  "+faststart",
  videoOut,
]);

for (const file of ["still.png", "motion.mp4"]) {
  const path = join(previewDir, file);
  console.log(`${file}: ${(statSync(path).size / 1024).toFixed(1)} KB`);
}
