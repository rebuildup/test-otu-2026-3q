# 素材仕様（asset-spec）

3つの管理単位と、評価 record の schema。validator はここに書かれた必須キー・閉集合・参照整合性を検査する。**未知キーは拒否する**（優先度・採用区分を構造的に持てないようにするため）。

## 0. 単位とディレクトリ

レコードは制作ソースと同じ場所に置き、案・評価・プレビューは種類別に集約する。パスは命名から一意に決まる（validator が C3 で照合する）。

| 単位 | レコード | `id` | 独立性 |
|---|---|---|---|
| 素材 material | `production/<env>/<asset-id>/record.yaml` | `^[a-z0-9][a-z0-9-]*$` | 案から独立して製作・評価・再利用できる |
| 案 proposal | `assets/proposals/<glyph>/<slug>.yaml` | `proposal-<glyph>-<slug>` | 複数の素材から構成され得る |
| 世界レイヤー world-layer | `production/<env>/<world-id>/record.yaml` | `world-<slug>` | 複数の素材から構成される |
| 評価 evaluation | `assets/evaluations/<kind>/.../<unit>.yaml` | 対象単位の id | 単位ごとに1ファイル。評価主体のみが書く |

- `<env>` は `sources[0].env`（`web` / `blender` / `ae`）。`production/<env>/<id>/` がその単位の制作ディレクトリで、`record.yaml` とソース・`handoff.log` を同居させる。
- proposal の `<glyph>` は `target_glyph`、`<slug>` は id の `proposal-<glyph>-` 以降を `_` 区切りにしたもの。例: `proposal-期-counter` → `assets/proposals/期/counter.yaml`。
- world-layer の record も material と同じ `production/<env>/<id>/record.yaml`。`kind: world-layer` で区別する。
- evaluation のパスは単位種別で分かれる: `assets/evaluations/proposals/<glyph>/<slug>.yaml`、`assets/evaluations/worlds/<slug>.yaml`（`world-` 接頭辞を除き `_` 区切り）、material は `assets/evaluations/materials/{native|web}/...`（native = web 以外の env。web は role により `glyph-independent` / `world-structure` / `component`（さらに `abstract-space` / `diagrammatic` で細分））。
- 同じ素材が複数の案から参照されてよい。ただし同一字形の案どうしで素材集合が同一になってはならない（C8）。
- production 配下のディレクトリ名は `<id>`（ハイフン）。proposals / evaluations のファイル名は `<id>` のハイフンを `_` に置き換えたもの。
- プレビューは `assets/previews/materials/<id>/`（still.png + motion.mp4）、`assets/previews/worlds/<id>/`、proposal は対応図1枚 `assets/previews/proposals/<glyph>/<slug>.png`。**1ファイル 2MB 上限。**

## 1. 素材 record（material）

```yaml
id: hero-counter-4bit
kind: material
name: 4ビットカウンタのキネティック・オブジェクト
created: 2026-12-08
updated: 2026-12-08
status: exploring            # idea | exploring | prototyped
produced_by: agent:prod-01
intent: 非同期式4ビットカウンタの状態遷移を実動作として見せる小型の機械。
subjects:
  - subject: logic-circuit-a
    terms: [4ビットカウンタ, 非同期式, 状態遷移, クロック]
    provenance: user-brief   # user-brief | verified | to-verify
role: [hero-object, collective-system]     # 自由語彙
media: [3d]                                # 自由語彙
form_properties: [concrete, physical, discrete]
motion_properties: [mechanical, dynamic]
form: 4段のフリップフロップを表す直方体の積層。各段は反転間隔ごとに異なる面を持つ。
motion: 非同期式。下位段の出力が次段のクロックになる。各段の反転間隔は 1,2,4,8 クロック、出力波形の周期はその2倍。
local_composition: 斜め上方の3/4視点。中央に据え、四隅に支持脚。
standalone_criteria:
  - 字形の輪郭を一切与えずに見ても、面白い機構として成立する
  - 音や説明なしで遷移の規則が読み取れる
parameters:
  - {name: bitCount, type: int, default: 4, range: "2..8"}
output_conditions:
  fps: 30
  resolution: 1920x1080
  alpha: premultiplied
  colorspace: sRGB
sources:
  - {env: blender, path: production/blender/hero-counter-4bit/scene.blend}
preview:
  still: assets/previews/materials/hero-counter-4bit/still.png
  video: assets/previews/materials/hero-counter-4bit/motion.mp4
deliverables:
  - kind: image-sequence
    path: deliverables/hero-counter-4bit/exr
    obtain:
      kind: regenerate         # lfs-source | regenerate | external
      location: "mise run assets:render hero-counter-4bit"
      verified: false          # 実際に取得できることを確認したか
      evidence: null           # 取得ログ・hash・サイズ等
regenerate:
  command: "mise run assets:render hero-counter-4bit"
  verified: false
ae_execution: not-applicable  # not-applicable | unverified | verified
ae_evidence: []               # verified の場合のみ。AE 実機の証跡（path + sha256）
constraints: []
```

