# Git・CI・リリース方針（repo-policy）

`rebuildup/aude-skills` v0.15.3 の `github-delivery` に基づく **リリース駆動** を運用する。初期構築の最初の commit だけは bootstrap 例外として扱う。

## 1. ブランチ

| ブランチ | 責務 | 直接 push |
|---|---|---|
| `main` | 正式版。release からの承認済みマージのみ | 不可 |
| `release-<version>` | 複数 ticket の統合・全体 validation・完了ゲート | 可（統合のみ） |
| `ticket/<id>-<slug>` | 1単位の作業。PR の起点 | 可 |
| `eval/<id>-<slug>` | 評価レーンの作業 | 可 |

- 1つの ticket PR は1つの単位（素材・案・世界レイヤー・評価・共通設定）を対象にする。
- 評価は製作と同じ PR に混ぜない。評価レーンは別ブランチ・別 PR で行う。
- 「最終稿」「final」「master」に相当するブランチを作らない。

## 2. ticket PR の統合条件

1. CI `validate` が成功（変更ファイル + 直接参照の整合性）。
2. 変更範囲に対応する readiness と品質ゲートを満たす。
3. 共通設定を変更する場合は専用 Issue の承認がある。
4. 依存順（Issue dependency graph）に沿っている。

**通常の ticket PR の統合に本人の手動承認を要求しない。** 評価の未実施・stale は統合条件にしない。評価の鮮度は探索完了ゲートでのみ判定する。

**止めてよい条件と止めてはいけない条件**

| 止める | 止めない |
|---|---|
| schema 違反、参照切れ、sha256 不一致 | 評価が未実施 |
| 中核軸の `該当なし`、理由なし `該当なし` | 評価が stale |
| 同一字形で素材集合が同一の案 | 33案未達 |
| 取得実証なしの `handoff verified` 主張 | 素材の制作完了未達 |
| AE 実機証跡なしの `ae_execution: verified` 主張 | AE の `unverified`（通常 PR では記録として許容） |
| 共通設定の無承認変更 | |

## 3. release → main

1. release ブランチで全体 validation が成功。
2. **探索完了を宣言する release では、全11字それぞれ3案以上の `expression_established` と有効な評価がある**（`coverage --gate` の `complete: true`）。不足時は release を fail させ、main へマージしない。
3. **本人の明示承認** がある。

**初期構築と通常運用の区別**

- 初期構築の最初の commit は **bootstrap 例外** として `main` に直接置く。これは release からのマージではなく、リリース駆動の完了条件を満たしたことにもならない。
- 初期構築の着手承認を、release から main へのマージ承認に転用しない。
- 初期構築後の変更は通常の ticket PR → release → main の流れに従う。
- 初期構築の release は「基盤の完成」を対象とし、字形対応探索の完了を宣言しない。探索完了の宣言は、上記2を満たす別の release で行う。
- 探索完了を宣言する release は `release-exploration-<version>` と命名し、`coverage-gate` を明示的に作動させる。基盤 release（`release-<version>`）では作動させない。

## 4. 検証スコープ

通常の PR には **変更範囲に応じた最小十分** な検証を適用する。

- PR では変更ファイルを起点にする（`git diff --name-only`）。
- 変更ファイルそのものだけでなく、**直接影響を受ける参照先・参照元** との整合性を検査する。
  - 素材 record の変更 → それを参照する proposal / world / evaluation の `subject` sha256。
  - proposal の変更 → 同一字形の他案の `distinctness` 評価。
  - 評価の変更 → 対象 record の現行 sha256。
- 全素材の再レンダリング、全体 E2E を各 PR の完了条件にしない。
- リポジトリ全体の validation は release ブランチで実行する。

**未評価・stale の扱い**

- 評価が未実施または stale であることだけを理由に、通常の素材探索・試作・制作 PR の統合を阻止しない。
- 素材制作と視覚評価は独立した作業単位として進行できる。
- `distinctness` の再評価は影響範囲に限定する。新しい案の追加ごとに既存案すべてを同期的に再評価しない。比較対象が変わった案だけを、字形ごとの探索チェックポイントでまとめて再評価する。

