#!/usr/bin/env bun
// Regenerate the light-shaft-field previews.
//
// Usage:
//   bun run production/web/assets/light-shaft-field/render.ts [--out <dir>]
//
// Produces, under assets/previews/light-shaft-field/:
//   still.png   1280x720, a frame of the loop
//   motion.mp4  960x540, 24 fps
//
// The capture itself is done by the shared tool in production/web/tools/;
// this script only drives it and places the two artefacts the registry
// expects. It is the asset's own script, so `regenerate.command` in the
// record references nothing but this file.

import { mkdirSync, existsSync, copyFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const ASSET = "light-shaft-field";
const FRAMES = 48;
const FPS = 24;
const STEP = 41; // virtual ms per frame: 41 * 24 ~= one second
const SIZE = "1280x720";
const VIDEO_SIZE = "960x540";

const here = resolve(import.meta.dir);
const repoRoot = resolve(here, "../../../..");
const tool = join(repoRoot, "production/web/tools/capture.ts");
const page = join(repoRoot, "production/web/assets/light-shaft-field/index.html");
const outDir = resolve(
  process.argv.includes("--out")
    ? process.argv[process.argv.indexOf("--out") + 1]
    : join(repoRoot, "assets/previews/light-shaft-field"),
);
const work = join(repoRoot, "tmp/capture-light-shaft-field");

function run(cmd: string[], label: string): void {
  const res = spawnSync(cmd[0], cmd.slice(1), { cwd: repoRoot, encoding: "utf8", stdio: "inherit" });
  if (res.status !== 0) throw new Error(`${label} failed`);
}

rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
mkdirSync(outDir, { recursive: true });

run(
  ["bun", "run", tool, "--url", page, "--out", work, "--frames", String(FRAMES),
   "--fps", String(FPS), "--size", SIZE, "--step", String(STEP)],
  "capture",
);

copyFileSync(join(work, "frames/frame_000.png"), join(outDir, "still.png"));

run(
  ["ffmpeg", "-y", "-framerate", String(FPS), "-i", join(work, "frames/frame_%03d.png"),
   "-vf", `scale=${VIDEO_SIZE.replace("x", ":")}`, "-pix_fmt", "yuv420p",
   "-movflags", "+faststart", join(outDir, "motion.mp4")],
  "ffmpeg",
);

rmSync(work, { recursive: true, force: true });
if (!existsSync(join(outDir, "still.png")) || !existsSync(join(outDir, "motion.mp4"))) {
  throw new Error("preview artefacts missing after render");
}
console.log(`light-shaft-field previews written to ${outDir}`);
