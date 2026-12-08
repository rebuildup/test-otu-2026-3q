#!/usr/bin/env bun
// Rename a unit id everywhere it appears: files, directories, and text.
//
// The guard's naming rule rejects a basename with two or more hyphens. The
// legacy unit ids (plate-field, complex-map-web, proposal-お-ortho, ...) are
// grandfathered through the baseline; anything NEW has to comply. This
// script does the mechanical part of that: rename the paths and rewrite the
// references.
//
// Usage: bun run scripts/rename-ids.ts <old-id> <new-id> [...]
import { readdirSync, statSync, renameSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const pairs: [string, string][] = [];
const args = process.argv.slice(2);
for (let i = 0; i + 1 < args.length; i += 2) pairs.push([args[i], args[i + 1]]);

function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (name === ".git" || name === "node_modules" || name === ".worktrees" || name === ".cache") continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

// --- 1. move the paths first, for every pair
for (const [from, to] of pairs) {
  const targets: [string, string][] = [
    ["assets/records", `${from}.yaml`, `${to}.yaml`],
    ["assets/proposals", `${from}.yaml`, `${to}.yaml`],
    ["assets/evaluations", `${from}.yaml`, `${to}.yaml`],
    ["assets/previews", from, to],
    ["production/web/assets", from, to],
    ["production/blender/assets", from, to],
    ["production/blender/worlds", from, to],
    ["production/web/worlds", from, to],
    ["production/web/assets/proposals", from, to],
    ["deliverables", from, to],
  ];
  for (const [base, a, b] of targets) {
    const src = join(root, base, a);
    const dst = join(root, base, b);
    if (existsSync(src) && !existsSync(dst)) {
      renameSync(src, dst);
      console.log(`moved ${base}/${a}`);
    }
  }
}

// --- 2. then rewrite the references, over the CURRENT tree
const textFiles = walk(root).filter((f) =>
  /\.(ya?ml|json|ts|tsx|js|mjs|html|md|css|svg|txt|sh)$/i.test(f),
);

for (const [from, to] of pairs) {
  let touched = 0;
  for (const file of textFiles) {
    let text = readFileSync(file, "utf8");
    const before = text;
    text = text.split(from).join(to);
    if (text !== before) {
      writeFileSync(file, text, "utf8");
      touched += 1;
    }
  }
  console.log(`${from} -> ${to}: ${touched} file(s) rewritten`);
}
