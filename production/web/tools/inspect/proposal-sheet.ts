#!/usr/bin/env bun
// A visual index of the proposal correspondence diagrams, one sheet per glyph.
//
// Every proposal has a four-panel diagram: 1 the original character with the
// abstracted region filled, 2 the abstract shape, 3 the material's own motion,
// 4 the reconstruction made OF the material placed into the character's
// strokes. Reading 53 of those one file at a time is not reviewable, so this
// lays them out per glyph and captures the sheet.
//
// The sheet is an INDEX. It carries no ranking and no verdict: the evaluation
// actor looks at the sheets and writes the evaluation records.
//
// Usage:
//   bun run production/web/tools/inspect/proposal-sheet.ts --out <dir> [--glyph <char>]
//     [--cols 3] [--size 640x360] [--cell 1280x720]

import { mkdirSync, existsSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

interface Options {
  out: string;
  glyph: string | null;
  cols: number;
  size: string;
  cell: string;
}

function parseArgs(argv: string[]): Options {
  const raw = new Map<string, string>();
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) raw.set(key, "true");
    else {
      raw.set(key, next);
      i += 1;
    }
  }
  const out = raw.get("out");
  if (!out) throw new Error("--out is required");
  return {
    out,
    glyph: raw.get("glyph") ?? null,
    cols: Number(raw.get("cols") ?? 3),
    size: raw.get("size") ?? "640x360",
    cell: raw.get("cell") ?? "1280x720",
  };
}

const root = resolve(import.meta.dir, "../../../..");
const previewsRoot = join(root, "assets", "previews", "proposals");

const GLYPHS = ["お", "し", "た", "で", "れ", "期", "末", "様", "疲", "試", "験"];

function main(): void {
  const options = parseArgs(process.argv.slice(2));
  mkdirSync(options.out, { recursive: true });

  const [cw, ch] = options.size.split("x").map(Number);
  const glyphs = options.glyph ? [options.glyph] : GLYPHS;

  for (const glyph of glyphs) {
    const dir = join(previewsRoot, glyph);
    if (!existsSync(dir)) continue;
    const files = readdirSync(dir)
      .filter((f) => f.endsWith(".png"))
      .sort();
    if (!files.length) continue;

    const rows = Math.ceil(files.length / options.cols);
    const width = options.cols * cw;
    const height = rows * (ch + 26);

    const items = files
      .map((f, i) => {
        const x = (i % options.cols) * cw;
        const y = Math.floor(i / options.cols) * (ch + 26) + 26;
        const rel = `../../assets/previews/proposals/${glyph}/${f}`;
        return `<figure style="margin:0;position:absolute;left:${x}px;top:${y}px;width:${cw}px">
      <img src="${rel}" style="width:${cw}px;height:${ch}px;display:block;border:1px solid #bbb">
      <figcaption style="font:13px system-ui;padding:3px 0;color:#222">${glyph} / ${f.replace(/\.png$/, "")}</figcaption>
    </figure>`;
      })
      .join("\n");

    const html = `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><title>proposal sheet ${glyph}</title>
<style>
  html,body{margin:0;padding:0;background:#fff;font-family:system-ui,"Yu Gothic",sans-serif}
  #wrap{position:relative;width:${width}px;height:${height}px}
  h1{position:absolute;left:8px;top:4px;margin:0;font:600 18px system-ui}
</style></head>
<body><div id="wrap"><h1>proposal-対応図 ${glyph} (${files.length})</h1>
${items}
</div></body></html>`;

    const file = join(options.out, `sheet-${glyph}.html`);
    writeFileSync(file, html, "utf8");
    console.log(file);
  }
}

main();
