#!/usr/bin/env bun
// The pull-out view: every proposal's reconstruction at the size the index
// shows it.
//
// The reference work's pointer O3 (docs/research/temaca-reference.md §3) is
// that a piece has to read on a small screen: a strong contour, few
// elements, a decided timing. The index is that small screen, and this sheet
// is the index without the labels — a reconstruction can be read by someone
// who does not know which character it is supposed to be.
//
// A sheet where the character is gone and only a faint mark is left is a
// proposal that does not hold at that size, whatever the evaluation says.
//
// Usage:
//   bun run production/web/tools/inspect/pullout-sheet.ts --out <dir> [--labels]
//     [--cols 4] [--rows 5] [--cell 372]
import { mkdirSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const args = process.argv.slice(2);
function flag(name: string, fallback: string): string {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
}
const has = (name: string): boolean => args.includes(`--${name}`);

const root = resolve(import.meta.dir, "../../../..");
const out = resolve(flag("out", ".cache/pull-out"));
const cols = Number(flag("cols", "4"));
const rows = Number(flag("rows", "5"));
const cell = Number(flag("cell", "372"));
const labels = has("labels");
const paper = "rgb(247,244,238)";

function reconstructions(): { glyph: string; slug: string; file: string }[] {
  const base = join(root, "assets", "previews", "proposals");
  const found: { glyph: string; slug: string; file: string }[] = [];
  for (const glyph of readdirSync(base).sort()) {
    const dir = join(base, glyph, "reconstructions");
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir).sort()) {
      if (!name.endsWith(".png")) continue;
      found.push({ glyph, slug: name.replace(/\.png$/, ""), file: join(dir, name) });
    }
  }
  return found;
}

mkdirSync(out, { recursive: true });
const items = reconstructions();
const per = cols * rows;
const sheets = Math.ceil(items.length / per);
console.log(`pull-out: ${items.length} reconstructions, ${sheets} sheet(s) at ${cell}px`);

for (let s = 0; s < sheets; s++) {
  const chunk = items.slice(s * per, (s + 1) * per);
  const cells = chunk
    .map((item) => {
      const rel = item.file.replace(/\\/g, "/").replace(`${root.replace(/\\/g, "/")}/`, "");
      const caption = labels ? `<div class="cap">${item.glyph}/${item.slug}</div>` : "";
      return `<div class="cell"><img src="../../${rel}">${caption}</div>`;
    })
    .join("\n");
  const html = `<!doctype html><meta charset="utf-8">
<style>
  html, body { margin: 0; padding: 0; background: ${paper}; }
  .grid { display: grid; grid-template-columns: repeat(${cols}, ${cell}px); grid-auto-rows: ${cell}px; }
  .cell { width: ${cell}px; height: ${cell}px; display: flex; align-items: center; justify-content: center; }
  .cell img { max-width: ${cell - 6}px; max-height: ${cell - 6}px; display: block; }
  .cap { position: absolute; left: 6px; bottom: 4px; font: 13px sans-serif; color: rgba(120,116,106,0.9); }
  .cell { position: relative; }
</style>
<div class="grid">
${cells}
</div>`;
  const page = join(out, `pull-out-${s}.html`);
  writeFileSync(page, html, "utf8");
  const shot = join(out, `pull-out-${s}`);
  const run = spawnSync(
    "bun",
    [
      "run",
      join(root, "production", "web", "tools", "cdp-capture.ts"),
      "--url",
      page,
      "--out",
      shot,
      "--frames",
      "1",
      "--fps",
      "24",
      "--size",
      `${cols * cell}x${rows * cell}`,
    ],
    { cwd: root, encoding: "utf8", timeout: 180_000 },
  );
  if (run.status !== 0) {
    console.error(run.stderr ?? run.stdout ?? "capture failed");
    process.exit(1);
  }
  const png = join(shot, "preview.png");
  const target = join(out, `pull-out-${s}.png`);
  writeFileSync(target, Buffer.from(await Bun.file(png).arrayBuffer()));
  console.log(target);
}
