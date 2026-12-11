#!/usr/bin/env bun
// Capture every proposal's correspondence diagram.
//
// The diagram is the proposal's preview: it is where the claim "this material
// corresponds to this part of this character" is either readable or not. So
// every proposal has one, rendered fresh from the page the generator wrote.
//
// Usage:
//   bun run production/web/tools/glyph/capture-proposals.ts [--out <dir>] [--only <glyph>]
//     [--frames 2] [--fps 24] [--size 1280x720]
//
// Writes <dir>/<glyph>/<slug>.png and, when --out is the repo's preview
// directory, updates the committed preview in place.

import { mkdirSync, existsSync, copyFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const args = process.argv.slice(2);
function flag(name: string, fallback: string): string {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
}

const root = resolve(import.meta.dir, "../../../..");
const outRoot = resolve(flag("out", join(root, "assets", "previews", "proposals")));
const frames = flag("frames", "2");
const fps = flag("fps", "24");
const size = flag("size", "1280x720");
const only = flag("only", "");

const proposalRoot = join(root, "production", "web", "proposals");
const glyphs = existsSync(proposalRoot)
  ? (await import("node:fs")).readdirSync(proposalRoot).filter((d) => {
      if (d.startsWith("_") || d.includes(".")) return false;
      return existsSync(join(proposalRoot, d));
    })
  : [];

let ok = 0;
let failed = 0;
for (const glyph of glyphs) {
  if (only && glyph !== only) continue;
  const dir = join(proposalRoot, glyph);
  const pages = (await import("node:fs")).readdirSync(dir).filter((f) => f.endsWith(".html") && !f.startsWith("_"));
  for (const page of pages) {
    const slug = page.replace(/\.html$/, "");
    const target = join(outRoot, glyph);
    mkdirSync(target, { recursive: true });
    const tmp = join(root, ".cache", "proposalcap", glyph, slug);
    const res = spawnSync(
      "bun",
      [
        "run",
        "production/web/tools/browser/cdp-capture.ts",
        "--url",
        join("production", "web", "proposals", glyph, page),
        "--out",
        tmp,
        "--frames",
        frames,
        "--fps",
        fps,
        "--size",
        size,
      ],
      { cwd: root, encoding: "utf8", timeout: 180_000 },
    );
    const still = join(tmp, "preview.png");
    if (res.status === 0 && existsSync(still)) {
      copyFileSync(still, join(target, `${slug}.png`));
      ok += 1;
      console.log(`ok  ${glyph}/${slug}`);
    } else {
      failed += 1;
      console.log(`FAIL ${glyph}/${slug}: ${res.stderr ?? res.stdout ?? "unknown"}`);
    }

    // the reconstruction on its own: no reference character, no mask, no
    // guide. This is the image the proposal is judged on, so it is captured
    // from the same page rather than cropped out of the diagram.
    const solo = spawnSync(
      "bun",
      [
        "run",
        "production/web/tools/browser/cdp-capture.ts",
        "--url",
        join("production", "web", "proposals", glyph, page) + "?only=reconstruction",
        "--out",
        join(tmp, "solo"),
        "--frames",
        "1",
        "--fps",
        fps,
        "--size",
        size,
      ],
      { cwd: root, encoding: "utf8", timeout: 180_000 },
    );
    const soloStill = join(tmp, "solo", "preview.png");
    if (solo.status === 0 && existsSync(soloStill)) {
      copyFileSync(soloStill, join(target, `${slug}.reconstruction.png`));
    } else {
      failed += 1;
      console.log(`FAIL ${glyph}/${slug} (reconstruction): ${solo.stderr ?? solo.stdout ?? "unknown"}`);
    }
  }
}
console.log(`\ncaptured ${ok}, failed ${failed}`);
if (failed > 0) process.exit(1);
