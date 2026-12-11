#!/usr/bin/env bun
// The unit of every proposal, as a set of the character's measured strokes.
//
// Each proposal abstracts a PART of a character, and the part is named here by
// the strokes it is made of. The indices are into the character's MERGED stroke
// list (glyph-strokes.ts `charStrokes`), which is measured from the committed
// measurement, so an index means the same thing everywhere.
//
// A unit is named by strokes because a RECTANGLE cannot say what a unit is: a
// rectangle holds whatever else crosses it, so a rectangular cut takes the
// crossing with it and leaves a stub. 「た」の縦が切れて棒だけが残る。
//
// `groups` divides the unit into the pieces the material answers one at a
// time. A unit with one group is one piece; a unit with four groups is four
// comparable pieces, and the material puts one of its own parts on each.
//
// `mode` says how the material answers:
//   whole      the material's whole form stands on the unit
//   group      the material answers each group with one of its own parts
//   field      the material covers the unit as a field, and the unit's own
//              outline is what it draws
//   silhouette the unit is the whole character, and the material draws the
//              character's contour

import type { Mode } from "./unit";

export interface UnitSpec {
  /** the part of the character this proposal abstracts, in words */
  name: string;
  /** the strokes the unit is made of, by index */
  strokes: number[];
  /** how the unit divides into the pieces the material answers */
  groups?: number[][];
  /** how the material answers the unit */
  mode: Mode;
}

