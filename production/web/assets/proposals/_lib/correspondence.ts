#!/usr/bin/env bun
// Builds the correspondence diagrams for the glyph proposals.
//
// Each proposal gets a page under production/web/assets/proposals/<id>/ that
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
// Usage: bun run production/web/assets/proposals/_lib/correspondence.ts

import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

/** A region of the character, in fractions of the glyph's ink box. */
type Region = { x0: number; y0: number; x1: number; y1: number; tone?: number };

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
    /** which primitive of the material is laid on this stroke */
    kind?: string;
    /** which of the material's own colours the element is drawn in */
    tone?: number;
    /** dy/dx of a diagonal stroke, in box coordinates */
    slope?: number;
  }[];
}

interface Proposal {
  id: string;
  glyph: string;
  title: string;
  abstraction: string;
  parts: Part[];
}

/**
 * The strokes of 「試」, read off the real font.
 *
 * 「試」 is 言 beside 式.
 *   言 = a short top bar, a long bar, two shorter bars, and a small 口 whose
 *        two verticals run on past its bottom bar.
 *   式 = a long top bar, a long stroke that falls and hooks to the right, a
 *        small diagonal tick, and 工 (a bar, a vertical, and a bar that rises).
 *
 * Coordinates are fractions of the glyph's ink box.
 */
const TRIAL_STROKES: {
  kind: "h" | "v" | "curve" | "tick" | "diag";
  tone: number;
  slope?: number;
  region: Region;
}[] = [
  { kind: "h", tone: 0, region: { x0: 0.085, y0: 0.072, x1: 0.365, y1: 0.118 } },
  { kind: "h", tone: 0, region: { x0: 0.055, y0: 0.222, x1: 0.385, y1: 0.272 } },
  { kind: "h", tone: 0, region: { x0: 0.093, y0: 0.373, x1: 0.340, y1: 0.418 } },
  { kind: "h", tone: 0, region: { x0: 0.098, y0: 0.513, x1: 0.345, y1: 0.558 } },
  { kind: "h", tone: 0, region: { x0: 0.085, y0: 0.663, x1: 0.365, y1: 0.712 } },
  { kind: "v", tone: 1, region: { x0: 0.085, y0: 0.663, x1: 0.125, y1: 1.0 } },
  { kind: "v", tone: 1, region: { x0: 0.318, y0: 0.663, x1: 0.365, y1: 1.0 } },
  { kind: "h", tone: 0, region: { x0: 0.085, y0: 0.905, x1: 0.365, y1: 0.950 } },
  { kind: "h", tone: 0, region: { x0: 0.415, y0: 0.242, x1: 1.0, y1: 0.278 } },
  { kind: "curve", tone: 2, region: { x0: 0.735, y0: 0.0, x1: 1.0, y1: 0.955 } },
  { kind: "tick", tone: 2, slope: 1.67, region: { x0: 0.822, y0: 0.04, x1: 0.928, y1: 0.208 } },
  { kind: "h", tone: 0, region: { x0: 0.415, y0: 0.443, x1: 0.710, y1: 0.487 } },
  { kind: "v", tone: 1, region: { x0: 0.548, y0: 0.455, x1: 0.588, y1: 0.79 } },
  { kind: "diag", tone: 0, slope: -0.45, region: { x0: 0.398, y0: 0.712, x1: 0.722, y1: 0.858 } },
];

/** Map each class of stroke onto the material's own element for it. */
function trialStrokes(map: Record<string, { kind: string; tone: number }>) {
  return TRIAL_STROKES.map((s) => ({
    region: { ...s.region, tone: map[s.kind].tone },
    kind: map[s.kind].kind,
    tone: map[s.kind].tone,
    slope: s.slope,
  }));
}

/** The regions panel 1 highlights, one per stroke, coloured by class. */
function trialRegions(map: Record<string, { kind: string; tone: number }>) {
  return TRIAL_STROKES.map((s) => ({ ...s.region, tone: map[s.kind].tone }));
}

