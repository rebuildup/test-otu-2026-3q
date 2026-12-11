#!/usr/bin/env bun
// Builds the correspondence diagrams for the glyph proposals.
//
// Each proposal gets a page under production/web/proposals/<glyph>/<slug>.html that
// shows, in ONE image, FOUR things:
//
//   1. the ORIGINAL character, drawn in a system font. It is drawn as an
//      outline only, and the region the proposal abstracts is filled with
//      the accent colour -- the outline is there to say where the
//      abstraction came from, never as the artwork;
//   2. the ABSTRACT SHAPE: the geometric form that region was reduced to;
//   3. the MATERIAL'S OWN MOTION, live, embedded from the material's own
//      page so the diagram cannot drift from the asset;
//   4. the RECONSTRUCTION: the character rebuilt by placing the material's
//      elements at the character's own strokes. The material draws this
//      itself, through window.MATERIAL.reconstruct(ctx, boxes, phase), using
//      its own primitives -- so the rebuild is made OF the material, and the
//      character is not stamped over the picture to make it pass.
//
// A proposal whose material has no reconstruct() shows "再構成なし" in panel 4.
// That is visible on purpose: a missing reconstruction must not read as a
// successful one.
//
// The region highlight is produced by filling the real glyph and masking it
// with the region polygon, so it lands exactly on the strokes.
//
// Usage: bun run production/web/proposals/_lib/correspondence.ts

import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { type Stroke } from "./glyph-strokes";
import { measureUnit } from "./unit";
import { UNITS } from "./units";

/** A region of the character, in fractions of the glyph's ink box. */
type Region = { x0: number; y0: number; x1: number; y1: number };

interface Part {
  label: string;
  shape: string;
  asset: string;
  assetPage: string;
  regions: Region[];
  /**
   * Where this material's elements go when the character is rebuilt from it.
   * These are NOT written by hand: they are derived from the committed
   * measurement of the character (glyph-strokes.ts), so the reconstruction is
   * placed on the character's real strokes rather than on a hand-drawn guess.
   */
  strokes?: Stroke[];
}

interface Proposal {
  id: string;
  glyph: string;
  title: string;
  abstraction: string;
  parts: Part[];
}