**必須キー**: `id` / `kind` / `name` / `created` / `updated` / `status` / `produced_by` / `intent` / `sources` / `preview`。

**`status: prototyped` 以上で必須**: `form` / `motion` / `local_composition` / `standalone_criteria` / `preview.still` / `sources`。ただし `motion` が素材に適用されない場合は `該当なし` の理由を記録して省略できる。

**規定**

- `preview.still` は Git 管理下の実在ファイル。2MB 上限。
- `sources[].path` は repository 内の実在パス。`.blend` / `.aep` / `.aepx` / `.psd` は Git LFS 対象でなければならない（C11）。
- `deliverables[].path` は `deliverables/` 配下でよいが、それだけでは受け渡し成立にならない。
- `deliverables[].obtain.verified: true` は実際に取得できた事実の記録。取得経路の宣言だけでは true にしない。`evidence` にログ・hash・サイズを残す。
- `regenerate.command` は repository 内で実行可能なコマンド。`verified: true` は別マシンで再現を確認した事実のみ。
- `ae_execution`: `not-applicable` は Web/Blender 等で制作した AE 向けの汎用素材（AE 実機検証が不要なもの）。`unverified` は AE 必須機能が未検証の AE ネイティブ素材。`verified` は AE 実機の証跡がある場合のみ。`unverified` の素材は制作完了を主張できない。

### `usage` — 素材固有の利用条件

プレビューと「実際に downstream へ持ち込む実素材」は別のものなので、素材ごとに利用条件を明記する。

```yaml
usage:
  unit: individual          # individual（個体）| collective（集合）| world（世界）
  alpha: opaque             # opaque | straight | premultiplied | matte-required
  matte: null                # matte が要るときはその種類（例: luminance-matte）
  editable_source: production/web/<id>/index.html   # 編集できる実体
  ae_notes: "…"
```

- `unit`: 素材が個体・集合・世界のどれとして設計されているか。集合の場合は1素材が複数個体を含む。
- `alpha`: 合成時の透過条件。`matte-required` のときは `matte` に種類を書く。
- `editable_source`: **編集できる実体**。プレビュー画像ではない。持ち込むならここが元になる。
- `ae_notes`: 持ち込むときの注意（サイズ、色、向き、矩形の原点など）。

`usage` は各素材に1つ。`status: prototyped` の素材には記入されていること（未記入分は `scripts/backfill-usage.ts` が埋める）。

### `deliverables` の2種

| `kind` | 何 | 誰の証拠か |
|---|---|---|
| `preview-pair` | 静止画と動画の組。**評価の証跡** | 評価者はこれを見る |
| `frame-sequence` / `editable-source` | **実素材**。連番の PNG、使用可能な編集可能な実体 | 受け取る人がこれを使う |

プレビューの組だけでは受け渡しとはいわない。実素材の所在と取得経路が要る。

## 2. 案（glyph-proposal）

```yaml
id: proposal-期-counter
kind: glyph-proposal
name: 4ビットカウンタによる「期」の表現
target_glyph: 期
glyph_scope: parts             # whole | parts
coverage_complete: true        # parts の場合、構成素材が文字全体対応を成立させるか
abstraction: 右側の「月」の外囲いに見える縦長の帯を、並んだ機械段の集合に置き換える
parts:
  - {asset: hero-counter-4bit, region: "右側の縦長部", contribution: 四つの機械段が右の帯になる, role: primary}
  - {asset: another-material, region: "左部", contribution: ..., role: supporting}
approach_key: counter-state-machine   # 集計補助。差異の保証ではない
status: exploring              # idea | exploring | prototyped
produced_by: agent:prod-01
created: 2026-12-08
updated: 2026-12-08
preview:
  still: assets/previews/proposals/期/counter.png
standalone_criteria:
  - 文字を見ないでも、機構として成立する
notes: ""
```

**必須キー**: `id` / `kind` / `name` / `target_glyph` / `glyph_scope` / `approach_key` / `status` / `produced_by` / `created` / `updated` / `parts` / `preview`。

**規定**

