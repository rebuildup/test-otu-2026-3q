# AGENTS.md — 制作リポジトリの root contract

このリポジトリは、最終映像の完成を目的としない。**素材・字形対応案・世界レイヤーを、独立した映像表現として並列に探索・制作・評価する**ための制作リポジトリである。

作業を始める前に、この文書と下記の正本を読む。ここに書かれた禁止事項は、初期構築時だけでなく、後続のすべての素材制作タスクへ恒久的に適用する。

## 正本（policy documents）

| 領域 | 正本 | 内容 |
|---|---|---|
| 責務境界 | [`docs/policies/agent-boundary.md`](docs/policies/agent-boundary.md) | エージェントが担当する範囲・本人所管の範囲 |
| 制作原則 | [`docs/policies/expression-principles.md`](docs/policies/expression-principles.md) | 独立成立・抽象化と置換・世界レイヤー・多様性 |
| 探索要件 | [`docs/policies/exploration.md`](docs/policies/exploration.md) | 11字×3案、軸B/C/D、未確定の扱い |
| 評価要件 | [`docs/policies/evaluation.md`](docs/policies/evaluation.md) | 4値判定、評価軸、主体分離、鮮度 |
| 素材仕様 | [`docs/policies/asset-spec.md`](docs/policies/asset-spec.md) | material / proposal / world-layer / evaluation の schema |
| 受け渡し | [`docs/policies/handoff.md`](docs/policies/handoff.md) | 制作完了と受け渡し完了、取得・再生成の実証 |
| Git・CI | [`docs/policies/repo-policy.md`](docs/policies/repo-policy.md) | ブランチ、PR、release、検証スコープ、作業分離 |

制作の背景（採否を確定しない）は [`docs/creative-brief.md`](docs/creative-brief.md)。
未決事項は [`docs/open-questions.md`](docs/open-questions.md)。
設計判断は [`docs/adr/`](docs/adr/)。

## 最初に読む順序

1. `docs/policies/agent-boundary.md` — 何をしてよく、何をしてはいけないか。
2. `docs/policies/asset-spec.md` — 記録の書き方。
3. `docs/policies/evaluation.md` — 評価の書き方と、成立数に算入される条件。
4. 自分の作業に対応する policy（探索・制作・受け渡し・Git）。

## 恒久ルール

### 担当する

- 素材探索、素材設計、素材制作（2D / 3D / Web / AE 向け素材）、制作主体自身による実出力の視覚自己確認と改善、独立評価、記録、探索進捗の集計。
- 素材内の局所的な構図・カメラ・照明・運動・配色。

### 担当しない（本人所管）

- 映像全体のコンセプト、素材の最終採否・配置、絵コンテ・カット構成、最終組版、全体のカメラ・音楽同期、最終コンポジット。
- 境界外の要求を受けたら、決定済みとして扱わず、未決として記録する。

### 禁止

- **採用候補・本命・有力・推奨・暫定採用の区別を作らない。** schema に優先度・順位・採用区分のフィールドを追加しない。過去の例（4ビットカウンタ、開いた本など）を新規案より優先しない。
- **「最終稿」「final」「master」に相当するディレクトリ・ブランチ・成果物を作らない。** `production/ae/` にマスター合成プロジェクトを置かない。
- **製作主体が自分の評価を書かない。** `assets/evaluations/` は評価主体だけが書く。
- **自己視覚フィードバックなしに制作物を手放さない。** 制作主体自身が実出力（実寸静止画・引き縮尺の全体像・時間表現の実動画または連続フレーム）を視認し、字形崩壊・極細/不均衡・背景同化・抽象化不足を自ら検知・改善する。独立評価者への丸投げをしない。
- **視覚評価なしに成立を主張しない。** レンダリング成功・ファイル存在・schema 準拠は成立の証明ではない。
- **Web/Blender の代替プレビューを AE 実機の検証証跡にしない。**
- **取得経路の宣言だけで受け渡し完了にしない。** 実際に取得できることを確認する。
- **単一案・単一素材で探索完了を宣言しない。**

### 並列作業

- 同時に作業するエージェントは、独立 clone・worktree・同等の分離ディレクトリのいずれかを使う。ファイルが違うことだけを理由に分離を省略しない。
- 1単位1ファイル。異なる素材の作業者は異なる record を編集する。
- 評価ファイルは製作 record と別ファイル・別ディレクトリ。
- 共有設定（`production/shared/`、`.gitattributes`、`mise.toml`、CI）の変更は専用 Issue で行う。
- 集計結果（`coverage`）は commit しない。CI の job summary / artifact で公開する。

### 評価の鮮度と通常 PR

- 評価が未実施・stale であることだけを理由に、通常の素材探索・試作・制作 PR の統合を止めない。
- `distinctness` の再評価は影響範囲に限定し、字形ごとの探索チェックポイントでまとめて行う。
- 未評価・stale は **探索完了ゲートでのみ** fail 条件になる。

## 作業環境

- Blender 5.3（headless 可）、Chrome headless、Playwright 1.65.2、ffmpeg が利用可能。
- After Effects は本環境に無い。AE 実行経路は [`docs/verification/2026-12-08-bootstrap-verification.md`](docs/verification/2026-12-08-bootstrap-verification.md) を読む。AE 必須機能が未検証なら `ae_execution: unverified` とし、その機能を含む制作完了を主張しない。
- ツール: `bun`（scripts / tests）、`git` / `git-lfs` / `gh`、`mise`。

## 検証コマンド

```bash
bun run validate          # C1–C16
bun run coverage          # 集計（通常は warning のみ）
bun run coverage --gate   # 探索完了ゲート（11×3 未達なら fail）
bun test                  # validator・集計・反例 fixture
bun run check:skills      # vendored skills と skills-lock.json の一致
```

## リリース駆動

- 通常の ticket PR は、変更範囲の検証と品質ゲートを満たせば、本人の手動承認なしで統合してよい。
- `release-<version>` → `main` のマージは **本人の明示承認** を必要とする。初期構築の着手承認を、この承認に転用しない。
- 詳細は [`docs/policies/repo-policy.md`](docs/policies/repo-policy.md)。
