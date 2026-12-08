# ADR-0002: 集計台帳を commit せず CI artifact として公開する

- 状態: 採用
- 日付: 2026-12-08

## 文脈

探索の成立数（11字×3案、軸B/C/D、三状態）を追跡したい。一方で、複数の素材が並列 PR で追加されるたびに単一の集計ファイルを更新すると、全 PR が同じファイルを編集して競合する。生成物の commit は並列制作のボトルネックになる。

## 決定

- `assets/index.yaml` 等の共有台帳を作らない。集計結果を commit しない。
- `bun run coverage` でその場で集計し、CI の job summary と artifact として公開する。
- 探索完了ゲートは、release ブランチで `bun run coverage --gate` を実行して判定する。

## 帰結

- 並列 PR の競合源が減る。
- 数値の推移は release ブランチの CI artifact から辿る。ブランチ間の履歴比較はしにくい（受け入れる）。
- coverage の出力形式は機械可読（`--json`）と人間向けの両方を用意する。
