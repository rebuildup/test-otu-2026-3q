# プレビュー索引

制作した素材の一覧を1枚匠のコンタクトシートで確認できるようにしたもの。

- `contact-sheet.png` — 全プレビューのグリッド。**索引であって順位付けではない**（id 順。採否の判断を含まない。採否は本人所管）。
- `contact-sheet.json` — 同じ内容の機械可読版（`{ units: [{ id, name, kind, glyph, still }] }`。

## 使いどころ

- どの素材が何の素材か、一覧で把握する。
- 対応図（字形と素材の対応が見える合成画像）を含めたプレビューを、個別に開いて確認する前の足掛かりにする。

## 更新

```
bun run production/web/tools/inspect/contact-sheet.ts --out deliverables/contact-sheet
cp deliverables/contact-sheet/contact-sheet.png docs/preview-index/contact-sheet.png
cp deliverables/contact-sheet/contact-sheet.json docs/preview-index/contact-sheet.json
```

個別の素材を見るときは `assets/previews/<unit-id>/still.png` と `motion.mp4` を直接開く。
