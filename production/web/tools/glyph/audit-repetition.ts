#!/usr/bin/env bun
// Audit how the proposals' substitutions are spread.
//
// The same material answering the same unit in two different characters is
// the repetition the review names: nine materials across thirty-three
// proposals is not itself a fault, but repeating one substitution across
// characters is not diversity.
//
// This prints, for every (material, unit) pair, which characters use it, so
// the spread is visible rather than assumed.
//
// Usage:
//   bun run production/web/tools/glyph/audit-repetition.ts

import { resolve } from "node:path";

import { loadRepo } from "../../../../scripts/lib/model";

const root = resolve(import.meta.dir, "../../../..");

interface Row {
  glyph: string;
  id: string;
  material: string;
  unit: string;
  mode: string;
}

const rows: Row[] = [];
// The proposal records live under assets/proposals/<glyph>/, so the shared model
// is where they are found.
const repo = loadRepo(root);
for (const [id, rec] of Object.entries(repo.proposals)) {
  const glyph = String((rec as any)?.target_glyph ?? "");
  const material = String((rec as any)?.parts?.[0]?.asset ?? "?");
  const unit = String((rec as any)?.substitution?.unit ?? "?");
  const mode = String((rec as any)?.substitution?.mode ?? "?");
  rows.push({ glyph, id, material, unit, mode });
}

const byPair = new Map<string, Row[]>();
for (const r of rows) {
  const key = `${r.material} | ${r.unit}`;
  if (!byPair.has(key)) byPair.set(key, []);
  byPair.get(key)!.push(r);
}

console.log(`proposals: ${rows.length}\n`);

const repeated: string[] = [];
for (const [key, group] of [...byPair.entries()].sort()) {
  const glyphs = [...new Set(group.map((r) => r.glyph))];
  const tag = glyphs.length > 1 ? "  <-- repeated across characters" : "";
  if (glyphs.length > 1) repeated.push(key);
  console.log(`${key}  x${group.length}  [${glyphs.join(" ")}]${tag}`);
}

const byMaterial = new Map<string, Set<string>>();
for (const r of rows) {
  if (!byMaterial.has(r.material)) byMaterial.set(r.material, new Set());
  byMaterial.get(r.material)!.add(r.unit);
}
console.log("\nmaterials and the units they answer:");
for (const [m, units] of [...byMaterial.entries()].sort()) {
  const glyphs = new Set(rows.filter((r) => r.material === m).map((r) => r.glyph));
  console.log(`  ${m}: ${units.size} unit(s) across ${glyphs.size} character(s)`);
}

console.log(`\nrepeated (material, unit) pairs: ${repeated.length}`);
for (const r of repeated) console.log(`  ${r}`);
