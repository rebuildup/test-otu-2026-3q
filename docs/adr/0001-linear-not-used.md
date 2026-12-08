# ADR-0001: Linear を使わず GitHub Issues / PR でリリース駆動する

- 状態: 採用
- 日付: 2026-12-08

## 文脈

`rebuildup/aude-skills` の配布 Skill には `linear-release-control` が含まれる。本プロジェクトは公開 GitHub リポジトリで、Issue / PR / release ブランチによるリリース駆動を必要とする。Linear の導入は外部依存と運用コストを増やす。

## 決定

- Linear を使わない。
- `linear-release-control` を採用しない。
- Issue / branch / PR / release の管理は GitHub と `github-delivery` の運用に一本化する。

## 帰結

- 外部サービスへの認証・secret を持たない。
- release の完了条件と承認は `docs/policies/repo-policy.md` に置く。
- Linear 固有のステータス同期は行わない。未決事項は `docs/decisions/open-questions.md` で追跡する。
