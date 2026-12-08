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
   * Each stroke is a box on the character's strokes; the material draws its own
   * vocabulary into it, so the reconstruction is made OF the material rather
   * than of the character.
   */
  strokes?: {
    region: Region;
    count?: number;
    along?: "x" | "y";
    note?: string;
  }[];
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
    id: "proposal-期-layerstack",
    glyph: "期",
    title: "重なる水平面の階層としての「期」",
    abstraction:
      "「其」の上部の横棒群を、重なる水平面の階層に抽象する。面は等角投影で積層し、面の厚みが固有モードで減衰振動する。",
    parts: [
      {
        label: "其の上部の横棒群",
        shape: "horizontal-plane-stack",
        asset: "layer-plane-stack",
        assetPage: "production/web/layer-plane-stack/index.html",
        regions: [{ x0: 0.18, y0: 0.25, x1: 0.54, y1: 0.65 }],
        strokes: [
          {
            region: { x0: 0.19, y0: 0.26, x1: 0.53, y1: 0.44 },
            count: 3,
            along: "y",
            note: "其の上部の横画群（上から3本）",
          },
          {
            region: { x0: 0.19, y0: 0.47, x1: 0.53, y1: 0.64 },
            count: 3,
            along: "y",
            note: "其の下部の横画群（田の下段の横3本）",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-期-allocslots",
    glyph: "期",
    title: "確保スロットとしての「期」",
    abstraction:
      "「月」の内部の横2本を、上から確保・解放されるスロットに抽象する。解放された跡は穴として残り、断片化として残る。",
    parts: [
      {
        label: "月の内部の横2本",
        shape: "allocated-slots",
        asset: "allocator-slots",
        assetPage: "production/web/allocator-slots/index.html",
        regions: [{ x0: 0.54, y0: 0.33, x1: 0.78, y1: 0.60 }],
        strokes: [
          {
            region: { x0: 0.55, y0: 0.35, x1: 0.76, y1: 0.42 },
            count: 1,
            along: "x",
            note: "月の内部の上の横画",
          },
          {
            region: { x0: 0.55, y0: 0.51, x1: 0.76, y1: 0.59 },
            count: 1,
            along: "x",
            note: "月の底の横画（竪折の横）",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-期-inheritfork",
    glyph: "期",
    title: "相続の分岐としての「期」",
    abstraction:
      "「其」の下部の八字を、条件分岐する相続の枝に抽象する。枝長が相続分の配分を表す。",
    parts: [
      {
        label: "其の下部の八字",
        shape: "inheritance-fork",
        asset: "inheritance-fork",
        assetPage: "production/web/inheritance-fork/index.html",
        regions: [{ x0: 0.17, y0: 0.61, x1: 0.53, y1: 0.80 }],
        strokes: [
          {
            region: { x0: 0.17, y0: 0.62, x1: 0.35, y1: 0.78 },
            count: 1,
            along: "y",
            note: "其の下の撇（左へ払う画）",
          },
          {
            region: { x0: 0.36, y0: 0.62, x1: 0.52, y1: 0.78 },
            count: 1,
            along: "y",
            note: "其の下の点（右の短い画）",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-末-counterstages",
    glyph: "末",
    title: "4段カウンタとしての「末」",
    abstraction:
      "「末」の縦の幹と横棒を、4段のカウンタに抽象する。各段は独立周期 1,2,4,8 で反転する。反転間隔と出力波形の周期（その2倍）は別の量として扱う。",
    parts: [
      {
        label: "縦の幹と横棒",
        shape: "stacked-stages",
        asset: "counter-stages",
        assetPage: "production/web/counter-stages/index.html",
        regions: [
          { x0: 0.18, y0: 0.28, x1: 0.88, y1: 0.52 },
          { x0: 0.40, y0: 0.16, x1: 0.52, y1: 0.80 },
        ],
        strokes: [
          {
            region: { x0: 0.19, y0: 0.29, x1: 0.87, y1: 0.51 },
            count: 2,
            along: "y",
            note: "末の横画二本（上の長い横と木の横）",
          },
          {
            region: { x0: 0.42, y0: 0.17, x1: 0.51, y1: 0.80 },
            count: 4,
            along: "y",
            note: "末の縦の幹（木の縦画）",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-末-conjugate",
    glyph: "末",
    title: "共役点対としての「末」",
    abstraction:
      "「末」の左右の払を、複素平面の共役点対 z と z-bar に抽象する。z->z^2 の写像で対称運動し、軌跡を残す。",
    parts: [
      {
        label: "左右の払",
        shape: "conjugate-pair",
        asset: "complex-conjugate-pair",
        assetPage: "production/web/complex-conjugate-pair/index.html",
        regions: [{ x0: 0.14, y0: 0.48, x1: 0.90, y1: 0.80 }],
        strokes: [
          {
            region: { x0: 0.15, y0: 0.50, x1: 0.50, y1: 0.76 },
            count: 1,
            along: "y",
            note: "末の左はらい（撇）",
          },
          {
            region: { x0: 0.45, y0: 0.50, x1: 0.86, y1: 0.76 },
            count: 1,
            along: "y",
            note: "末の右はらい（捺）",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-末-dotmatrix",
    glyph: "末",
    title: "背景付きドットグラフィックとしての「末」",
    abstraction:
      "「末」全体を、背景付きのドットグラフィックに抽象する。各ドットが状態を持ち、列ごとに位相がずれて点滅する。",
    parts: [
      {
        label: "文字全体",
        shape: "dot-matrix",
        asset: "dot-matrix-glyph",
        assetPage: "production/web/dot-matrix-glyph/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
        strokes: [
          {
            region: { x0: 0.19, y0: 0.29, x1: 0.87, y1: 0.37 },
            count: 1,
            along: "x",
            note: "末の上の横画",
          },
          {
            region: { x0: 0.23, y0: 0.43, x1: 0.74, y1: 0.51 },
            count: 1,
            along: "x",
            note: "木の横画",
          },
          {
            region: { x0: 0.42, y0: 0.17, x1: 0.51, y1: 0.80 },
            count: 1,
            along: "y",
            note: "木の縦画",
          },
          {
            region: { x0: 0.15, y0: 0.50, x1: 0.50, y1: 0.76 },
            count: 1,
            along: "y",
            note: "木の左はらい（撇）",
          },
          {
            region: { x0: 0.45, y0: 0.50, x1: 0.86, y1: 0.76 },
            count: 1,
            along: "y",
            note: "木の右はらい（捺）",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-試-nyquist",
    glyph: "試",
    title: "ナイキスト線図の軌跡群としての「試」",
    abstraction:
      "「試」の言偏の横棒群を、ナイキスト線図の軌跡群に抽象する。軌跡が実軸を横切る点を level として縦の棒に落とす。",
    parts: [
      {
        label: "言偏の横棒群",
        shape: "nyquist-locus",
        asset: "nyquist-locus",
        assetPage: "production/web/nyquist-locus/index.html",
        regions: [{ x0: 0.19, y0: 0.21, x1: 0.45, y1: 0.64 }],
        strokes: [
          {
            region: { x0: 0.20, y0: 0.21, x1: 0.44, y1: 0.36 },
            count: 2,
            along: "y",
            note: "言の上点と上の横画",
          },
          {
            region: { x0: 0.20, y0: 0.38, x1: 0.44, y1: 0.63 },
            count: 3,
            along: "y",
            note: "言の中の横画の連なり",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-試-bookspread",
    glyph: "試",
    title: "開いた本としての「試」",
    abstraction:
      "「試」の言偏下の口を、開いた本に抽象する。表紙が開閉し、頁が捩れて舞う。矩形の代用ではなく本そのものを造形する。",
    parts: [
      {
        label: "言偏下の口",
        shape: "book-spread",
        asset: "book-spread",
        assetPage: "production/web/book-spread/index.html",
        regions: [{ x0: 0.20, y0: 0.60, x1: 0.42, y1: 0.79 }],
        strokes: [
          {
            region: { x0: 0.21, y0: 0.61, x1: 0.31, y1: 0.78 },
            count: 1,
            along: "y",
            note: "口の左の縦画",
          },
          {
            region: { x0: 0.21, y0: 0.60, x1: 0.41, y1: 0.73 },
            count: 1,
            along: "x",
            note: "口の上・右の横折と底の横画",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-試-decaybars",
    glyph: "試",
    title: "過渡応答の減衰としての「試」",
    abstraction:
      "「試」の式の横棒を、2次系の過渡応答の減衰に抽象する。棒長が変化し、オーバーシュートする。",
    parts: [
      {
        label: "式の横棒",
        shape: "decay-bars",
        asset: "decay-bar-stack",
        assetPage: "production/web/decay-bar-stack/index.html",
        regions: [{ x0: 0.42, y0: 0.28, x1: 0.82, y1: 0.70 }],
        strokes: [
          {
            region: { x0: 0.53, y0: 0.29, x1: 0.80, y1: 0.37 },
            count: 1,
            along: "x",
            note: "式の上の横画（弋の横）",
          },
          {
            region: { x0: 0.43, y0: 0.42, x1: 0.66, y1: 0.68 },
            count: 2,
            along: "y",
            note: "式の工の横画二本（上の横とはね横）",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-様-nestinglevels",
    glyph: "様",
    title: "分類の入れ子としての「様」",
    abstraction:
      "「羊」の三段の横画を、深さが分類レベル・高さが頻度の入れ子の箱に抽象する。横画の積層がそのまま包含の階層になる。",
    parts: [
      {
        label: "羊の三段の横画",
        shape: "nested-levels",
        asset: "taxonomy-levels",
        assetPage: "production/web/taxonomy-levels/index.html",
        regions: [{ x0: 0.5, y0: 0.12, x1: 1.0, y1: 0.6 }],
        strokes: [
          { region: { x0: 0.52, y0: 0.15, x1: 1.0, y1: 0.56 }, count: 3, along: "y", note: "羊3〜5画目・三段の横画" },
        ],
      },
    ],
  },
  {
    id: "proposal-様-swellunit",
    glyph: "様",
    title: "ベースライン上の単位としての「様」",
    abstraction:
      "「羊」を構成する反復する横画の連なりを、ベースラインに揃った等間隔の字形単位に抽象する。一つの単位だけがキャップラインを越えて膨張する。",
    parts: [
      {
        label: "羊の横画の連なり",
        shape: "type-units",
        asset: "experimental-type-field",
        assetPage: "production/web/experimental-type-field/index.html",
        regions: [{ x0: 0.5, y0: 0.1, x1: 1.0, y1: 0.62 }],
        strokes: [
          { region: { x0: 0.52, y0: 0.15, x1: 1.0, y1: 0.56 }, count: 3, along: "y", note: "羊3〜5画目・三段の横画" },
        ],
      },
    ],
  },
  {
    id: "proposal-様-twovalues",
    glyph: "様",
    title: "二要素の値遷移としての「様」",
    abstraction:
      "「木偏（きへん）」と右側の「羊・氺」という二つの構成要素を、二値を取るセルの集合に抽象する。掃引波が渡るたびに両者の値が反転し、構成要素の対比が状態遷移になる。",
    parts: [
      {
        label: "木偏と羊・氺の二要素",
        shape: "two-value-field",
        asset: "two-value-transition",
        assetPage: "production/web/two-value-transition/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
        strokes: [
          { region: { x0: 0.03, y0: 0.2, x1: 0.36, y1: 0.33 }, count: 2, along: "x", note: "木偏1画目・横画" },
          { region: { x0: 0.07, y0: 0.0, x1: 0.18, y1: 0.97 }, count: 5, along: "y", note: "木偏2画目・縦画" },
          { region: { x0: 0.14, y0: 0.35, x1: 0.42, y1: 0.88 }, count: 2, along: "y", note: "木偏3画目・撇" },
          { region: { x0: 0.36, y0: 0.62, x1: 0.56, y1: 1.0 }, count: 2, along: "y", note: "木偏4画目・捺" },
          { region: { x0: 0.56, y0: 0.0, x1: 0.98, y1: 0.17 }, count: 2, along: "x", note: "羊1・2画目・上の点と左払い" },
          { region: { x0: 0.52, y0: 0.15, x1: 1.0, y1: 0.56 }, count: 3, along: "y", note: "羊3〜5画目・三段の横画" },
          { region: { x0: 0.68, y0: 0.28, x1: 0.8, y1: 0.62 }, count: 3, along: "y", note: "羊6画目・中央の縦画（下端は氺の縦へ続く）" },
          { region: { x0: 0.55, y0: 0.55, x1: 1.0, y1: 1.0 }, count: 4, along: "y", note: "氺の四画（点・はね上げ・左右のはらい）" },
        ],
      },
    ],
  },
  {
    id: "proposal-で-sweepfront",
    glyph: "で",
    title: "掃引する値の前線としての「で」",
    abstraction:
      "「で」（ての一筆と濁点）を、二値フィールドを横切る掃引前線に抽象する。ての一筆の進行方向がそのまま値の伝播方向になり、濁点は前線の先に置かれる二つの値として扱う。",
    parts: [
      {
        label: "での一筆の曲線",
        shape: "two-value-field",
        asset: "two-value-transition",
        assetPage: "production/web/two-value-transition/index.html",
        regions: [
          { x0: 0.0, y0: 0.0, x1: 0.66, y1: 0.26 },
          { x0: 0.22, y0: 0.14, x1: 0.76, y1: 1.0 },
          { x0: 0.55, y0: 0.0, x1: 0.95, y1: 0.17 },
        ],
        strokes: [
          {
            region: { x0: 0.0, y0: 0.0, x1: 0.66, y1: 0.26 },
            count: 1,
            along: "x",
            note: "ての一筆前半：左上から右へ払う横画",
          },
          {
            region: { x0: 0.22, y0: 0.14, x1: 0.76, y1: 1.0 },
            count: 1,
            along: "y",
            note: "ての一筆後半：縦に下りて下端から右へはねる",
          },
          {
            region: { x0: 0.55, y0: 0.0, x1: 0.95, y1: 0.17 },
            count: 2,
            along: "x",
            note: "濁点の二画：右上の二つの点",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-で-typeunits",
    glyph: "で",
    title: "組版の単位としての「で」",
    abstraction:
      "「で」（ての一筆と濁点）を、ベースライン上の抽象化された字形単位に抽象する。ての一筆はステム・ボウル・肩の三要素に還元され、濁点の二画も独立した単位として並び、スキャンが通ると一つだけが膨張する。",
    parts: [
      {
        label: "での一画",
        shape: "type-units",
        asset: "experimental-type-field",
        assetPage: "production/web/experimental-type-field/index.html",
        regions: [
          { x0: 0.0, y0: 0.0, x1: 0.66, y1: 0.26 },
          { x0: 0.22, y0: 0.14, x1: 0.76, y1: 1.0 },
          { x0: 0.55, y0: 0.0, x1: 0.95, y1: 0.17 },
        ],
        strokes: [
          {
            region: { x0: 0.0, y0: 0.0, x1: 0.66, y1: 0.26 },
            count: 1,
            along: "x",
            note: "ての一筆前半：左上から右へ払う横画",
          },
          {
            region: { x0: 0.22, y0: 0.14, x1: 0.76, y1: 1.0 },
            count: 1,
            along: "y",
            note: "ての一筆後半：縦に下りて下端から右へはねる",
          },
          {
            region: { x0: 0.55, y0: 0.0, x1: 0.95, y1: 0.17 },
            count: 2,
            along: "x",
            note: "濁点の二画：右上の二つの点",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-で-rootbranch",
    glyph: "で",
    title: "根から伸びる枝としての「で」",
    abstraction:
      "「で」（ての一筆と濁点）を、根元から分岐して伸びる樹形に抽象する。ての一筆の流れが主幹に、濁点の二画は根元の短い二股に対応し、枝の太さが配分を担う。",
    parts: [
      {
        label: "での払い出し",
        shape: "rooted-branch",
        asset: "rooted-hierarchy",
        assetPage: "production/web/rooted-hierarchy/index.html",
        regions: [
          { x0: 0.0, y0: 0.0, x1: 0.66, y1: 0.26 },
          { x0: 0.22, y0: 0.14, x1: 0.76, y1: 1.0 },
          { x0: 0.55, y0: 0.0, x1: 0.95, y1: 0.17 },
        ],
        strokes: [
          {
            region: { x0: 0.0, y0: 0.0, x1: 0.66, y1: 0.26 },
            count: 1,
            along: "x",
            note: "ての一筆前半：左上から右へ払う横画",
          },
          {
            region: { x0: 0.22, y0: 0.14, x1: 0.76, y1: 1.0 },
            count: 1,
            along: "y",
            note: "ての一筆後半：縦に下りて下端から右へはねる",
          },
          {
            region: { x0: 0.55, y0: 0.0, x1: 0.95, y1: 0.17 },
            count: 2,
            along: "x",
            note: "濁点の二画：右上の二つの点",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-し-twovalues",
    glyph: "し",
    title: "一筆二区間の値対比としての「し」",
    abstraction:
      "「し」は一筆の文字だが、見た目上は上部から下へ下る縦の区間と、下端から右へ掃ってはねる区間の二つに分かれる。その二つの区間を、値の異なる二つのセル群に抽象する。掃引が渡るたびに二区間の値が入れ替わる。",
    parts: [
      {
        label: "しの一筆の二区間",
        shape: "two-value-field",
        asset: "two-value-transition",
        assetPage: "production/web/two-value-transition/index.html",
        regions: [
          { x0: 0.0, y0: 0.0, x1: 0.14, y1: 0.93 },
          { x0: 0.05, y0: 0.64, x1: 1.0, y1: 1.0 },
        ],
        strokes: [
          {
            region: { x0: 0.0, y0: 0.0, x1: 0.14, y1: 0.93 },
            count: 1,
            along: "y",
            note: "一筆の前半：上から下へ下る縦の主画",
          },
          {
            region: { x0: 0.05, y0: 0.64, x1: 1.0, y1: 1.0 },
            count: 1,
            along: "x",
            note: "一筆の後半：下端を右へ掃き、右上へはねて終わる区間",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-し-typeunits",
    glyph: "し",
    title: "一筆の二区間の単位としての「し」",
    abstraction:
      "「し」は一筆の文字だが、縦に下る区間とはねる区間が離れて見える。その二つの区間を、ベースライン上でピッチを保つ二つの字形単位に抽象する。単位は読める文字ではなく輪郭と接続関係だけを残す。",
    parts: [
      {
        label: "しの一筆の二区間",
        shape: "type-units",
        asset: "experimental-type-field",
        assetPage: "production/web/experimental-type-field/index.html",
        regions: [
          { x0: 0.0, y0: 0.0, x1: 0.14, y1: 0.93 },
          { x0: 0.05, y0: 0.64, x1: 1.0, y1: 1.0 },
        ],
        strokes: [
          {
            region: { x0: 0.0, y0: 0.0, x1: 0.14, y1: 0.93 },
            count: 1,
            along: "y",
            note: "一筆の前半：上から下へ下る縦の主画",
          },
          {
            region: { x0: 0.05, y0: 0.64, x1: 1.0, y1: 1.0 },
            count: 1,
            along: "x",
            note: "一筆の後半：下端を右へ掃き、右上へはねて終わる区間",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-し-rootfork",
    glyph: "し",
    title: "分岐する二股としての「し」",
    abstraction:
      "「し」の一筆が下端で横への払いとはねに分かれる流れを、根から二股に分岐する樹形に抽象する。分岐点の節が残り、枝の太さが配分を担う。",
    parts: [
      {
        label: "しの一筆の流れ",
        shape: "rooted-branch",
        asset: "rooted-hierarchy",
        assetPage: "production/web/rooted-hierarchy/index.html",
        regions: [
          { x0: 0.0, y0: 0.0, x1: 0.14, y1: 0.93 },
          { x0: 0.05, y0: 0.64, x1: 1.0, y1: 1.0 },
        ],
        strokes: [
          {
            region: { x0: 0.0, y0: 0.0, x1: 0.14, y1: 0.93 },
            count: 1,
            along: "y",
            note: "一筆の前半：上から下へ下る縦の主画（幹に対応）",
          },
          {
            region: { x0: 0.05, y0: 0.64, x1: 1.0, y1: 1.0 },
            count: 1,
            along: "x",
            note: "一筆の後半：下端を右へ掃き、右上へはねて終わる区間（枝に対応）",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-た-levelstack",
    glyph: "た",
    title: "積層する横画としての「た」",
    abstraction:
      "「た」の横画の連なりを、深さが分類レベル・高さが頻度の入れ子の箱に抽象する。横画が積み重なる構造がそのまま包含の階層になる。",
    parts: [
      {
        label: "たの横画の連なり",
        shape: "nested-levels",
        asset: "taxonomy-levels",
        assetPage: "production/web/taxonomy-levels/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
        strokes: [
          { region: { x0: 0.0, y0: 0.22, x1: 0.5, y1: 0.36 }, count: 3, along: "x", note: "1画目の横画" },
          { region: { x0: 0.6, y0: 0.36, x1: 0.98, y1: 0.5 }, count: 2, along: "x", note: "3画目・右上の短い横画" },
          { region: { x0: 0.48, y0: 0.7, x1: 0.98, y1: 1.0 }, count: 2, along: "x", note: "4画目・右下の横画" },
        ],
      },
    ],
  },
  {
    id: "proposal-た-typeunits",
    glyph: "た",
    title: "横画の単位列としての「た」",
    abstraction:
      "「た」を構成する横画と縦画を、ベースラインに揃った等間隔の字形単位に抽象する。スキャンが列を走り、一つの単位だけが規格を破って膨張する。",
    parts: [
      {
        label: "たの画の構成",
        shape: "type-units",
        asset: "experimental-type-field",
        assetPage: "production/web/experimental-type-field/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
        strokes: [
          { region: { x0: 0.0, y0: 0.22, x1: 0.5, y1: 0.36 }, count: 3, along: "x", note: "1画目の横画" },
          { region: { x0: 0.04, y0: 0.0, x1: 0.46, y1: 1.0 }, count: 5, along: "y", note: "2画目・横画を横切り左下へ流れる縦画" },
          { region: { x0: 0.6, y0: 0.36, x1: 0.98, y1: 0.5 }, count: 2, along: "x", note: "3画目・右上の短い横画" },
          { region: { x0: 0.48, y0: 0.7, x1: 0.98, y1: 1.0 }, count: 2, along: "x", note: "4画目・右下の横画" },
        ],
      },
    ],
  },
  {
    id: "proposal-た-twovalues",
    glyph: "た",
    title: "上部と下部の二領域としての「た」",
    abstraction:
      "「た」を上部の横画群と下部の縦画と横画の二領域に分け、二値を取るセルの集合に抽象する。掃引が上下の領域の値を順に反転させる。",
    parts: [
      {
        label: "たの上下二領域",
        shape: "two-value-field",
        asset: "two-value-transition",
        assetPage: "production/web/two-value-transition/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
        strokes: [
          { region: { x0: 0.0, y0: 0.22, x1: 0.5, y1: 0.36 }, count: 3, along: "x", note: "上部・1画目の横画" },
          { region: { x0: 0.6, y0: 0.36, x1: 0.98, y1: 0.5 }, count: 2, along: "x", note: "上部・3画目の右上の横画" },
          { region: { x0: 0.04, y0: 0.0, x1: 0.46, y1: 1.0 }, count: 5, along: "y", note: "下部・2画目の縦画（上下領域を横断）" },
          { region: { x0: 0.48, y0: 0.7, x1: 0.98, y1: 1.0 }, count: 2, along: "x", note: "下部・4画目の右下の横画" },
        ],
      },
    ],
  },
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
        assetPage: "production/web/asset-previews/flipflop-tower.html",
        regions: [{ x0: 0.02, y0: 0.55, x1: 0.45, y1: 0.95 }],
        strokes: [
          {
            region: { x0: 0.03, y0: 0.62, x1: 0.40, y1: 0.98 },
            count: 4,
            along: "x",
            note: "馬下部の四点（灬の4画）",
          },
        ],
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
        assetPage: "production/web/asset-previews/address-slabs.html",
        regions: [{ x0: 0.44, y0: 0.18, x1: 0.98, y1: 0.80 }],
        strokes: [
          {
            region: { x0: 0.44, y0: 0.20, x1: 0.97, y1: 0.75 },
            count: 4,
            along: "x",
            note: "僉の積み重なる横画群（口と木の横）",
          },
        ],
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
        asset: "complex-map",
        assetPage: "production/web/complex-map/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
        strokes: [
          {
            region: { x0: 0.02, y0: 0.02, x1: 0.42, y1: 0.98 },
            count: 10,
            note: "馬偏10画（縦横の上部構造と下部四点）",
          },
          {
            region: { x0: 0.40, y0: 0.02, x1: 0.98, y1: 0.98 },
            count: 8,
            note: "僉8画（人・口・木の構成）",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-お-slabs",
    glyph: "お",
    title: "確保と解放の輪としての「お」",
    abstraction:
      "「お」の三画の構成を、ページがスロットへ収まり抜けるスラブの運動に抽象する。輪の内外が確保・解放の二状態に対応し、独立したリズムが輪の呼吸になる。",
    parts: [
      {
        label: "おの三画の輪郭",
        shape: "allocated-slots",
        asset: "address-slabs",
        assetPage: "production/web/asset-previews/address-slabs.html",
        regions: [{ x0: 0.0, y0: 0.05, x1: 1.0, y1: 0.98 }],
        strokes: [
          { region: { x0: 0.0, y0: 0.18, x1: 0.52, y1: 0.34 }, count: 3, along: "x", note: "1画目の横画" },
          { region: { x0: 0.16, y0: 0.0, x1: 0.4, y1: 0.62 }, count: 4, along: "y", note: "2画目・縦画と左への回り込み" },
          { region: { x0: 0.3, y0: 0.3, x1: 1.0, y1: 1.0 }, count: 4, along: "y", note: "2画目・右への大きな掃引と底の返し" },
          { region: { x0: 0.58, y0: 0.1, x1: 0.88, y1: 0.34 }, count: 1, note: "3画目・右上の点" },
        ],
      },
    ],
  },
  {
    id: "proposal-お-ortho",
    glyph: "お",
    title: "消費される格子としての「お」",
    abstraction:
      "「お」の三画の流れを、直交する二つの線族の干渉に抽象する。かなの滑らかな運動が、格子を横切る旅人線のシアー運動として再解釈される。",
    parts: [
      {
        label: "おの三画",
        shape: "conjugate-pair",
        asset: "orthographic-grid",
        assetPage: "production/web/orthographic-grid/index.html",
        regions: [{ x0: 0.0, y0: 0.05, x1: 1.0, y1: 0.98 }],
        strokes: [
          { region: { x0: 0.0, y0: 0.18, x1: 0.52, y1: 0.34 }, count: 3, along: "x", note: "1画目の横画" },
          { region: { x0: 0.16, y0: 0.0, x1: 0.4, y1: 0.62 }, count: 4, along: "y", note: "2画目・縦画と左への回り込み" },
          { region: { x0: 0.3, y0: 0.3, x1: 1.0, y1: 1.0 }, count: 4, along: "y", note: "2画目・右への大きな掃引と底の返し" },
          { region: { x0: 0.58, y0: 0.1, x1: 0.88, y1: 0.34 }, count: 1, note: "3画目・右上の点" },
        ],
      },
    ],
  },
  {
    id: "proposal-お-rooted",
    glyph: "お",
    title: "根から伸びるかなとしての「お」",
    abstraction:
      "「お」の丸みを帯びた三画の運筆を、根元から伸びて分岐する樹形に抽象する。運筆の連続したカーブが枝の成長曲線になり、太さの強弱が配分を担う。",
    parts: [
      {
        label: "おの三画の運筆",
        shape: "rooted-branch",
        asset: "rooted-hierarchy",
        assetPage: "production/web/rooted-hierarchy/index.html",
        regions: [{ x0: 0.0, y0: 0.05, x1: 1.0, y1: 0.98 }],
        strokes: [
          { region: { x0: 0.0, y0: 0.18, x1: 0.52, y1: 0.34 }, count: 3, along: "x", note: "1画目の横画" },
          { region: { x0: 0.16, y0: 0.0, x1: 0.4, y1: 0.62 }, count: 4, along: "y", note: "2画目・縦画と左への回り込み" },
          { region: { x0: 0.3, y0: 0.3, x1: 1.0, y1: 1.0 }, count: 4, along: "y", note: "2画目・右への大きな掃引と底の返し" },
          { region: { x0: 0.58, y0: 0.1, x1: 0.88, y1: 0.34 }, count: 1, note: "3画目・右上の点" },
        ],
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
        assetPage: "production/web/asset-previews/flipflop-tower.html",
        regions: [
          { x0: 0.14, y0: 0.10, x1: 0.95, y1: 0.26 },
          { x0: 0.0, y0: 0.46, x1: 0.38, y1: 0.88 },
        ],
        strokes: [
          {
            region: { x0: 0.15, y0: 0.12, x1: 0.92, y1: 0.24 },
            count: 1,
            along: "x",
            note: "疒の横画（やまいだれ上部の横）",
          },
          {
            region: { x0: 0.02, y0: 0.48, x1: 0.36, y1: 0.85 },
            count: 3,
            along: "y",
            note: "疒の点3つ（上1点・下の二点）",
          },
        ],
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
        assetPage: "production/web/heap-fragment/index.html",
        regions: [{ x0: 0.05, y0: 0.15, x1: 0.98, y1: 0.98 }],
        strokes: [
          {
            region: { x0: 0.05, y0: 0.15, x1: 0.98, y1: 0.98 },
            count: 5,
            note: "皮5画（下部の音符・撇横竖と折れ）",
          },
        ],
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
        assetPage: "production/web/question-refine/index.html",
        regions: [
          { x0: 0.02, y0: 0.02, x1: 0.60, y1: 0.90 },
          { x0: 0.05, y0: 0.15, x1: 0.98, y1: 0.98 },
        ],
        strokes: [
          {
            region: { x0: 0.02, y0: 0.08, x1: 0.55, y1: 0.90 },
            count: 5,
            note: "疒5画（点・横・左はらい・二点）",
          },
          {
            region: { x0: 0.05, y0: 0.15, x1: 0.98, y1: 0.98 },
            count: 5,
            note: "皮5画（撇・横・竖・折れ・払）",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-れ-rootedbranch",
    glyph: "れ",
    title: "根から伸びる一筆としての「れ」",
    abstraction:
      "「れ」は二画の文字で、左の縦画とそれを横切って流れる曲線からなる。縦画を根元の幹に、流れる曲線を枝に抽象する。筆の運びの連続性がそのまま成長の連続性になり、枝の太さが運筆の強弱を担う。",
    parts: [
      {
        label: "れの筆の流れ",
        shape: "rooted-branch",
        asset: "rooted-hierarchy",
        assetPage: "production/web/rooted-hierarchy/index.html",
        regions: [
          { x0: 0.22, y0: 0.0, x1: 0.36, y1: 0.95 },
          { x0: 0.25, y0: 0.10, x1: 0.82, y1: 0.62 },
          { x0: 0.04, y0: 0.55, x1: 0.80, y1: 1.0 },
        ],
        strokes: [
          {
            region: { x0: 0.22, y0: 0.0, x1: 0.36, y1: 0.95 },
            count: 1,
            along: "y",
            note: "1画目の縦画：左に立つ長い縦",
          },
          {
            region: { x0: 0.25, y0: 0.10, x1: 0.82, y1: 0.62 },
            count: 1,
            along: "x",
            note: "2画目の前半：上で輪を描くように見えるが閉じない屈曲",
          },
          {
            region: { x0: 0.04, y0: 0.55, x1: 0.80, y1: 1.0 },
            count: 1,
            along: "x",
            note: "2画目の後半：縦画の左を下り、下端から右へ払ってはねる",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-れ-conformal",
    glyph: "れ",
    title: "写像で歪む輪郭としての「れ」",
    abstraction:
      "「れ」の輪郭を複素平面上の開いた曲線に抽象し、累乗写像 w=z^n を通す。れの輪状の屈曲は実際には閉じておらず（囲みの穴を持たない）、その開いた輪郭が次数に応じて畳まれ・圧縮され、写像の位相が筆順の往復に対応する。",
    parts: [
      {
        label: "れの輪郭",
        shape: "conformal-loop",
        asset: "complex-map",
        assetPage: "production/web/complex-map/index.html",
        regions: [
          { x0: 0.22, y0: 0.0, x1: 0.36, y1: 0.95 },
          { x0: 0.25, y0: 0.10, x1: 0.82, y1: 0.62 },
          { x0: 0.04, y0: 0.55, x1: 0.80, y1: 1.0 },
        ],
        strokes: [
          {
            region: { x0: 0.22, y0: 0.0, x1: 0.36, y1: 0.95 },
            count: 1,
            along: "y",
            note: "1画目の縦画：左に立つ長い縦",
          },
          {
            region: { x0: 0.25, y0: 0.10, x1: 0.82, y1: 0.62 },
            count: 1,
            along: "x",
            note: "2画目の前半：上で輪を描くように見えるが閉じない屈曲",
          },
          {
            region: { x0: 0.04, y0: 0.55, x1: 0.80, y1: 1.0 },
            count: 1,
            along: "x",
            note: "2画目の後半：縦画の左を下り、下端から右へ払ってはねる",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-れ-refine",
    glyph: "れ",
    title: "問いを深める螺旋としての「れ」",
    abstraction:
      "「れ」の丸みを帯びた反復する運動を、深さへ降りる螺旋の問いに抽象する。外側の荒い走り書きが内側へ収束するほど形が正確になり、運動の反復が精緻化の階梯になる。",
    parts: [
      {
        label: "れの反復する曲線",
        shape: "refine-spiral",
        asset: "question-refine",
        assetPage: "production/web/question-refine/index.html",
        regions: [
          { x0: 0.22, y0: 0.0, x1: 0.36, y1: 0.95 },
          { x0: 0.25, y0: 0.10, x1: 0.82, y1: 0.62 },
          { x0: 0.04, y0: 0.55, x1: 0.80, y1: 1.0 },
        ],
        strokes: [
          {
            region: { x0: 0.22, y0: 0.0, x1: 0.36, y1: 0.95 },
            count: 1,
            along: "y",
            note: "1画目の縦画：左に立つ長い縦",
          },
          {
            region: { x0: 0.25, y0: 0.10, x1: 0.82, y1: 0.62 },
            count: 1,
            along: "x",
            note: "2画目の前半：上で輪を描くように見えるが閉じない屈曲",
          },
          {
            region: { x0: 0.04, y0: 0.55, x1: 0.80, y1: 1.0 },
            count: 1,
            along: "x",
            note: "2画目の後半：縦画の左を下り、下端から右へ払ってはねる",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-期-stagecounter",
    glyph: "期",
    title: "積層カウンタとしての「期」",
    abstraction:
      "「期」全体の横画の連なりと縦構造を、周期の異なる4段のカウンタに抽象する。其の横画群が下位段に、月の外枠が上位の出力段に対応する。",
    parts: [
      {
        label: "字形全体",
        shape: "stacked-stages",
        asset: "counter-stages",
        assetPage: "production/web/counter-stages/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
        strokes: [
          {
            region: { x0: 0.19, y0: 0.26, x1: 0.53, y1: 0.64 },
            count: 6,
            along: "y",
            note: "其の横画の連なり",
          },
          {
            region: { x0: 0.24, y0: 0.19, x1: 0.48, y1: 0.63 },
            count: 2,
            along: "y",
            note: "其の縦画二本",
          },
          {
            region: { x0: 0.19, y0: 0.63, x1: 0.53, y1: 0.78 },
            count: 2,
            along: "x",
            note: "其の下の撇と点",
          },
          {
            region: { x0: 0.55, y0: 0.20, x1: 0.90, y1: 0.58 },
            count: 3,
            along: "y",
            note: "月の横画三本",
          },
          {
            region: { x0: 0.55, y0: 0.20, x1: 0.96, y1: 0.78 },
            count: 2,
            along: "y",
            note: "月の竪・底と右の払い",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-期-locusfield",
    glyph: "期",
    title: "筆の軌跡群としての「期」",
    abstraction:
      "「期」の全画の流れをナイキスト線図の軌跡群に抽象する。其の屈曲と月の囲いが実軸との交差として現れる。",
    parts: [
      {
        label: "字形全体",
        shape: "nyquist-locus",
        asset: "nyquist-locus",
        assetPage: "production/web/nyquist-locus/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
        strokes: [
          {
            region: { x0: 0.19, y0: 0.26, x1: 0.53, y1: 0.64 },
            count: 6,
            along: "y",
            note: "其の横画の連なり",
          },
          {
            region: { x0: 0.24, y0: 0.19, x1: 0.48, y1: 0.63 },
            count: 2,
            along: "y",
            note: "其の縦画二本",
          },
          {
            region: { x0: 0.19, y0: 0.63, x1: 0.53, y1: 0.78 },
            count: 2,
            along: "x",
            note: "其の下の撇と点",
          },
          {
            region: { x0: 0.55, y0: 0.20, x1: 0.90, y1: 0.58 },
            count: 3,
            along: "y",
            note: "月の横画三本",
          },
          {
            region: { x0: 0.55, y0: 0.20, x1: 0.96, y1: 0.78 },
            count: 2,
            along: "y",
            note: "月の竪・底と右の払い",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-期-memmesh",
    glyph: "期",
    title: "領域確保としての「期」",
    abstraction:
      "「期」の画の分布を、再帰分割された領域格子の確保・解放に抽象する。其と月の二要素が異なる充填周期を持つ領域になる。",
    parts: [
      {
        label: "字形全体",
        shape: "allocated-slots",
        asset: "allocation-mesh",
        assetPage: "production/web/allocation-mesh/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
        strokes: [
          {
            region: { x0: 0.19, y0: 0.19, x1: 0.53, y1: 0.79 },
            count: 8,
            along: "y",
            note: "其の画全体（8画）",
          },
          {
            region: { x0: 0.54, y0: 0.20, x1: 0.96, y1: 0.79 },
            count: 4,
            along: "y",
            note: "月の画全体（4画）",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-試-typefield",
    glyph: "試",
    title: "字形単位の集合としての「試」",
    abstraction:
      "「試」全体をベースライン上の等間隔の字形単位に抽象する。言偏の点と式の画が単位の連なりになり、スキャンが通ると一つだけが規格を破って膨張する。",
    parts: [
      {
        label: "字形全体",
        shape: "type-units",
        asset: "experimental-type-field",
        assetPage: "production/web/experimental-type-field/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
        strokes: [
          {
            region: { x0: 0.20, y0: 0.20, x1: 0.45, y1: 0.36 },
            count: 2,
            along: "y",
            note: "言の上点と横画",
          },
          {
            region: { x0: 0.20, y0: 0.38, x1: 0.45, y1: 0.63 },
            count: 3,
            along: "y",
            note: "言の中の横画の連なり",
          },
          {
            region: { x0: 0.20, y0: 0.60, x1: 0.45, y1: 0.79 },
            count: 1,
            along: "x",
            note: "言の下の口",
          },
          {
            region: { x0: 0.53, y0: 0.18, x1: 0.82, y1: 0.36 },
            count: 2,
            along: "y",
            note: "式の上の横画と弋の縦画",
          },
          {
            region: { x0: 0.43, y0: 0.40, x1: 0.66, y1: 0.66 },
            count: 3,
            along: "y",
            note: "式の工の画（横・縦・はね横）",
          },
          {
            region: { x0: 0.60, y0: 0.60, x1: 0.90, y1: 0.79 },
            count: 2,
            along: "x",
            note: "式のそりはねと右上の点",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-試-valuesplit",
    glyph: "試",
    title: "二要素の値対比としての「試」",
    abstraction:
      "「試」を言偏と式の二領域に分け、二値を取るセル集合に抽象する。掃引が通るたびに二領域の値が反転し、偏旁の対比が状態遷移になる。",
    parts: [
      {
        label: "字形全体",
        shape: "two-value-field",
        asset: "two-value-transition",
        assetPage: "production/web/two-value-transition/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
        strokes: [
          {
            region: { x0: 0.20, y0: 0.20, x1: 0.45, y1: 0.36 },
            count: 2,
            along: "y",
            note: "言の上点と横画",
          },
          {
            region: { x0: 0.20, y0: 0.38, x1: 0.45, y1: 0.63 },
            count: 3,
            along: "y",
            note: "言の中の横画の連なり",
          },
          {
            region: { x0: 0.20, y0: 0.60, x1: 0.45, y1: 0.79 },
            count: 1,
            along: "x",
            note: "言の下の口",
          },
          {
            region: { x0: 0.53, y0: 0.18, x1: 0.82, y1: 0.36 },
            count: 2,
            along: "y",
            note: "式の上の横画と弋の縦画",
          },
          {
            region: { x0: 0.43, y0: 0.40, x1: 0.66, y1: 0.66 },
            count: 3,
            along: "y",
            note: "式の工の画（横・縦・はね横）",
          },
          {
            region: { x0: 0.60, y0: 0.60, x1: 0.90, y1: 0.79 },
            count: 2,
            along: "x",
            note: "式のそりはねと右上の点",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-試-rootglyph",
    glyph: "試",
    title: "筆順の樹形としての「試」",
    abstraction:
      "「試」の書き順の流れを、根から分岐して伸びる樹形に抽象する。言偏の点と横画・口の連なりが短い枝に、式の横画が主幹に対応する。",
    parts: [
      {
        label: "字形全体",
        shape: "rooted-branch",
        asset: "rooted-hierarchy",
        assetPage: "production/web/rooted-hierarchy/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
        strokes: [
          {
            region: { x0: 0.20, y0: 0.20, x1: 0.45, y1: 0.36 },
            count: 2,
            along: "y",
            note: "言の上点と横画",
          },
          {
            region: { x0: 0.20, y0: 0.38, x1: 0.45, y1: 0.63 },
            count: 3,
            along: "y",
            note: "言の中の横画の連なり",
          },
          {
            region: { x0: 0.20, y0: 0.60, x1: 0.45, y1: 0.79 },
            count: 1,
            along: "x",
            note: "言の下の口",
          },
          {
            region: { x0: 0.53, y0: 0.18, x1: 0.82, y1: 0.36 },
            count: 2,
            along: "y",
            note: "式の上の横画と弋の縦画",
          },
          {
            region: { x0: 0.43, y0: 0.40, x1: 0.66, y1: 0.66 },
            count: 3,
            along: "y",
            note: "式の工の画（横・縦・はね横）",
          },
          {
            region: { x0: 0.60, y0: 0.60, x1: 0.90, y1: 0.79 },
            count: 2,
            along: "x",
            note: "式のそりはねと右上の点",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-験-orthoverify",
    glyph: "験",
    title: "方眼トラベラーとしての「験」",
    abstraction:
      "「験」全体を走査するトラベラーの方眼として抽象する。僉の複雑な画構成が交差する経路群に、馬の四画が大きなトラベラー帯に対応する。",
    parts: [
      {
        label: "字形全体",
        shape: "grid-lines",
        asset: "orthographic-grid",
        assetPage: "production/web/orthographic-grid/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
        strokes: [
          {
            region: { x0: 0.02, y0: 0.02, x1: 0.42, y1: 0.98 },
            count: 10,
            note: "馬偏10画（上部6画＋下部四点）",
          },
          {
            region: { x0: 0.40, y0: 0.02, x1: 0.98, y1: 0.98 },
            count: 8,
            note: "僉8画（交差する経路群）",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-験-slabverify",
    glyph: "験",
    title: "積層面としての「験」",
    abstraction:
      "「験」の画の水平構造を、等角投影で積層する水平面の集合に抽象する。僉の横画群が薄い面に、馬の縦長構造が厚い面に対応し、面の厚みが固有モードで減衰振動する。",
    parts: [
      {
        label: "字形全体",
        shape: "horizontal-plane-stack",
        asset: "layer-plane-stack",
        assetPage: "production/web/layer-plane-stack/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
        strokes: [
          {
            region: { x0: 0.44, y0: 0.20, x1: 0.97, y1: 0.75 },
            count: 4,
            along: "x",
            note: "僉の横画群（薄い面）",
          },
          {
            region: { x0: 0.02, y0: 0.02, x1: 0.42, y1: 0.98 },
            count: 10,
            along: "y",
            note: "馬偏の縦長構造（厚い面・下部四点含む）",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-験-flipverify",
    glyph: "験",
    title: "段積み機構としての「験」",
    abstraction:
      "「験」全体を4段の非同期カウンタに抽象する。僉の画の層が下位段に、馬の四画が上位段の出力に対応し、段ごとに独立した周期で反転する。",
    parts: [
      {
        label: "字形全体",
        shape: "stacked-stages",
        asset: "counter-stages",
        assetPage: "production/web/counter-stages/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
        strokes: [
          {
            region: { x0: 0.40, y0: 0.02, x1: 0.98, y1: 0.98 },
            count: 8,
            note: "僉8画（下位段に対応させる画の層）",
          },
          {
            region: { x0: 0.03, y0: 0.60, x1: 0.40, y1: 0.98 },
            count: 4,
            along: "x",
            note: "馬下部の四点（上位段の出力に対応させる4画）",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-疲-decayload",
    glyph: "疲",
    title: "疲労の減衰としての「疲」",
    abstraction:
      "「疲」全体の画密度を2次系の過渡応答に抽象する。疒の垂れが立ち上がりに、皮の複雑な画がオーバーシュートと減衰尾に対応する。",
    parts: [
      {
        label: "字形全体",
        shape: "decay-bars",
        asset: "decay-bar-stack",
        assetPage: "production/web/decay-bar-stack/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
        strokes: [
          {
            region: { x0: 0.02, y0: 0.15, x1: 0.40, y1: 0.90 },
            count: 3,
            along: "y",
            note: "疒の左はらいと点（立ち上がりの垂れ）",
          },
          {
            region: { x0: 0.05, y0: 0.15, x1: 0.98, y1: 0.98 },
            count: 5,
            note: "皮5画（オーバーシュートと減衰尾の複雑な画）",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-疲-heapload",
    glyph: "疲",
    title: "断片化した割当としての「疲」",
    abstraction:
      "「疲」の画をメモリアロケータのスロット列に抽象する。疒の点々が小さなスロットに、皮の密な画が大きなスロットに対応し、上から順に確保・解放されて穴が残る。",
    parts: [
      {
        label: "字形全体",
        shape: "allocated-slots",
        asset: "allocator-slots",
        assetPage: "production/web/allocator-slots/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
        strokes: [
          {
            region: { x0: 0.02, y0: 0.45, x1: 0.40, y1: 0.90 },
            count: 3,
            along: "y",
            note: "疒の点3つ（小さなスロット）",
          },
          {
            region: { x0: 0.05, y0: 0.15, x1: 0.98, y1: 0.98 },
            count: 5,
            note: "皮5画（大きなスロットの密な画）",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-疲-refineload",
    glyph: "疲",
    title: "覚醒と疲労の対比としての「疲」",
    abstraction:
      "「疲」を覚醒側と疲労側の二領域に分け、二値を取るセル集合に抽象する。疒の重なりが疲労側に、皮の引き締まった画が覚醒側に対応し、掃引が通るたびに値が反転する。",
    parts: [
      {
        label: "字形全体",
        shape: "two-value-field",
        asset: "two-value-transition",
        assetPage: "production/web/two-value-transition/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
        strokes: [
          {
            region: { x0: 0.02, y0: 0.08, x1: 0.55, y1: 0.90 },
            count: 5,
            note: "疒5画（疲労側の領域）",
          },
          {
            region: { x0: 0.05, y0: 0.15, x1: 0.98, y1: 0.98 },
            count: 5,
            note: "皮5画（覚醒側の引き締まった画）",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-様-taxwhole",
    glyph: "様",
    title: "根からの分類としての「様」",
    abstraction:
      "「様」全体を根から分岐する樹形に抽象する。木偏の縦画が根元の幹に、羊と氺の画が枝分かれする分類経路に対応し、成長・保持・溶解の周期で記録される。",
    parts: [
      {
        label: "字形全体",
        shape: "rooted-branch",
        asset: "rooted-hierarchy",
        assetPage: "production/web/rooted-hierarchy/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
        strokes: [
          { region: { x0: 0.03, y0: 0.2, x1: 0.36, y1: 0.33 }, count: 2, along: "x", note: "木偏1画目・横画" },
          { region: { x0: 0.07, y0: 0.0, x1: 0.18, y1: 0.97 }, count: 5, along: "y", note: "木偏2画目・縦画" },
          { region: { x0: 0.14, y0: 0.35, x1: 0.42, y1: 0.88 }, count: 2, along: "y", note: "木偏3画目・撇" },
          { region: { x0: 0.36, y0: 0.62, x1: 0.56, y1: 1.0 }, count: 2, along: "y", note: "木偏4画目・捺" },
          { region: { x0: 0.56, y0: 0.0, x1: 0.98, y1: 0.17 }, count: 2, along: "x", note: "羊1・2画目・上の点と左払い" },
          { region: { x0: 0.52, y0: 0.15, x1: 1.0, y1: 0.56 }, count: 3, along: "y", note: "羊3〜5画目・三段の横画" },
          { region: { x0: 0.68, y0: 0.28, x1: 0.8, y1: 0.62 }, count: 3, along: "y", note: "羊6画目・中央の縦画" },
          { region: { x0: 0.55, y0: 0.55, x1: 1.0, y1: 1.0 }, count: 4, along: "y", note: "氺の四画（点・はね上げ・左右のはらい）" },
        ],
      },
    ],
  },
  {
    id: "proposal-様-shaftwhole",
    glyph: "様",
    title: "光の筋としての「様」",
    abstraction:
      "「様」の画の流れを光の筋の場に抽象する。木偏の縦画が主な光源に、羊と氺の反復する画が平行に走る副次的な筋に対応する。",
    parts: [
      {
        label: "字形全体",
        shape: "horizontal-plane-stack",
        asset: "light-shaft-field",
        assetPage: "production/web/light-shaft-field/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
        strokes: [
          { region: { x0: 0.03, y0: 0.2, x1: 0.36, y1: 0.33 }, count: 2, along: "x", note: "木偏1画目・横画" },
          { region: { x0: 0.07, y0: 0.0, x1: 0.18, y1: 0.97 }, count: 5, along: "y", note: "木偏2画目・縦画" },
          { region: { x0: 0.14, y0: 0.35, x1: 0.42, y1: 0.88 }, count: 2, along: "y", note: "木偏3画目・撇" },
          { region: { x0: 0.36, y0: 0.62, x1: 0.56, y1: 1.0 }, count: 2, along: "y", note: "木偏4画目・捺" },
          { region: { x0: 0.56, y0: 0.0, x1: 0.98, y1: 0.17 }, count: 2, along: "x", note: "羊1・2画目・上の点と左払い" },
          { region: { x0: 0.52, y0: 0.15, x1: 1.0, y1: 0.56 }, count: 3, along: "y", note: "羊3〜5画目・三段の横画" },
          { region: { x0: 0.68, y0: 0.28, x1: 0.8, y1: 0.62 }, count: 3, along: "y", note: "羊6画目・中央の縦画" },
          { region: { x0: 0.55, y0: 0.55, x1: 1.0, y1: 1.0 }, count: 4, along: "y", note: "氺の四画（点・はね上げ・左右のはらい）" },
        ],
      },
    ],
  },
  {
    id: "proposal-様-wavewhole",
    glyph: "様",
    title: "波導の束としての「様」",
    abstraction:
      "「様」全体を分岐する波導の束に抽象する。木偏の根元が分岐点に、羊と氺の画が枝分かれする導波路に対応し、節と腹で定在波を保つ。",
    parts: [
      {
        label: "字形全体",
        shape: "rooted-branch",
        asset: "waveguide-bundle",
        assetPage: "production/web/waveguide-bundle/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
        strokes: [
          { region: { x0: 0.03, y0: 0.2, x1: 0.36, y1: 0.33 }, count: 2, along: "x", note: "木偏1画目・横画" },
          { region: { x0: 0.07, y0: 0.0, x1: 0.18, y1: 0.97 }, count: 5, along: "y", note: "木偏2画目・縦画" },
          { region: { x0: 0.14, y0: 0.35, x1: 0.42, y1: 0.88 }, count: 2, along: "y", note: "木偏3画目・撇" },
          { region: { x0: 0.36, y0: 0.62, x1: 0.56, y1: 1.0 }, count: 2, along: "y", note: "木偏4画目・捺" },
          { region: { x0: 0.56, y0: 0.0, x1: 0.98, y1: 0.17 }, count: 2, along: "x", note: "羊1・2画目・上の点と左払い" },
          { region: { x0: 0.52, y0: 0.15, x1: 1.0, y1: 0.56 }, count: 3, along: "y", note: "羊3〜5画目・三段の横画" },
          { region: { x0: 0.68, y0: 0.28, x1: 0.8, y1: 0.62 }, count: 3, along: "y", note: "羊6画目・中央の縦画" },
          { region: { x0: 0.55, y0: 0.55, x1: 1.0, y1: 1.0 }, count: 4, along: "y", note: "氺の四画（点・はね上げ・左右のはらい）" },
        ],
      },
    ],
  },
  {
    id: "proposal-末-locusend",
    glyph: "末",
    title: "筆の軌跡群としての「末」",
    abstraction:
      "「末」全体の画の流れをナイキスト線図の軌跡群に抽象する。上部の横画群が密な交差として、下部の木の形が実軸を大きく横切る軌跡として現れる。",
    parts: [
      {
        label: "字形全体",
        shape: "nyquist-locus",
        asset: "nyquist-locus",
        assetPage: "production/web/nyquist-locus/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
        strokes: [
          {
            region: { x0: 0.19, y0: 0.29, x1: 0.87, y1: 0.37 },
            count: 1,
            along: "x",
            note: "末の上の横画",
          },
          {
            region: { x0: 0.23, y0: 0.43, x1: 0.74, y1: 0.51 },
            count: 1,
            along: "x",
            note: "木の横画",
          },
          {
            region: { x0: 0.42, y0: 0.17, x1: 0.51, y1: 0.80 },
            count: 1,
            along: "y",
            note: "木の縦画",
          },
          {
            region: { x0: 0.15, y0: 0.50, x1: 0.50, y1: 0.76 },
            count: 1,
            along: "y",
            note: "木の左はらい（撇）",
          },
          {
            region: { x0: 0.45, y0: 0.50, x1: 0.86, y1: 0.76 },
            count: 1,
            along: "y",
            note: "木の右はらい（捺）",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-末-guidesend",
    glyph: "末",
    title: "波導の束としての「末」",
    abstraction:
      "「末」全体を分岐する波導の束に抽象する。上部の画が細い導波路に、下部の大きな画が太い導波路に対応し、節と腹で定在波を保つ。",
    parts: [
      {
        label: "字形全体",
        shape: "rooted-branch",
        asset: "waveguide-bundle",
        assetPage: "production/web/waveguide-bundle/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
        strokes: [
          {
            region: { x0: 0.19, y0: 0.29, x1: 0.87, y1: 0.37 },
            count: 1,
            along: "x",
            note: "末の上の横画",
          },
          {
            region: { x0: 0.23, y0: 0.43, x1: 0.74, y1: 0.51 },
            count: 1,
            along: "x",
            note: "木の横画",
          },
          {
            region: { x0: 0.42, y0: 0.17, x1: 0.51, y1: 0.80 },
            count: 1,
            along: "y",
            note: "木の縦画",
          },
          {
            region: { x0: 0.15, y0: 0.50, x1: 0.50, y1: 0.76 },
            count: 1,
            along: "y",
            note: "木の左はらい（撇）",
          },
          {
            region: { x0: 0.45, y0: 0.50, x1: 0.86, y1: 0.76 },
            count: 1,
            along: "y",
            note: "木の右はらい（捺）",
          },
        ],
      },
    ],
  },
  {
    id: "proposal-お-shaftloop",
    glyph: "お",
    title: "光の筋としての「お」",
    abstraction:
      "「お」の三画の輪郭を光の筋の場に抽象する。輪の内側へ入る光と外側へ抜ける光が、閉曲線の内外という二つの領域を作る。",
    parts: [
      {
        label: "字形全体",
        shape: "horizontal-plane-stack",
        asset: "light-shaft-field",
        assetPage: "production/web/light-shaft-field/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
        strokes: [
          { region: { x0: 0.0, y0: 0.18, x1: 0.52, y1: 0.34 }, count: 3, along: "x", note: "1画目の横画" },
          { region: { x0: 0.16, y0: 0.0, x1: 0.4, y1: 0.62 }, count: 4, along: "y", note: "2画目・縦画と左への回り込み" },
          { region: { x0: 0.3, y0: 0.3, x1: 1.0, y1: 1.0 }, count: 4, along: "y", note: "2画目・右への大きな掃引と底の返し" },
          { region: { x0: 0.58, y0: 0.1, x1: 0.88, y1: 0.34 }, count: 1, note: "3画目・右上の点" },
        ],
      },
    ],
  },
  {
    id: "proposal-し-stagetwin",
    glyph: "し",
    title: "二段カウンタとしての「し」",
    abstraction:
      "「し」は一筆の文字だが、縦に下る区間とはねる区間が離れて見える。その二つの区間を周期の異なる二段のカウンタに抽象する。縦に下る区間が下位段に、下端の払い・はねが上位段に対応し、段ごとに独立した周期で反転する。",
    parts: [
      {
        label: "字形全体",
        shape: "stacked-stages",
        asset: "counter-stages",
        assetPage: "production/web/counter-stages/index.html",
        regions: [
          { x0: 0.0, y0: 0.0, x1: 0.14, y1: 0.93 },
          { x0: 0.05, y0: 0.64, x1: 1.0, y1: 1.0 },
        ],
        strokes: [
          {
            region: { x0: 0.0, y0: 0.0, x1: 0.14, y1: 0.93 },
            count: 1,
            along: "y",
            note: "一筆の前半：上から下へ下る縦の主画（下位段に対応）",
          },
          {
            region: { x0: 0.05, y0: 0.64, x1: 1.0, y1: 1.0 },
            count: 1,
            along: "x",
            note: "一筆の後半：下端を右へ掃き、右上へはねて終わる区間（上位段に対応）",
          },
        ],
      },
    ],
  }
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

  var PARTS = ${JSON.stringify(p.parts.map((part) => ({ label: part.label, shape: part.shape, regions: part.regions, strokes: part.strokes ?? [] })))};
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
  var REC = { x: COL2, y: ROW2, w: 580, h: 250 };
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

  var matFrame = embedFrame(SOURCES[0], MAT, MAT.w / MAT_W);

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
  var REC_SCALE = 210 / 520;
  var REC_GLYPH_X = REC.x + REC.w / 2 - 260 * REC_SCALE;
  var REC_GLYPH_Y = REC.y + REC.h / 2 - 260 * REC_SCALE;

  function strokeBoxes(part) {
    var out = [];
    for (var s = 0; s < part.strokes.length; s++) {
      var st = part.strokes[s];
      out.push({
        x: REC_GLYPH_X + (inkBox.x + st.region.x0 * inkBox.w) * REC_SCALE,
        y: REC_GLYPH_Y + (inkBox.y + st.region.y0 * inkBox.h) * REC_SCALE,
        w: (st.region.x1 - st.region.x0) * inkBox.w * REC_SCALE,
        h: (st.region.y1 - st.region.y0) * inkBox.h * REC_SCALE,
        count: st.count,
        along: st.along,
        note: st.note
      });
    }
    return out;
  }

  var framesReady = false;
  var loaded = 0;
  function onFrame() {
    loaded += 1;
    if (loaded >= partFrames.length) {
      framesReady = true;
      // Headless capture issues very few BeginFrames, so the rAF loop may
      // never run again after the last iframe loads. Paint one full frame
      // here so the reconstruction panel is never captured empty.
      draw(performance.now() - t0);
    }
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
    for (var p = 0; p < partFrames.length; p++) {
      var mat = partFrames[p].contentWindow && partFrames[p].contentWindow.MATERIAL;
      if (!mat || typeof mat.reconstruct !== "function") continue;
      var boxes = strokeBoxes(PARTS[p]);
      if (!boxes.length) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(REC.x + 1, REC.y + 1, REC.w - 2, REC.h - 2);
      ctx.clip();
      try {
        mat.reconstruct(ctx, boxes, phase);
        drew = true;
      } catch (e) { }
      ctx.restore();
    }
    reconstructed = drew;

    if (!drew) {
      ctx.fillStyle = "rgba(" + SOFT + ",1)";
      ctx.font = "16px 'Yu Gothic', 'Hiragino Sans', 'Noto Sans JP', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("再構成なし（素材に reconstruct がない）", REC.x + REC.w / 2, REC.y + REC.h / 2);
    }
    ctx.restore();
  }

  function draw(t) {
    ctx.fillStyle = "#f7f4ee";
    ctx.fillRect(0, 0, W, H);

    // ---- A. the original character: outline only, region filled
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

    var mask = document.createElement("canvas");
    mask.width = 520; mask.height = 520;
    var m2 = mask.getContext("2d");
    m2.drawImage(glyphCv, 0, 0);
    var regionCv = document.createElement("canvas");
    regionCv.width = 520; regionCv.height = 520;
    var rc = regionCv.getContext("2d");
    rc.fillStyle = "#000";
    for (var q = 0; q < PARTS.length; q++) {
      for (var q2 = 0; q2 < PARTS[q].regions.length; q2++) {
        regionPath(rc, PARTS[q].regions[q2]);
        rc.fill();
      }
    }
    m2.globalCompositeOperation = "source-in";
    m2.drawImage(regionCv, 0, 0);
    m2.fillStyle = "rgba(" + ACC + ",0.92)";
    m2.fillRect(0, 0, 520, 520);
    m2.globalCompositeOperation = "source-over";
    ctx.drawImage(mask, 0, 0);
    ctx.restore();

    // ---- B. the abstract shape
    for (var i = 0; i < PARTS.length; i++) {
      drawShape(ctx, PARTS[i].shape, SHAPE_CX, SHAPE_CY, "rgba(" + INK + ",0.66)");
    }

    // ---- D. the reconstruction
    drawReconstruction(((t % 2000) + 2000) % 2000 / 2000);

    // ---- panel headings
    ctx.fillStyle = "rgba(" + SOFT + ",1)";
    ctx.font = "15px 'Yu Gothic', 'Hiragino Sans', 'Noto Sans JP', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("1 元字形（抽象部位を強調）", GLYPH_CX, CELL.y - 14);
    ctx.fillText("2 形の抽象化", SHAPE_CX, CELL.y - 14);
    ctx.fillText("3 素材単体の運動", MAT.x + MAT.w / 2, MAT.y - 14);
    ctx.fillText("4 再構成（実素材を字形へ局所配置）", REC.x + REC.w / 2, REC.y - 14);

    // ---- the part label under the material
    ctx.fillStyle = "rgba(" + INK + ",0.86)";
    ctx.font = "600 18px 'Yu Gothic', 'Hiragino Sans', 'Noto Sans JP', sans-serif";
    ctx.fillText(PARTS[0].label, MAT.x + MAT.w / 2, MAT.y + MAT.h + 26);

    // ---- the title and the abstraction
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
  const dir = join(root, "production", "web", "proposals", glyph);
  mkdirSync(dir, { recursive: true });
  const out = join(dir, `${uscore(slug)}.html`);
  writeFileSync(out, PAGE(proposal), "utf8");
  console.log(`wrote production/web/proposals/${glyph}/${uscore(slug)}.html`);
}
