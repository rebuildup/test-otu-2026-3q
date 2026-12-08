#!/usr/bin/env bun
// Shared preview plumbing for the Web assets in this lane.
//
// Every asset has its own `render.ts` next to its scene; that script calls
// into this kit so the capture parameters and the file layout are identical
// across assets without any shared configuration being edited.
//
// Per-asset regenerate command:
//   bun run production/web/<asset-id>/render.ts

import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

export interface PreviewOptions {
  /** unit id: assets/previews/materials/<id>/{still.png,motion.mp4} */
  id: string;
  /** page to capture, relative to the repository root */
  page: string;
  /** frame index used as the still (the still must be a frame of the video) */
  stillFrame?: number;
  frames?: number;
  fps?: number;
  /** capture viewport */
  size?: string;
  /** virtual milliseconds advanced per frame */
  step?: number;
  /** video size; the still is always captured at the full capture size */
  videoSize?: string;
  /** keep the captured frames under .cache/frames/<id> for check-frames.ts */
  keepFrames?: boolean;
}

export interface PreviewResult {
  still: string;
  video: string;
  stillBytes: number;
  videoBytes: number;
  frames: number;
}

const LIMIT = 2 * 1024 * 1024;

export function repoRoot(): string {
  let dir = resolve(process.cwd());
  for (let i = 0; i < 10; i += 1) {
    if (existsFile(join(dir, "production", "web", "tools", "capture.ts"))) return dir;
    const parent = join(dir, "..");
    if (parent === dir) break;
    dir = resolve(parent);
  }
  return resolve(process.cwd());
}

function existsFile(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

function run(command: string, args: string[], cwd: string): { code: number; out: string } {
  const result = spawnSync(command, args, { cwd, encoding: "utf8", timeout: 900_000 });
  return { code: result.status ?? 1, out: `${result.stdout ?? ""}${result.stderr ?? ""}` };
}

export function renderPreview(options: PreviewOptions): PreviewResult {
  const root = repoRoot();
  const frames = options.frames ?? 48;
  const fps = options.fps ?? 24;
  const size = options.size ?? "1280x720";
  const step = options.step ?? 41;
  const stillFrame = options.stillFrame ?? 0;
  const videoSize = options.videoSize ?? "960x540";

  const cache = join(root, ".cache", "capture", options.id);
  rmSync(cache, { recursive: true, force: true });
  mkdirSync(cache, { recursive: true });

  const capture = run(
    "bun",
    [
      "run",
      "production/web/tools/capture.ts",
      "--url",
      options.page,
      "--out",
      join(".cache", "capture", options.id),
      "--frames",
      String(frames),
      "--fps",
      String(fps),
      "--size",
      size,
      "--step",
      String(step),
    ],
    root,
  );
  if (capture.code !== 0) {
    throw new Error(`capture failed for ${options.id}:\n${capture.out}`);
  }

  const frameDir = join(cache, "frames");
  const captured = readdirSync(frameDir).filter((f) => f.endsWith(".png")).sort();
  if (captured.length === 0) throw new Error(`no frames captured for ${options.id}`);
  const stillIndex = Math.min(Math.max(stillFrame, 0), captured.length - 1);

  const previewDir = join(root, "assets", "previews", "materials", options.id);
  mkdirSync(previewDir, { recursive: true });

  const still = join(previewDir, "still.png");
  copyFileSync(join(frameDir, captured[stillIndex]), still);

  const video = join(previewDir, "motion.mp4");
  const encode = run(
    "ffmpeg",
    [
      "-y",
      "-framerate",
      String(fps),
      "-i",
      join(frameDir, "frame_%03d.png"),
      "-vf",
      `scale=${videoSize.replace("x", ":")}`,
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      "-crf",
      "20",
      video,
    ],
    root,
  );
  if (encode.code !== 0) throw new Error(`ffmpeg failed for ${options.id}:\n${encode.out}`);

  const probe = run(
    "ffmpeg",
    ["-v", "error", "-i", video, "-f", "null", "-"],
    root,
  );
  if (probe.code !== 0) throw new Error(`ffmpeg decode check failed for ${options.id}:\n${probe.out}`);

  const stillBytes = statSync(still).size;
  const videoBytes = statSync(video).size;
  if (stillBytes > LIMIT) throw new Error(`still.png exceeds 2MB for ${options.id}: ${stillBytes}`);
  if (videoBytes > LIMIT) throw new Error(`motion.mp4 exceeds 2MB for ${options.id}: ${videoBytes}`);

  if (options.keepFrames) {
    const keep = join(root, ".cache", "frames", options.id);
    rmSync(keep, { recursive: true, force: true });
    mkdirSync(keep, { recursive: true });
    for (const name of captured) {
      copyFileSync(join(frameDir, name), join(keep, name));
    }
  }
  rmSync(cache, { recursive: true, force: true });

  return {
    still: `assets/previews/materials/${options.id}/still.png`,
    video: `assets/previews/materials/${options.id}/motion.mp4`,
    stillBytes,
    videoBytes,
    frames: captured.length,
  };
}
