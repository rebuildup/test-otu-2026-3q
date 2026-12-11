#!/usr/bin/env bun
// Print the character's measured strokes as a numbered map.
//
// A proposal's unit has to name a set of strokes, not a rectangle: a
// rectangle cannot say "the horizontal bars and not the vertical that crosses
// them". This prints the strokes so the set can be chosen by looking.
//
// Usage:
//   bun run production/web/tools/glyph/stroke-map.ts <char>

import { mergedStrokesIn } from "../../proposals/_lib/glyph-strokes";

const args = process.argv.slice(2);
const chars = args.filter((a) => !a.startsWith("--"));
if (!chars.length) {
  console.error("usage: bun run production/web/tools/glyph/stroke-map.ts <char>...");
  process.exit(2);
}

const W = 60;
const H = 30;

for (const char of chars) {
  const strokes = mergedStrokesIn(char, [{ x0: 0, y0: 0, x1: 1, y1: 1 }]);
  console.log(`=== ${char} (${strokes.length} strokes)`);
  for (let r = 0; r < H; r += 1) {
    const y0 = r / H;
    const y1 = (r + 1) / H;
    const cells: string[] = [];
    for (let c = 0; c < W; c += 1) {
      const x0 = c / W;
      const x1 = (c + 1) / W;
      let best = -1;
      let bestArea = 0;
      for (let i = 0; i < strokes.length; i += 1) {
        const s = strokes[i].region;
        const ox = Math.max(0, Math.min(s.x1, x1) - Math.max(s.x0, x0));
        const oy = Math.max(0, Math.min(s.y1, y1) - Math.max(s.y0, y0));
        const area = ox * oy;
        if (area > bestArea) {
          bestArea = area;
          best = i;
        }
      }
      cells.push(best < 0 ? "." : String(best % 10));
    }
    console.log(`${String(r).padStart(2)} ${cells.join("")}`);
  }
  strokes.forEach((s, i) => {
    const g = s.region;
    console.log(
      `  ${String(i).padStart(2)}: x ${g.x0.toFixed(3)}..${g.x1.toFixed(3)}  y ${g.y0.toFixed(3)}..${g.y1.toFixed(3)}  ${s.along}${s.curve ? "/" + s.curve : ""}`,
    );
  });
}
