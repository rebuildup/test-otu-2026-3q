# assets/

制作単位の record とプレビュー。schema の正本は [`docs/policies/asset-spec.md`](../docs/policies/asset-spec.md)。

| ディレクトリ | 内容 | 書く主体 |
|---|---|---|
| `records/<asset-id>.yaml` | 素材 material | 製作主体 |
| `proposals/<proposal-id>.yaml` | 字形対応案 | 製作主体 |
| `worlds/<world-id>.yaml` | 世界レイヤー | 製作主体 |
| `evaluations/<unit-id>.yaml` | 評価。1単位1ファイル | **評価主体のみ** |
| `previews/<unit-id>/` | 静止画・動画。1ファイル 2MB 上限 | 製作主体 |

## ルール

- 1単位1ファイル。ファイル名は `<id>.yaml`。単位ディレクトリと `kind` を一致させる。
- 評価は対象 record と別ファイル。製作主体は `evaluations/` を編集しない。
- プレビューは Git 管理。`.blend` / `.aep` / `.aepx` / `.psd` は LFS。
- 集計結果（index 相当）は置かない。`bun run coverage` で求める。

## 最初の素材を作るまで

`records/` は空である。素材を作った時点で `bun run validate` が schema と参照を検査する。評価が無い素材は「未評価」であり、探索の成立数には算入されない。通常 PR は未評価でも統合できる。
