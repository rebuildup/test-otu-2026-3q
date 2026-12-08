#!/usr/bin/env bun
// Rename a unit id everywhere it appears: files, directories, and text.
//
// Path conventions (docs/policies/asset-spec.md §0):
//   material/world record: production/<env>/<id>/record.yaml
//   proposal record:       assets/proposals/<glyph>/<slug>.yaml
//   proposal preview:      assets/previews/proposals/<glyph>/<slug>.png
//   proposal page:         production/web/proposals/<glyph>/<slug>.html
//   evaluation:            assets/evaluations/<kind>/.../<slug>.yaml
//   material/world preview: assets/previews/{materials|worlds}/<id>/
//
// Basenames under assets/ use underscores; production dirs keep hyphens.
//
// Usage: bun run scripts/rename-ids.ts <old-id> <new-id> [...]
import { readdirSync, statSync, renameSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname, basename } from "node:path";

const root = process.cwd();
const pairs: [string, string][] = [];
const args = process.argv.slice(2);
for (let i = 0; i + 1 < args.length; i += 2) pairs.push([args[i], args[i + 1]]);

const uscore = (s: string) => s.replaceAll("-", "_");

function proposalParts(id: string): { glyph: string; slug: string } {
  const m = id.match(/^proposal-(.+?)-(.+)$/);
  return m ? { glyph: m[1], slug: m[2] } : { glyph: "", slug: id };
}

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

function move(src: string, dst: string): void {
  if (existsSync(src) && !existsSync(dst)) {
    renameSync(src, dst);
    console.log(`moved ${src.slice(root.length + 1)}`);
  }
}

// --- 1. move the paths first, for every pair
for (const [from, to] of pairs) {
  if (from.startsWith("proposal-")) {
    const a = proposalParts(from);
    const b = proposalParts(to);
    const bases: [string, string][] = [
      [`assets/proposals/${a.glyph}`, `${uscore(a.slug)}.yaml`, `${uscore(b.slug)}.yaml`],
      [`assets/previews/proposals/${a.glyph}`, `${uscore(a.slug)}.png`, `${uscore(b.slug)}.png`],
      [`assets/evaluations/proposals/${a.glyph}`, `${uscore(a.slug)}.yaml`, `${uscore(b.slug)}.yaml`],
      [`production/web/proposals/${a.glyph}`, `${uscore(a.slug)}.html`, `${uscore(b.slug)}.html`],
    ];
    for (const [base, x, y] of bases) move(join(root, base, x), join(root, base, y));
    continue;
  }

  // material / world-layer id: production unit dir + preview dir
  for (const env of ["web", "blender", "ae"]) {
    move(join(root, "production", env, from), join(root, "production", env, to));
  }
  move(join(root, "assets/previews/materials", from), join(root, "assets/previews/materials", to));
  move(join(root, "assets/previews/worlds", from), join(root, "assets/previews/worlds", to));
  move(join(root, "deliverables", from), join(root, "deliverables", to));

  // evaluation file: same directory, underscored basename (env/role buckets
  // do not change on a rename)
  const evalRoot = join(root, "assets/evaluations");
  for (const f of walk(evalRoot)) {
    if (!f.endsWith(".yaml")) continue;
    const text = readFileSync(f, "utf8");
    if (new RegExp(`^unit: ["']?${from}["']?$`, "m").test(text)) {
      const dir = dirname(f);
      const stem = basename(f).replace(/\.yaml$/, "");
      const isWorld = stem === uscore(from.replace(/^world-/, ""));
      const expected = isWorld ? uscore(to.replace(/^world-/, "")) : uscore(to);
      if (stem !== expected) move(f, `${dir}/${expected}.yaml`);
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
