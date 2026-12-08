#!/usr/bin/env bun
// Resolve the Blender executable and run it with the arguments given after `--`.
//
// Blender is not on PATH by default on this machine, so a regenerate command
// written as `blender -b ...` is not runnable as written. This wrapper finds
// Blender in the usual install locations (or wherever BLENDER_BIN points) and
// forwards the arguments unchanged, so the command in an asset record stays
// the same on Windows and macOS.
//
// Usage:
//   bun run production/blender/lib/blender.ts -- -b -P build.py -- --save out.blend
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";

function candidates(): string[] {
  const list: string[] = [];
  if (process.env.BLENDER_BIN) list.push(process.env.BLENDER_BIN);
  list.push("blender");
  list.push("C:/Program Files/Blender Foundation/Blender 5.3/blender.exe");
  list.push("/Applications/Blender.app/Contents/MacOS/Blender");
  // Any version directory under the standard Windows install root.
  return list;
}

function resolveBlender(): string {
  for (const candidate of candidates()) {
    if (candidate.includes("/") || candidate.includes("\\")) {
      if (existsSync(candidate)) return candidate;
    } else {
      const found = Bun.spawnSync(["where", candidate], { stdout: "pipe" })
        .stdout?.toString()
        .split(/\r?\n/)
        .filter(Boolean)[0];
      if (found) return found;
      const which = Bun.spawnSync(["which", candidate], { stdout: "pipe" }).stdout?.toString().trim();
      if (which) return which;
    }
  }
  throw new Error(
    "Blender not found. Set BLENDER_BIN to the executable, e.g. " +
      'BLENDER_BIN="C:/Program Files/Blender Foundation/Blender 5.3/blender.exe"',
  );
}

const args = process.argv.slice(2);
const binary = resolveBlender();
const result = spawnSync(binary, args, { stdio: "inherit" });
process.exit(result.status ?? 1);
