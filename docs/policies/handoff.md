# 受け渡し（handoff）

受け渡しは「ファイルがある」ことではない。**制作ソース・プレビュー・再生成方法・成果物の取得経路が揃い、実際に取得できることを確認した状態** を指す。

## 1. 三状態の分離

| # | 状態 | 意味 | 判定 | 集計キー |
|---|---|---|---|---|
| 1 | 表現案としての成立 | 案が受入条件 P1–P6 を満たす | 案の3軸と構成素材の適用軸が成立 | `expression_established` |
| 2 | 素材としての制作完了 | 素材固有の品質・技術要件を満たし、利用可能な成果物が実在し、取得経路が確認済み | 適用される素材軸の成立 + `deliverables[]` の実体 + `obtain.verified: true` + `evidence` + `ae_execution` が `unverified` でない | `production_complete` |
| 3 | 受け渡し完了 | 編集可能なソースと成果物が実際に取得できる | 本節の4点 + `handoff.readiness: verified` | `handoff_complete` |

- **11字×3案の成立要件は (1) のみを対象とする。** 完成品質での素材制作や受け渡し完了を暗黙に要求しない。
- **(2) 制作完了は、成果物が存在し取得可能であることだけでは成立しない。** 適用される素材軸（品質・技術要件）の成立が必要。レンダリング成功や取得成功だけでは完了としない。
- **(3) 受け渡し完了は、取得経路の宣言だけでは成立しない。** 実際の取得確認を要求する。
- 本人による個々の素材の手動確認を、全素材の完了条件にしない。本人の責務は最終コンポジット。

## 2. 受け渡し成立の4点

1. **制作ソース**: Git 追跡下（LFS 可）。別マシンで clone できる。
2. **確認用プレビュー**: 静止画と、運動を評価できる場合の動画。Git 追跡下。1ファイル 2MB 上限。
3. **再生成方法**: repository 内で実行できるコマンドと必要な環境。`regenerate.verified` は別マシンでの再現確認結果。
4. **コンポジット用成果物の所在と取得経路**: `obtain.kind` を `lfs-source` / `regenerate` / `external` のいずれかで明示する。**宣言だけでは足りない。** 取得を実際に試行し、`obtain.verified: true` と `evidence`（取得ログ・hash・サイズ等）を残す。

**Git 除外されたローカルディレクトリへのパスだけでは受け渡し成立とみなさない。** `deliverables/` は作業場であり、取得経路は 4点で明示する。

## 3. 取得経路ごとの確認

| `obtain.kind` | 確認方法 | `verified: true` の条件 |
|---|---|---|
| `lfs-source` | 別 clone で `git lfs fetch` と `git lfs checkout` を実行 | 実体が取得できた |
| `regenerate` | 別マシンで `regenerate.command` を実行 | 成果物が再生成され、`reproducibility: verified` を満たす |
| `external` | 別セッションまたは別マシンから取得 | URL・パスの記載だけでなく、実際に取得できた |

### 再生成は「等価」であって「同一」ではない

Web 素材の再生成コマンドを実行すると、生成された still / mp4 の sha256 は commit 済みと **一致しない**（実測: `plate-field` の still は `1b6505e1…` → `593d3f1a…`、mp4 は `b406c4bb…` → `3080a959…`）。Chrome の取り込み時刻が数フレーム分揺れるためである。

したがって:

- `obtain.verified: true` は **同一バイト** ではなく、**取得経路が実際に成果物を生成する** ことを意味する。
- 来歴の担保はハッシュ一致ではなく **再生成コマンドと証跡ログ** による（`evaluation.md` §7 と同じ区別）。
- 再生成は commit 済みのプレビューを上書きしてはならない。検証が生成した成果物は作業場に置き、commit 済みの blob が参照元である（`scripts/restore-previews.ts` が復元する）。

### 証跡ログの置き場所

取得の実証は **素材ごとの** `production/<env>/assets/<asset-id>/evidence/handoff.log` に置く。1素材1ファイルなので、並列レーンが同じファイルを競合して編集しない。共有設定（`production/shared/` など）には置かない。

## 4. AE 素材

- AE 素材の `ae_execution` は (2)(3) とは独立した状態である。
- **`unverified` は「未検証」であり「不成立」でも「未受け渡し」でもない。** ただし、AE での実行が必要な機能を含む制作完了を主張できない。
- `verified` は AE 実機の証跡がある場合のみ。**Web/Blender の代替プレビューを根拠にしない。**
- Web/Blender 等で制作した AE 向けの汎用素材は `not-applicable` とし、不要な AE 実機検証を一律に要求しない。
- AE 素材の提供形態は (a) AE へ投入する実体（SVG / PNG連番 / `.jsx`）、(b) AE 上で組む手順を記した導入レシピ、(c) 同一ソースから Web/Blender 経路で取得した静止画プレビュー、の3点。

## 5. 再生成コマンド

- `regenerate.command` は repository 内で実行できること。
- **再生成コマンドは素材固有のスクリプトだけに基づく。共有設定（`mise.toml`）を編集してはならない。**
  - 理由: `mise.toml` は共有設定であり、素材ごとにタスクを追加すると，全素材の PR が同一ファイルを編集することになり，並列 PR の merge 競合の直接の原因になる。共通タスク（`validate` / `coverage` / `test` / `check:skills`）だけが `mise.toml` にあるべきである。
  - 推奨形: 素材自身のパスに置くスクリプトを直接呼ぶ。例 `bun run production/web/assets/<asset-id>/render.ts` / `blender -b production/blender/assets/<asset-id>/scene.blend -P production/blender/assets/<asset-id>/render.py`。
  - 共通ランタイムが必要なら `production/shared/` または `production/web/tools/` に置く（読み取り専用の参照であり，素材 PR が編集しない）。
- 別マシン再現を確認するまでは `regenerate.verified: false` を保持する。

## 6. 検証との関係

- C15 は `handoff.readiness: verified` のとき、対象 material のいずれかの deliverable が `obtain.verified: true` と evidence を持ち、評価側にも `checked_by` / `checked_at` / evidence があることを要求する。
- C16 は `ae_execution: verified` に AE 実機の証跡を要求し、`unverified` の素材を制作完了に算入しない。
- 集計（`coverage`）は `production_complete` と `handoff_complete` を別々に数える。
