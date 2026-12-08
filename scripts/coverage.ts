#!/usr/bin/env bun
// Coverage aggregation. Does not commit results; CI publishes summary/artifact.
// Usage: bun run coverage [--gate exploration-complete] [--json]
import { loadRepo } from "./lib/model";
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
  console.log(`world layers:                ${report.world_layers.length}`);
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
    console.error("exploration-complete gate failed: every glyph needs >=3 valid expression_established proposals");
    process.exit(1);
  }
}
