#!/usr/bin/env bun
// Builds the correspondence diagrams for the glyph proposals.
//
// Each proposal gets a page under production/web/assets/proposals/<id>/ that
// shows, in ONE image:
//
//   1. the ORIGINAL character, drawn in a system font. It is drawn as an
//      outline only, and the region the proposal abstracts is filled with
//      the accent colour -- the outline is there to say where the
//      abstraction came from, never as the artwork;
//   2. the ABSTRACT SHAPE: the geometric form that region was reduced to;
//   3. the MATERIAL'S OWN MOTION, live, embedded from the material's own
//      page so the diagram cannot drift from the asset.
//
// The region highlight is produced by filling the real glyph and masking it
// with the region polygon, so it lands exactly on the strokes.
//
// Usage: bun run production/web/assets/proposals/_lib/correspondence.ts

import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

/** A region of the character, in fractions of the glyph's ink box. */
type Region = { x0: number; y0: number; x1: number; y1: number };

interface Part {
  label: string;
  shape: string;
  asset: string;
  assetPage: string;
  regions: Region[];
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
    id: "proposal-験-fliptower",
    glyph: "験",
    title: "4段の分周塔としての「験」",
    abstraction:
      "「馬」の下部の四つの点を、4段のフリップフロップタワーに抽象する。各段の反転間隔が2^kで階層化し、キャリーの点滅が塔を駆け上がる。四つの等しい印がそのまま四段の計器になる。",
    parts: [
      {
        label: "馬下部の四点",
        shape: "stacked-stages",
        asset: "flipflop-tower",
        assetPage: "production/web/assets/flipflop-tower-preview/index.html",
        regions: [{ x0: 0.02, y0: 0.55, x1: 0.45, y1: 0.95 }],
      },
    ],
  },
  {
    id: "proposal-験-slabs",
    glyph: "験",
    title: "スロットの積層としての「験」",
    abstraction:
      "「僉」の積み重なる横画群を、ページを確保・解放するスラブの柱に抽象する。横画の各段が独立したリズムで光り・消え、同期しない共有空間の構造になる。",
    parts: [
      {
        label: "僉の横画群",
        shape: "allocated-slots",
        asset: "address-slabs",
        assetPage: "production/web/assets/address-slabs-preview/index.html",
        regions: [{ x0: 0.50, y0: 0.10, x1: 0.98, y1: 0.60 }],
      },
    ],
  },
  {
    id: "proposal-験-mapweb",
    glyph: "験",
    title: "写像で歪む構造としての「験」",
    abstraction:
      "「験」全体の複雑な構成を、極座標の網が累乗写像で歪む複素平面に抽象する。字形の対称性と密度が写像の次数で読み替えられ、構造の複雑さが幾何学的運動になる。",
    parts: [
      {
        label: "験の字形全体",
        shape: "conjugate-pair",
        asset: "complex-map-web",
        assetPage: "production/web/assets/complex-map-web/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
      },
    ],
  },
  {
    id: "proposal-お-slabs",
    glyph: "お",
    title: "確保と解放の輪としての「お」",
    abstraction:
      "「お」の丸みを帯びた輪郭を、ページがスロットへ収まり抜けるスラブの運動に抽象する。輪の内外が確保・解放の二状態に対応し、独立したリズムが輪の呼吸になる。",
    parts: [
      {
        label: "おの輪郭",
        shape: "allocated-slots",
        asset: "address-slabs",
        assetPage: "production/web/assets/address-slabs-preview/index.html",
        regions: [{ x0: 0.20, y0: 0.15, x1: 0.80, y1: 0.85 }],
      },
    ],
  },
  {
    id: "proposal-お-ortho",
    glyph: "お",
    title: "消費される格子としての「お」",
    abstraction:
      "「お」の単純な一筆の流れを、直交する二つの線族の干渉に抽象する。かなの滑らかな運動が、格子を横切る旅人線のシアー運動として再解釈される。",
    parts: [
      {
        label: "おの一筆",
        shape: "conjugate-pair",
        asset: "orthographic-grid",
        assetPage: "production/web/assets/orthographic-grid/index.html",
        regions: [{ x0: 0.20, y0: 0.15, x1: 0.80, y1: 0.85 }],
      },
    ],
  },
  {
    id: "proposal-お-rooted",
    glyph: "お",
    title: "根から伸びるかなとしての「お」",
    abstraction:
      "「お」の丸みを帯びた一筆を、根元から伸びて分岐する樹形に抽象する。運筆の連続したカーブが枝の成長曲線になり、太さの強弱が配分を担う。",
    parts: [
      {
        label: "おの一筆",
        shape: "rooted-branch",
        asset: "rooted-hierarchy",
        assetPage: "production/web/assets/rooted-hierarchy/index.html",
        regions: [{ x0: 0.20, y0: 0.15, x1: 0.80, y1: 0.85 }],
      },
    ],
  },
  {
    id: "proposal-疲-fliptower",
    glyph: "疲",
    title: "分周する疲労としての「疲」",
    abstraction:
      "「疲」の疒の点と横画を、位相のずれた4段のフリップフロップに抽象する。各段が独立した周期で反転し、キャリーが塔を駆け上がるさまが消耗の階層構造になる。",
    parts: [
      {
        label: "疒の点と横画",
        shape: "stacked-stages",
        asset: "flipflop-tower",
        assetPage: "production/web/assets/flipflop-tower-preview/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.50, y1: 0.42 }],
      },
    ],
  },
  {
    id: "proposal-疲-heapfrag",
    glyph: "疲",
    title: "断片化する疲労としての「疲」",
    abstraction:
      "「疲」の複雑な下部構成を、持ち上がり・沈下・穴の結合を繰り返すメモリ断片化に抽象する。字形の密な部分が連続空間を失い、穴が散らばって繋がる運動が構造の摩耗を示す。",
    parts: [
      {
        label: "疲の下部構成",
        shape: "dot-matrix",
        asset: "heap-fragment",
        assetPage: "production/web/assets/heap-fragment/index.html",
        regions: [{ x0: 0.45, y0: 0.35, x1: 0.98, y1: 0.98 }],
      },
    ],
  },
  {
    id: "proposal-疲-refine",
    glyph: "疲",
    title: "問いを深める消耗としての「疲」",
    abstraction:
      "「疲」の反復する画の構成を、深さへ降りる螺旋の問いに抽象する。表層の粗い形が内側へ収束するほど正確になり、消耗が精緻化の階梯として読める。",
    parts: [
      {
        label: "疲の画の構成",
        shape: "nyquist-locus",
        asset: "question-refine",
        assetPage: "production/web/assets/question-refine/index.html",
        regions: [{ x0: 0.45, y0: 0.30, x1: 0.98, y1: 0.98 }],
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

  var PARTS = ${JSON.stringify(p.parts.map((part) => ({ label: part.label, shape: part.shape, regions: part.regions })))};
  var SOURCES = ${JSON.stringify(p.parts.map((part) => "../../" + part.assetPage.replace("production/web/assets/", "")))};
  var GLYPH = ${JSON.stringify(p.glyph)};

  var FONT = "300 300px 'Yu Gothic', 'Hiragino Sans', 'Noto Sans JP', 'MS Gothic', sans-serif";

  // ---- layout: [glyph]  ->  [abstract shape]  ->  [material]
  var GLYPH_CX = 232, GLYPH_CY = 336, GLYPH_SIZE = 300;
  var SHAPE_CX = 640, SHAPE_CY = 300;
  var MAT = { x: 812, y: 122, w: 416, h: 234 };

  var MAT_W = 1280, MAT_H = 720;

  var mount = document.getElementById("mount");
  var wrap = document.createElement("div");
  wrap.className = "frame";
  wrap.style.left = MAT.x + "px";
  wrap.style.top = MAT.y + "px";
  wrap.style.width = MAT.w + "px";
  wrap.style.height = MAT.h + "px";
  var f = document.createElement("iframe");
  f.src = SOURCES[0];
  f.width = MAT_W;
  f.height = MAT_H;
  f.style.transform = "scale(" + MAT.w / MAT_W + ")";
  wrap.appendChild(f);
  mount.appendChild(wrap);

  // The glyph is rendered to an offscreen canvas so the region highlight can
  // be masked exactly onto the strokes.
  var glyphCv = document.createElement("canvas");
  glyphCv.width = 520; glyphCv.height = 520;
  var gx = glyphCv.getContext("2d");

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

  // the ink box of the glyph, measured
  var inkBox = { x: 0, y: 0, w: 1, h: 1 };
  function measureGlyph() {
    gx.setTransform(1, 0, 0, 1, 0, 0);
    var m = gx.measureText(GLYPH);
    var l = m.actualBoundingBoxLeft, r = m.actualBoundingBoxRight;
    var a = m.actualBoundingBoxAscent, d = m.actualBoundingBoxDescent;
    inkBox = { x: 260 - r, y: 260 - a, w: l + r, h: a + d };
  }
  measureGlyph();

  // map glyph-box fractions onto the drawn glyph
  function regionPath(g, region) {
    g.beginPath();
    g.rect(
      inkBox.x + region.x0 * inkBox.w,
      inkBox.y + region.y0 * inkBox.h,
      (region.x1 - region.x0) * inkBox.w,
      (region.y1 - region.y0) * inkBox.h
    );
  }

  function draw(t) {
    ctx.fillStyle = "#f7f4ee";
    ctx.fillRect(0, 0, W, H);

    // ---- 1. the original character: outline only, region filled
    ctx.save();
    ctx.translate(GLYPH_CX, GLYPH_CY);
    var scale = 300 / 520;
    ctx.scale(scale, scale);
    ctx.translate(-260, -260);

    ctx.lineWidth = 2.4 / scale;
    ctx.strokeStyle = "rgba(" + INK + ",0.34)";
    ctx.font = FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.strokeText(GLYPH, 260, 260);

    // the highlighted region: the real glyph, masked to the region
    var mask = document.createElement("canvas");
    mask.width = 520; mask.height = 520;
    var m2 = mask.getContext("2d");
    m2.drawImage(glyphCv, 0, 0);
    m2.globalCompositeOperation = "source-in";
    m2.fillStyle = "rgba(" + ACC + ",0.92)";
    for (var q = 0; q < PARTS.length; q++) regionPath(m2, PARTS[q].regions[0]);
    m2.fill();
    // a second region of the same part, if any
    for (var q2 = 1; q2 < PARTS[0].regions.length; q2++) {
      m2.globalCompositeOperation = "source-in";
      m2.fillStyle = "rgba(" + ACC + ",0.92)";
      regionPath(m2, PARTS[0].regions[q2]);
      m2.fill();
      m2.globalCompositeOperation = "source-over";
    }
    ctx.drawImage(mask, 0, 0);
    ctx.restore();

    // ---- 2. the abstract shape
    for (var i = 0; i < PARTS.length; i++) {
      drawShape(ctx, PARTS[i].shape, SHAPE_CX, SHAPE_CY, "rgba(" + INK + ",0.66)");
    }

    // ---- 3. the correspondence arrows
    ctx.save();
    ctx.strokeStyle = "rgba(" + ACC + ",0.60)";
    ctx.fillStyle = "rgba(" + ACC + ",0.60)";
    ctx.lineWidth = 1.8;
    for (var j = 0; j < PARTS.length; j++) {
      var ay = SHAPE_CY + (j - (PARTS.length - 1) / 2) * 210;
      ctx.beginPath();
      ctx.moveTo(GLYPH_CX + 200, ay);
      ctx.lineTo(SHAPE_CX - 132, ay);
      ctx.stroke();
      arrow(ctx, SHAPE_CX - 132, ay, 1);
      ctx.beginPath();
      ctx.moveTo(SHAPE_CX + 132, ay);
      ctx.lineTo(MAT.x - 16, ay);
      ctx.stroke();
      arrow(ctx, MAT.x - 16, ay, 1);
    }
    ctx.restore();

    // ---- headings
    ctx.fillStyle = "rgba(" + SOFT + ",1)";
    ctx.font = "15px 'Yu Gothic', 'Hiragino Sans', 'Noto Sans JP', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("原形（輪郭のみ・抽象部位を強調）", GLYPH_CX, 552);
    ctx.fillText("抽象形状", SHAPE_CX, 96);
    ctx.fillText("素材の自身の運動", MAT.x + MAT.w / 2, 96);

    // ---- the part label under the material
    ctx.fillStyle = "rgba(" + INK + ",0.86)";
    ctx.font = "600 19px 'Yu Gothic', 'Hiragino Sans', 'Noto Sans JP', sans-serif";
    ctx.fillText(PARTS[0].label, MAT.x + MAT.w / 2, MAT.y + MAT.h + 32);

    // ---- the title and the abstraction
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(" + INK + ",0.94)";
    ctx.font = "600 27px 'Yu Gothic', 'Hiragino Sans', 'Noto Sans JP', sans-serif";
    ctx.fillText(${JSON.stringify(p.title)}, 60, 66);
    ctx.fillStyle = "rgba(" + SOFT + ",1)";
    ctx.font = "17px 'Yu Gothic', 'Hiragino Sans', 'Noto Sans JP', sans-serif";
    wrapText(ctx, ${JSON.stringify(p.abstraction)}, 60, 620, 1160, 26);

    // ---- the asset id, small
    ctx.fillStyle = "rgba(" + SOFT + ",0.75)";
    ctx.font = "13px ui-monospace, Menlo, Consolas, monospace";
    ctx.fillText(${JSON.stringify(p.id + "  /  " + p.parts[0].asset)}, 60, 690);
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
for (const proposal of PROPOSALS) {
  const dir = join(root, "production", "web", "assets", "proposals", proposal.id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "index.html"), PAGE(proposal), "utf8");
  console.log(`wrote production/web/assets/proposals/${proposal.id}/index.html`);
}
