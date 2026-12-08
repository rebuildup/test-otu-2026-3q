# assets/

案・評価・プレビューの集約先。素材・世界レイヤーの record は制作ソースと同じ `production/<env>/<id>/record.yaml` に置く。schema の正本は [`docs/policies/asset-spec.md`](../docs/policies/asset-spec.md)。

| ディレクトリ | 内容 | 書く主体 |
|---|---|---|
| `proposals/<字形>/<slug>.yaml` | 字形対応案。id は `proposal-<字形>-<slug>` | 製作主体 |
| `evaluations/materials/...` | 素材の評価。env・role で階層化 | **評価主体のみ** |
| `evaluations/proposals/<字形>/<slug>.yaml` | 案の評価 | **評価主体のみ** |
| `evaluations/worlds/<slug>.yaml` | 世界レイヤーの評価 | **評価主体のみ** |
| `previews/materials/<id>/` | 素材の静止画・動画 | 製作主体 |
| `previews/worlds/<id>/` | 世界レイヤーの静止画・動画 | 製作主体 |
| `previews/proposals/<字形>/<slug>.png` | 案の対応図（1枚） | 製作主体 |

## ルール

- パスは命名から一意に決まる（`production/<env>/<id>/record.yaml`、proposal / evaluation の階層規約）。validator の C3 が照合する。
- 評価は対象 record と別ファイル。製作主体は `evaluations/` を編集しない。
- プレビューは Git 管理。`.blend` / `.aep` / `.aepx` / `.psd` は LFS。
- 集計結果（index 相当）は置かない。`bun run coverage` で求める。

## 証跡ログ

取得経路の実証は **素材ごとの** `production/<env>/<asset-id>/handoff.log` に置く。1素材1ファイルなので、並列レーンが同じファイルを競合して編集しない。共有設定には置かない。

## 現在の状態

素材 record は `production/` 配下に26件、`proposals/` に52案、世界レイヤー record は `production/` 配下に2件ある。`bun run validate` が schema と参照を検査し、`bun run coverage` が成立数を集計する。評価が無い素材は「未評価」であり、成立数には算入されない。通常 PR は未評価でも統合できる。

素材一覧は **コンタクトシート** で視覚的に確認できる（`docs/preview-index/`）。索引であって順位付けではない。