const PROPOSALS: Proposal[] = [
  {
    id: "proposal-お-corner-facet",
    glyph: "お",
    title: "角を色面にした「お」",
    abstraction:
      "「お」の折れ曲がった部分を、三つの三角の色面に置き換える。曲線のなめらかさを捨てて、面の切り替わりとして字的を作る。",
    parts: [
      {
        label: "「の」の折れ曲がる三画",
        shape: "mirror-points",
        asset: "fold-plane",
        assetPage: "production/web/fold-plane/index.html",

      },
    ],
  },
  {
    id: "proposal-お-curve-ellipse",
    glyph: "お",
    title: "曲線を楕円に集約した「お」",
    abstraction:
      "「お」の下部の弧を、扁平な三つの環を持つ一つの数理的造形に置き換える。弧の据わりではなく、閉じた曲線そのものが持ちうる運動をそのまま使う。",
    parts: [
      {
        label: "「の」の円弧",
        shape: "conformal-loop",
        asset: "gyre-ellipse",
        assetPage: "production/web/gyre-ellipse/index.html",

      },
    ],
  },
  {
    id: "proposal-お-dot-ground",
    glyph: "お",
    title: "背景付きドットグラフィックとして「お」",
    abstraction:
      "「お」全体を、点的面がシルエットになるドットグラフィックとして扱う。字形の輪郭を点の密度で-drive する。",
    parts: [
      {
        label: "字形全体（点の面）",
        shape: "dot-matrix",
        asset: "dot-field",
        assetPage: "production/web/dot-field/index.html",

      },
    ],
  },
  {
    id: "proposal-し-column-plate",
    glyph: "し",
    title: "縦を層にした「し」",
    abstraction:
      "「し」の上端の縦を、板が層をなす積層した構造に置き換える。縦の画が「何段かの上階」になる。",
    parts: [
      {
        label: "上端の縦",
        shape: "horizontal-plane-stack",
        asset: "layer-architecture",
        assetPage: "production/web/layer-architecture/index.html",

      },
    ],
  },
  {
    id: "proposal-し-one-ribbon",
    glyph: "し",
    title: "一筆の位相を運ぶ帯としての「し」",
    abstraction:
      "「し」の一筆を、位相を運びながら一本をなす発光する帯に置き換える。帯の形が筆の経路そのものになる。",
    parts: [
      {
        label: "一筆の全体",
        shape: "ribbon-traversal",
        asset: "ribbon-sweep",
        assetPage: "production/web/ribbon-sweep/index.html",

      },
    ],
  },
  {
    id: "proposal-し-turn-facet",
    glyph: "し",
    title: "折れ曲がりを色面にした「し」",
    abstraction:
      "「し」の底で折れ曲がる部分を、折り畳まれた三角の色面に置き換える。なめらかな掃引を、面の切り替えとして読む。",
    parts: [
      {
        label: "底の縦の先端",
        shape: "mirror-points",
        asset: "fold-plane",
        assetPage: "production/web/fold-plane/index.html",

      },
    ],
  },
  {
    id: "proposal-た-band-architecture",
    glyph: "た",
    title: "横画の連なりを層構造にした「た」",
    abstraction:
      "「た」の横画の連なりを、層をなす水平面の構造に置き換える。横画が層になり、層と層の間に光が入る。",
    parts: [
      {
        label: "「十」の横画の連なり",
        shape: "horizontal-plane-stack",
        asset: "layer-architecture",
        assetPage: "production/web/layer-architecture/index.html",

      },
    ],
  },
  {
    id: "proposal-た-ligature-type",
    glyph: "た",
    title: "右の横画の連なりを活字の連字にした「た」",
    abstraction:
      "「た」の右の横画の連なりを、活字の字形を一つに組み込んだ連字として置く。字が書かれる時の並みを、生きた線ではなく活字で示す。",
    parts: [
      {
        label: "右の横画の連なり",
        shape: "type-units",
        asset: "type-ligature",
        assetPage: "production/web/type-ligature/index.html",

      },
    ],
  },
  {
    id: "proposal-た-sweep-ellipse",
    glyph: "た",
    title: "払いを楕円にした「た」",
    abstraction:
      "「た」の払いの部分を、扁平な三つの環を持つ数理的造形に置き換える。払いの曲率ではなく、閉じた運動が持ちうる形を使う。",
    parts: [
      {
        label: "「こ」の払いの部分",
        shape: "conformal-loop",
        asset: "gyre-ellipse",
        assetPage: "production/web/gyre-ellipse/index.html",

      },
    ],
  },
  {
    id: "proposal-で-curve-gyre",
    glyph: "で",
    title: "折れ曲がりを数理的造形にした「で」",
    abstraction:
      "「で」の「て」の折れ曲がりを、扁平な三つの環を持つ一つの数理的造形に置き換える。 折れ曲がりの曲率が、閉じた運動が持ちうる形になる。",
    parts: [
      {
        label: "「て」の折れ曲がり",
        shape: "conformal-loop",
        asset: "gyre-ellipse",
        assetPage: "production/web/gyre-ellipse/index.html",

      },
    ],
  },
  {
    id: "proposal-で-one-ribbon",
    glyph: "で",
    title: "一筆の曲線を帯にした「で」",
    abstraction:
      "「で」の一筆の曲線を、位相の流れる発光する帯に置き換える。上の横から掃き上がる一筆の連続が帯の経路になる。",
    parts: [
      {
        label: "「て」の一筆の全体",
        shape: "ribbon-traversal",
        asset: "ribbon-sweep",
        assetPage: "production/web/ribbon-sweep/index.html",

      },
    ],
  },
  {
    id: "proposal-で-top-layers",
    glyph: "で",
    title: "上の横を層にした「で」",
    abstraction:
      "「で」の上の横を、層をなす水平面にして置く。一本の横が層の束になる。",
    parts: [
      {
        label: "「て」の上の横",
        shape: "horizontal-plane-stack",
        asset: "layer-architecture",
        assetPage: "production/web/layer-architecture/index.html",

      },
    ],
  },
  {
    id: "proposal-れ-bend-facet",
    glyph: "れ",
    title: "折れ曲がりを三角の色面にした「れ」",
    abstraction:
      "「れ」の折れ曲がった部分を、三角の色面に置き換える。れの一筆の折れを、面の切り替えとして読む。",
    parts: [
      {
        label: "左の折れ曲がる部分",
        shape: "mirror-points",
        asset: "fold-plane",
        assetPage: "production/web/fold-plane/index.html",

      },
    ],
  },
  {
    id: "proposal-れ-right-book",
    glyph: "れ",
    title: "右の囲みを本にした「れ」",
    abstraction:
      "「れ」の右側の囲みを、開いた本に置き換える。矩形の代用ではなく、頁と背を持つ本の構造をその部分放进う。",
    parts: [
      {
        label: "右側の囲み",
        shape: "book-spread",
        asset: "open-book",
        assetPage: "production/web/open-book/index.html",

      },
    ],
  },
  {
    id: "proposal-れ-vertical-weave",
    glyph: "れ",
    title: "縦の交差を紐にした「れ」",
    abstraction:
      "「れ」の縦のRuns とそれ intersects を、上下の順序のある交差する紐に置き換える。交差そのものが絵になる。",
    parts: [
      {
        label: "縦と横の交差",
        shape: "grid-lines",
        asset: "strand-weave",
        assetPage: "production/web/strand-weave/index.html",

      },
    ],
  },
  {
    id: "proposal-期-layer-stacks",
    glyph: "期",
    title: "其の横棒群を層構造にした「期」",
    abstraction:
      "「期」の其の上部の横棒群を、層をなす水平面構造に置き換える。横棒が層になり、層どうしの間に光が落ちる。",
    parts: [
      {
        label: "「其」の上部の横棒群",
        shape: "horizontal-plane-stack",
        asset: "layer-architecture",
        assetPage: "production/web/layer-architecture/index.html",

      },
    ],
  },
  {
    id: "proposal-期-month-book",
    glyph: "期",
    title: "月の矩形の枠を開いた本にした「期」",
    abstraction:
      "「期」の「月」の矩形の枠を、開いた本に置き換える。四角の代用ではなく、頁・背・捩れを持つ本の構造がその部分になる。",
    parts: [
      {
        label: "「月」の二つの中の横",
        shape: "book-spread",
        asset: "open-book",
        assetPage: "production/web/open-book/index.html",

      },
    ],
  },
  {
    id: "proposal-期-radical-ligature",
    glyph: "期",
    title: "其の偏を活字の連字にした「期」",
    abstraction:
      "「期」の「其」の偏を、活字の字形を一つに組み込んだ連字として置く。 字が書かれる時の並びを、生きた線ではなく活字で示す。",
    parts: [
      {
        label: "「其」の偏",
        shape: "type-units",
        asset: "type-ligature",
        assetPage: "production/web/type-ligature/index.html",

      },
    ],
  },
  {
    id: "proposal-末-counter-form",
    glyph: "末",
    title: "字を抜いた穴として残す「末」",
    abstraction:
      "「末」全体を、字形を抜いた穴として残す一枚の紙として扱う。字は「ある」側ではなく「ない」側に立つ。",
    parts: [
      {
        label: "字形全体（抜いた穴）",
        shape: "allocated-slots",
        asset: "counter-form",
        assetPage: "production/web/counter-form/index.html",

      },
    ],
  },
  {
    id: "proposal-末-cross-ligature",
    glyph: "末",
    title: "上下の横を活字にした「末」",
    abstraction:
      "「末」の上下の横画を、一対の活字の連字に置き換える。並んだ二つの横が、書字の単位として並ぶ。",
    parts: [
      {
        label: "上下の横画",
        shape: "type-units",
        asset: "type-ligature",
        assetPage: "production/web/type-ligature/index.html",

      },
    ],
  },
  {
    id: "proposal-末-leg-ellipse",
    glyph: "末",
    title: "左の払いを楕円にした「末」",
    abstraction:
      "「末」の左の払いを、扁平な環を持つ一つの数理的造形に置き換える。 払いの掃引が、閉じた運動体になる。",
    parts: [
      {
        label: "左の払い",
        shape: "conformal-loop",
        asset: "gyre-ellipse",
        assetPage: "production/web/gyre-ellipse/index.html",

      },
    ],
  },
  {
    id: "proposal-様-sheep-bands",
    glyph: "様",
    title: "羊の三段を層構造にした「様」",
    abstraction:
      "「様」の羊の三段の横画を、層をなす水平面に置き換える。三本の横が層になって積み上がる。",
    parts: [
      {
        label: "「羊」の三段の横画",
        shape: "horizontal-plane-stack",
        asset: "layer-architecture",
        assetPage: "production/web/layer-architecture/index.html",

      },
    ],
  },
  {
    id: "proposal-様-water-counter",
    glyph: "様",
    title: "水の部分をカウンタにした「様」",
    abstraction:
      "「様」の右の水の部分を、4段のカウンタに置き換える。散る水的下部が、四つの段階を持つ機械になる。",
    parts: [
      {
        label: "「水」の部分",
        shape: "flipflop-stages",
        asset: "bit-counter",
        assetPage: "production/web/bit-counter/index.html",

      },
    ],
  },
  {
    id: "proposal-様-wood-weave",
    glyph: "様",
    title: "木偏を交差する紐にした「様」",
    abstraction:
      "「様」の木偏を、上下の順序のある交差する紐に置き換える。縦の画と払いが交差し、網になる。",
    parts: [
      {
        label: "「木」偏の縦と払い",
        shape: "grid-lines",
        asset: "strand-weave",
        assetPage: "production/web/strand-weave/index.html",

      },
    ],
  },
  {
    id: "proposal-疲-counter-form",
    glyph: "疲",
    title: "字を抜いた穴として残す「疲」",
    abstraction:
      "「疲」全体を、字形を抜いた穴として残す一枚の紙として扱う。字は「ある」側ではなく「ない」側に立つ。",
    parts: [
      {
        label: "字形全体（紙面を埋める穴）",
        shape: "allocated-slots",
        asset: "counter-form",
        assetPage: "production/web/counter-form/index.html",

      },
    ],
  },
  {
    id: "proposal-疲-illness-void",
    glyph: "疲",
    title: "疒の点を抜けた場にした「疲」",
    abstraction:
      "「疲」の疒の点を、規則的な格子から抜けた穴として置く。一点の空白が、場の欠落になる。",
    parts: [
      {
        label: "「疒」の点",
        shape: "mesh-allocation",
        asset: "mesh-void",
        assetPage: "production/web/mesh-void/index.html",

      },
    ],
  },
  {
    id: "proposal-疲-skin-book",
    glyph: "疲",
    title: "皮の構文を開いた本にした「疲」",
    abstraction:
      "「疲」の皮の構文を、開いた本の頁の重なりにする。方形になった構文が、紙の層になる。",
    parts: [
      {
        label: "「皮」の構文",
        shape: "book-spread",
        asset: "open-book",
        assetPage: "production/web/open-book/index.html",

      },
    ],
  },
  {
    id: "proposal-試-mouth-book",
    glyph: "試",
    title: "言偏下の口を開いた本にした「試」",
    abstraction:
      "「試」の言偏下の口を、開いた本に置き換える。四角い口が、頁を持つ本の形に変わる。",
    parts: [
      {
        label: "「言」偏下の口",
        shape: "book-spread",
        asset: "open-book",
        assetPage: "production/web/open-book/index.html",

      },
    ],
  },
  {
    id: "proposal-試-rite-ribbon",
    glyph: "試",
    title: "式の構文を位相の帯にした「試」",
    abstraction:
      "「試」の式の構文を、位相を運びながら流れる発光する帯に置き換える。弋の払いと鉤が一筆の経路になる。",
    parts: [
      {
        label: "「式」の構文",
        shape: "ribbon-traversal",
        asset: "ribbon-sweep",
        assetPage: "production/web/ribbon-sweep/index.html",

      },
    ],
  },
  {
    id: "proposal-試-speech-layers",
    glyph: "試",
    title: "言偏の横棒群を層構造にした「試」",
    abstraction:
      "「試」の言偏の横棒群を、層をなす水平面構造に置き換える。言偏の横の連なりが、階層の束になる。",
    parts: [
      {
        label: "「言」偏の横棒群",
        shape: "horizontal-plane-stack",
        asset: "layer-architecture",
        assetPage: "production/web/layer-architecture/index.html",

      },
    ],
  },
  {
    id: "proposal-験-crowd-strands",
    glyph: "験",
    title: "僉の横画群を交差する紐にした「験」",
    abstraction:
      "「験」の僉の横画群を、上下の順序のある交差する紐に置き換える。横の群が網の交差になる。",
    parts: [
      {
        label: "「馬」の縦横の格子",
        shape: "grid-lines",
        asset: "strand-weave",
        assetPage: "production/web/strand-weave/index.html",

      },
    ],
  },
  {
    id: "proposal-験-four-bits",
    glyph: "験",
    title: "馬下部の四点を4ビットカウンタにした「験」",
    abstraction:
      "「験」の馬偏下部の四点を、4段のカウンタに置き換える。四点が四ビットになり、反転の順序が性格になる。",
    parts: [
      {
        label: "「馬」下部の四点",
        shape: "flipflop-stages",
        asset: "bit-counter",
        assetPage: "production/web/bit-counter/index.html",

      },
    ],
  },
  {
    id: "proposal-験-right-book",
    glyph: "験",
    title: "右側の矩形を開いた本にした「験」",
    abstraction:
      "「験」の右側の矩形領域を、開いた本に置き換える。矩形の代用ではなく、本の構造・頁・運動がその部分になる。",
    parts: [
      {
        label: "右側の矩形の囲み",
        shape: "book-spread",
        asset: "open-book",
        assetPage: "production/web/open-book/index.html",

      },
    ],
  },
];

