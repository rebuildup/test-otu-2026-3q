#!/usr/bin/env bun
// Render each proposal's unit, so the selection can be checked by looking.
//
// A proposal's unit is a set of the character's MEASURED STROKES. Reading
// those indices off a number map is error-prone, and a wrong index puts the
// material somewhere the proposal never meant. This renders the character with
// the unit's strokes in the accent colour and the rest in grey, so a mistake
// is visible at a glance.
//
// Usage:
//   bun run production/web/tools/glyph/unit-preview.ts --out <dir> [--glyph <char>]

import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { UNITS } from "../../proposals/_lib/units";
import { charStrokes } from "../../proposals/_lib/glyph-strokes";
import { openPage, evaluate, normalizeUrl } from "../browser/_cdp";

const args = process.argv.slice(2);
function opt(name: string, fallback: string): string {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
}
const OUT = resolve(opt("out", ".cache/unitpreview"));
const ONLY = opt("glyph", "");

const GLYPHS = ["お", "し", "た", "で", "れ", "期", "末", "様", "疲", "試", "験"];

mkdirSync(OUT, { recursive: true });

for (const glyph of GLYPHS) {
  if (ONLY && glyph !== ONLY) continue;
  const strokes = charStrokes(glyph);
  const ids = Object.keys(UNITS).filter((id) => id.startsWith(`proposal-${glyph}-`));

  // one page per proposal: the character, the unit's ink lit, the rest grey
  for (const id of ids) {
    const spec = UNITS[id];
    const lit = new Set(spec.strokes);
    const html = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff">
<canvas id="c" width="420" height="420"></canvas>
<script>
var FONT = "300 300px 'Yu Gothic', 'Hiragino Sans', 'Noto Sans JP', 'MS Gothic', sans-serif";
var G = ${JSON.stringify(glyph)};
var LIT = ${JSON.stringify([...lit])};
var BOXES = ${JSON.stringify(strokes.map((s) => s.region))};
var c = document.getElementById("c").getContext("2d");
c.fillStyle = "#fff"; c.fillRect(0, 0, 420, 420);
c.font = FONT; c.textAlign = "center"; c.textBaseline = "middle";
c.fillStyle = "#222"; c.fillText(G, 210, 210);
// the ink box, measured
var t = document.createElement("canvas"); t.width = 420; t.height = 420;
var tx = t.getContext("2d");
tx.font = FONT; tx.textAlign = "center"; tx.textBaseline = "middle";
tx.fillStyle = "#000"; tx.fillText(G, 210, 210);
var d = tx.getImageData(0, 0, 420, 420).data;
var x0 = 420, y0 = 420, x1 = -1, y1 = -1;
for (var yy = 0; yy < 420; yy++) for (var xx = 0; xx < 420; xx++)
  if (d[(yy * 420 + xx) * 4 + 3] > 24) {
    if (xx < x0) x0 = xx; if (xx > x1) x1 = xx;
    if (yy < y0) y0 = yy; if (yy > y1) y1 = yy;
  }
var bw = x1 - x0 + 1, bh = y1 - y0 + 1;
var s = 380 / Math.max(bw, bh);
var ox = 210 - (x0 + bw / 2) * s, oy = 210 - (y0 + bh / 2) * s;
// the strokes that are NOT the unit, in grey
c.save();
c.translate(ox, oy); c.scale(s, s);
for (var i = 0; i < BOXES.length; i++) {
  if (LIT.indexOf(i) >= 0) continue;
  var b = BOXES[i];
  c.fillStyle = "rgba(120,116,106,0.30)";
  c.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
}
c.restore();
c.fillStyle = "#222"; c.font = "13px sans-serif"; c.textAlign = "center";
c.fillText(${JSON.stringify(id)}, 210, 410);
</script></body>`;
    const file = join(OUT, `${id}.html`);
    writeFileSync(file, html, "utf8");
    const shot = join(OUT, `${id}.png`);
    await evaluate(
      await openPage(normalizeUrl(file)),
      `(() => { const c = document.getElementById("c"); return c.toDataURL("image/png"); })()`,
      { awaitPromise: true },
    ).then(async (dataUrl: string) => {
      const { writeFileSync: w } = await import("node:fs");
      w(shot, Buffer.from(dataUrl.split(",")[1], "base64"));
    });
    console.log(`ok ${id}`);
  }
}
console.log(`\nwrote ${OUT}`);
