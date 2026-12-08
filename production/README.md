# production/

素材の制作ソース。受け渡し成果物の作業場（`deliverables/`）とは分ける。

| ディレクトリ | 内容 |
|---|---|
| `ae/assets/<asset-id>/` | AE 向け素材のソースと導入レシピ。**マスター合成プロジェクトは置かない** |
| `blender/assets/<asset-id>/` | `.blend` と生成・レンダスクリプト |
| `blender/worlds/<world-id>/` | 世界レイヤーの `.blend` |
| `web/assets/<asset-id>/` | Web 素材（HTML / Canvas / WebGL / SVG） |
| `web/tools/` | 共有ランタイム・キャプチャ補助 |
| `shared/` | 環境横断の共通設定 |

## 原則

- 制作環境自体を目的にしない。不要な共通フレームワークや大規模な専用基盤を先行実装しない。
- 作者ファイルは編集可能な形式で保持する（`.blend` / `.svg` / Web ソース / `.jsx`）。
- パラメータは record の `parameters` に記録し、値の書き換えで再生成できる形にする。
- `.blend` / `.aep` / `.aepx` / `.psd` は Git LFS。
- 素材固有の出力条件は record の `output_conditions` に記録する。全体の出力条件（Q-001）を独断で決めない。

## 雛形

`_template/` はコピーして使う。`_template` 自体は素材ではないため record を持たない。