**stale と不正な証跡の区別（重要）**

この2つは **別の結果** であり、混同しない。validator は severity で区別する。

| 種別 | 検査 | severity | 意味 | 通常の PR |
|---|---|---|---|---|
| **stale（鮮度の失効）** | C12（`subject` の spec / sources / previews / materials の sha256・集合の不一致）、C13（`compared_with` の不一致） | **warning** | 評価した対象のファイルが後から変わった。評価は集計から除外されるが、**記録は正しい淤跡として残っている** | 阻止しない |
| **不正な証跡** | C5（`成立` の evidence の sha256 不一致・不在・observation 欠落）、C4（evidence 実体の不在）、C6（method と軸種別の不整合）、C14（`該当なし` 理由なし・中核軸の `該当なし`）、C15（取得実証なしの handoff verified）、C16（AE 証跡なしの verified） | **error** | 評価が **存在しない、または嘘の証拠** を指している。記録自体が壊れている | **fail する** |

- stale は「**正しいが古い**」。不正な証跡は「**壊れている**」。前者は再評価で解消し、後者は証跡を作り直さない限り解消しない。
- 集計（`coverage`）は stale を除外するが、error は fail として扱われる。`coverage` の警告文（`evaluation <id>: stale (not counted)`）と validator の `FAIL` 行は別物である。

**stale と不正な証跡の区別（重要）**

この2つは **別の結果** であり、混同しない。validator は severity で区別する。

| 種別 | 検査 | severity | 意味 | 通常の PR |
|---|---|---|---|---|
| **stale（鮮度の失効）** | C12（`subject` の spec / sources / previews / materials の sha256・集合の不一致）、C13（`compared_with` の不一致） | **warning** | 評価した対象のファイルが後から変わった。評価は集計から除外されるが、**記録は正しい淤跡として残っている** | 阻止しない |
| **不正な証跡** | C5（`成立` の evidence の sha256 不一致・不在・observation 欠落）、C4（evidence 実体の不在）、C6（method と軸種別の不整合）、C14（`該当なし` 理由なし・中核軸の `該当なし`）、C15（取得実証なしの handoff verified）、C16（AE 証跡なしの verified） | **error** | 評価が **存在しない、または嘘の証拠** を指している。記録自体が壊れている | **fail する** |

- stale は「**正しいが古い**」。不正な証跡は「**壊れている**」。前者は再評価で解消し、後者は証跡を作り直さない限り解消しない。
- 集計（`coverage`）は stale を除外するが、error は fail として扱われる。`coverage` の警告文（`evaluation <id>: stale (not counted)`）と validator の `FAIL` 行は別物である。

**stale と不正な証跡の区別（重要）**

この2つは **別の結果** であり、混同しない。validator は severity で区別する。

| 種別 | 検査 | severity | 意味 | 通常の PR |
|---|---|---|---|---|
| **stale（鮮度の失効）** | C12（`subject` の spec / sources / previews / materials の sha256・集合の不一致）、C13（`compared_with` の不一致） | **warning** | 評価した対象のファイルが後から変わった。評価は集計から除外されるが、**記録は正しい淤跡として残っている** | 阻止しない |
| **不正な証跡** | C5（`成立` の evidence の sha256 不一致・不在・observation 欠落）、C4（evidence 実体の不在）、C6（method と軸種別の不整合）、C14（`該当なし` 理由なし・中核軸の `該当なし`）、C15（取得実証なしの handoff verified）、C16（AE 証跡なしの verified） | **error** | 評価が **存在しない、または嘘の証拠** を指している。記録自体が壊れている | **fail する** |

- stale は「**正しいが古い**」。不正な証跡は「**壊れている**」。前者は再評価で解消し、後者は証跡を作り直さない限り解消しない。
- 集計（`coverage`）は stale を除外するが、error は fail として扱われる。`coverage` の警告文（`evaluation <id>: stale (not counted)`）と validator の `FAIL` 行は別物である。

## 5. CI

