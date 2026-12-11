#!/usr/bin/env bun
// The unit of a proposal: a SET of the character's own measured strokes.
//
// A proposal abstracts a part of a character — the three strokes that turn,
// the four dots under 馬, the run of horizontal bars. That part cannot be
// named by a RECTANGLE. A rectangle holds whatever else crosses it, so a
// rectangular cut takes the crossing with it and leaves a stub: 「た」の縦が
// 切れて、棒だけが残る。
//
// So the unit is named by strokes. The indices are into the character's
// MERGED stroke list (glyph-strokes.ts `charStrokes`), which is measured from
// the committed measurement, so an index means the same thing in every
// proposal for that character. `production/web/tools/glyph/stroke-index.ts` renders
// that list with the numbers on it, so a selection can be made by looking.
//
// The unit is measured, not authored:
//   FOOTPRINT  where the material stands — the unit's own ink extent
//   CUT        the ink that leaves the character — the unit's ink, minus the
//              ink a stroke that STAYS also claims, so a crossing stroke
//              keeps its pixels and stays continuous
//   GROUPS     the pieces the material answers, one at a time

import {
  charStrokes,
  ownedInk,
  orderAsWritten,
  strokeThickness,
  type Cell,
  type Region,
  type Stroke,
} from "./glyph-strokes";

/**
 * How the material answers the unit.
 *
 *   whole      the material's whole form stands on the unit's ink
 *   group      the unit is a set of comparable pieces; the material answers
 *              each piece with one of its own parts
 *   field      the material covers the unit as a field, and the unit's own
 *              outline is what it draws
 *   silhouette the unit is the whole character, and the material draws the
 *              character's contour
 */
export type Mode = "whole" | "group" | "field" | "silhouette";

export interface UnitGroup {
  /** the ink cells this piece is made of */
  cells: Cell[];
  /** the ink extent of this piece */
  footprint: Region;
}

export interface UnitGeometry {
  mode: Mode;
  /** the unit's own ink extent */
  footprint: Region;
  /** every cell of the unit's ink, crossings included */
  ink: Cell[];
  /** the ink to remove from the character */
  cut: Cell[];
  /**
   * The ink the strokes OUTSIDE the unit own.
   *
   * A cut has to take the unit's ink and leave everything else alone. The
   * ink of a stroke that stays is not merely "not in the cut": where the cut
   * reaches past the unit's own ink -- the antialiased edge of a stroke, which
   * the measurement cannot see -- it would nibble at a stroke that was never
   * meant to be replaced. These cells say which pixels belong to a stroke that
   * stays, so the cut can leave them alone.
   */
  others: Cell[];
  /** the unit's strokes, for a material that follows them */
  strokes: Stroke[];
  /** the pieces the material answers */
  groups: UnitGroup[];
  /**
   * The unit's ink, stroke by stroke.
   *
   * A material that follows the character's stroke -- a band along a sweep, a
   * strand along a stem -- needs the stroke's PATH, not its box. The box of a
   * diagonal says nothing about which way the diagonal leans, so a material
   * that walks the boxes walks a path the character never wrote.
   */
  strokeInk: Cell[][];
  /**
   * The unit's WEIGHT: how thick the ink it replaces is, in the pixels of the
   * measurement canvas.
   *
   * A material that answers a stroke with a hairline has not answered it: the
   * character's stroke was carrying the figure's weight, and a line does not
   * carry it. The weight is measured so a material can answer with the same
   * weight the character had.
   */
  weight: number;
}

/** The extent of a set of ink rectangles. */
function extentOf(cells: Cell[]): Region | null {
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
 * Measure a unit.
 *
 * `strokes` are indices into the character's merged stroke list. `groups` says
 * how those strokes divide into the pieces the material answers one at a
 * time; without it the unit is a single piece.
 */
export function measureUnit(
  char: string,
  strokes: number[],
  mode: Mode,
  groups?: number[][],
): UnitGeometry {
  const all = charStrokes(char);
  for (const i of strokes) {
    if (!all[i]) throw new Error(`${char}: no stroke ${i} (the character has ${all.length})`);
  }

  // The ink each stroke owns, with the crossings settled. Every stroke's claim
  // is measured, and the whole character is measured at once so a crossing is
  // settled the same way whoever is being replaced.
  const owned = ownedInk(char, all);

  const pieces = groups && groups.length ? groups : [strokes];
  const unitGroups: UnitGroup[] = [];
  let unitInk: Cell[] = [];
  for (const piece of pieces) {
    for (const i of piece) {
      if (!all[i]) throw new Error(`${char}: no stroke ${i} (the character has ${all.length})`);
    }
    const cells: Cell[] = [];
    for (const i of piece) cells.push(...owned[i]);
    const footprint = extentOf(cells);
    if (!footprint) throw new Error(`${char}: a group of the unit has no ink`);
    unitGroups.push({ cells, footprint });
    unitInk = unitInk.concat(cells);
  }

  // The cut is the unit's OWN ink, with the crossings settled the way type
  // settles them: a horizontal bar is drawn OVER the vertical stem it
  // crosses, so the bar owns those pixels. A stroke the unit does not contain
  // therefore keeps the ink it owns, and the vertical that crosses a replaced
  // bar stays standing -- it is only the bar's ink that leaves.
  let cut: Cell[] = [];
  for (const i of strokes) cut = cut.concat(owned[i]);

  const footprint = extentOf(unitInk);
  if (!footprint) throw new Error(`${char}: the unit has no ink`);

  // The ink of the strokes that stay. A stroke the unit does not contain
  // keeps every pixel it owns, crossings included.
  const others: Cell[] = [];
  for (let i = 0; i < all.length; i += 1) {
    if (strokes.indexOf(i) >= 0) continue;
    others.push(...owned[i]);
  }

  // The unit's ink, stroke by stroke, in the order the PEN wrote it.
  //
  // The measurement lists the strokes by height, which is not the order a
  // hand wrote them: 「し」's thin bottom line comes before the sweep it
  // grows into, but it sits lower, so the measurement lists it after. A
  // material that walks the unit's ink walks the pen's path, so the ink is
  // handed over in the pen's order.
  const written = orderAsWritten(strokes.map((i) => all[i]));
  const writtenIndex = new Map<Stroke, number>();
  // the index is the character's own stroke index, which is what `owned` is
  // indexed by -- not the unit's position in the list
  strokes.forEach((i) => writtenIndex.set(all[i], i));
  const penOrder = written
    .map((s) => writtenIndex.get(s))
    .filter((i): i is number => i !== undefined);

  return {
    mode,
    footprint,
    ink: unitInk,
    cut,
    others,
    strokes: strokes.map((i) => all[i]),
    groups: unitGroups,
    strokeInk: penOrder.map((i) => owned[i]),
    weight: unitWeight(char, all, strokes),
  };
}

/**
 * The weight of the unit: the median thickness of the strokes it replaces.
 *
 * The median, not the maximum: one thick stroke among thin ones does not make
 * the unit thick, and a material that answers with the maximum weight would
 * be heavier than the character it stands in for.
 */
function unitWeight(char: string, all: Stroke[], strokes: number[]): number {
  if (!strokes.length) return 0;
  const weights = strokes
    .map((i) => strokeThickness(char, all[i]))
    .filter((w) => w > 0)
    .sort((a, b) => a - b);
  if (!weights.length) return 0;
  const mid = Math.floor(weights.length / 2);
  return weights.length % 2 ? weights[mid] : (weights[mid - 1] + weights[mid]) / 2;
}
