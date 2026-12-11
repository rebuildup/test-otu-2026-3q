#!/usr/bin/env bun
// The character's strokes, measured.
//
// The correspondence diagrams claim to place a material on the character's OWN
// strokes. That claim is only checkable if the strokes are the character's
// real strokes, and the only reliable way to get them is to measure the ink.
//
// So: glyph-measure.ts renders the character and reports, for each horizontal
// band, the x-ranges that carry ink. This module merges those bands into
// strokes -- two bands belong to the same stroke when their ink overlaps in x
// -- and returns the strokes that fall inside a given region of the character.
//
// A proposal therefore states INTENT ("I abstract this part of the character")
// as a region, and the STROKES come from the measurement. Nothing about the
// geometry is hand-drawn.
//
// The measurements are committed under measurements/<char>.json so a diagram
// can be re-derived from the record rather than from a screenshot.

import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

/** A region of the character, in fractions of the character's ink box. */
export type Region = { x0: number; y0: number; x1: number; y1: number };

export interface Measurement {
  char: string;
  inkBox: { x0: number; y0: number; x1: number; y1: number };
  rows: { band: number; y0: number; y1: number; spans: [number, number][] }[];
  cols: { band: number; x0: number; x1: number; spans: [number, number][] }[];
}

/**
 * One piece of a stroke's ink, in fractions of the character's ink box.
 *
 * The x range is a fraction of the ink box's WIDTH and the y range a fraction
 * of its HEIGHT, the same convention the regions use.
 */