- `status: prototyped` 以上では `preview.still`（字形と素材の対応図）を必須とする。
- `glyph_scope` と `coverage_complete` は別の問いに答える。
  - `glyph_scope: whole` — 素材が**字全体**を答える。`parts` — 素材が**字の一部**を答える。
  - `coverage_complete` — `parts` のとき、**構成全体（素材＋意図的に作られた残りの部分）が
    字全体対応を成立させるか**。评审の要求はここにある。`parts` のまま数えるには
    `coverage_complete: true` が必要。
- 置換されない部分は**活的字**として置く（下絵や参照像を残さない）。それが意図的な
  造形になっていることが `coverage_complete` の根拠である。
- `parts[].asset` は実在する material の id。`region` と `contribution` は対応の説明に使う。
- `approach_key` は補助情報。同一字形の算入対象案どうしで異なることを要求するが、差異そのものを保証しない。
- `target_glyph` は対象11字のいずれか。

### `substitution` — 抽象化の単位

案が抽象化する部位は、矩形でなく**文字の実測した画**で宣言する。矩形で宣言すると、
矩形の内側にERO 사람らも-operatedControlledCrossingsが入ってしまう。

```yaml
substitution:
  unit: "「十」の横画の連なり"       # 抽象化する部位の名称
  strokes: [2, 3, 4, 5]              # 単位を構成する画の添字
  groups: [[2], [3], [4], [5]]        # 素材が一つずつ答えるまとまり（省略可）
  mode: group                         # whole | group | field | silhouette
  material: layer-architecture
  live_type: [0, 1, 6, 7, 8, 9, 10]  # 活字のまま残す画
  type_region: >-
    この部位以外は字形を実際の活字として置く。置換された部位には旧筆画を残さない。
  evidence:
    - assets/previews/proposals/た/band_architecture.reconstruction.png
```

**規定**

- `strokes` は対象文字の**実測した画の添字**。添字は
  `production/web/proposals/_lib/glyph-strokes.ts` の `charStrokes`（字全体の
  結合画の列）における位置で、`production/web/tools/glyph/stroke-index.ts` が番号を
  描画するので、見て選べる。対象文字の添字atexの範囲外は不正。
- `unit` の画の**相交する画**は、置換された領域から取り除かれる。结合画の
  交接する画素は横画が縦画より手前にある type の规矩どおり横画が所有する。
  単位に含まれない画は、自分の画素をすべて保つ。したがって縦画は切られない。
- `groups` は、素材が自分の一部で一つずつ答えるまとまり。単位が一つの部分なら
  省略してよい。
- `mode` は素材が単位に答える manner：
  - `whole` — 単位は一つの塊。素材の自分の形がその塊を埋める。
  - `group` — 単位は mandatのまとまり。素材はまとまりごとに自分の一部を置く。
  - `field` — 素材が単位を覆うfieldとして描かれ、単位の輪郭がその field を描く。
  - `silhouette` — 単位が字形全体。素材が字形の輪郭を描く。
- `live_type` は、活字のまま残す画。**置換される領域は live_type に含まれない**。
  ここが「旧筆画を残さない」の記録上の根拠になる。
- `evidence` は、指南針のない再構成像（下絵なし）。その像が単位の置き換えと
  文字全体の成立を示している。

## 3. 世界レイヤー（world-layer）

```yaml
id: world-studio-floor
kind: world-layer
name: 床と反復構造による作業空間
status: exploring
produced_by: agent:world-01
created: 2026-12-08
updated: 2026-12-08
intent: 反復する床面と機械の列が、静かな作業空間として自立する。
media: [3d]                    # 2d | 3d | print | type | abstract-space | ...
space: 遠近のある床・壁・機械列。視点は低い。
materials: [floor-grid, machine-row]
standalone_criteria:
  - 字形素材を置かなくても一つの情景として成立する
output_conditions:
  fps: 24
  resolution: 1920x1080
  alpha: opaque
  colorspace: sRGB
sources:
  - {env: blender, path: production/blender/world-studio-floor/scene.blend}
preview:
  still: assets/previews/worlds/world-studio-floor/still.png
  video: assets/previews/worlds/world-studio-floor/motion.mp4
deliverables: []
regenerate: {command: "", verified: false}
ae_execution: not-applicable
ae_evidence: []
constraints: []
```

**必須キー**: `id` / `kind` / `name` / `status` / `produced_by` / `created` / `updated` / `intent` / `media` / `materials` / `preview`。

**規定**

- `materials` は実在する material の id。
- `media` は自由語彙だが、`evaluation.md` の媒体固有 `spatial-composition` 基準を選ぶために使う。2D・印刷物・実験的タイポグラフィ・抽象的な空間分割では、遠近や床・壁を `space` に書く必要はない。
- `preview.still` と、運動を持つ場合は動画またはフレーム群を必須とする。
- `motion-relation` は静止世界では理由付き `該当なし` を認める。`independence` は中核軸であり `該当なし` にできない。

