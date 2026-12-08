#!/usr/bin/env bun
// Renders the correspondence diagrams for the proposals of one glyph.
//
// The diagram page is written by correspondence.ts; this script captures it
// and writes assets/previews/<proposal-id>/correspondence.png.
//
// Usage:
//   bun run production/web/assets/proposals/_lib/correspondence-render.ts 試
//
// Only the proposals of the given glyph are rendered, and only their own
// preview folders are written.

import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, readdirSync, rmSync, existsSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const glyph = process.argv[2] ?? "試";

const repoRoot = resolve(import.meta.dir, "../../../../..");
const tool = join(repoRoot, "production", "web", "tools", "capture.ts");
const proposalsDir = join(repoRoot, "production", "web", "assets", "proposals");

const pages = readdirSync(proposalsDir)
  .filter((d) => d.startsWith("proposal-" + glyph + "-"))
  .filter((d) => existsSync(join(proposalsDir, d, "index.html")))
  .sort();

if (!pages.length) {
  console.error(`no proposal pages found for 「${glyph}」`);
  process.exit(1);
}

const work = join(repoRoot, "tmp", "correspondence");

for (const id of pages) {
  rmSync(work, { recursive: true, force: true });
  mkdirSync(work, { recursive: true });

  const page = join(proposalsDir, id, "index.html");
  const run = spawnSync(
    "bun",
    [
      "run", tool,
      "--url", page,
      "--out", work,
      "--frames", "4",
      "--fps", "24",
      "--size", "1920x1080",
      "--step", "41",
    ],
    { cwd: repoRoot, stdio: "inherit" },
  );
  if (run.status !== 0) process.exit(run.status ?? 1);

  const out = join(repoRoot, "assets", "previews", id);
  mkdirSync(out, { recursive: true });
  const target = join(out, "correspondence.png");
  copyFileSync(join(work, "preview.png"), target);
  const bytes = statSync(target).size;
  if (bytes > 2 * 1024 * 1024) {
    console.error(`${target} exceeds the 2MB preview limit (${bytes} bytes)`);
    process.exit(1);
  }
  console.log(`${id}: correspondence.png (${(bytes / 1024).toFixed(0)} KB)`);
}

rmSync(work, { recursive: true, force: true });
