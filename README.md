# test-otu-2026-3q

**素材制作リポジトリ**。最終映像を完成させる場所ではなく、最終映像に使われうる **独立した素材・字形対応案・世界レイヤー** を、並列に探索・制作・評価する場所である。

- 対象11字: 期・末・試・験・お・疲・れ・様・で・し・た
- 字形対応案: 各字 **3案以上**、合計 **33案以上**
- 探索軸: A 字形対応案 / B 字形非依存素材 / C 世界構成素材 / D 独立した世界レイヤー
- 制作環境: Blender / Web / AE 向け素材（本環境に AE 実行環境は無い）

設計とレビュー対応は [`docs/superpowers/specs/`](docs/superpowers/specs/) にある。

## 現在の状態

初期構築済み。探索は未着手（字形対応案 0/33、評価 0 件）。この状態は **探索完了ではない**。

## クイックスタート

依存パッケージは無い。`bun` があれば動く。

```bash
bun run validate        # schema・参照・評価の整合性（C1–C16）
bun run coverage        # 探索の集計。通常は警告のみ
bun test                # validator / coverage / 反例 fixture
bun run check:skills    # 導入スキルの完全性
```

`bun run coverage --gate` は探索完了を宣言する経路でのみ使う。11字それぞれ3案以上の有効な `expression_established` が無ければ exit 1 する。

## ディレクトリ

```
AGENTS.md                     root contract（作業前に必ず読む）
docs/
  policies/                   7つの正本（責務・制作・探索・評価・仕様・受け渡し・Git）
  brief/creative-brief.md     制作ブリーフ（復元・非規範）
  decisions/open-questions.md 未決事項 Q-001〜Q-008
  adr/                        設計判断
  verification/               実測・検証の記録
  superpowers/specs/          設計書・レビュー対応
assets/
  records/                    素材 record
  proposals/                  字形対応案
  worlds/                     世界レイヤー
  evaluations/                評価（評価主体のみが書く）
  previews/                   静止画・動画
production/
  ae/assets/                  AE 向け素材ソースと導入レシピ（master は置かない）
  blender/assets/             .blend とスクリプト
  blender/worlds/
  web/assets/                 Web 素材
  web/tools/                  共有ランタイム
  shared/                     環境横断の共通設定
scripts/                      validator / coverage / vendored-skills-contract
tests/                        bun test・反例 fixture
deliverables/                 Git 除外。成果物の作業場
```

## 素材を作る手順（最短）

1. 自分の作業レーン用に独立 clone / worktree を用意する。
2. `assets/records/<asset-id>.yaml` を書く。`production/` にソースを置く。
3. プレビューを `assets/previews/<asset-id>/` に出力する。2MB 上限。
4. `bun run validate` を通す。
5. 別レーンの評価主体に評価を依頼する。評価は `assets/evaluations/<asset-id>.yaml` に置かれる。
6. 通常 PR を出す。未評価でも PR は統合できる。評価が付くと集計に算入される。

## ライセンス

未確定（Q-004）。
