#!/usr/bin/env bun
// Per-asset capture for counter-form.
//
// Drives the shared Web capture tools against this asset's own page, writes
// its evaluation previews, and exports one usable sequence for each glyph
// whose reconstruction currently uses the material.
//
//   bun run production/web/counter-form/capture.ts

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readdirSync, rmSync, existsSync, statSync, writeFileSync, readFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";

const ASSET = "counter-form";
// The still is one specific phase of the loop: the most legible moment of the
// generative rule, not simply the first frame.
const STILL_PHASE = "0.5";

const repoRoot = resolve(import.meta.dir, "../../..");
const work = join(repoRoot, "tmp", `capture-${ASSET}`);
const out = join(repoRoot, "assets", "previews", "materials", ASSET);
const tool = join(repoRoot, "production", "web", "tools", "capture.ts");
const cdpTool = join(repoRoot, "production", "web", "tools", "cdp-capture.ts");
const page = join(repoRoot, "production", "web", ASSET, "index.html");
const glyphs = ["末", "疲"];
const sequencesOnly = process.argv.slice(2).includes("--sequences-only");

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

function sha256(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function removeWithin(target, root) {
  const targetPath = resolve(target);
  const rootPath = resolve(root);
  const rel = relative(rootPath, targetPath);
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) {
    throw new Error(`refusing to remove path outside its work root: ${targetPath}`);
  }
  rmSync(targetPath, { recursive: true, force: true });
}

function captureSequence(glyph) {
  const tempRoot = join(repoRoot, "tmp");
  const temp = join(tempRoot, `capture-${ASSET}-deliverable-${glyph}`);
  const deliveryRoot = resolve(repoRoot, "deliverables", ASSET);
  const destination = join(deliveryRoot, glyph, "frames");
  removeWithin(temp, tempRoot);
  mkdirSync(temp, { recursive: true });

  const target = `file:///${page.replace(/\\/g, "/")}?glyph=${encodeURIComponent(glyph)}`;
  const run = spawnSync(
    "bun",
    ["run", cdpTool, "--url", target, "--out", temp, "--frames", "48", "--fps", "24", "--size", "1280x720"],
    { cwd: repoRoot, stdio: "inherit" },
  );
  if (run.status !== 0) process.exit(run.status ?? 1);

  const sourceFrames = join(temp, "frames");
  const files = readdirSync(sourceFrames).filter((name) => /^frame_\d{3}\.png$/.test(name)).sort();
  if (files.length !== 48) throw new Error(`${glyph}: expected 48 frames, got ${files.length}`);

  const resolvedDestination = resolve(destination);
  const relativeDestination = relative(deliveryRoot, resolvedDestination);
  if (!relativeDestination || relativeDestination.startsWith("..") || isAbsolute(relativeDestination)) {
    throw new Error(`refusing to write deliverable outside ${deliveryRoot}: ${resolvedDestination}`);
  }
  removeWithin(destination, deliveryRoot);
  mkdirSync(destination, { recursive: true });

  const entries = [];
  for (const name of files) {
    const from = join(sourceFrames, name);
    const to = join(destination, name);
    copyFileSync(from, to);
    entries.push(`${relative(repoRoot, to).replace(/\\/g, "/")} sha256=${sha256(to)}`);
  }
  const manifest = createHash("sha256").update(entries.join("\n")).digest("hex");
  const bytes = files.reduce((sum, name) => sum + statSync(join(destination, name)).size, 0);
  removeWithin(temp, tempRoot);
  return {
    glyph,
    path: relative(repoRoot, destination).replace(/\\/g, "/"),
    frames: files.length,
    bytes,
    manifest,
    entries,
  };
}

if (!sequencesOnly) {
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
}

for (const f of ["still.png", "motion.mp4"]) {
  const p = join(out, f);
  if (!existsSync(p)) {
    console.error(`missing preview: ${f}`);
    process.exit(1);
  }
  console.log(`${f}: ${(statSync(p).size / 1024).toFixed(0)} KB`);
}

const sequences = glyphs.map(captureSequence);
rmSync(work, { recursive: true, force: true });
const previewStill = join(out, "still.png");
const previewVideo = join(out, "motion.mp4");
const command = `bun run production/web/counter-form/capture.ts${sequencesOnly ? " --sequences-only" : ""}`;
const log = [
  "# handoff verification — counter-form",
  `date: ${new Date().toISOString()}`,
  `command: ${command}`,
  "exit: 0",
  sequencesOnly ? "--- existing tracked preview pair (not recaptured) ---" : "--- produced preview pair ---",
  `${relative(repoRoot, previewStill).replace(/\\/g, "/")} sha256=${sha256(previewStill)} size=${statSync(previewStill).size}`,
  `${relative(repoRoot, previewVideo).replace(/\\/g, "/")} sha256=${sha256(previewVideo)} size=${statSync(previewVideo).size}`,
  "--- material outputs used in reconstruction ---",
  ...sequences.flatMap((item) => [
    `${item.path} frames=${item.frames} fps=24 size=1280x720 bytes=${item.bytes} manifest-sha256=${item.manifest}`,
    ...item.entries,
  ]),
].join("\n");
const handoff = join(repoRoot, "production", "web", ASSET, "handoff.log");
const previousLog = existsSync(handoff) ? readFileSync(handoff, "utf8").trimEnd() : "";
const previousRuns = previousLog.split(/(?=^# handoff verification — counter-form$)/m);
const verifiedPreviewRun = previousRuns.find((run) => run.includes("--- produced preview pair ---"));
const retainedRuns = sequencesOnly ? [verifiedPreviewRun, log] : [log];
writeFileSync(handoff, retainedRuns.filter(Boolean).join("\n\n") + "\n", "utf8");
for (const item of sequences) {
  console.log(`${item.path}: ${item.frames} frames, ${item.bytes} bytes, manifest sha256=${item.manifest}`);
}
console.log(`handoff evidence written to ${relative(repoRoot, handoff).replace(/\\/g, "/")}`);
console.log(sequencesOnly
  ? `existing previews referenced from assets/previews/materials/${ASSET}/`
  : `previews written to assets/previews/materials/${ASSET}/`);