## 4. 評価 record（evaluation）

評価 record は `assets/evaluations/` 配下の種別ディレクトリに置き、評価主体のみが書く。1単位1ファイル。

```yaml
unit: hero-counter-4bit
unit_kind: material            # material | glyph-proposal | world-layer
evaluator: agent:eval-01
produced_by: agent:prod-01
evaluated_at: 2026-12-08
subject:
  sources:
    - {path: production/blender/hero-counter-4bit/scene.blend, sha256: "..."}
  spec:
    - {path: production/blender/hero-counter-4bit/record.yaml, sha256: "..."}
  previews:
    - {path: assets/previews/materials/hero-counter-4bit/still.png, sha256: "..."}
    - {path: assets/previews/materials/hero-counter-4bit/motion.mp4, sha256: "..."}
  materials: []                # proposal / world の構成素材。material は空
  compared_with: []            # distinctness のみ。{proposal: <id>, sha256: "..."}
axes:
  form: {verdict: 成立, method: still, observation: "...", evidence: [{path: ..., sha256: ...}]}
  composition: {verdict: 成立, method: still, observation: "...", evidence: [{path: ..., sha256: ...}]}
  motion: {verdict: 成立, method: video, observation: "...", evidence: [{path: ..., sha256: ...}]}
  design: {verdict: 成立, method: still, observation: "...", evidence: [{path: ..., sha256: ...}]}
  motif-embedding: {verdict: 該当なし, method: still, reason: "純粋造形素材でモチーフを持たない"}
  independence: {verdict: 成立, method: still, observation: "...", evidence: [{path: ..., sha256: ...}]}
handoff:
  readiness: incomplete        # incomplete | ready | verified
  reproducibility: unverified  # unverified | verified
  checked_by: null
  checked_at: null
  evidence: []
```

**必須キー**: `unit` / `unit_kind` / `evaluator` / `produced_by` / `evaluated_at` / `subject` / `axes` / `handoff`。

**規定**

- 各軸は `verdict` / `method` / `observation` / `evidence` を持ち、`該当なし` は `reason` を必須とする。`method` は `still` / `frames` / `video`。
- 中核軸は `該当なし` にできない。
- `成立` には `observation`・`method`・実在 evidence・sha256 一致が必要。
- `subject` の各パス・sha256 は現行ファイルと一致しなければならない。参照の追加・削除も不一致。
- `handoff.readiness: verified` は、実際に取得できた確認がある場合のみ。`handoff.evidence` と `checked_by` / `checked_at` を要求する。
- `handoff.reproducibility: verified` は別マシンで再生成を確認した場合のみ。
- 対象の変更で stale になった評価は集計時に無視する。

## 5. validator の検査（C1–C16）

| # | 検査 |
|---|---|
| C1 | 必須キーの存在、`kind` / `status` の閉集合 |
| C2 | 未知キーの拒否 |
| C3 | `id` 形式、レコード・評価ファイルが命名規約の canonical path にあること |
| C4 | `preview` / `sources[].path` / evidence の実在 |
| C5 | `成立` に observation・method・実在 evidence・sha256 一致 |
| C6 | `method` と軸種別の整合（運動軸に `still` は不可） |
| C7 | `evaluator != produced_by`（同一は warning・集計除外） |
| C8 | 同一字形の算入対象案で素材集合が同一でない |
| C9 | 同一字形の算入対象案で `approach_key` が相異なる |
| C10 | 引用する素材 id / 評価 unit が実在 |
| C11 | `.blend` / `.aep` / `.psd` が LFS 宣言されている |
| C12 | `subject` の spec / sources / previews / materials が現行と一致（追加・削除も検出）。不一致は警告とし、評価を stale として除外 |
| C13 | `distinctness` の `compared_with` が現行の同一字形案集合と一致。不一致は警告とし、評価を stale として除外 |
| C14 | `該当なし` に理由があり、中核軸が `該当なし` でない |
| C15 | `handoff verified` に取得実証（`obtain.verified` + evidence）と確認者・日時・evidence |
| C16 | `ae_execution: verified` に AE 実機の証跡。`unverified` を制作完了にしない |

**書かない検査**: 記法の検査、分類語彙の閉集合検査、探索タグの検査、全体再レンダリング、全体 E2E。

**機械的検証と視覚評価の区別**: C1–C16 は機械的に検査できる整合性のみを対象とする。造形・構図・運動・デザインの成立は機械的 fixture では判定できない。fixture が確認できるのは「未評価・stale・理由なし該当なし・中核該当なしが算入されないこと」までである。
