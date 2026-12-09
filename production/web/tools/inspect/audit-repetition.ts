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
//   bun run production/web/tools/inspect/audit-repetition.ts

import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dir, "../../../..");
const proposalsRoot = join(root, "assets", "proposals");

interface Row {
  glyph: string;
  id: string;
  material: string;
  unit: string;
  mode: string;
}

const rows: Row[] = [];
for (const glyph of readdirSync(proposalsRoot)) {
  const dir = join(proposalsRoot, glyph);
  if (!existsSync(dir) || !statSync(dir).isDirectory()) continue;
  for (const file of readdirSync(dir)) {
    if (!file.endsWith(".yaml")) continue;
    const text = readFileSync(join(dir, file), "utf8");
    const material = /- asset: (\S+)/.exec(text)?.[1] ?? "?";
    const unit = /unit: "([^"]*)"/.exec(text)?.[1] ?? "?";
    const mode = /mode: (\S+)/.exec(text)?.[1] ?? "?";
    rows.push({ glyph, id: `proposal-${glyph}-${file.slice(0, -5)}`, material, unit, mode });
  }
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
  console.log(`  ${m}: ${units.size} unit(s) across ${[...new Set(rows.filter((r) => r.material === m).map((r) => r.glyph))].length} character(s)`);
}

console.log(`\nrepeated (material, unit) pairs: ${repeated.length}`);
for (const r of repeated) console.log(`  ${r}`);
