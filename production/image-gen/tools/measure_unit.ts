// Self-contained unit measurement helper using glyph-strokes.ts in 3300a79.
import {
  loadMeasurement,
  mergedStrokesIn,
  orderAsWritten,
  type Region,
  type Stroke,
} from "../../web/proposals/_lib/glyph-strokes";

export type Mode = "whole" | "group" | "field" | "silhouette";
export type Cell = { x0: number; y0: number; x1: number; y1: number };

export function charStrokes(char: string): Stroke[] {
  return mergedStrokesIn(char, [{ x0: 0, y0: 0, x1: 1, y1: 1 }]);
}

function cellsForStroke(char: string, s: Stroke): Cell[] {
  const m = loadMeasurement(char);
  const { x0, y0, x1, y1 } = s.region;
  const cells: Cell[] = [];
  for (const row of m.rows) {
    if (row.y1 < y0 - 1e-4 || row.y0 > y1 + 1e-4) continue;
    for (const [sx0, sx1] of row.spans) {
      const ix0 = Math.max(sx0, x0);
      const ix1 = Math.min(sx1, x1);
      if (ix1 > ix0 + 1e-4) {
        cells.push({ x0: ix0, y0: Math.max(row.y0, y0), x1: ix1, y1: Math.min(row.y1, y1) });
      }
    }
  }
  return cells;
}

function extentOf(cells: Cell[]): Region {
  if (!cells.length) return { x0: 0, y0: 0, x1: 1, y1: 1 };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const c of cells) {
    x0 = Math.min(x0, c.x0);
    y0 = Math.min(y0, c.y0);
    x1 = Math.max(x1, c.x1);
    y1 = Math.max(y1, c.y1);
  }
  return { x0, y0, x1, y1 };
}

export function measureUnit(char: string, strokeIndices: number[], mode: Mode, groupSpecs?: number[][]) {
  const all = charStrokes(char);
  const pick = new Set(strokeIndices);
  const selected = strokeIndices.map((i) => all[i]).filter(Boolean);
  const othersStrokes = all.filter((_, i) => !pick.has(i));

  const strokeInk = selected.map((s) => cellsForStroke(char, s));
  const ink = strokeInk.flat();
  const others = othersStrokes.flatMap((s) => cellsForStroke(char, s));
  const cut = ink.slice();
  const footprint = extentOf(ink.length ? ink : selected.map((s) => s.region));

  const groups = (groupSpecs ?? [strokeIndices]).map((idxs) => {
    const gCells = idxs.flatMap((i) => (all[i] ? cellsForStroke(char, all[i]) : []));
    const gRegions = idxs.map((i) => all[i]?.region).filter(Boolean) as Region[];
    return {
      cells: gCells,
      footprint: extentOf(gCells.length ? gCells : gRegions),
    };
  });

  // Median thickness estimate in measurement canvas pixels
  const widths = selected.map((s) => (s.along === "x" ? s.region.y1 - s.region.y0 : s.region.x1 - s.region.x0)).sort((a, b) => a - b);
  const med = widths.length ? widths[Math.floor(widths.length / 2)] : 0.08;
  const m = loadMeasurement(char);
  const weight = med * Math.max(m.inkBox.x1 - m.inkBox.x0, m.inkBox.y1 - m.inkBox.y0) * 520;

  return {
    mode,
    footprint,
    ink,
    cut,
    others,
    strokes: orderAsWritten(selected),
    groups,
    strokeInk,
    weight,
  };
}
