#!/usr/bin/env bun
// Render a character with its measured strokes numbered.
//
// A proposal names the part of the character it abstracts. When that part is
// named by a REGION, the region is a rectangle and a rectangle cannot say
// "the horizontal bars and not the vertical that crosses them" — the vertical
// is inside the bars' bounding box. So the unit has to be named by the
// strokes themselves.
//
// This renders the character at high resolution with each merged stroke's box
// drawn and numbered, so the selection can be made by looking rather than by
// guessing coordinates.
//
// Usage:
//   bun run production/web/tools/glyph/stroke-index.ts <char> [--out <dir>]

import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";

import { mergedStrokesIn } from "../../proposals/_lib/glyph-strokes";
import { openPage, evaluate, normalizeUrl } from "../browser/_cdp";

const args = process.argv.slice(2);
const char = args[0];
if (!char) {
  console.error("usage: bun run production/web/tools/glyph/stroke-index.ts <char> [--out <dir>]");
  process.exit(2);
}
const outIdx = args.indexOf("--out");
const OUT = resolve(outIdx >= 0 ? args[outIdx + 1] : ".cache/strokeindex");

const strokes = mergedStrokesIn(char, [{ x0: 0, y0: 0, x1: 1, y1: 1 }]);

// The page is a plain HTML string handed to Chrome over CDP. It paints the
// character in the same font the correspondence diagrams use, then overlays
// the numbered stroke boxes.
const html = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff">
<canvas id="c" width="900" height="900"></canvas>
<script>
var FONT = '900 700px "Hiragino Sans", "Noto Sans JP", "Yu Gothic", sans-serif';
var GLYPH = ${JSON.stringify(char)};
var BOXES = ${JSON.stringify(strokes.map((s) => s.region))};
var g = document.getElementById("c").getContext("2d");
g.fillStyle = "#fff"; g.fillRect(0, 0, 900, 900);
g.font = FONT; g.textAlign = "center"; g.textBaseline = "middle";
g.fillStyle = "#000"; g.fillText(GLYPH, 450, 450);
// measure the ink
var tmp = document.createElement("canvas"); tmp.width = 900; tmp.height = 900;
var tx = tmp.getContext("2d");
tx.font = FONT; tx.textAlign = "center"; tx.textBaseline = "middle"; tx.fillStyle = "#000";
tx.fillText(GLYPH, 450, 450);
var d = tx.getImageData(0, 0, 900, 900).data;
var x0 = 900, y0 = 900, x1 = -1, y1 = -1;
for (var yy = 0; yy < 900; yy++) for (var xx = 0; xx < 900; xx++)
  if (d[(yy * 900 + xx) * 4 + 3] > 24) {
    if (xx < x0) x0 = xx; if (xx > x1) x1 = xx;
    if (yy < y0) y0 = yy; if (yy > y1) y1 = yy;
  }
var bw = x1 - x0 + 1, bh = y1 - y0 + 1;
var s = 860 / Math.max(bw, bh);
for (var i = 0; i < BOXES.length; i++) {
  var r = BOXES[i];
  var px = x0 + r.x0 * bw, py = y0 + r.y0 * bh;
  var pw = (r.x1 - r.x0) * bw, ph = (r.y1 - r.y0) * bh;
  g.strokeStyle = "rgba(20,90,200,0.85)"; g.lineWidth = 3;
  g.strokeRect(px, py, pw, ph);
  g.fillStyle = "rgba(20,90,200,0.12)"; g.fillRect(px, py, pw, ph);
  g.fillStyle = "rgba(200,30,30,0.95)";
  g.font = '700 26px system-ui';
  g.fillText(String(i), px + pw / 2, py + ph / 2);
}
window.__ready = true;
</script></body>`;

mkdirSync(OUT, { recursive: true });
const file = join(OUT, `${char}.html`);
await Bun.write(file, html);

const url = normalizeUrl(file, process.cwd());
const page = await openPage(url, "900x900", 600);
try {
  await evaluate(page, "window.__ready === true");
} finally {
  await page.close();
}
console.log(`${char}: ${strokes.length} strokes -> ${file}`);
