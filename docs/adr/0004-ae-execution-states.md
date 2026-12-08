# ADR-0004: AE 実行能力の欠如を `ae_execution` の3値で扱う

- 状態: 採用
- 日付: 2026-12-08

## 文脈

本環境には After Effects 本体が無く、`AfterFX.exe` / `aerender.exe` も既存の自動化経路も確認できなかった。一方、AE 向けの素材（SVG、PNG 連番、`.jsx`、導入レシピ）は Web/Blender から制作できる。AE 実機でしか確認できない機能（エクスプレッション、AE 固有のエフェクト、タイムリマップ等）と、AE に持ち込める汎用素材を同一に扱うと、不要な検証要求か、逆に未検証の主張が生じる。

## 決定

- material に `ae_execution: not-applicable | unverified | verified` を持たせる。
- `not-applicable`: Web/Blender 等で制作した AE 向け汎用素材。AE 実機検証を要求しない。
- `unverified`: AE での実行が必要な機能が未検証の AE ネイティブ素材。この機能を含む制作完了を主張できない。
- `verified`: AE 実機の証跡（`ae_evidence` の path + sha256）がある場合のみ。
- Web/Blender の代替プレビューを `verified` の根拠にしない。

## 帰結

- AE 素材の制作を止めずに、検証状態を正確に記録できる。
- 将来 AE 実行経路が利用可能になったら、`unverified` を `verified` に更新する。経路の調査結果は `docs/verification/` に残す。
- `unverified` は「不成立」でも「未受け渡し」でもない。
