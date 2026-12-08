# AE 素材の導入レシピ雛形

AE 向け素材は、AE へ投入する実体（SVG / PNG 連番 / `.jsx`）と、AE 上で組む手順を記したレシピをセットにする。**マスター合成プロジェクトは置かない。**

## 素材

- asset id: `<asset-id>`
- 実体: `<files>`
- 生成元: `production/<env>/assets/<asset-id>/`（Web / Blender 等）
- プレビュー: `assets/previews/<asset-id>/still.png`

## AE での組み方

1. 新規コンポジションを作る（素材固有の `output_conditions` に合わせる）。
2. `<files>` を読み込む。
3. レイヤー順・時間配置・必要なエフェクトを記す。
4. パラメータは record の `parameters` と対応させる。

## AE 実行状態

- `ae_execution: not-applicable` — Web/Blender で制作した汎用素材。AE 実機検証は不要。
- `ae_execution: unverified` — AE 必須機能（エクスプレッション、AE 固有エフェクト等）を含み、実機検証が未実施。
- `ae_execution: verified` — AE 実機の証跡がある。`ae_evidence` にレンダ結果・ログ・AE バージョンを記録。

AE 実機への経路は `device-mac`（After Effects 2027 / 2026、`aerender` 実行可、`@ido-bata/ae-a8n` で AE 実機を駆動できる）。`docs/verification/` の AE 記録を参照。

- AE 必須機能（エクスプレッション、AE 固有エフェクト等）を含む素材は、**AE 実機でレンダした証跡**があるまで `unverified` とする。
- Web/Blender のプレビューを `verified` の根拠にしない。
- `verified` にする場合は `ae_evidence` に AE 実機のレンダ結果（path + sha256）と AE バージョンを記録する。
