#!/usr/bin/env bun
// Check that every proposal's reconstruction actually draws.
//
// The four-panel diagram's fourth panel is the evidence for a proposal's
// correspondence. If the material's reconstruct() is missing, or throws, the
// panel shows nothing — and a diagram whose fourth panel is empty must not be
// read as a correspondence.
//
// So this loads each proposal page and reads the status the page exposes
// (window.__panel4). A proposal with no reconstruction, or one whose
// reconstruction threw, is reported.
//
// Usage:
//   bun run production/web/tools/glyph/check-reconstruction.ts [--only <glyph>]
//
// Exit code 0 when every proposal's reconstruction drew; 1 otherwise.

import { existsSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

import { evaluate, normalizeUrl, openPage } from "../browser/_cdp";

const args = process.argv.slice(2);
const onlyIdx = args.indexOf("--only");
const only = onlyIdx >= 0 ? args[onlyIdx + 1] : "";

const root = resolve(import.meta.dir, "../../../..");
const proposalRoot = join(root, "production", "web", "proposals");

if (!existsSync(proposalRoot)) {
  console.error("no proposal pages found");
  process.exit(1);
}

const glyphs = readdirSync(proposalRoot).filter((d) => {
  if (d.startsWith("_") || d.includes(".")) return false;
  if (only && d !== only) return false;
  return existsSync(join(proposalRoot, d));
});

let bad = 0;
let total = 0;
for (const glyph of glyphs) {
  for (const page of readdirSync(join(proposalRoot, glyph)).filter((f) => f.endsWith(".html") && !f.startsWith("_"))) {
    total += 1;
    const url = normalizeUrl(join("production", "web", "proposals", glyph, page), root);
    let status: any = null;
    let failure: string | null = null;
    try {
      const p = await openPage(url, "1280x720", 900);
      try {
        status = await evaluate(p, "window.__panel4 ?? null");
      } finally {
        await p.close();
      }
    } catch (error) {
      failure = String((error as Error).message ?? error);
    }
    if (!status || !status.drew) {
      bad += 1;
      const why = status?.error ? String(status.error).split("\n")[0] : (failure ?? "no reconstruction");
      console.log(`FAIL ${glyph}/${page}: ${why}`);
    }
  }
}

console.log(
  bad === 0
    ? `every proposal's reconstruction drew (${total} proposals)`
    : `${bad} of ${total} proposals have no working reconstruction`,
);
process.exit(bad === 0 ? 0 : 1);
