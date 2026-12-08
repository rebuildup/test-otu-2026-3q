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

const textFiles = walk(root).filter((f) =>
  /\.(ya?ml|json|ts|tsx|js|mjs|html|md|css|svg|txt|sh)$/i.test(f),
);

for (const [from, to] of pairs) {
  // --- paths
  const pathTargets: [string, string][] = [
    [join(root, "assets/records", `${from}.yaml`), join(root, "assets/records", `${to}.yaml`)],
    [join(root, "assets/proposals", `${from}.yaml`), join(root, "assets/proposals", `${to}.yaml`)],
    [join(root, "assets/evaluations", `${from}.yaml`), join(root, "assets/evaluations", `${to}.yaml`)],
    [join(root, "assets/previews", from), join(root, "assets/previews", to)],
    [join(root, "production/web/assets", from), join(root, "production/web/assets", to)],
    [join(root, "production/blender/assets", from), join(root, "production/blender/assets", to)],
    [join(root, "production/blender/worlds", from), join(root, "production/blender/worlds", to)],
    [join(root, "production/web/worlds", from), join(root, "production/web/worlds", to)],
    [join(root, "production/web/assets/proposals", from), join(root, "production/web/assets/proposals", to)],
    [join(root, "deliverables", from), join(root, "deliverables", to)],
  ];
  for (const [a, b] of pathTargets) {
    if (existsSync(a) && !existsSync(b)) {
      renameSync(a, b);
      console.log(`moved ${a.replace(root + "/", "")}`);
    }
  }

  // --- references in text
  let touched = 0;
  for (const file of textFiles) {
    // the list was taken before the moves, so a renamed path is now stale
    if (!existsSync(file)) continue;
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
