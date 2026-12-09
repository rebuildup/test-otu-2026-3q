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
        next.push(best);
      } else {
        next.push({ x0: cx0, x1: cx1, y0: row.y0, y1: row.y1, last: [cx0, cx1], lastAt: centre, bands: 1 });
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
