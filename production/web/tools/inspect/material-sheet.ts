#!/usr/bin/env bun
// A readable sheet of the materials, for visual evaluation.
//
// The material evaluations used to count non-white pixels and accent-coloured
// areas and never open the picture. Looking at eighty-five units in one
// contact sheet does not help: the sheet is ten thousand pixels tall and a
// reader sees a postage stamp.
//
// So this lays the MATERIALS out six at a time, at a size where the form,
// the value structure and the composition can actually be seen, and writes one
// HTML per group. Each group is then captured and read.
//
// The sheet is an INDEX. It carries no ranking and no verdict: the
// evaluation actor looks at the sheets and writes the evaluation records.
//
// Usage:
//   bun run production/web/tools/inspect/material-sheet.ts --out <dir> [--group 6]
//     [--size 620x349]
//
// Writes <dir>/material-<n>.html, one per group.

import { mkdirSync, existsSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const args = process.argv.slice(2);
function flag(name: string, fallback: string): string {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
}

const root = resolve(import.meta.dir, "../../../..");
const out = resolve(flag("out", join(root, ".cache", "material-sheets")));
const group = Number(flag("group", "6"));
const [cw, ch] = flag("size", "620x349").split("x").map(Number);

const previews = join(root, "assets", "previews", "materials");
const worlds = join(root, "assets", "previews", "worlds");

const units: { id: string; still: string }[] = [];
for (const dir of [previews, worlds]) {
  if (!existsSync(dir)) continue;
  for (const id of readdirSync(dir).sort()) {
    const still = join(dir, id, "still.png");
    if (existsSync(still)) {
      units.push({ id, still: still.replace(/\\/g, "/") });
    }
  }
}

mkdirSync(out, { recursive: true });

const groups: (typeof units)[] = [];
for (let i = 0; i < units.length; i += group) groups.push(units.slice(i, i + group));

groups.forEach((members, index) => {
  const width = group * cw;
  const height = (ch + 30) * Math.ceil(members.length / group);
  const items = members
    .map((u, i) => {
      const x = (i % group) * cw;
      const y = Math.floor(i / group) * (ch + 30) + 30;
      const rel = relative(out, u.still).split("\\").join("/");
      return `<figure style="margin:0;position:absolute;left:${x}px;top:${y}px;width:${cw}px">
      <img src="${rel}" style="width:${cw}px;height:${ch}px;display:block;border:1px solid #bbb">
      <figcaption style="font:14px system-ui;padding:4px 0;color:#eee">${u.id}</figcaption>
    </figure>`;
    })
    .join("\n");
  const html = `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><title>material sheet ${index + 1}</title>
<style>
  html,body{margin:0;padding:0;background:#141414;font-family:system-ui,"Yu Gothic",sans-serif}
  #wrap{position:relative;width:${width}px;height:${height}px}
  h1{position:absolute;left:8px;top:5px;margin:0;font:600 16px system-ui;color:#eee}
</style></head>
<body><div id="wrap"><h1>素材 ${index + 1} / ${groups.length}（${members.length}件）</h1>
${items}
</div></body></html>`;
  writeFileSync(join(out, `material-${String(index + 1).padStart(2, "0")}.html`), html, "utf8");
});

console.log(`${units.length} units in ${groups.length} sheets -> ${out}`);
