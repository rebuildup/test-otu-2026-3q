# Web 素材の雛形

- `index.html` — 素材のエントリ
- `main.js` / `main.ts` — 生成・アニメーション
- `capture.mjs` — Playwright による静止画・動画キャプチャ

## キャプチャ

```bash
node capture.mjs --out ../../assets/previews/materials/<asset-id> --seconds 4
```

Web 動画キャプチャは実行ファイルの存在確認ではなく、実際に再生可能な動画が出力できることを確認して使う（`docs/verification/2026-12-08-bootstrap-verification.md`）。