| job | 内容 | 通常 PR | release |
|---|---|---|---|
| `validate` | C1–C16（変更ファイル + 直接参照の整合性） | fail 可 | fail 可 |
| `coverage` | 集計。job summary と artifact に公開 | 警告のみ | 警告のみ |
| `coverage-gate` | 探索完了を宣言する release / `exploration-complete` ラベル付き PR のみ。11×3 の有効評価を必須 | 実行しない | 不足時 fail |
| `test` | validator・集計・反例 fixture | fail 可 | fail 可 |
| `skills` | `skills-lock.json` と導入ファイルの一致 | fail 可 | fail 可 |

- 集計結果は **commit しない**。job summary / artifact で公開する。並列 PR の競合源を作らない。
- `coverage` の通常 PR での不足・未評価・stale は警告に留める。`exploration-complete` ラベルが付いた PR、または探索完了を宣言する release でのみ `coverage-gate` を fail 条件にする。

## 6. 並列作業の分離

同時に作業するエージェントは、次のいずれかを使う。

| 方式 | 前提 | 分離されるもの |
|---|---|---|
| 独立 clone | ディスク・認証が許す | index・作業ツリー・ブランチ・キャッシュ |
| worktree | 同一リポジトリの複数ブランチを並行作業 | index・作業ツリー・ブランチ |
| 同等の分離ディレクトリ | 実行環境が提供するサンドボックス等 | 作業ツリー・キャッシュ（index は方式に依存） |

- **ファイルが異なることを根拠に、作業環境の分離を不要と判断しない。** 共有 index・ブランチ・未コミット変更・中間生成物・キャッシュは干渉する。
- 具体的な方式は既存の実行環境に合わせて選ぶ。新規のオーケストレーション基盤は開発しない。
- 「同一単位を複数の主体が同時に編集しない」設計は維持する。作業環境の分離はその上の安全策であり、置き換えではない。

## 7. ファイル所有と共有設定

- **1単位1ファイル。** 異なる素材の作業者は異なる record を編集する。
- **評価ファイルは別ディレクトリ・別ファイル。** 製作主体と評価主体が同じファイルを編集しない。
- **共有設定**（`production/shared/`、`.gitattributes`、`mise.toml`、`.github/workflows/`、`scripts/`）は変更頻度が低い。変更する場合は専用 Issue を作り、影響範囲を明記する。
- プリセット・共有ランタイムは `production/shared/` または `production/web/tools/` に置く。素材 record は共有設定の変更を前提にしない。
- **素材1件の追加・変更で `mise.toml` を編集しない。** 再生成コマンドは素材固有のスクリプトのみに基づく（`handoff.md` §5）。素材ごとに `mise.toml` へタスクを追加すると，全资产の PR が同一ファイルを編集し，並列 PR の merge 競合の直接の原因になる。
- **素材1件の追加・変更で `mise.toml` を編集しない。** 再生成コマンドは素材固有のスクリプトのみに基づく（`handoff.md` §5）。素材ごとに `mise.toml` へタスクを追加すると，全资产の PR が同一ファイルを編集し，並列 PR の merge 競合の直接の原因になる。
- **素材1件の追加・変更で `mise.toml` を編集しない。** 再生成コマンドは素材固有のスクリプトのみに基づく（`handoff.md` §5）。素材ごとに `mise.toml` へタスクを追加すると，全素材の PR が同一ファイルを編集し，並列 PR の merge 競合の直接の原因になる。

## 8. LFS と成果物

- `.blend` / `.aep` / `.aepx` / `.psd` は Git LFS。`.gitattributes` に宣言する。
- プレビュー（PNG / MP4）は Git 管理。1ファイル 2MB 上限。
- `deliverables/` は Git 除外。成果物の取得経路は record の `obtain` と `handoff.md` で明示する。
- `lfs/`（ローカル LFS ストレージ）は commit しない。

## 9. 秘密情報・個人情報

外部依存・secret を持たない。認証情報、個人情報、外部サービスのキーを commit しない。検出時は PR を止め、Issue に記録する。

## 10. 初期構築の記録

- 初期構築の設計・レビュー対応は `docs/superpowers/specs/` に残す。
- 実測・検証結果は `docs/verification/` に記録する。
- 初期構築で未検証の項目（AE 実行経路など）は `docs/open-questions.md` と検証記録に残し、後続の release で解消する。
