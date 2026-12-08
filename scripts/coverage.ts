#!/usr/bin/env bun
// Coverage aggregation. Does not commit results; CI publishes summary/artifact.
// Usage: bun run coverage [--gate exploration-complete] [--json]
import { loadRepo, GLYPHS } from "./lib/model";
import { computeCoverage } from "./lib/check";

const args = new Set(process.argv.slice(2));
const gate = args.has("--gate");
const json = args.has("--json");

const repo = loadRepo(process.cwd());
const report = computeCoverage(repo);

if (json) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log("glyph coverage (expression_established / 3):");
  for (const [g, v] of Object.entries(report.glyphs)) {
    console.log(`  ${g}: ${v.count}/3 ${v.complete ? "OK" : "short"}`);
  }
  console.log(`glyph-independent materials: ${report.glyph_independent.length}`);
  console.log(`world-structure materials:   ${report.world_materials.length}`);
  console.log(`world layers:                ${report.world_layers.length} (media: ${report.world_media.join(", ") || "none"})`);
  console.log(
    `handoff: materials=${report.handoff.materials} production_complete=${report.handoff.production_complete} handoff_complete=${report.handoff.handoff_complete}`,
  );
  if (report.warnings.length) {
    console.log("warnings (non-blocking for normal PRs):");
    for (const w of report.warnings) console.log(`  - ${w}`);
  }
  console.log(report.all_complete ? "exploration: COMPLETE" : "exploration: INCOMPLETE");
}

// Normal PR: warnings only. Exploration-complete release: fail on shortfall.
if (gate) {
  if (!report.all_complete) {
    const why: string[] = [];
    for (const g of GLYPHS) {
      if (!report.glyphs[g].complete) why.push(`glyph ${g}: ${report.glyphs[g].count}/3`);
    }
    if (!report.glyph_independent.length) why.push("axis B (glyph-independent materials): 0");
    if (!report.world_materials.length) why.push("axis C (world-structure materials): 0");
    if (!report.world_layers.length) why.push("axis D (independent world layers): 0");
    if (report.world_layers.length && report.world_media.length < 2) {
      why.push(`axis D spans one expression medium only (${report.world_media.join(", ")})`);
    }
    console.error("exploration-complete gate failed:");
    for (const w of why) console.error(`  - ${w}`);
    process.exit(1);
  }
}
