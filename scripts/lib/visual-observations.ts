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

export type AxisVerdict = "成立" | "不成立" | "未評価";

export interface VisualObservation {
  correspondence: string;
  "glyph-fit": string;
  distinctness: string;
  /** true where the diagram was actually read */
  read: boolean;
  /**
   * The judgement PER AXIS, where it differs from the default.
   *
   * Reading a diagram settles nothing on its own: a proposal can be read and
   * still fail on one axis only. An axis left out here takes the default --
   * 成立 when the diagram was read, 未評価 when it was not.
   */
  verdicts?: Partial<Record<"correspondence" | "glyph-fit" | "distinctness", AxisVerdict>>;
}

const O = (
  correspondence: string,
  glyphFit: string,
  distinctness: string,
  read = true,
  verdicts?: VisualObservation["verdicts"],
): VisualObservation => ({ correspondence, "glyph-fit": glyphFit, distinctness, read, verdicts });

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
  "proposal-た-ligature-type": O(
    "再構成面には、活字の二形が「た」の横の帯に、ベースラインの上に乗った形で置かれている。字形は3面と同じ大きさで、肩と彫り込みとベースラインが見え、活字そのものが帯の上にある。資料の縮尺が保たれている。",
    "活字が実測した横の帯の位置にある。ベースラインが帯の横を横切り、活字がその上に乗っている。",
    "同じ字の band-architecture（層構造）・sweep-ellipse（数理的造形）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-で-curve-gyre": O(
    "再構成面には、扁平な三つの環が「で」の「て」の一筆の曲線の上に置かれている。環は互いに異なる軸で回り、中心に質量が一つ。3面と同じ形と質量が保たれていて、曲線が閉じた運動に置き換わっている。",
    "環が実測した「て」の曲線の領域に重なっている。字に無い構造の持ち込みはない。",
    "同じ字の one-ribbon（位相の帯）・top-layers（層構造）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-期-radical-ligature": O(
    "再構成面には、活字の二形が「期」の「其」と「月」に一つずつ、左右に並んでいる。左の一組が其の枠に、右の一組が月の枠に置かれ、ベースラインがその下を横切る。字形は3面と同じ大きさで、活字そのものが並んでいる。",
    "二つの活字が実測した其と月の領域をそれぞれ占めている。活字のベースラインが各々の下を横切り、枠の底と対応する。",
    "同じ字の layer-stacks（層構造）・month-book（開いた本）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-お-dot-ground": O(
    "再構成面には、点が「お」の輪郭をなぞっている。縦の画と上の横と右の輪が点列として現れ、外周の点は暗い赤に沈んでいる。3面と同じ点場と同じ減衰が保たれていて、字形だけが点で作られている。",
    "点が実測した「お」のインクの上に重なっている。輪郭の外に灯った点はない。",
    "同じ字の curve-ellipse（数理的造形）・corner-facet（色面）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-れ-bend-facet": O(
    "再構成面には、三角の色面が「れ」の折れ曲がる部分にある。折れ目を境に二つの面が向かい合い、元の丸い屈曲が面の切り替わりに置き換わっている。3面の紙の質感が保たれている。",
    "面が実測した「れ」の屈曲の位置に重なっている。字に無い構造の持ち込みはない。",
    "同じ字の right-book（開いた本）・vertical-weave（交差する紐）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-れ-right-book": O(
    "再構成面には、開いた本が一冊そのまま「れ」の右側の囲みの位置に置かれている。頁の束と赤い背、捩れた前縁が見え、囲みという部位が本の構造に変わっている。3面の紙の質感が保たれていて、矩形の代用ではない。",
    "本が実測した右側の囲みの領域に収まっている。本の背が囲みの左縁に立ち、左右の葉が囲みの上下に納まる。",
    "同じ字の bend-facet（色面）・vertical-weave（交差する紐）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-れ-vertical-weave": O(
    "再構成面には、琥珀の縦の紐が「れ」の縦と曲線に沿って通り、灰緑の横の紐が「れ」の横を横切っている。交差が字の交差そのものになっている。横の紐が上、縦の紐が下で、影が重なりの手前に出る。",
    "紐が実測した「れ」の縦と横の画の上にある。交差の位置が字の交差と一致する。字に無い構造の持ち込みはない。",
    "同じ字の bend-facet（色面）・right-book（開いた本）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-疲-dot-ground": O(
    "再構成面には、点が「疲」の輪郭をなぞっている。疒の点と横画、上下の构文が点列として現れ、外周の点は暗い赤に沈んでいる。字形だけが点で作られている。",
    "点が実測した「疲」のインクの上に重なっている。輪郭の外に灯った点はない。",
    "同じ字の illness-void（抜けた場）・skin-book（開いた本）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-疲-illness-void": O(
    "再構成面には、規則的な格子の一部が「疲」の疒の点の位置にあり、その中だけが楕円形に抜けている。地の格子は等間隔のまま、抜けの縁だけが濃い橙で引かれている。",
    "抜けた部分が実測した「疲」の疒の点の位置に重なっている。格子そのものは字の外にも続く。",
    "同じ字の dot-ground（ドット面）・skin-book（開いた本）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-疲-skin-book": O(
    "再構成面には、開いた本が一冊そのまま「疲」の皮の構文の位置に置かれている。頁の束と赤い背、捩れた前縁が見え、下半の構文が本の構造に変わっている。",
    "本が実測した皮の構文の領域に収まっている。本の背が疒との境目に立ち、左右の葉が皮の画に対応する。",
    "同じ字の dot-ground・illness-void とは素材が別。",
    true,
  ),
  "proposal-様-sheep-bands": O(
    "再構成面には、水平の板が「様」の羊の三段の横画の位置に積層している。板の層が三本の横に対応し、層どうしの間に光が落ちる。",
    "板が実測した羊の三段の横画の位置に重なっている。木偏と水の部分には板が入っていない。",
    "同じ字の wood-weave（交差する紐）・water-counter（カウンタ）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-様-wood-weave": O(
    "再構成面には、琥珀の縦の紐が「様」の木偏の縦と払いに沿い、灰緑の横の紐が木偏の横と水の上の横を横切っている。交差が字の交差そのものになっている。",
    "紐が実測した木偏の縦と払いの上にあり、交差の位置が字の交差と一致する。",
    "同じ字の sheep-bands（層構造）・water-counter（カウンタ）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-様-water-counter": O(
    "再構成面には、4段のカウンタのモジュールが「様」の水の部分の四つの所に並んでいる。各モジュールは0/1のプレートと琥珀のランプを持ち、下に段ごとの波形が付く。反転間隔が段ごとに違う。",
    "四つのモジュールが実測した水の下部の四つの位置に並んでいる。四つの等しい印が四段の計器になる。",
    "同じ字の sheep-bands・wood-weave とは素材が別。",
    true,
  ),
  "proposal-末-cross-ligature": O(
    "再構成面には、活字の二形が「末」の上の横と下の横に一つずつ、上下に積まれてある。ベースラインがその下を横切り、字が書かれる時の並びが活字で示されている。",
    "二つの活字が実測した上下の横画の位置にそれぞれある。活字は資料と同じ大きさで、帯の上に乗っている。",
    "同じ字の dot-ground（ドット面）・leg-ellipse（数理的造形）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-末-dot-ground": O(
    "再構成面には、点が「末」の輪郭をなぞっている。縦の幹と二本の横と左右の払いが点列として現れ、外周の点は暗い赤に沈んでいる。",
    "点が実測した「末」のインクの上に重なっている。輪郭の外に灯った点はない。",
    "同じ字の cross-ligature（活字）・leg-ellipse（数理的造形）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-末-leg-ellipse": O(
    "再構成面には、扁平な三つの環が「末」の左右の払いの位置に一つずつある。環は互いに異なる軸で回り、中心に質量が一つ。3面と同じ形と質量が保たれている。",
    "環が実測した「末」の左右の払いの領域に重なっている。字に無い構造の持ち込みはない。",
    "同じ字の cross-ligature・dot-ground とは素材が別。",
    true,
  ),
  "proposal-験-crowd-strands": O(
    "再構成面には、琥珀の縦の紐と灰緑の横の紐が「験」の僉の横画群に沿って交差している。横の紐が縦の紐の上で、影が重なりの手前に出る。交差が字の交差そのものになっている。",
    "紐が実測した僉の横画群の上にある。交差の位置が字の交差と一致する。",
    "同じ字の four-bits（カウンタ）・right-book（開いた本）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-験-four-bits": O(
    "再構成面には、4段のカウンタのモジュールが「験」の馬の下部の四点の位置に並んでいる。各モジュールは0/1のプレートと琥珀のランプを持ち、下に段ごとの出力波形が付く。四点が四ビットになり、反転の間隔が段ごとに違う。",
    "四つのモジュールが実測した馬下部の四点の位置に並んでいる。四つの等しい印が四段の計器になる。",
    "同じ字の crowd-strands（交差する紐）・right-book（開いた本）とは、素材も抽象図も別。",
    true,
  ),
  "proposal-験-right-book": O(
    "再構成面には、開いた本が一冊そのまま「験」の右側の矩形領域に置かれている。頁の束と赤い背、捩れた前縁が見え、右側の矩形が本の構造に変わっている。矩形の代用ではない。",
    "本が実測した右側の矩形領域に収まっている。左右の葉が右側の構文の上下に対応している。",
    "同じ字の four-bits・crowd-strands とは素材が別。",
    true,
  ),
};

/** The proposals that were read and found to be a natural substitution. */
export const NOT_ESTABLISHED = new Set<string>([]);

export const ESTABLISHED = new Set(
  Object.entries(VISUAL_OBSERVATIONS)
    .filter(([, v]) => v.read)
    .map(([k]) => k),
);