export const UNITS: Record<string, UnitSpec> = {
  // ---- 「お」 ----------------------------------------------------------
  // 「お」= 「ま」の上部 + 「の」の下部. 0 is the vertical of 「ま」, 3 the
  // horizontal it crosses, 11 the bowl of 「の」, 12/13 its outer sweep.
  "proposal-お-curve-ellipse": {
    name: "「の」の下部の弧",
    strokes: [11, 18, 19],
    mode: "whole",
  },
  "proposal-お-corner-facet": {
    name: "「の」の折れ曲がる三画",
    strokes: [12, 13, 14],
    mode: "whole",
  },
  "proposal-お-dot-ground": {
    name: "字形全体",
    strokes: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19],
    mode: "silhouette",
  },

  // ---- 「し」 ----------------------------------------------------------
  // 「し」 is one stroke: 0 the long vertical, 1 the turn, 2 the sweep, and
  // 3/4/5 the three tapering bars of the rising tail.
  "proposal-し-one-ribbon": {
    name: "一筆の全体",
    strokes: [0, 1, 2, 3, 4, 5],
    mode: "whole",
  },
  "proposal-し-turn-facet": {
    name: "底の縦の先端",
    strokes: [1],
    mode: "whole",
  },
  "proposal-し-column-plate": {
    name: "上端の縦",
    strokes: [0],
    mode: "group",
  },

  // ---- 「た」 ----------------------------------------------------------
  // 「た」= 「十」+ 「こ」. 0 the vertical of 「十」, 2/3/4 the horizontals
  // it crosses, 7 the vertical of 「こ」, 13 the sweep of 「こ」.
  "proposal-た-band-architecture": {
    name: "「十」の横画の連なり",
    strokes: [2, 3, 4, 5],
    groups: [[2], [3], [4], [5]],
    mode: "group",
  },
  "proposal-た-sweep-ellipse": {
    name: "「こ」の払いの部分",
    strokes: [13],
    mode: "whole",
  },
  "proposal-た-ligature-type": {
    name: "右の横画の連なり",
    strokes: [8, 9, 10, 11],
    mode: "whole",
  },

  // ---- 「で」 ----------------------------------------------------------
  // 「で」= 「て」+ 濁点. 7 the horizontal of 「て」, 11 its vertical, 13 its
  // sweep, 0/1/2 the two ticks of 濁点.
  "proposal-で-one-ribbon": {
    name: "「て」の一筆の曲線",
    strokes: [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 13, 14],
    mode: "whole",
  },
  "proposal-で-top-layers": {
    name: "「て」の上の横",
    strokes: [0, 1, 2, 3, 4, 5, 7, 8],
    groups: [[0], [1], [2], [3], [4], [5], [7], [8]],
    mode: "group",
  },
  "proposal-で-curve-gyre": {
    name: "「て」の下の弧",
    strokes: [13, 14],
    mode: "whole",
  },

  // ---- 「れ」 ----------------------------------------------------------
  // 「れ」= 「ね」のように. 0 the tall vertical, 4 the long horizontal, 2 the
  // right vertical of the れ form, 13/15/18/19 the lower right block.
  "proposal-れ-bend-facet": {
    name: "左の折れ曲がる部分",
    strokes: [4, 5, 6, 7],
    mode: "whole",
  },
  "proposal-れ-right-book": {
    name: "右側の囲み",
    strokes: [13, 15, 18, 19],
    mode: "whole",
  },
  "proposal-れ-vertical-weave": {
    name: "縦と横の交差",
    strokes: [0, 4],
    groups: [[0], [4]],
    mode: "whole",
  },

  // ---- 「期」 ----------------------------------------------------------
  // 「期」= 「其」+ 「月」. 6/7/8 the three horizontals of 「其」's top, 2/3
  // and 13/14/25 the horizontals of 「月」, 4/5/16/17 its verticals.
  "proposal-期-layer-stacks": {
    name: "「其」の上部の横棒群",
    strokes: [6, 7, 8],
    groups: [[6], [7], [8]],
    mode: "group",
  },
  "proposal-期-month-book": {
    name: "「月」の矩形の枠",
    strokes: [2, 3, 4, 5, 13, 14, 23, 25],
    mode: "whole",
  },
  "proposal-期-radical-ligature": {
    name: "「其」の偏",
    strokes: [0, 1, 6, 7, 8, 9, 11, 15, 18],
    mode: "whole",
  },

  // ---- 「末」 ----------------------------------------------------------
  // 「末」= 「木」+ 一. 0 the vertical, 1/2 the upper horizontals, 5/6/7 the
  // lower horizontals, 9/11 the two sweeps, 13 the right sweep.
  "proposal-末-cross-ligature": {
    name: "上下の横画",
    strokes: [1, 2, 5, 6, 7],
    groups: [[1, 2], [5, 6, 7]],
    mode: "group",
  },
  "proposal-末-leg-ellipse": {
    name: "左の払い",
    strokes: [12, 15, 17],
    mode: "whole",
  },
  "proposal-末-counter-form": {
    name: "字形全体",
    strokes: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18],
    mode: "silhouette",
  },

  // ---- 「様」 ----------------------------------------------------------
  // 「様」= 「木」+ 「羊」+ 「水」. 0 the vertical of 「木」, 12/13/17 its
  // strokes, 3/4/5 the horizontals of 「羊」, 15/22/28 the strokes of 「水」.
  "proposal-様-sheep-bands": {
    name: "「羊」の三段の横画",
    strokes: [3, 4, 5],
    groups: [[3], [4], [5]],
    mode: "group",
  },
  "proposal-様-water-counter": {
    name: "「水」の部分",
    strokes: [20, 22, 26, 28],
    groups: [[20], [22], [26], [28]],
    mode: "group",
  },
  "proposal-様-wood-weave": {
    name: "「木」偏の縦と払い",
    strokes: [10, 12, 13, 17, 23, 24, 30],
    groups: [[12, 13, 17], [23, 24, 30]],
    mode: "whole",
  },

  // ---- 「疲」 ----------------------------------------------------------
  // 「疲」= 「疒」+ 「皮」. 0 the tick of 「疒」, 1/2 its horizontals, 3 its
  // vertical, 15/16/17/21 the strokes of 「皮」.
  "proposal-疲-illness-void": {
    name: "「疒」の点",
    strokes: [0],
    mode: "field",
  },
  "proposal-疲-skin-book": {
    name: "「皮」の構文",
    strokes: [15, 16, 17, 21],
    mode: "whole",
  },
  "proposal-疲-counter-form": {
    name: "字形全体",
    strokes: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27],
    mode: "silhouette",
  },

  // ---- 「試」 ----------------------------------------------------------
  // 「試」= 「言」+ 「式」. 2/3/5/6 the horizontals of 「言」, 10/11 its
  // middle bars, 15/16 the lower bar, 17/19/20/21 the 口, 0/9/14 the
  // strokes of 「式」, 23/25 its 工.
  "proposal-試-speech-layers": {
    name: "「言」偏の横棒群",
    strokes: [2, 3, 5, 6, 10, 11, 15, 16],
    groups: [[2, 3], [5, 6], [10, 11], [15, 16]],
    mode: "group",
  },
  "proposal-試-mouth-book": {
    name: "「言」偏下の口",
    strokes: [17, 19, 20, 21, 29, 30, 31, 32],
    mode: "whole",
  },
  "proposal-試-rite-ribbon": {
    name: "「式」の構文",
    strokes: [0, 9, 12, 13, 14, 18, 23, 25],
    mode: "whole",
  },

  // ---- 「験」 ----------------------------------------------------------
  // 「験」= 「馬」+ 「僉」. 27/28/29/30 the four dots under 「馬」, 19/20/31/32
  // the horizontals of 「僉」, 21/22/23/33/34 its verticals, 37/38 its feet.
  "proposal-験-four-bits": {
    name: "「馬」下部の四点",
    strokes: [27, 28, 29, 30],
    groups: [[27], [28], [29], [30]],
    mode: "group",
  },
  "proposal-験-crowd-strands": {
    name: "「僉」の横画群",
    strokes: [19, 20, 31, 32],
    groups: [[19, 20], [31, 32]],
    mode: "field",
  },
  "proposal-験-right-book": {
    name: "右側の矩形領域",
    strokes: [21, 22, 23, 33, 34],
    mode: "whole",
  },
};

/** The unit of a proposal, or an error if the proposal has none declared. */
export function unitOf(proposalId: string): UnitSpec {
  const spec = UNITS[proposalId];
  if (!spec) throw new Error(`no unit declared for ${proposalId}`);
  return spec;
}