/** The abstract shape each region is reduced to, drawn as line art. */
function drawShape(ctx: any, shape: string, cx: number, cy: number, ink: string): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";

  switch (shape) {
    case "horizontal-plane-stack": {
      // parallel planes seen edge-on, each with a visible thickness
      for (let i = 0; i < 4; i++) {
        const py = -52 + i * 34;
        const half = 62 - i * 6;
        ctx.globalAlpha = 1 - i * 0.14;
        ctx.beginPath();
        ctx.moveTo(-half, py);
        ctx.lineTo(half, py);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-half, py);
        ctx.lineTo(-half + 11, py + 11);
        ctx.moveTo(half, py);
        ctx.lineTo(half + 11, py + 11);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case "allocated-slots": {
      // a column of cells; two of them are hollow (released)
      for (let i = 0; i < 6; i++) {
        const py = -72 + i * 26;
        if (i === 1 || i === 4) {
          ctx.setLineDash([5, 4]);
          ctx.globalAlpha = 0.9;
        } else {
          ctx.globalAlpha = 1;
        }
        ctx.strokeRect(-66, py, 132, 20);
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }
      break;
    }
    case "inheritance-fork": {
      ctx.beginPath();
      ctx.moveTo(0, 66);
      ctx.lineTo(0, -6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(-52, -60);
      ctx.moveTo(0, -6);
      ctx.lineTo(58, -50);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-52, -60, 6, 0, Math.PI * 2);
      ctx.arc(58, -50, 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "stacked-stages": {
      // four stacked stages, each shorter than the one below
      for (let i = 0; i < 4; i++) {
        const py = 54 - i * 34;
        ctx.globalAlpha = 0.34 + i * 0.2;
        ctx.strokeRect(-52 + i * 7, py - 26, 104 - i * 14, 22);
      }
      ctx.globalAlpha = 1;
      break;
    }
    case "conjugate-pair": {
      // a mirrored pair about a horizontal axis
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(-74, 0);
      ctx.lineTo(74, 0);
      ctx.stroke();
      ctx.setLineDash([]);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(-24, s * 34, 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(42, s * 24, 9, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case "dot-matrix": {
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 10; c++) {
          const on = (r * 10 + c) % 3 !== 1;
          ctx.globalAlpha = on ? 0.92 : 0.26;
          ctx.beginPath();
          ctx.arc(-66 + c * 15, -42 + r * 28, 5.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      break;
    }
    case "nyquist-locus": {
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(-74, -14);
      ctx.lineTo(74, -14);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(-68, 40);
      ctx.bezierCurveTo(-26, -56, 22, 52, 70, -30);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-8, 4, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-8, 9);
      ctx.lineTo(-8, 56);
      ctx.stroke();
      ctx.beginPath();
      ctx.strokeRect(-14, 56, 12, 40);
      break;
    }
    case "book-spread": {
      ctx.beginPath();
      ctx.moveTo(0, -46);
      ctx.lineTo(-66, -28);
      ctx.lineTo(-66, 40);
      ctx.lineTo(0, 54);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -46);
      ctx.lineTo(66, -28);
      ctx.lineTo(66, 40);
      ctx.lineTo(0, 54);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case "decay-bars": {
      const hs = [22, 40, 58, 66, 58, 44, 32];
      for (let i = 0; i < hs.length; i++) {
        const bx = -70 + i * 21;
        ctx.globalAlpha = i === 3 ? 1 : 0.72;
        ctx.strokeRect(bx, 44 - hs[i], 14, hs[i]);
      }
      ctx.globalAlpha = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(-78, 44 - 58);
      ctx.lineTo(78, 44 - 58);
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }
    case "nested-levels": {
      // containment drawn as literal nesting: each level inside its parent
      for (let i = 0; i < 4; i++) {
        const pad = 8 + i * 15;
        const w = 132 - pad * 2;
        const h = 96 - i * 20;
        const y = 40 - i * 6;
        ctx.globalAlpha = 0.35 + i * 0.18;
        ctx.strokeRect(-w / 2, y - h / 2 + 44, w, h);
      }
      ctx.globalAlpha = 1;
      break;
    }
    case "type-units": {
      // a baseline row of abstract units; the middle one swells past cap
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(-78, 44);
      ctx.lineTo(78, 44);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(-78, -44);
      ctx.lineTo(78, -44);
      ctx.stroke();
      for (let i = 0; i < 5; i++) {
        const ux = -56 + i * 28;
        const swell = i === 2 ? 16 : 0;
        ctx.globalAlpha = i === 2 ? 1 : 0.6;
        ctx.strokeRect(ux - 8, -30 - swell, 16, 58 + swell * 2);
        ctx.beginPath();
        ctx.arc(ux, 22 + swell, 5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case "two-value-field": {
      // a small grid of ring/disc cells — the two values of the material
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 6; c++) {
          const cx = -62 + c * 25;
          const cy = -32 + r * 32;
          const disc = (r * 6 + c) % 3 === 0;
          ctx.globalAlpha = disc ? 0.9 : 0.55;
          ctx.beginPath();
          ctx.arc(cx, cy, 9, 0, Math.PI * 2);
          ctx.stroke();
          if (disc) {
            ctx.beginPath();
            ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.globalAlpha = 1;
      break;
    }
    case "rooted-branch": {
      // a small branching tree: trunk splitting into limbs with joints
      ctx.beginPath();
      ctx.moveTo(0, 62);
      ctx.lineTo(0, -10);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(-46, -52);
      ctx.moveTo(0, -10);
      ctx.lineTo(14, -58);
      ctx.moveTo(14, -58);
      ctx.lineTo(48, -44);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -10, 4, 0, Math.PI * 2);
      ctx.arc(14, -58, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-46, -52, 5, 0, Math.PI * 2);
      ctx.arc(48, -44, 5, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case "conformal-loop": {
      // a closed loop being folded by a power map: spokes converge, rings compress
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, 58, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 16, Math.sin(a) * 16);
        ctx.lineTo(Math.cos(a * 3) * 62, Math.sin(a * 3) * 62);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "refine-spiral": {
      // concentric question spirals: outer noisy, inner precise
      for (let i = 0; i < 4; i++) {
        const r0 = 14 + i * 16;
        ctx.globalAlpha = 0.3 + i * 0.2;
        ctx.setLineDash(i === 0 ? [3, 5] : []);
        ctx.beginPath();
        for (let a = 0; a <= Math.PI * 4.4; a += 0.22) {
          const rr = r0 + Math.sin(a * 3 + i) * (6 - i);
          const x = Math.cos(a) * rr;
          const y = Math.sin(a) * rr * 0.82;
          if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.globalAlpha = 1;
      break;
    }
    case "slot-column": {
      // a column of cells; two of them are hollow (released)
      for (let i = 0; i < 6; i += 1) {
        const py = -72 + i * 26;
        if (i === 1 || i === 4) {
          ctx.setLineDash([5, 4]);
          ctx.globalAlpha = 0.9;
        } else {
          ctx.globalAlpha = 1;
        }
        ctx.strokeRect(-66, py, 132, 20);
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }
      break;
    }
    case "plane-stack": {
      // parallel planes seen edge-on, each with a visible thickness
      for (let i = 0; i < 4; i += 1) {
        const py = -52 + i * 34;
        const half = 62 - i * 6;
        ctx.globalAlpha = 1 - i * 0.14;
        ctx.beginPath();
        ctx.moveTo(-half, py);
        ctx.lineTo(half, py);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-half, py);
        ctx.lineTo(-half + 11, py + 11);
        ctx.moveTo(half, py);
        ctx.lineTo(half + 11, py + 11);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case "counter-stages": {
      // four stages, each on its own period, with a carry line between them
      for (let i = 0; i < 4; i++) {
        const py = 58 - i * 34;
        const w = 96 - i * 12;
        ctx.globalAlpha = 0.4 + i * 0.18;
        ctx.strokeRect(-w / 2, py - 12, w, 22);
        // the stage's own waveform
        ctx.beginPath();
        const period = 18 + i * 14;
        for (let x = -w / 2 + 4; x < w / 2 - 4; x += 2) {
          const y = py + (Math.floor((x + 60) / period) % 2 === 0 ? -6 : 6);
          if (x === -w / 2 + 4) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        // the carry up to the next stage
        ctx.beginPath();
        ctx.moveTo(w / 2 - 6, py - 12);
        ctx.lineTo(w / 2 - 6, py - 34);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case "flipflop-stages": {
      // four flip-flops of increasing interval, with the carry running up
      for (let i = 0; i < 4; i++) {
        const py = 56 - i * 32;
        const w = 100 - i * 14;
        ctx.globalAlpha = 0.45 + i * 0.16;
        ctx.strokeRect(-w / 2, py - 13, w, 24);
        // the two states, drawn as a latch plate
        ctx.beginPath();
        ctx.arc(-w / 2 + 16, py - 1, 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 26, py - 1);
        ctx.lineTo(w / 2 - 10, py - 1);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(0, 70);
      ctx.lineTo(0, 34);
      ctx.stroke();
      break;
    }
    case "mirror-points": {
      // a pair of points mirrored about the real axis, each leaving a trail
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(-78, 0);
      ctx.lineTo(78, 0);
      ctx.stroke();
      ctx.setLineDash([]);
      for (const s of [-1, 1]) {
        for (let k = 0; k < 4; k++) {
          ctx.globalAlpha = 1 - k * 0.2;
          ctx.beginPath();
          ctx.arc(-28 + k * 16, s * (34 - k * 6), 11 - k * 2, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      break;
    }
    case "warped-polar": {
      // a polar net drawn through a power map: the rings fold toward the centre
      for (let r = 1; r <= 4; r += 1) {
        ctx.globalAlpha = 0.85 - r * 0.12;
        ctx.beginPath();
        for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.12) {
          const rr = (r * 16) ** 1.35 / 2.2;
          const x = Math.cos(a * r) * rr;
          const y = Math.sin(a * r) * rr;
          if (a === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < 10; i += 1) {
        const a = (i / 10) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 74, Math.sin(a) * 74);
        ctx.stroke();
      }
      break;
    }
    case "traveller-grid": {
      // an orthogonal grid with one band carrying a traveller
      ctx.setLineDash([4, 4]);
      for (let i = -3; i <= 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * 26, -72);
        ctx.lineTo(i * 26, 72);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-84, i * 22);
        ctx.lineTo(84, i * 22);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.55;
      ctx.fillRect(-84, -10, 168, 20);
      ctx.globalAlpha = 1;
      // the traveller itself, crossing the grid on a diagonal
      ctx.beginPath();
      ctx.moveTo(-78, 40);
      ctx.lineTo(74, -34);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(74, -34, 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "heap-fragments": {
      // blocks that rise, sink and leave holes
      const blocks = [
        [-64, -50, 30, 22],
        [-28, -46, 22, 30],
        [4, -54, 34, 18],
        [40, -40, 26, 26],
        [-56, -14, 26, 26],
        [-18, -20, 34, 18],
        [26, -18, 22, 30],
        [-46, 22, 32, 22],
        [-4, 18, 26, 30],
        [34, 26, 30, 18],
      ];
      blocks.forEach((b, i) => {
        ctx.globalAlpha = i % 3 === 0 ? 0.35 : 0.9;
        ctx.strokeRect(b[0], b[1], b[2], b[3]);
        if (i % 4 === 2) {
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(b[0] + 4, b[1] + 4, b[2] - 8, b[3] - 8);
          ctx.setLineDash([]);
        }
      });
      ctx.globalAlpha = 1;
      break;
    }
    case "mesh-allocation": {
      // a field recursively divided into regions, each filled at its own rate
      const cells = [
        [-78, -62, 34, 28],
        [-42, -62, 32, 28],
        [-8, -62, 38, 28],
        [32, -62, 30, 28],
        [64, -62, 18, 28],
        [-78, -32, 26, 26],
        [-50, -32, 44, 26],
        [-4, -32, 26, 26],
        [24, -32, 58, 26],
        [-78, -4, 44, 24],
        [-32, -4, 28, 24],
        [-2, -4, 34, 24],
        [34, -4, 48, 24],
        [-78, 22, 30, 26],
        [-46, 22, 38, 26],
        [-6, 22, 30, 26],
        [26, 22, 56, 26],
        [-70, 50, 40, 22],
        [-28, 50, 30, 22],
        [4, 50, 34, 22],
        [40, 50, 42, 22],
      ];
      cells.forEach((c, i) => {
        const fill = ((i * 7) % 5) / 5;
        ctx.globalAlpha = 0.3 + fill * 0.6;
        ctx.fillRect(c[0], c[1], c[2], c[3]);
        ctx.globalAlpha = 1;
        ctx.strokeRect(c[0], c[1], c[2], c[3]);
      });
      break;
    }
    case "slab-stack": {
      // a column of slabs, each with its own rhythm, some pulled out
      for (let i = 0; i < 6; i += 1) {
        const py = -74 + i * 26;
        const out = i === 2 || i === 5;
        const half = out ? 78 : 66;
        ctx.globalAlpha = out ? 1 : 0.6;
        ctx.strokeRect(-half, py, half * 2, 18);
        // the slab's own release rhythm
        ctx.beginPath();
        for (let x = -half + 6; x < half - 6; x += 5) {
          const y = py + 9 + (Math.floor((x + 80) / (24 + i * 9)) % 2 === 0 ? -4 : 4);
          if (x === -half + 6) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case "light-shafts": {
      // parallel shafts of light raking across, with a bright source
      ctx.globalAlpha = 0.35;
      for (let i = 0; i < 7; i += 1) {
        const x = -80 + i * 26;
        ctx.beginPath();
        ctx.moveTo(x, -76);
        ctx.lineTo(x + 34, 76);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(0, -70, 7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "waveguide-bundle": {
      // one trunk waveguide splitting into branches, each holding a standing wave
      ctx.beginPath();
      ctx.moveTo(0, 74);
      ctx.lineTo(0, -8);
      ctx.stroke();
      const branches: Array<[number, number]> = [
        [-58, -58],
        [-16, -70],
        [44, -58],
        [72, -26],
      ];
      for (const [bx, by] of branches) {
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(bx, by);
        ctx.stroke();
        // the standing wave inside the branch
        ctx.beginPath();
        const len = Math.hypot(bx, by + 8);
        for (let t = 0; t <= 1; t += 0.04) {
          const px = bx * t;
          const py = -8 + (by + 8) * t;
          const amp = Math.sin(t * Math.PI) * 7;
          const nx = -(by + 8) / len;
          const ny = bx / len;
          const w = Math.sin(t * 9) * amp;
          if (t === 0) ctx.moveTo(px + nx * w, py + ny * w);
          else ctx.lineTo(px + nx * w, py + ny * w);
        }
        ctx.stroke();
      }
      break;
    }
    case "taxonomy-nesting": {
      // containment drawn as literal nesting: each level inside its parent
      for (let i = 0; i < 4; i += 1) {
        const pad = 8 + i * 15;
        const w = 132 - pad * 2;
        const h = 96 - i * 20;
        const y = 40 - i * 6;
        ctx.globalAlpha = 0.35 + i * 0.18;
        ctx.strokeRect(-w / 2, y - h / 2 + 44, w, h);
      }
      ctx.globalAlpha = 1;
      break;
    }
    case "ribbon-traversal": {
      // one unbroken band: down the left, then a long sweep to the right,
      // with the colour phase shifting along its length
      const pts: Array<[number, number]> = [];
      for (let q = 0; q <= 40; q++) {
        const t = q / 40;
        pts.push([-150 + t * 300, -104 + Math.sin(t * 2.1) * 118 + t * 44]);
      }
      for (let q = 1; q < pts.length; q++) {
        const u = (q - 1) / (pts.length - 1);
        const r = Math.round(96 + 159 * u);
        const g = Math.round(226 - 134 * u);
        const b = Math.round(255 - 69 * u);
        ctx.strokeStyle = `rgba(${r},${g},${b},0.9)`;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(pts[q - 1][0], pts[q - 1][1]);
        ctx.lineTo(pts[q][0], pts[q][1]);
        ctx.stroke();
      }
      break;
    }
    case "grid-lines": {
      // a traveller grid: orthogonal lines plus one highlighted scan band
      ctx.setLineDash([4, 4]);
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 26, -72);
        ctx.lineTo(i * 26, 72);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-84, i * 22);
        ctx.lineTo(84, i * 22);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.5;
      ctx.fillRect(-84, -9, 168, 18);
      ctx.globalAlpha = 1;
      break;
    }
  }
  ctx.restore();
}

const PAGE = (p: Proposal): string => `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<title>${p.id}</title>
<style>
  html, body { margin: 0; padding: 0; background: #f7f4ee; overflow: hidden; }
  canvas { display: block; }
  .frame { position: absolute; overflow: hidden; border: 1px solid rgba(34,32,29,0.18); border-radius: 3px; }
  iframe { border: 0; display: block; transform-origin: 0 0; }
</style>
</head>
<body>
<canvas id="c" width="1280" height="720"></canvas>
<div id="mount"></div>
<script>
(function () {
  "use strict";
  var W = 1280, H = 720;
  var cv = document.getElementById("c");
  var ctx = cv.getContext("2d");
  var t0 = performance.now();

  var INK = "34,32,29";
  var SOFT = "150,144,132";
  var ACC = "184,69,47";
  // ?only=reconstruction draws the reconstruction ALONE: no reference
  // character, no mask, no guide. That is the image a proposal is judged on.
  var ONLY = new URLSearchParams(location.search).get("only") === "reconstruction";

  var PARTS = ${JSON.stringify(p.parts.map((part) => ({ label: part.label, shape: part.shape, unit: part.unit })))};
  var SOURCES = ${JSON.stringify(p.parts.map((part) => "../../" + part.assetPage.replace("production/web/", "")))};
  var GLYPH = ${JSON.stringify(p.glyph)};

  var FONT = "300 300px 'Yu Gothic', 'Hiragino Sans', 'Noto Sans JP', 'MS Gothic', sans-serif";

  // ---- 2x2 layout ----------------------------------------------------
  // A 原形        B 抽象形状
  // C 素材の運動   D 再構成
  var CELL = { x: 60, y: 130, w: 580, h: 250 };
  var COL2 = 660;
  var ROW2 = 400;

  var GLYPH_CX = CELL.x + CELL.w / 2, GLYPH_CY = CELL.y + CELL.h / 2 - 6, GLYPH_SIZE = 216;
  var SHAPE_CX = COL2 + 290, SHAPE_CY = CELL.y + CELL.h / 2 - 6;
  var MAT = { x: CELL.x, y: ROW2, w: CELL.w, h: 250 };
  var REC = ONLY ? { x: 0, y: 0, w: W, h: H } : { x: COL2, y: ROW2, w: 580, h: 250 };
  var MAT_W = 1280, MAT_H = 720;

  var mount = document.getElementById("mount");

  function embedFrame(src, box, scale) {
    var wrap = document.createElement("div");
    wrap.className = "frame";
    wrap.style.left = box.x + "px";
    wrap.style.top = box.y + "px";
    wrap.style.width = box.w + "px";
    wrap.style.height = box.h + "px";
    var f = document.createElement("iframe");
    f.src = src;
    f.width = MAT_W;
    f.height = MAT_H;
    f.style.transform = "scale(" + scale + ")";
    wrap.appendChild(f);
    mount.appendChild(wrap);
    return f;
  }

  // The material's own display is shown in panel 3 of the correspondence
  // diagram. In the guide-free reconstruction it would sit ON TOP of the
  // character, so it is not mounted there: that image is the reconstruction and
  // nothing else.
  var matFrame = ONLY ? null : embedFrame(SOURCES[0], MAT, MAT.w / MAT_W);

  // One hidden frame per part, used only to call the material's own
  // reconstruct() into the reconstruction panel. The material draws with its
  // OWN primitives, so the reconstruction cannot drift from the material.
  var partFrames = [];
  for (var i = 0; i < SOURCES.length; i++) {
    var f = document.createElement("iframe");
    f.src = SOURCES[i];
    f.width = 4; f.height = 4;
    f.style.position = "absolute";
    f.style.left = "-10px";
    f.style.top = "-10px";
    mount.appendChild(f);
    partFrames.push(f);
  }

  var glyphCv = document.createElement("canvas");
  glyphCv.width = 520; glyphCv.height = 520;
  var gx = glyphCv.getContext("2d");

  // The two offscreen canvases are allocated ONCE. Creating them inside draw()
  // allocated a fresh 520x520 pair every frame, and the renderer was killed
  // for the unbounded allocation once a live iframe was on the page.
  var maskCv = document.createElement("canvas");
  maskCv.width = 520; maskCv.height = 520;
  var maskCtx = maskCv.getContext("2d");
  var regionCv = document.createElement("canvas");
  regionCv.width = 520; regionCv.height = 520;
  var regionCtx = regionCv.getContext("2d");

  function paintGlyph() {
    gx.setTransform(1, 0, 0, 1, 0, 0);
    gx.clearRect(0, 0, 520, 520);
    gx.font = FONT;
    gx.textAlign = "center";
    gx.textBaseline = "middle";
    gx.fillStyle = "#000";
    gx.fillText(GLYPH, 260, 260);
  }
  paintGlyph();

  var inkBox = { x: 0, y: 0, w: 1, h: 1 };
  function measureGlyph() {
    gx.setTransform(1, 0, 0, 1, 0, 0);
    var m = gx.measureText(GLYPH);
    var l = m.actualBoundingBoxLeft, r = m.actualBoundingBoxRight;
    var a = m.actualBoundingBoxAscent, d = m.actualBoundingBoxDescent;
    inkBox = { x: 260 - r, y: 260 - a, w: l + r, h: a + d };
  }
  measureGlyph();

  function regionPath(g, region) {
    g.beginPath();
    g.rect(
      inkBox.x + region.x0 * inkBox.w,
      inkBox.y + region.y0 * inkBox.h,
      (region.x1 - region.x0) * inkBox.w,
      (region.y1 - region.y0) * inkBox.h
    );
  }

  // Where a stroke sits in the reconstruction panel, in panel pixels.
  // The glyph is drawn at GLYPH_SIZE inside a 520-unit em box; the panel maps
  // the glyph's ink box into the reconstruction cell, so the reconstruction
  // sits where the character would.
  var REC_SCALE = (ONLY ? 540 : 215) / 520;
  var REC_GLYPH_X = REC.x + REC.w / 2 - 260 * REC_SCALE;
  var REC_GLYPH_Y = REC.y + REC.h / 2 - 260 * REC_SCALE;

  // The unit's ink, in panel pixels.
  //
  // The unit is a set of the character's MEASURED STROKES, so its place is
  // measured too: the material stands on the ink those strokes actually own,
  // and the cut removes exactly that ink. A rectangle could not say "the
  // horizontal bars and not the vertical that crosses them".
  function inkRect(cell) {
    return {
      x: REC_GLYPH_X + (inkBox.x + cell.x0 * inkBox.w) * REC_SCALE,
      y: REC_GLYPH_Y + (inkBox.y + cell.y0 * inkBox.h) * REC_SCALE,
      w: (cell.x1 - cell.x0) * inkBox.w * REC_SCALE,
      h: (cell.y1 - cell.y0) * inkBox.h * REC_SCALE
    };
  }

  // The character's own ink, as a canvas the material can punch a hole in.
  var silhouetteCv = null;
  function characterMask() {
    if (!silhouetteCv) {
      silhouetteCv = document.createElement("canvas");
      silhouetteCv.width = 520;
      silhouetteCv.height = 520;
    }
    var g = silhouetteCv.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, 520, 520);
    g.drawImage(glyphCv, 0, 0);
    return silhouetteCv;
  }

  // The substitution spec in panel pixels: what the material has to answer.
  function substitutionSpec(part) {
    var u = part.unit;
    var boxes = (u.strokes || []).map(function (st) {
      var r = st.region;
      return {
        x: REC_GLYPH_X + (inkBox.x + r.x0 * inkBox.w) * REC_SCALE,
        y: REC_GLYPH_Y + (inkBox.y + r.y0 * inkBox.h) * REC_SCALE,
        w: (r.x1 - r.x0) * inkBox.w * REC_SCALE,
        h: (r.y1 - r.y0) * inkBox.h * REC_SCALE,
        along: st.along,
        curve: st.curve,
        note: st.note
      };
    });
    // The pieces the material answers one at a time, each with its own ink
    // extent, so a material that puts one of its own parts on each piece
    // stands the part ON the piece rather than on a shared box.
    var groups = (u.groups || []).map(function (g) {
      var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (var i = 0; i < g.cells.length; i++) {
        var c = g.cells[i];
        x0 = Math.min(x0, c.x0); y0 = Math.min(y0, c.y0);
        x1 = Math.max(x1, c.x1); y1 = Math.max(y1, c.y1);
      }
      return {
        x: REC_GLYPH_X + (inkBox.x + x0 * inkBox.w) * REC_SCALE,
        y: REC_GLYPH_Y + (inkBox.y + y0 * inkBox.h) * REC_SCALE,
        w: (x1 - x0) * inkBox.w * REC_SCALE,
        h: (y1 - y0) * inkBox.h * REC_SCALE
      };
    });
    var f = u.footprint;
    return {
      boxes: boxes,
      groups: groups,
      count: groups.length || boxes.length || 1,
      unitWidth: (f.x1 - f.x0) * inkBox.w * REC_SCALE,
      unitHeight: (f.y1 - f.y0) * inkBox.h * REC_SCALE,
      mask: characterMask(),
      maskRect: { x: inkBox.x, y: inkBox.y, w: inkBox.w, h: inkBox.h },
      glyphOrigin: { x: REC_GLYPH_X, y: REC_GLYPH_Y },
      glyphScale: REC_SCALE,
      unit: u.name,
      mode: u.mode,
      // how thick the ink the material replaces is, in panel pixels. A material
      // that answers with a hairline has not answered the stroke: the stroke
      // was carrying the figure's weight.
      unitWeight: (u.weight || 0) * REC_SCALE,
      unitInk: (u.ink || []).map(inkRect),
      strokeInk: (u.strokeInk || []).map(function (cells) { return cells.map(inkRect); }),
      shape: part.shape,
      x: REC_GLYPH_X + (inkBox.x + f.x0 * inkBox.w) * REC_SCALE,
      y: REC_GLYPH_Y + (inkBox.y + f.y0 * inkBox.h) * REC_SCALE,
      w: (f.x1 - f.x0) * inkBox.w * REC_SCALE,
      h: (f.y1 - f.y0) * inkBox.h * REC_SCALE
    };
  }

  // The character with the unit's ink cut out of it, in the glyph's own
  // resolution -- the resolution the measurement was taken at.
  //
  // Cut at the panel's scale and the ink's edge falls between the scaled
  // cells: the stroke that was replaced leaves a row of dashes behind. The
  // measurement only sees a stroke's core, so the cut reaches one pixel
  // further, to take the antialiased fringe with it -- and the strokes that
  // STAY are punched back out, so the wider cut cannot nibble at them.
  var cutCache = {};
  function glyphWithout(cells, others) {
    var key = "";
    for (var i = 0; i < cells.length; i++) {
      var c = cells[i];
      key += c.x0 + "," + c.y0 + "," + c.x1 + "," + c.y1 + ";";
    }
    key += "|";
    for (var j = 0; j < (others || []).length; j++) {
      var o = others[j];
      key += o.x0 + "," + o.y0 + "," + o.x1 + "," + o.y1 + ";";
    }
    if (cutCache[key]) return cutCache[key];

    var mask = document.createElement("canvas");
    mask.width = 520;
    mask.height = 520;
    var m = mask.getContext("2d");
    m.clearRect(0, 0, 520, 520);
    m.fillStyle = "#fff";
    for (var k = 0; k < cells.length; k++) {
      var r = inkRect(cells[k]);
      m.fillRect(Math.floor(r.x + 0.5) - 1, Math.floor(r.y + 0.5) - 1,
                 Math.ceil(r.x + r.w - 0.5) - Math.floor(r.x + 0.5) + 2,
                 Math.ceil(r.y + r.h - 0.5) - Math.floor(r.y + 0.5) + 2);
    }
    m.globalCompositeOperation = "destination-out";
    m.fillStyle = "#000";
    for (var n = 0; n < (others || []).length; n++) {
      var p = inkRect(others[n]);
      m.fillRect(Math.floor(p.x + 0.5), Math.floor(p.y + 0.5),
                 Math.ceil(p.x + p.w - 0.5) - Math.floor(p.x + 0.5),
                 Math.ceil(p.y + p.h - 0.5) - Math.floor(p.y + 0.5));
    }

    var cv = document.createElement("canvas");
    cv.width = 520;
    cv.height = 520;
    var g = cv.getContext("2d");
    g.drawImage(glyphCv, 0, 0);
    g.globalCompositeOperation = "destination-out";
    g.drawImage(mask, 0, 0);
    cutCache[key] = cv;
    return cv;
  }

  /**
   * The character as live type, with the UNIT's ink cut out of it.
   *
   * The cut is by INK, not by rectangle. A rectangle would take the crossing
   * with it: 「た」の横画の連なりを層に置き換えると、縦まで切れて棒だけが残る。
   * The cells are the ink the unit's strokes own and nothing else, so a
   * stroke the unit does not contain keeps every pixel it claims.
   *
   * NO faint reference is laid under it. The reference is not what makes the
   * drawing read; the type is.
   */
  function drawLiveType(ctx, cut, others) {
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.drawImage(glyphWithout(cut, others), REC_GLYPH_X, REC_GLYPH_Y, 520 * REC_SCALE, 520 * REC_SCALE);
    ctx.restore();
  }

  var framesReady = false;
  var loaded = 0;
  function onFrame() {
    loaded += 1;
    if (loaded >= partFrames.length) framesReady = true;
  }
  for (var k = 0; k < partFrames.length; k++) partFrames[k].onload = onFrame;

  var reconstructed = false;

  function drawReconstruction(phase) {
    // panel ground
    ctx.save();
    ctx.fillStyle = "#fbf9f5";
    ctx.fillRect(REC.x + 1, REC.y + 1, REC.w - 2, REC.h - 2);

    if (!framesReady) {
      ctx.restore();
      return;
    }

    var drew = false;
    var failure = null;
    for (var p = 0; p < partFrames.length; p++) {
      var mat = partFrames[p].contentWindow && partFrames[p].contentWindow.MATERIAL;
      var unit = PARTS[p].unit;
      if (!mat || !unit || typeof mat.substitute !== "function") continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(REC.x + 1, REC.y + 1, REC.w - 2, REC.h - 2);
      ctx.clip();
      try {
        // The collage: the character as live type, with the material's own
        // form standing in the declared unit. No reference under it: the
        // drawing has to read on its own.
        var spec = substitutionSpec(PARTS[p]);
        if (unit.mode === "field") {
          // the material is a presence OVER the unit, not a solid object that
          // replaces it: the type stays under it
          drawLiveType(ctx, [], []);
          mat.substitute(ctx, spec, phase);
        } else {
          // the unit's own INK leaves the character. A stroke the unit does
          // not contain keeps every pixel it claims, so the vertical that
          // crosses a replaced bar keeps its continuity.
          drawLiveType(ctx, unit.cut, unit.others);
          mat.substitute(ctx, spec, phase);
        }
        drew = true;
      } catch (e) {
        // A swallowed exception used to print "no reconstruct", which is a
        // different failure and hides the real one. Report it.
        failure = String((e && (e.stack || e.message)) || e);
      }
      ctx.restore();
    }
    reconstructed = drew;

    // Exposed so a checker can read, per proposal, whether the reconstruction
    // actually drew and whether it threw. A missing reconstruction and a
    // broken one are different failures and must not look alike.
    window.__panel4 = { drew: drew, error: failure };

    if (!drew) {
      ctx.fillStyle = "rgba(" + SOFT + ",1)";
      ctx.font = "16px 'Yu Gothic', 'Hiragino Sans', 'Noto Sans JP', sans-serif";
      ctx.textAlign = "center";
      if (failure) {
        ctx.fillStyle = "rgba(184,69,47,1)";
        ctx.fillText("再構成が例外で中断された:", REC.x + REC.w / 2, REC.y + REC.h / 2 - 14);
        ctx.font = "12px ui-monospace, Menlo, Consolas, monospace";
        ctx.fillText(failure.split("\\n")[0], REC.x + REC.w / 2, REC.y + REC.h / 2 + 10);
      } else {
        ctx.fillText("再構成なし（素材に reconstruct がない）", REC.x + REC.w / 2, REC.y + REC.h / 2);
      }
    }
    ctx.restore();
  }

  function draw(t) {
    ctx.fillStyle = "#f7f4ee";
    ctx.fillRect(0, 0, W, H);

    // ---- A. the original character: outline only, the unit's ink filled
    if (!ONLY) {
    ctx.save();
    ctx.translate(GLYPH_CX, GLYPH_CY);
    var scale = GLYPH_SIZE / 520;
    ctx.scale(scale, scale);
    ctx.translate(-260, -260);

    ctx.lineWidth = 2.4 / scale;
    ctx.strokeStyle = "rgba(" + INK + ",0.34)";
    ctx.font = FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.strokeText(GLYPH, 260, 260);

    var mask = maskCv;
    var m2 = maskCtx;
    m2.setTransform(1, 0, 0, 1, 0, 0);
    m2.clearRect(0, 0, 520, 520);
    m2.globalCompositeOperation = "source-over";
    m2.drawImage(glyphCv, 0, 0);
    var rc = regionCtx;
    rc.setTransform(1, 0, 0, 1, 0, 0);
    rc.clearRect(0, 0, 520, 520);
    rc.fillStyle = "#000";
    for (var q = 0; q < PARTS.length; q++) {
      var cells = PARTS[q].unit ? PARTS[q].unit.ink : [];
      for (var q2 = 0; q2 < cells.length; q2++) {
        var cc = cells[q2];
        rc.fillRect(
          inkBox.x + cc.x0 * inkBox.w,
          inkBox.y + cc.y0 * inkBox.h,
          (cc.x1 - cc.x0) * inkBox.w,
          (cc.y1 - cc.y0) * inkBox.h
        );
      }
    }
    m2.globalCompositeOperation = "source-in";
    m2.drawImage(regionCv, 0, 0);
    m2.fillStyle = "rgba(" + ACC + ",0.92)";
    m2.fillRect(0, 0, 520, 520);
    m2.globalCompositeOperation = "source-over";
    ctx.drawImage(mask, 0, 0);
    ctx.restore();
    }

    // ---- B. the abstract shape
    if (!ONLY) {
      for (var i = 0; i < PARTS.length; i++) {
        drawShape(ctx, PARTS[i].shape, SHAPE_CX, SHAPE_CY, "rgba(" + INK + ",0.66)");
      }
    }

    // ---- D. the reconstruction
    drawReconstruction(((t % 2000) + 2000) % 2000 / 2000);

    // ---- panel headings
    if (!ONLY) {
    ctx.fillStyle = "rgba(" + SOFT + ",1)";
    ctx.font = "15px 'Yu Gothic', 'Hiragino Sans', 'Noto Sans JP', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("1 元字形（抽象部位を強調）", GLYPH_CX, CELL.y - 14);
    ctx.fillText("2 形の抽象化", SHAPE_CX, CELL.y - 14);
    ctx.fillText("3 素材単体の運動", MAT.x + MAT.w / 2, MAT.y - 14);
    ctx.fillText("4 再構成（実素材を字形へ局所配置）", REC.x + REC.w / 2, REC.y - 14);
    }

    // ---- the part label under the material
    ctx.fillStyle = "rgba(" + INK + ",0.86)";
    ctx.font = "600 18px 'Yu Gothic', 'Hiragino Sans', 'Noto Sans JP', sans-serif";
    ctx.fillText(PARTS[0].label, MAT.x + MAT.w / 2, MAT.y + MAT.h + 26);

    // ---- the title and the abstraction
    if (!ONLY) {
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(" + INK + ",0.94)";
    ctx.font = "600 26px 'Yu Gothic', 'Hiragino Sans', 'Noto Sans JP', sans-serif";
    ctx.fillText(${JSON.stringify(p.title)}, 60, 50);
    ctx.fillStyle = "rgba(" + SOFT + ",1)";
    ctx.font = "16px 'Yu Gothic', 'Hiragino Sans', 'Noto Sans JP', sans-serif";
    wrapText(ctx, ${JSON.stringify(p.abstraction)}, 60, 78, 1160, 24);

    ctx.fillStyle = "rgba(" + SOFT + ",0.75)";
    ctx.font = "13px ui-monospace, Menlo, Consolas, monospace";
    ctx.fillText(${JSON.stringify(p.id + "  /  " + p.parts[0].asset)}, 60, 700);
    }
  }

  function arrow(c, x, y, dir) {
    c.beginPath();
    c.moveTo(x, y - 6);
    c.lineTo(x + 11 * dir, y);
    c.lineTo(x, y + 6);
    c.closePath();
    c.fill();
  }

  function wrapText(c, text, x, y, maxW, lh) {
    var chars = text.split("");
    var line = "";
    var yy = y;
    for (var i = 0; i < chars.length; i++) {
      var test = line + chars[i];
      if (c.measureText(test).width > maxW && line.length > 0) {
        c.fillText(line, x, yy);
        line = chars[i];
        yy += lh;
      } else {
        line = test;
      }
    }
    if (line.length > 0) c.fillText(line, x, yy);
  }

  ${drawShape.toString()}

  function frame() {
    var t = performance.now() - t0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    draw(t);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
</script>
</body>
</html>
`;

const root = resolve(process.cwd());
const uscore = (s: string) => s.replaceAll("-", "_");
for (const proposal of PROPOSALS) {
  const m = proposal.id.match(/^proposal-(.+?)-(.+)$/);
  const glyph = m?.[1] ?? "";
  const slug = m?.[2] ?? proposal.id;
  // The strokes are MEASURED, not authored: they are the ink of the character
  // inside the region this proposal abstracts, read off the committed
  // measurement. A proposal states which part of the character it abstracts;
  // the geometry of that part is the character's own.
  // The unit is MEASURED, not authored. The proposal declares WHICH strokes
  // it abstracts; the geometry of that unit -- where its ink is, which pixels
  // the crossing stroke shares with it -- comes from the character's own
  // measurement, so the cut follows the ink and not a rectangle.
  const spec = UNITS[proposal.id];
  const geometry = measureUnit(glyph, spec.strokes, spec.mode, spec.groups);
  const parts = proposal.parts.map((part) => ({
    ...part,
    unit: {
      name: spec.name,
      mode: geometry.mode,
      footprint: geometry.footprint,
      ink: geometry.ink,
      cut: geometry.cut,
      others: geometry.others,
      strokes: geometry.strokes,
      groups: geometry.groups.map((g) => ({ cells: g.cells, footprint: g.footprint })),
      strokeInk: geometry.strokeInk,
      weight: geometry.weight,
    },
  }));
  const resolved: Proposal = { ...proposal, parts };
  const dir = join(root, "production", "web", "proposals", glyph);
  mkdirSync(dir, { recursive: true });
  const out = join(dir, `${uscore(slug)}.html`);
  writeFileSync(out, PAGE(resolved), "utf8");
  console.log(`wrote production/web/proposals/${glyph}/${uscore(slug)}.html`);
}