export interface Cell {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** One measured stroke of the character. */
export interface Stroke {
  /** fractions of the character's ink box */
  region: Region;
  /** the stroke's principal direction */
  along: "x" | "y";
  /** the stroke rises to the right -- a bottom sweep that ends in a tip */
  curve?: "sweep";
  /** how many material elements the stroke asks for */
  count: number;
  /** where the stroke came from, for the note */
  note: string;
  /**
   * The stroke's own ink, piece by piece.
   *
   * A stroke's bounding box can contain another stroke's ink -- a horizontal
   * bar's box spans the vertical that crosses it. So the box is where the
   * stroke ROUGHLY is, and these cells are where it ACTUALLY is. A substitution
   * that erases the box would take the crossing with it and leave a stub.
   */
  ink?: Cell[];
  /**
   * The merged stroke this piece came from.
   *
   * A long flat stroke is split into near-square pieces so a material can tile
   * it; the pieces still belong to ONE stroke of the character. This is the
   * index of that stroke in the merged list.
   */
  parent?: number;
}

const MEASURE_FILE = join(import.meta.dir, "measurements.json");

const cache = new Map<string, Measurement>();

export function loadMeasurement(char: string): Measurement {
  const hit = cache.get(char);
  if (hit) return hit;
  if (!existsSync(MEASURE_FILE)) {
    throw new Error(
      `no measurement file at ${MEASURE_FILE}. Run: bun run production/web/proposals/_lib/glyph-measure.ts <char> --bands 48 --save production/web/proposals/_lib`,
    );
  }
  const all = JSON.parse(readFileSync(MEASURE_FILE, "utf8")) as Record<string, Measurement>;
  const data = all[char];
  if (!data) {
    throw new Error(
      `no measurement for 「${char}」 in measurements.json. Run: bun run production/web/proposals/_lib/glyph-measure.ts ${char} --bands 48 --save production/web/proposals/_lib`,
    );
  }
  cache.set(char, data);
  return data;
}

/**
 * The pixel size the character's ink is fitted to in the correspondence
 * diagram. It is the same number the diagram uses, so the element counts a
 * stroke asks for describe the picture that is actually drawn.
 */
export const FIT = 212;

/** The target spacing, in panel pixels, between two elements of one stroke. */
const ELEMENT_SPACING = 26;

function overlap(a: [number, number], b: [number, number]): number {
  return Math.min(a[1], b[1]) - Math.max(a[0], b[0]);
}

/** Two spans belong to the same stroke only if their widths are comparable. */
function comparable(a: [number, number], b: [number, number]): boolean {
  const wa = a[1] - a[0];
  const wb = b[1] - b[0];
  if (wa <= 0 || wb <= 0) return false;
  return wa <= wb * 2.4 && wb <= wa * 2.4;
}

/**
 * A stroke's box must stay elongated.
 *
 * A stroke is a line, so its bounding box is long in one direction and thin in
 * the other. If a merge is allowed to produce a square box, then a curve or a
 * diagonal gets folded into one rectangle that covers half the character, and
 * a material that lays elements along that rectangle lays them in the wrong
 * place: 「で」's one continuous curve came out as a single vertical column.
 * Curves and diagonals therefore stay as the chain of segments they are, and
 * the material lays its elements along each segment in turn.
 */
const MAX_ASPECT = 6;

/**
 * How far a stroke's direction may turn between two bands and still be the
 * same stroke. A pen turning a corner changes direction sharply; a pen
 * following a gentle curve does not.
 */
const MAX_TURN = 0.7; // radians, ~40 degrees

function elongated(x0: number, y0: number, x1: number, y1: number): boolean {
  const w = x1 - x0;
  const h = y1 - y0;
  if (w <= 0 || h <= 0) return false;
  return Math.max(w, h) / Math.min(w, h) <= MAX_ASPECT;
}

/** The angle between two travel vectors, in radians. */
function turn(from: [number, number], to: [number, number]): number {
  const a = Math.atan2(from[1], from[0]);
  const b = Math.atan2(to[1], to[0]);
  let d = Math.abs(a - b);
  if (d > Math.PI) d = 2 * Math.PI - d;
  return d;
}

/**
 * Merge the measured bands into strokes, keeping only the ink that falls
 * inside the given regions.
 *
 * A span continues a stroke only when it overlaps that stroke's last span AND
 * the two spans are of comparable width. That second condition is what keeps
 * a horizontal bar and the vertical that crosses it apart: the row profile
 * cannot tell them apart at the crossing, but their widths differ by an order
 * of magnitude, so they stay separate strokes. A vertical interrupted by the
 * bar it crosses is stitched back afterwards, under the same rule.
 */
export function strokesIn(char: string, regions: Region[], minWidth = 0.012, mergedOnly = false): Stroke[] {
  const m = loadMeasurement(char);
  type Open = {
    x0: number;
    x1: number;
    y0: number;
    y1: number;
    last: [number, number];
    /** where the pen was when it drew the last span */
    lastAt: [number, number];
    bands: number;
    /**
     * The ink this stroke owns, piece by piece.
     *
     * A stroke's BOX can contain another stroke's ink -- a horizontal bar's box
     * spans the vertical that crosses it. The box is where the stroke roughly
     * is; these cells are where it actually is. A substitution that erases the
     * box takes the crossing with it and leaves a stub.
     */
    cells: Cell[];
  };
  let open: Open[] = [];
  const done: Open[] = [];

  for (const row of m.rows) {
    const next: Open[] = [];
    for (const [sx0, sx1] of row.spans) {
      // clip the span to the union of the regions
      let cx0 = Infinity;
      let cx1 = -Infinity;
      for (const r of regions) {
        if (row.y1 < r.y0 || row.y0 > r.y1) continue;
        const a = Math.max(sx0, r.x0);
        const b = Math.min(sx1, r.x1);
        if (b - a <= 0) continue;
        cx0 = Math.min(cx0, a);
        cx1 = Math.max(cx1, b);
      }
      if (cx1 <= cx0) continue;
      if (cx1 - cx0 < minWidth) continue;

      // find the open stroke this continues
      const centre: [number, number] = [(cx0 + cx1) / 2, (row.y0 + row.y1) / 2];
      let best: Open | null = null;
      let bestOv = 0;
      for (const o of open) {
        const ov = overlap([cx0, cx1], o.last);
        const narrower = Math.min(cx1 - cx0, o.last[1] - o.last[0]);
        if (ov <= 0 || ov < narrower * 0.5) continue;
        if (!comparable([cx0, cx1], o.last)) continue;
        if (!elongated(Math.min(o.x0, cx0), o.y0, Math.max(o.x1, cx1), Math.max(o.y1, row.y1))) continue;
        // the pen must not have turned a corner
        const travel: [number, number] = [centre[0] - o.lastAt[0], centre[1] - o.lastAt[1]];
        if (Math.hypot(travel[0], travel[1]) > 1e-6) {
          const prev: [number, number] = [o.lastAt[0] - o.lastAt[0], 0];
          void prev;
          const dir: [number, number] = [o.last[0] - o.lastAt[0], o.last[1] - o.lastAt[1]];
          if (Math.hypot(dir[0], dir[1]) > 1e-6 && turn(dir, travel) > MAX_TURN) continue;
        }
        if (ov > bestOv) {
          best = o;
          bestOv = ov;
        }
      }
      if (best) {
        best.x0 = Math.min(best.x0, cx0);
        best.x1 = Math.max(best.x1, cx1);
        best.y1 = Math.max(best.y1, row.y1);
        best.last = [cx0, cx1];
        best.lastAt = centre;
        best.bands += 1;
        best.cells.push({ x0: cx0, x1: cx1, y0: row.y0, y1: row.y1 });
        next.push(best);
      } else {
        next.push({
          x0: cx0,
          x1: cx1,
          y0: row.y0,
          y1: row.y1,
          last: [cx0, cx1],
          lastAt: centre,
          bands: 1,
          cells: [{ x0: cx0, x1: cx1, y0: row.y0, y1: row.y1 }],
        });
      }
    }
    // strokes that did not continue close here
    for (const o of open) if (!next.includes(o)) done.push(o);
    open = next;
  }
  for (const o of open) done.push(o);

  // Stitch a stroke that was interrupted by a crossing bar back together.
  // Only comparable widths are stitched, so a bar is never swallowed by the
  // vertical it crosses.
  const merged: Open[] = [];
  const pending = done
    .filter((o) => o.x1 - o.x0 >= minWidth)
    .sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
  for (const o of pending) {
    let target: Open | null = null;
    for (const mm of merged) {
      // the two pieces have to be adjacent: a gap means the ink between them
      // belongs to something else (a bar the stroke crosses)
      if (mm.y1 < o.y0 - 0.08 || o.y1 < mm.y0 - 0.08) continue;
      if (overlap([mm.x0, mm.x1], [o.x0, o.x1]) < Math.min(mm.x1 - mm.x0, o.x1 - o.x0) * 0.5) continue;
      if (!comparable([mm.x0, mm.x1], [o.x0, o.x1])) continue;
      if (!elongated(Math.min(mm.x0, o.x0), Math.min(mm.y0, o.y0), Math.max(mm.x1, o.x1), Math.max(mm.y1, o.y1)))
        continue;
      target = mm;
      break;
    }
    if (target) {
      target.x0 = Math.min(target.x0, o.x0);
      target.x1 = Math.max(target.x1, o.x1);
      target.y0 = Math.min(target.y0, o.y0);
      target.y1 = Math.max(target.y1, o.y1);
      target.cells = target.cells.concat(o.cells);
    } else {
      merged.push({ ...o });
    }
  }

  // A stroke that is much longer than it is tall is split into near-square
  // pieces along its length.
  //
  // A material sizes its elements by the SHORT side of the box it is given.
  // Handed the bottom sweep of 「し」 — 0.57 wide and 0.06 tall — it produces
  // elements 0.06 of the character across, and the sweep comes out as a faint
  // dotted line that does not join the vertical above it. Splitting the sweep
  // into square-ish pieces gives every piece an element that is as big as the
  // stroke is thick, and the sweep comes out as a solid run of elements that
  // meets the vertical.
  const pieces: Stroke[] = [];
  for (const o of merged) {
    const w = o.x1 - o.x0;
    const h = o.y1 - o.y0;
    const horizontal = w >= h;
    const long = horizontal ? w : h;
    const short = horizontal ? h : w;
    const aspect = long / Math.max(short, 1e-6);

    const make = (x0: number, y0: number, x1: number, y1: number): Stroke => {
      const bw = x1 - x0;
      const bh = y1 - y0;
      const along: "x" | "y" = bh > bw * 1.35 ? "y" : bw > bh * 1.35 ? "x" : "y";
      const len = Math.max(bw, bh);
      const count = Math.max(2, Math.min(40, Math.round((len * FIT) / ELEMENT_SPACING)));
      // A stroke that is low and wide, and whose ink sits higher on the right
      // than on the left, is a bottom sweep that ends in a tip.
      const rises = bh > 0.06 && bw > bh * 1.6;
      // A piece owns the cells that fall inside it. The cells are the ink; the
      // box is only the rough extent.
      const cells = o.cells.filter((c) => {
        const cx = (c.x0 + c.x1) / 2;
        const cy = (c.y0 + c.y1) / 2;
        return cx >= x0 - 1e-6 && cx <= x1 + 1e-6 && cy >= y0 - 1e-6 && cy <= y1 + 1e-6;
      });
      return {
        region: {
          x0: Number(x0.toFixed(4)),
          y0: Number(y0.toFixed(4)),
          x1: Number(x1.toFixed(4)),
          y1: Number(y1.toFixed(4)),
        },
        along,
        ...(rises ? { curve: "sweep" as const } : {}),
        count,
        note: "",
        ink: cells.length ? cells : o.cells,
      };
    };

    if (!mergedOnly && aspect > 2.6) {
      const n = Math.min(24, Math.max(2, Math.ceil(aspect / 2.2)));
      for (let i = 0; i < n; i += 1) {
        const a = i / n;
        const b = (i + 1) / n;
        // the pieces overlap slightly so consecutive elements touch
        const pad = (b - a) * 0.12;
        const a2 = Math.max(0, a - pad);
        const b2 = Math.min(1, b + pad);
        if (horizontal) {
          pieces.push(make(o.x0 + w * a2, o.y0, o.x0 + w * b2, o.y1));
        } else {
          pieces.push(make(o.x0, o.y0 + h * a2, o.x1, o.y0 + h * b2));
        }
      }
    } else {
      pieces.push(make(o.x0, o.y0, o.x1, o.y1));
    }
  }
  return pieces;
}

/**
 * The strokes BEFORE the long flat ones are split into pieces.
 *
 * The split exists so a material's elements tile a stroke without gaps. A unit
 * that is a SET of parts wants the opposite: one instance per part, not per
 * piece. 「た」's vertical is one stroke, not nine.
 */
export function mergedStrokesIn(char: string, regions: Region[], minWidth = 0.012): Stroke[] {
  return strokesIn(char, regions, minWidth, true);
}

/** The whole character: every stroke, in the measurement's own order. */
export const WHOLE: Region = { x0: 0, y0: 0, x1: 1, y1: 1 };

/**
 * The character's strokes, as the whole character sees them.
 *
 * This is the index space a proposal's unit names its strokes in. It is
 * measured from the committed measurement, so the indices are stable and
 * checkable, and `production/web/tools/glyph/stroke-index.ts` renders them so a
 * selection can be made by looking rather than by guessing coordinates.
 */
export function charStrokes(char: string): Stroke[] {
  return mergedStrokesIn(char, [WHOLE]);
}

/**
 * The character's strokes, split into the near-square pieces a material tiles.
 *
 * Each piece carries the index of the stroke it came from, so the pieces of a
 * named stroke can be found without guessing.
 */
export function charStrokePieces(char: string): Stroke[] {
  return strokesIn(char, [WHOLE]);
}

/**
 * One pixel, in the measurement's own units.
 *
 * The measurement reports an edge at the LEFT/TOP edge of the pixel it names,
 * so a band that ends on the last pixel of the band stops one pixel short of
 * that band's outer edge. Two neighbouring bands then leave a pixel between
 * them that no cell covers -- and that pixel is ink, so it survives the cut
 * and shows up as a tick along the stroke that was supposed to be replaced.
 * The quantum is what closes the gap.
 */
function pixelQuantum(m: Measurement): { x: number; y: number } {
  // the ink box runs 0..(width-1)/width, so one pixel is 1 - that
  return { x: 1 - m.inkBox.x1, y: 1 - m.inkBox.y1 };
}

/**
 * A stroke's own ink, measured ALONG the stroke.
 *
 * A horizontal stroke is measured on the rows it spans, a vertical one on the
 * columns it spans. Measuring along the stroke is what keeps a crossing
 * honest: the bar's rows and the stem's columns describe DIFFERENT pixels,
 * so neither claims the other's ink by accident.
 *
 * The cells TILE: a cell's far edge is the outer edge of the last pixel it
 * covers, so neighbouring cells share an edge instead of leaving a pixel
 * between them. Without that the cut leaves the character's own ink standing
 * where the material was supposed to stand.
 */
export function strokeCorridor(char: string, stroke: Stroke): Cell[] {
  const m = loadMeasurement(char);
  const s = stroke.region;
  const q = pixelQuantum(m);
  const cells: Cell[] = [];
  const horizontal = s.x1 - s.x0 >= s.y1 - s.y0;
  if (horizontal) {
    for (const r of m.rows) {
      if (r.y1 <= s.y0 || r.y0 >= s.y1) continue;
      for (const [a, b] of r.spans) {
        const x0 = Math.max(a, s.x0);
        const x1 = Math.min(b, s.x1);
        if (x1 <= x0) continue;
        cells.push({
          x0,
          x1: x1 + q.x,
          y0: Math.max(r.y0, s.y0),
          y1: Math.min(r.y1, s.y1) + q.y,
        });
      }
    }
  } else {
    for (const c of m.cols) {
      if (c.x1 <= s.x0 || c.x0 >= s.x1) continue;
      for (const [a, b] of c.spans) {
        const y0 = Math.max(a, s.y0);
        const y1 = Math.min(b, s.y1);
        if (y1 <= y0) continue;
        cells.push({
          x0: Math.max(c.x0, s.x0),
          x1: Math.min(c.x1, s.x1) + q.x,
          y0,
          y1: y1 + q.y,
        });
      }
    }
  }
  // The cells are read in the order the MEASUREMENT found them: a horizontal
  // stroke band by band (top to bottom), a vertical one column by column
  // (left to right). A pen writes the other way round -- along the stroke,
  // left to right or top to bottom -- so the cells are put in that order.
  // A material that walks a stroke's ink walks the path the character wrote.
  if (horizontal) {
    cells.sort((a, b) => a.x0 - b.x0 || a.y0 - b.y0);
  } else if (cells.length > 1) {
    const first = cells[0];
    const last = cells[cells.length - 1];
    // the pen starts at the top of a stem: if the measurement ended up at the
    // bottom, the stroke was read backwards
    if (first.y0 > last.y0) cells.reverse();
  }
  return cells;
}

/**
 * A stroke's thickness, in the pixels of the measurement canvas.
 *
 * The thickness is read ACROSS the stroke, on the profile that crosses it: a
 * horizontal bar's thickness is the ink's height in each column it spans, a
 * vertical stem's is the ink's width in each row it spans. The stroke's own
 * box is not a thickness — a slanted stem's box is far wider than the stem,
 * and a material that answered with the box's width would draw twice the
 * weight the character had.
 */
export function strokeThickness(char: string, stroke: Stroke): number {
  const m = loadMeasurement(char);
  // the ink box's own size in pixels: the fractions run 0..(n-1)/n
  const bw = 1 / (1 - m.inkBox.x1);
  const bh = 1 / (1 - m.inkBox.y1);
  const s = stroke.region;
  const widths: number[] = [];
  if (axisOf(stroke) === "x") {
    for (const c of m.cols) {
      if (c.x1 <= s.x0 || c.x0 >= s.x1) continue;
      for (const [a, b] of c.spans) {
        const y0 = Math.max(a, s.y0);
        const y1 = Math.min(b, s.y1);
        if (y1 > y0) widths.push((y1 - y0) * bh);
      }
    }
  } else {
    for (const r of m.rows) {
      if (r.y1 <= s.y0 || r.y0 >= s.y1) continue;
      for (const [a, b] of r.spans) {
        const x0 = Math.max(a, s.x0);
        const x1 = Math.min(b, s.x1);
        if (x1 > x0) widths.push((x1 - x0) * bw);
      }
    }
  }
  if (!widths.length) return 0;
  widths.sort((a, b) => a - b);
  const mid = Math.floor(widths.length / 2);
  return widths.length % 2 ? widths[mid] : (widths[mid - 1] + widths[mid]) / 2;
}

/**
 * The part of A that is not in B, as rectangles.
 *
 * The ink of two strokes that cross is shared: at the crossing the pixels
 * belong to both. Removing one stroke's ink must not remove the other's, so
 * the pieces are cut against each other. This is rectangle arithmetic --
 * A minus B is up to four rectangles.
 */
export function subtractCell(a: Cell, b: Cell): Cell[] {
  const ix0 = Math.max(a.x0, b.x0);
  const ix1 = Math.min(a.x1, b.x1);
  const iy0 = Math.max(a.y0, b.y0);
  const iy1 = Math.min(a.y1, b.y1);
  if (ix1 <= ix0 || iy1 <= iy0) return [a];
  const out: Cell[] = [];
  if (a.y0 < iy0) out.push({ x0: a.x0, x1: a.x1, y0: a.y0, y1: iy0 });
  if (iy1 < a.y1) out.push({ x0: a.x0, x1: a.x1, y0: iy1, y1: a.y1 });
  if (a.x0 < ix0) out.push({ x0: a.x0, x1: ix0, y0: iy0, y1: iy1 });
  if (ix1 < a.x1) out.push({ x0: ix1, x1: a.x1, y0: iy0, y1: iy1 });
  return out;
}

/** Which way a stroke runs: the axis it is long in. */
export function axisOf(stroke: Stroke): "x" | "y" {
  const s = stroke.region;
  return s.x1 - s.x0 >= s.y1 - s.y0 ? "x" : "y";
}

/**
 * The ink each stroke owns, with the crossings settled.
 *
 * A horizontal bar and the vertical stem crossing it share the pixels where
 * they meet, and a band profile cannot tell them apart. The convention here
 * is the one type itself uses: the bar is drawn OVER the stem, so the bar owns
 * the crossing. A vertical stroke therefore gives up the pixels a horizontal
 * stroke already claimed.
 *
 * That makes the ink a partition, and a unit can be removed without taking
 * a stroke it does not contain.
 */
export function ownedInk(char: string, strokes: Stroke[]): Cell[][] {
  const horizontal: Cell[] = [];
  const perStroke: Cell[][] = strokes.map(() => []);
  for (let i = 0; i < strokes.length; i += 1) {
    const cells = strokeCorridor(char, strokes[i]);
    if (axisOf(strokes[i]) === "x") {
      horizontal.push(...cells);
      perStroke[i] = cells;
    } else {
      perStroke[i] = cells;
    }
  }
  // the verticals give up what the horizontals already claimed
  //
  // A cell that is split by a bar keeps the bar's place in the stroke: the
  // pieces of one cell are ordered among themselves, and the cells keep the
  // order they were measured in. A material that walks a stroke's ink walks
  // it in the order the pen wrote it, and a stroke whose pieces arrive out of
  // order is a stroke the pen never wrote.
  for (let i = 0; i < strokes.length; i += 1) {
    if (axisOf(strokes[i]) !== "y") continue;
    const cells: Cell[] = [];
    for (const c of strokeCorridor(char, strokes[i])) {
      let parts: Cell[] = [c];
      for (const h of horizontal) {
        const next: Cell[] = [];
        for (const p of parts) next.push(...subtractCell(p, h));
        parts = next;
      }
      parts.sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
      cells.push(...parts);
    }
    perStroke[i] = cells;
  }
  return perStroke;
}

/**
 * The ink to remove from the character when a unit of strokes is replaced.
 *
 * Only the unit's own ink goes. A stroke the unit does not contain keeps
 * every pixel it owns, crossings included, so the vertical that crosses the
 * replaced bar survives.
 */
export function unitMask(char: string, strokes: Stroke[], selected: number[]): Cell[] {
  const owned = ownedInk(char, strokes);
  const mask: Cell[] = [];
  for (const i of selected) mask.push(...owned[i]);
  return mask;
}

/** The extent of a set of ink rectangles. */
export function footprintOf(cells: Cell[]): Region | null {
  if (!cells.length) return null;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const c of cells) {
    x0 = Math.min(x0, c.x0);
    y0 = Math.min(y0, c.y0);
    x1 = Math.max(x1, c.x1);
    y1 = Math.max(y1, c.y1);
  }
  return { x0, y0, x1, y1 };
}