const CLOTH_MAP = {
  h: { kind: "pick", tone: 0 },
  v: { kind: "warp", tone: 1 },
  curve: { kind: "slip", tone: 2 },
  tick: { kind: "knot", tone: 2 },
  diag: { kind: "diag", tone: 0 },
};
const STEEL_MAP = {
  h: { kind: "rib", tone: 0 },
  v: { kind: "rib-v", tone: 0 },
  curve: { kind: "crease", tone: 1 },
  tick: { kind: "hole", tone: 2 },
  diag: { kind: "diag", tone: 0 },
};
const SAND_MAP = {
  h: { kind: "crest", tone: 0 },
  v: { kind: "scarp", tone: 1 },
  curve: { kind: "dune", tone: 2 },
  tick: { kind: "mound", tone: 2 },
  diag: { kind: "diag", tone: 0 },
};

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
        assetPage: "production/web/assets/layer-plane-stack/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.52, y1: 0.20 }],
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
        assetPage: "production/web/assets/allocator-slots/index.html",
        regions: [{ x0: 0.70, y0: 0.30, x1: 0.94, y1: 0.60 }],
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
        assetPage: "production/web/assets/inheritance-fork/index.html",
        regions: [{ x0: 0.02, y0: 0.62, x1: 0.54, y1: 0.98 }],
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
        assetPage: "production/web/assets/counter-stages/index.html",
        regions: [
          { x0: 0.04, y0: 0.04, x1: 0.96, y1: 0.42 },
          { x0: 0.40, y0: 0.30, x1: 0.62, y1: 0.96 },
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
        assetPage: "production/web/assets/complex-conjugate-pair/index.html",
        regions: [{ x0: 0.02, y0: 0.46, x1: 0.98, y1: 0.98 }],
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
        assetPage: "production/web/assets/dot-matrix-glyph/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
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
        assetPage: "production/web/assets/taxonomy-levels/index.html",
        regions: [{ x0: 0.55, y0: 0.40, x1: 0.98, y1: 0.95 }],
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
        assetPage: "production/web/assets/experimental-type-field/index.html",
        regions: [{ x0: 0.52, y0: 0.05, x1: 0.98, y1: 0.98 }],
      },
    ],
  },
  {
    id: "proposal-様-twovalues",
    glyph: "様",
    title: "二要素の値遷移としての「様」",
    abstraction:
      "「礻」と「羊」という二つの構成要素を、二値を取るセルの集合に抽象する。掃引波が渡るたびに両者の値が反転し、構成要素の対比が状態遷移になる。",
    parts: [
      {
        label: "礻と羊の二要素",
        shape: "two-value-field",
        asset: "two-value-transition",
        assetPage: "production/web/assets/two-value-transition/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
      },
    ],
  },
  {
    id: "proposal-で-sweepfront",
    glyph: "で",
    title: "掃引する値の前線としての「で」",
    abstraction:
      "「で」の一筆の流れる曲線と濁点を、二値フィールドを横切る掃引前線に抽象する。曲線の進行方向がそのまま値の伝播方向になり、濁点は前線の先に置かれる二つの値として扱う。",
    parts: [
      {
        label: "での一筆の曲線",
        shape: "two-value-field",
        asset: "two-value-transition",
        assetPage: "production/web/assets/two-value-transition/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
      },
    ],
  },
  {
    id: "proposal-で-typeunits",
    glyph: "で",
    title: "組版の単位としての「で」",
    abstraction:
      "「で」の丸みを帯びた一画と濁点を、ベースライン上の抽象化された字形単位に抽象する。単位はステム・ボウル・肩の三要素に還元され、濁点の二画も独立した単位として並び、スキャンが通ると一つだけが膨張する。",
    parts: [
      {
        label: "での一画",
        shape: "type-units",
        asset: "experimental-type-field",
        assetPage: "production/web/assets/experimental-type-field/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
      },
    ],
  },
  {
    id: "proposal-で-rootbranch",
    glyph: "で",
    title: "根から伸びる枝としての「で」",
    abstraction:
      "「で」の払い出しと濁点を、根元から分岐して伸びる樹形に抽象する。払いの流れが主幹に、濁点の二画は根元の短い二股に対応し、枝の太さが配分を担う。",
    parts: [
      {
        label: "での払い出し",
        shape: "rooted-branch",
        asset: "rooted-hierarchy",
        assetPage: "production/web/assets/rooted-hierarchy/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
      },
    ],
  },
  {
    id: "proposal-し-twovalues",
    glyph: "し",
    title: "二画の値対比としての「し」",
    abstraction:
      "「し」の二つの画（縦に流れる主画と短い払い）を、値の異なる二つのセル群に抽象する。掃引が渡るたびに主画と払いの値が入れ替わる。",
    parts: [
      {
        label: "しの二画",
        shape: "two-value-field",
        asset: "two-value-transition",
        assetPage: "production/web/assets/two-value-transition/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
      },
    ],
  },
  {
    id: "proposal-し-typeunits",
    glyph: "し",
    title: "離れた二単位としての「し」",
    abstraction:
      "「し」の離れて置かれた二つの画を、ベースライン上でピッチを保つ二つの字形単位に抽象する。単位は読める文字ではなく輪郭と接続関係だけを残す。",
    parts: [
      {
        label: "しの二画",
        shape: "type-units",
        asset: "experimental-type-field",
        assetPage: "production/web/assets/experimental-type-field/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
      },
    ],
  },
  {
    id: "proposal-し-rootfork",
    glyph: "し",
    title: "分岐する二股としての「し」",
    abstraction:
      "「し」の主画から払いへ分かれる形を、根から二股に分岐する樹形に抽象する。分岐点の節が残り、枝の太さが配分を担う。",
    parts: [
      {
        label: "しの二股の形",
        shape: "rooted-branch",
        asset: "rooted-hierarchy",
        assetPage: "production/web/assets/rooted-hierarchy/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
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
        assetPage: "production/web/assets/taxonomy-levels/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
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
        assetPage: "production/web/assets/experimental-type-field/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
      },
    ],
  },
  {
    id: "proposal-た-twovalues",
    glyph: "た",
    title: "上部と下部の二領域としての「た」",
    abstraction:
      "「た」を上部の横画群と下部の縦画・払いの二領域に分け、二値を取るセルの集合に抽象する。掃引が上下の領域の値を順に反転させる。",
    parts: [
      {
        label: "たの上下二領域",
        shape: "two-value-field",
        asset: "two-value-transition",
        assetPage: "production/web/assets/two-value-transition/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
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
  {
    id: "proposal-れ-rootedbranch",
    glyph: "れ",
    title: "根から伸びる一筆としての「れ」",
    abstraction:
      "「れ」の一筆で流れる曲線を、根元から分岐して伸びる樹形の枝に抽象する。筆の運びの連続性がそのまま成長の連続性になり、枝の太さが運筆の強弱を担う。",
    parts: [
      {
        label: "れの一筆の曲線",
        shape: "rooted-branch",
        asset: "rooted-hierarchy",
        assetPage: "production/web/assets/rooted-hierarchy/index.html",
        regions: [{ x0: 0.15, y0: 0.15, x1: 0.85, y1: 0.85 }],
      },
    ],
  },
  {
    id: "proposal-れ-conformal",
    glyph: "れ",
    title: "写像で歪む輪郭としての「れ」",
    abstraction:
      "「れ」の輪郭を複素平面上の閉じた曲線に抽象し、累乗写像 w=z^n を通す。れのループが次数に応じて畳まれ・圧縮され、写像の位相が筆順の往復に対応する。",
    parts: [
      {
        label: "れの輪郭",
        shape: "conformal-loop",
        asset: "complex-map-web",
        assetPage: "production/web/assets/complex-map-web/index.html",
        regions: [{ x0: 0.15, y0: 0.15, x1: 0.85, y1: 0.85 }],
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
        assetPage: "production/web/assets/question-refine/index.html",
        regions: [{ x0: 0.15, y0: 0.15, x1: 0.85, y1: 0.85 }],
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
        assetPage: "production/web/assets/counter-stages/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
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
        assetPage: "production/web/assets/nyquist-locus/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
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
        assetPage: "production/web/assets/allocation-mesh/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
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
        assetPage: "production/web/assets/orthographic-grid/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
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
        assetPage: "production/web/assets/layer-plane-stack/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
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
        assetPage: "production/web/assets/counter-stages/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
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
        assetPage: "production/web/assets/decay-bar-stack/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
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
        assetPage: "production/web/assets/allocator-slots/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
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
        assetPage: "production/web/assets/two-value-transition/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
      },
    ],
  },
  {
    id: "proposal-様-taxwhole",
    glyph: "様",
    title: "根からの分類としての「様」",
    abstraction:
      "「様」全体を根から分岐する樹形に抽象する。木偏の縦画が根元の幹に、ヨと水の画が枝分かれする分類経路に対応し、成長・保持・溶解の周期で記録される。",
    parts: [
      {
        label: "字形全体",
        shape: "rooted-branch",
        asset: "rooted-hierarchy",
        assetPage: "production/web/assets/rooted-hierarchy/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
      },
    ],
  },
  {
    id: "proposal-様-shaftwhole",
    glyph: "様",
    title: "光の筋としての「様」",
    abstraction:
      "「様」の画の流れを光の筋の場に抽象する。木偏の縦画が主な光源に、ヨと水の反復する画が平行に走る副次的な筋に対応する。",
    parts: [
      {
        label: "字形全体",
        shape: "horizontal-plane-stack",
        asset: "light-shaft-field",
        assetPage: "production/web/assets/light-shaft-field/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
      },
    ],
  },
  {
    id: "proposal-様-wavewhole",
    glyph: "様",
    title: "波導の束としての「様」",
    abstraction:
      "「様」全体を分岐する波導の束に抽象する。木偏の根元が分岐点に、ヨと水の画が枝分かれする導波路に対応し、節と腹で定在波を保つ。",
    parts: [
      {
        label: "字形全体",
        shape: "rooted-branch",
        asset: "waveguide-bundle",
        assetPage: "production/web/assets/waveguide-bundle/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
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
        assetPage: "production/web/assets/nyquist-locus/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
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
        assetPage: "production/web/assets/waveguide-bundle/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
      },
    ],
  },
  {
    id: "proposal-お-shaftloop",
    glyph: "お",
    title: "光の筋としての「お」",
    abstraction:
      "「お」の一筆の輪郭を光の筋の場に抽象する。輪の内側へ入る光と外側へ抜ける光が、閉曲線の内外という二つの領域を作る。",
    parts: [
      {
        label: "字形全体",
        shape: "horizontal-plane-stack",
        asset: "light-shaft-field",
        assetPage: "production/web/assets/light-shaft-field/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
      },
    ],
  },
  {
    id: "proposal-し-stagetwin",
    glyph: "し",
    title: "二段カウンタとしての「し」",
    abstraction:
      "「し」の離れた二画を周期の異なる二段のカウンタに抽象する。縦に流れる主画が下位段に、短い払いが上位段に対応し、段ごとに独立した周期で反転する。",
    parts: [
      {
        label: "字形全体",
        shape: "stacked-stages",
        asset: "counter-stages",
        assetPage: "production/web/assets/counter-stages/index.html",
        regions: [{ x0: 0.02, y0: 0.02, x1: 0.98, y1: 0.98 }],
      },
    ],
  },
  {
    id: "proposal-試clothweave",
    glyph: "試",
    title: "織り目の布としての「試」",
    abstraction:
      "「試」の全画を平織の布に抽象する。言偏の四本の横画と工の横一本は緯糸の筬打ち、口の二本の縦と工の縦は経糸、式の長い横は布を横切る一本の緯、弋の鉤れた払いは布面から緩んだ緯糸の端、点の小さな払いは糸の玉になる。布の語彙で字形が組み上がる。",
    parts: [
      {
        label: "字形全体（横画=緯糸、縦画=経糸、払=緩んだ緯糸）",
        shape: "cloth-weave",
        asset: "woven-cloth",
        assetPage: "production/web/assets/woven-cloth/index.html",
        regions: trialRegions(CLOTH_MAP),
        strokes: trialStrokes(CLOTH_MAP),
      },
    ],
  },
  {
    id: "proposal-試steelribs",
    glyph: "試",
    title: "打ち出しの金属板としての「試」",
    abstraction:
      "「試」の全画を打ち出しの鋼板に抽象する。横画と縦画は板から立ち上がるリブ、口の囲いは四本のリブで囲まれた矩形、弋の払いは板に刻まれた溝、点の小さな払いは貫通された丸穴になる。鋼板の語彙で字形が組み上がる。",
    parts: [
      {
        label: "字形全体（縦横=リブ、払=溝、点=貫通穴）",
        shape: "steel-ribs",
        asset: "embossed-steel",
        assetPage: "production/web/assets/embossed-steel/index.html",
        regions: trialRegions(STEEL_MAP),
        strokes: trialStrokes(STEEL_MAP),
      },
    ],
  },
  {
    id: "proposal-試sandcrests",
    glyph: "試",
    title: "砂の波紋としての「試」",
    abstraction:
      "「試」の全画を風で刻まれた砂紋に抽象する。横画は砂の稜線、縦画は砂が切り立った段、弋の払いは砂堆の滑落面、点の小さな払いは砂の粒の山になる。砂の語彙で字形が組み上がる。",
    parts: [
      {
        label: "字形全体（横画=砂の稜線、縦画=段、払=滑落面）",
        shape: "sand-crests",
        asset: "sand-ripple",
        assetPage: "production/web/assets/sand-ripple/index.html",
        regions: trialRegions(SAND_MAP),
        strokes: trialStrokes(SAND_MAP),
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
    case "cloth-weave": {
      // 「試」 reduced to the vocabulary of a plain weave: a bar becomes a
      // ribbon (two edges), a vertical becomes a ribbon, the falling stroke
      // becomes a loose weft end, the small tick becomes a knot.
      const S = 214;
      const m = (v) => (v - 0.5) * S;
      for (const st of TRIAL_STROKES) {
        const x0 = m(st.region.x0);
        const x1 = m(st.region.x1);
        const y0 = m(st.region.y0);
        const y1 = m(st.region.y1);
        if (st.kind === "curve") {
          ctx.beginPath();
          const pts = [
            [0.05, 0.0], [0.12, 0.16], [0.17, 0.34], [0.22, 0.5], [0.28, 0.64],
            [0.4, 0.76], [0.55, 0.85], [0.72, 0.91], [0.86, 0.92], [0.94, 0.86],
            [0.96, 0.76], [0.93, 0.68], [0.87, 0.67],
          ];
          pts.forEach((p, i) => {
            const px = x0 + p[0] * (x1 - x0);
            const py = y0 + p[1] * (y1 - y0);
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          });
          ctx.stroke();
          ctx.strokeStyle = "rgba(" + ink + ",0.45)";
          ctx.setLineDash([3, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (st.kind === "tick") {
          ctx.beginPath();
          ctx.ellipse((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) * 0.42, (y1 - y0) * 0.42, 0.6, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          const w = x1 - x0;
          const h = y1 - y0;
          const r = Math.min(w, h) * 0.5;
          ctx.beginPath();
          ctx.moveTo(x0 + r, y0);
          ctx.lineTo(x1 - r, y0);
          ctx.quadraticCurveTo(x1, y0, x1, y0 + r);
          ctx.lineTo(x1, y1 - r);
          ctx.quadraticCurveTo(x1, y1, x1 - r, y1);
          ctx.lineTo(x0 + r, y1);
          ctx.quadraticCurveTo(x0, y1, x0, y1 - r);
          ctx.lineTo(x0, y0 + r);
          ctx.quadraticCurveTo(x0, y0, x0 + r, y0);
          ctx.stroke();
        }
      }
      break;
    }
    case "steel-ribs": {
      // 「試」 reduced to the vocabulary of an embossed plate: a bar becomes a
      // rib (an edge with a doubled highlight along the top), the falling
      // stroke becomes a scored groove, the small tick becomes a punched hole.
      const S = 214;
      const m = (v) => (v - 0.5) * S;
      for (const st of TRIAL_STROKES) {
        const x0 = m(st.region.x0);
        const x1 = m(st.region.x1);
        const y0 = m(st.region.y0);
        const y1 = m(st.region.y1);
        if (st.kind === "curve") {
          const pts = [
            [0.05, 0.0], [0.12, 0.16], [0.17, 0.34], [0.22, 0.5], [0.28, 0.64],
            [0.4, 0.76], [0.55, 0.85], [0.72, 0.91], [0.86, 0.92], [0.94, 0.86],
            [0.96, 0.76], [0.93, 0.68], [0.87, 0.67],
          ];
          ctx.beginPath();
          pts.forEach((p, i) => {
            const px = x0 + p[0] * (x1 - x0);
            const py = y0 + p[1] * (y1 - y0);
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          });
          ctx.stroke();
          ctx.strokeStyle = "rgba(" + ink + ",0.45)";
          ctx.beginPath();
          pts.forEach((p, i) => {
            const px = x0 + p[0] * (x1 - x0) + 3;
            const py = y0 + p[1] * (y1 - y0) + 3;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          });
          ctx.stroke();
          ctx.strokeStyle = ink;
        } else if (st.kind === "tick") {
          ctx.beginPath();
          ctx.arc((x0 + x1) / 2, (y0 + y1) / 2, Math.min(x1 - x0, y1 - y0) * 0.36, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc((x0 + x1) / 2, (y0 + y1) / 2, Math.min(x1 - x0, y1 - y0) * 0.2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
          ctx.strokeStyle = "rgba(" + ink + ",0.55)";
          ctx.beginPath();
          if (y1 - y0 <= x1 - x0) {
            ctx.moveTo(x0, y0 + (y1 - y0) * 0.42);
            ctx.lineTo(x1, y0 + (y1 - y0) * 0.42);
          } else {
            ctx.moveTo(x0 + (x1 - x0) * 0.42, y0);
            ctx.lineTo(x0 + (x1 - x0) * 0.42, y1);
          }
          ctx.stroke();
          ctx.strokeStyle = ink;
        }
      }
      break;
    }
    case "sand-crests": {
      // 「試」 reduced to the vocabulary of wind-made sand: a bar becomes a
      // crest (a lit ridge with a shadowed lee wall), a vertical becomes a
      // scarp, the falling stroke becomes a dune's slip face, the small tick
      // becomes a mound of grains.
      const S = 214;
      const m = (v) => (v - 0.5) * S;
      for (const st of TRIAL_STROKES) {
        const x0 = m(st.region.x0);
        const x1 = m(st.region.x1);
        const y0 = m(st.region.y0);
        const y1 = m(st.region.y1);
        const cy = (y0 + y1) / 2;
        const cx = (x0 + x1) / 2;
        if (st.kind === "curve") {
          const pts = [
            [0.05, 0.0], [0.12, 0.16], [0.17, 0.34], [0.22, 0.5], [0.28, 0.64],
            [0.4, 0.76], [0.55, 0.85], [0.72, 0.91], [0.86, 0.92], [0.94, 0.86],
            [0.96, 0.76], [0.93, 0.68], [0.87, 0.67],
          ];
          ctx.beginPath();
          pts.forEach((p, i) => {
            const px = x0 + p[0] * (x1 - x0);
            const py = y0 + p[1] * (y1 - y0);
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          });
          ctx.stroke();
          ctx.strokeStyle = "rgba(" + ink + ",0.5)";
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          pts.forEach((p, i) => {
            const px = x0 + p[0] * (x1 - x0);
            const py = y0 + p[1] * (y1 - y0) + 5;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          });
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = ink;
        } else if (st.kind === "tick") {
          ctx.beginPath();
          ctx.arc(cx, cy, Math.min(x1 - x0, y1 - y0) * 0.34, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(cx, cy, Math.min(x1 - x0, y1 - y0) * 0.13, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          if (y1 - y0 <= x1 - x0) {
            ctx.moveTo(x0, cy);
            for (let i = 1; i <= 12; i++) {
              const t = i / 12;
              ctx.lineTo(x0 + (x1 - x0) * t, cy + Math.sin(t * 11) * 2.4);
            }
          } else {
            ctx.moveTo(cx, y0);
            ctx.lineTo(cx, y1);
          }
          ctx.stroke();
          ctx.strokeStyle = "rgba(" + ink + ",0.5)";
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          if (y1 - y0 <= x1 - x0) {
            ctx.moveTo(x0, cy + 4);
            ctx.lineTo(x1, cy + 4);
          } else {
            ctx.moveTo(cx + 4, y0);
            ctx.lineTo(cx + 4, y1);
          }
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = ink;
        }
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
  // One colour per class of stroke: the primary element, the secondary
  // element, and the free strokes.
  var TONE_COLOURS = ["184,69,47", "56,112,146", "176,128,38"];

  var PARTS = ${JSON.stringify(p.parts.map((part) => ({ label: part.label, shape: part.shape, regions: part.regions, strokes: part.strokes ?? [] })))};
  var TRIAL_STROKES = ${JSON.stringify(TRIAL_STROKES)};
  var SOURCES = ${JSON.stringify(p.parts.map((part) => "../../" + part.assetPage.replace("production/web/assets/", "")))};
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
  // The glyph's ink box is fitted into the reconstruction cell, so the
  // rebuild sits where the character would and is large enough to read.
  function recScale() {
    return Math.min((REC.h - 44) / inkBox.h, (REC.w - 90) / inkBox.w);
  }
  function recOrigin() {
    var sc = recScale();
    return {
      x: REC.x + REC.w / 2 - (inkBox.x + inkBox.w / 2) * sc,
      y: REC.y + REC.h / 2 - (inkBox.y + inkBox.h / 2) * sc
    };
  }

  function strokeBoxes(part) {
    var out = [];
    var sc = recScale();
    var o = recOrigin();
    for (var s = 0; s < part.strokes.length; s++) {
      var st = part.strokes[s];
      out.push({
        x: o.x + (inkBox.x + st.region.x0 * inkBox.w) * sc,
        y: o.y + (inkBox.y + st.region.y0 * inkBox.h) * sc,
        w: (st.region.x1 - st.region.x0) * inkBox.w * sc,
        h: (st.region.y1 - st.region.y0) * inkBox.h * sc,
        count: st.count,
        along: st.along,
        note: st.note,
        kind: st.kind,
        tone: st.tone,
        slope: st.slope
      });
    }
    return out;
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

    // The highlighted region is coloured BY CLASS: the strokes that take the
    // material's primary element, the ones that take its secondary element
    // and the free strokes each get their own colour, so panel 1 states
    // which stroke gets which element.
    for (var tn = 0; tn < TONE_COLOURS.length; tn++) {
      var regionCv = document.createElement("canvas");
      regionCv.width = 520; regionCv.height = 520;
      var rc = regionCv.getContext("2d");
      rc.fillStyle = "#000";
      var any = false;
      for (var q = 0; q < PARTS.length; q++) {
        for (var q2 = 0; q2 < PARTS[q].regions.length; q2++) {
          var rg = PARTS[q].regions[q2];
          if ((rg.tone === undefined ? 0 : rg.tone) !== tn) continue;
          regionPath(rc, rg);
          rc.fill();
          any = true;
        }
      }
      if (!any) continue;
      var toneCv = document.createElement("canvas");
      toneCv.width = 520; toneCv.height = 520;
      var t2 = toneCv.getContext("2d");
      t2.drawImage(glyphCv, 0, 0);
      t2.globalCompositeOperation = "source-in";
      t2.drawImage(regionCv, 0, 0);
      t2.fillStyle = "rgba(" + TONE_COLOURS[tn] + ",0.92)";
      t2.fillRect(0, 0, 520, 520);
      t2.globalCompositeOperation = "source-over";
      ctx.drawImage(toneCv, 0, 0);
    }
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
for (const proposal of PROPOSALS) {
  const dir = join(root, "production", "web", "assets", "proposals", proposal.id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "index.html"), PAGE(proposal), "utf8");
  console.log(`wrote production/web/assets/proposals/${proposal.id}/index.html`);
}
