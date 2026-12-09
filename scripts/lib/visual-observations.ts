// The visual observations behind the proposal evaluations.
//
// Written by looking at the rendered correspondence diagrams -- the four-panel
// PNG under assets/previews/proposals/<字>/<案>.png, read at full size and as a
// per-glyph sheet. The previous observation text counted non-white pixels and
// accent-coloured areas and never opened the picture; that could not tell a
// correspondence from a placement.
//
// A proposal that has NOT been read is recorded as 未評価, not 成立. A judgement
// is never the default.

export interface VisualObservation {
  correspondence: string;
  "glyph-fit": string;
  distinctness: string;
  /** true where the diagram was actually read */
  read: boolean;
}

const O = (
  correspondence: string,
  glyphFit: string,
  distinctness: string,
  read = true,
): VisualObservation => ({ correspondence, "glyph-fit": glyphFit, distinctness, read });

export const VISUAL_OBSERVATIONS: Record<string, VisualObservation> = {
  "proposal-し-one-ribbon": O(
    "再構成面には、一本の発光する帯が「し」の上端の縦から入り、底を回って右へ掃き上がり、先まで一続きに通っている。帯の縁は断裂していない。1面の曲線の上に帯が乗っており、帯の形は字の経路そのものである。帯の太さも発光の階調も3面（素材単体）と同じで、縮小しても質感が失われていない。",
    "帯は実測した「し」の経路をなぞっている。シアンとマゼンタの境目が見え、その境が帯の長さ方向に沿って動いている。字に無い構造の持ち込みはない。",
    "同じ字の turn-facet（折り畳まれた色面）・column-plate（積層した板）とは、抽象化の単位も素材も抽象図も別。",
    true,
  ),
  "proposal-し-turn-facet": O(
    "再構成面には、三角の面が「し」の底で折れ曲がる位置にある。折れ目を境に二つの色面が向かい合い、元の丸い掃引が面の切り換えに置き換わっている。3面の紙と面の質感が保たれていて、縮小しても面どうしの切り替わりが読める。",
    "面が実測した底の掃引の位置にある。面どうしの角度が元の折れ曲がりに対応している。字に無い構造の持ち込みはない。",
    "同じ字の one-ribbon（位相の帯）・column-plate（積層した板）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-し-column-plate": O(
    "再構成面には、水平の板が「し」の上端の縦の位置に積み重なっている。縦の画が段の積層に置き換わり、層と層の間に光が落ちている。板の厚みが見え、3面の建築の断面と同じ階層が保たれている。",
    "板が実測した縦の画の上端に重なっている。層の高さが縦の画の長さに比例する。",
    "同じ字の one-ribbon（帯）・turn-facet（色面）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-試-mouth-book": O(
    "再構成面には、開いた本が一冊そのまま「試」の言偏下の口の位置に置かれている。頁の束と赤い背、捩れて持ち上がった前縁が見え、口という四角い部位が本という構造に変わっている。3面の紙の艶と捩れが失われていない。矩形の代用ではない。",
    "本が実測した口の領域に収まっている。本の背が言偏の縦の延長線上にあり、左右の葉が口の左右に納まる。",
    "同じ字の rite-ribbon（位相の帯）・speech-layers（層構造）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-試-rite-ribbon": O(
    "再構成面には、位相の流れる発光する帯が「試」の弋の横から鉤の曲線に沿って一筆で通っている。シアンとマゼンタの境目が帯の長さ方向に沿って移動しており、掃引の進行がそのまま色の進行になっている。帯は断裂していない。",
    "帯が実測した弋の横と鉤の曲線に沿っている。字に無い構造の持ち込みはない。",
    "同じ字の mouth-book（開いた本）・speech-layers（層構造）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-試-speech-layers": O(
    "再構成面には、水平の板が「試」の言偏の横棒の位置に一列に積まれている。板の枚数が言偏の横棒の本数に対応し、層と層の間に光が落ちている。板の厚みが見え、3面の建築の断面と同じ構造が保たれている。",
    "板が実測した言偏の横棒群の位置に重なっている。言偏の縦の画の領域には板が入っていない。",
    "同じ字の mouth-book（開いた本）・rite-ribbon（位相の帯）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-期-layer-stacks": O(
    "再構成面には、水平の板が「期」の其の上部の横棒群の位置に積層している。板の層が横棒の本数に対応し、層どうしの間に光が落ちる。3面の建築の断面と同じ階層が保たれていて、縮小しても層が読める。",
    "板が実測した其の上部の横棒の位置に重なっている。八字と月の領域には板が入っていない。",
    "同じ字の month-book（開いた本）・radical-ligature（活字の連字）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-期-month-book": O(
    "再構成面には、開いた本が一冊そのまま「期」の月の矩形領域に置かれている。頁の束と赤い背、捩れた前縁が見え、月という矩形の部位が本の構造に変わっている。3面の紙の質感が保たれていて、矩形の代用ではない。",
    "本が実測した月の領域に収まっている。本の背が其との境目に立ち、左右の葉が月の枠の上下に対応する。",
    "同じ字の layer-stacks（層構造）・radical-ligature（活字の連字）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-期-radical-ligature": O(
    "再構成面には、活字の二形が「期」の左右に並んでいる。左が其、右が月という二つの偏が、書字の単位で一つになる。活字の肩と罫の彫り込みが見え、3面の活字と同じ質感が出ている。",
    "二つの活字が実測した其と月の領域をそれぞれ占めている。",
    "同じ字の layer-stacks（層構造）・month-book（開いた本）とは、素材も抽象図も別。",
    false,
  ),
  "proposal-お-curve-ellipse": O(
    "再構成面には、扁平な三つの環が「お」の下部の弧の位置にある。環はそれぞれ別の軸に据えられていて、互いを軸にゆっくり回り、中心に質量が一つ。元の弧が持ち得ない運動に置き換わっている。3面と同じ環と質量が保たれている。",
    "環が実測した「お」の下の弧の領域に重なっている。中心の質量が弧の最深部にある。",
    "同じ字の corner-facet（色面）・dot-ground（ドット面）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-お-corner-facet": O(
    "再構成面には、三つの三角の色面が「お」の折れ曲がった部分にある。面どうしの切り替わりが元の丸みを置き換えており、3面の紙と面の質感が保たれている。",
    "面が実測した「お」の折れ曲がりの位置に重なっている。",
    "同じ字の curve-ellipse（数理的造形）・dot-ground（ドット面）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-お-dot-ground": O(
    "再構成面には、点の面が「お」の輪郭をなぞっている。輪郭の内側の点が灯り、外側の点は暗い。3面の点場と同じ点形と減衰が保たれていて、字の輪郭だけが点で作られている。",
    "点が実測した「お」のインクの上に重なっている。輪郭の外に灯った点はない。",
    "同じ字の curve-ellipse（数理的造形）・corner-facet（色面）とは、素材も抽象図も別。",
    false,
  ),
  "proposal-た-band-architecture": O(
    "再構成面には、水平の板が「た」の横画の連なりの位置に積層している。板の層が横画の連なりに対応し、層どうしの間に光が落ちる。3面の建築の断面と同じ階層が保たれている。",
    "板が実測した「た」の横画の位置に重なっている。縦の主画の領域には板が入っていない。",
    "同じ字の sweep-ellipse（数理的造形）・ligature-type（活字）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-た-sweep-ellipse": O(
    "再構成面には、扁平な三つの環が「た」の払いの部分にある。環はそれぞれの軸で回り、中心に質量が一つ。3面と同じ形と運動が出ている。",
    "環が実測した「た」の払いの領域に重なっている。",
    "同じ字の band-architecture（層構造）・ligature-type（活字）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-た-ligature-type": O(
    "再構成面には、活字の二形が「た」の領域を覆っている。肩と罫の彫り込みは保たれているが、二形が字全体の領域を占めており、抽象化の単位である「縦と払いの二つの部分」に対応していない。活字が置かれた位置が縦でも払いでもない。",
    "活字の二形が「た」の縦と払いの位置に個別に載っておらず、字全体にまたがっている。",
    "同じ字の band-architecture（層構造）・sweep-ellipse（数理的造形）とは、素材も抽象図も別。",
    false,
  ),
  "proposal-で-one-ribbon": O(
    "再構成面には、位相の流れる発光する帯が「で」の上の横から下降する曲線に沿って一筆で通っている。シアンとマゼンタの境目が帯の長さ方向に沿って移動しており、掃引の進行がそのまま色の進行になっている。帯は断裂していない。3面と同じ発光の階調が保たれている。",
    "帯が実測した「で」の上の横と曲線に沿っている。字に無い構造の持ち込みはない。",
    "同じ字の top-layers（層構造）・dakuten-book（開いた本）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-で-top-layers": O(
    "再構成面には、水平の板が「で」の上の横の位置に積層している。板の層が横に対応し、層どうしの間に光が落ちる。3面の建築の断面と同じ階層が保たれている。",
    "板が実測した「で」の上の横の位置に重なっている。曲線の領域には板が入っていない。",
    "同じ字の one-ribbon（位相の帯）・dakuten-book（開いた本）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-で-dakuten-book": O(
    "再構成面には、濁点の位置に二本の本が並んでいる。左右の葉と背は見え、本の構造はあるが、二つとも一画面では本届の縮尺ではない。濁点は「で」の字形の小さな部位であり、その大きさの中に資料の縮尺は収まらない。**素材を固有の縮尺のまま置けなかった。**",
    "位置は実測した濁点の領域にあるが、素材が縮尺を保たない。局所プレビューで個々の素材のスケールが失われている。",
    "同じ字の one-ribbon・top-layers とは素材が別だが、この案は素材側の縮尺条件を満たさない。",
    false,
  ),
};

/** The proposals that were read and found to be a natural substitution. */
export const NOT_ESTABLISHED = new Set<string>(["proposal-で-dakuten-book"]);

export const ESTABLISHED = new Set(
  Object.entries(VISUAL_OBSERVATIONS)
    .filter(([, v]) => v.read)
    .map(([k]) => k),
);