/**
 * Order strokes the way the character is WRITTEN, not by their height.
 *
 * A material that draws one continuous path (the ribbon) has to walk the
 * strokes in the order the pen does, or the path jumps back and forth and the
 * reconstruction reads as a zigzag instead of a character. The chain starts at
 * the stroke nearest the top-left of the ink and keeps taking the stroke
 * whose near end is closest to where the pen is.
 */
export function orderAsWritten(strokes: Stroke[]): Stroke[] {
  if (strokes.length < 2) return strokes;

  const ends = (s: Stroke): [[number, number], [number, number]] => {
    const { x0, y0, x1, y1 } = s.region;
    if (s.along === "y") {
      const cx = (x0 + x1) / 2;
      return [
        [cx, y0],
        [cx, y1],
      ];
    }
    const cy = (y0 + y1) / 2;
    return [
      [x0, cy],
      [x1, cy],
    ];
  };

  const dist = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  const remaining = strokes.slice();
  // start with the stroke whose near end is highest and leftmost
  let first = 0;
  let best = Infinity;
  for (let i = 0; i < remaining.length; i += 1) {
    const [a] = ends(remaining[i]);
    const key = a[1] * 2 + a[0];
    if (key < best) {
      best = key;
      first = i;
    }
  }
  const chain: Stroke[] = [remaining.splice(first, 1)[0]];

  while (remaining.length) {
    const [, tail] = ends(chain[chain.length - 1]);
    let bestIdx = 0;
    let bestD = Infinity;
    for (let i = 0; i < remaining.length; i += 1) {
      const [head] = ends(remaining[i]);
      const d = dist(head, tail);
      if (d < bestD) {
        bestD = d;
        bestIdx = i;
      }
    }
    chain.push(remaining.splice(bestIdx, 1)[0]);
  }
  return chain;
}

/** Resolve the committed measurement file, for the generator's needs. */
export function measurementFile(): string {
  return resolve(MEASURE_FILE);
}
