# web/tools/

素材横断で使う共有ランタイムとキャプチャ補助。

- 共有するのは、複数素材で実際に再利用するものだけ。先行実装を目的にしない。
- 共有設定の変更は専用 Issue で行う。
- キャプチャは headless Chrome。動画は実出力を確認する。

## .capture.ts — 静止画と動画プレビューを作る

Web 素材の `preview.still` と `preview.mp4` を作る。1本のソースから静止画と動画が出るので、静止画は動画の先頭フレームと必ず一致する。

```
bun run production/web/tools/capture.ts \
  --url <ページのパス> --out <出力ディレクトリ> \
  [--frames 48] [--fps 24] [--size 1280x720] [--step 41]
```

- `--step` は1フレームあたりの仮想時間（ms）。1周期を1周させるには `step ≈ 1000 / fps`。
- 出力: `preview.png`（still）/ `preview.mp4`（video）/ `frames/frame_XXX.png`。
- 同じ `--url` / `--step` / `--frames` は **等価な** フレーム列を再現する。**バイト一致ではない** （実測: `plate-field` を再生成すると still と mp4 の sha256 が変わる。Chrome の取り込み時刻が数フレーム分揺れるため）。来歴の担保はハッシュ一致ではなく再生成コマンドと証跡ログで行う（`docs/policies/evaluation.md` §7）。

**運動は JS で駆動する。** `--virtual-time-budget` はページの時計を制御するが、CSS `@keyframes` は制御しない。CSS アニメーションの要素は全フレームでほぼ同じ位置になり、**その動画には時間軸がない**。実測: JS駆動（`performance.now()` から算出）→ +21px/frame で correct。CSS `@keyframes` → 位置が揺れ続けるだけ。

動く値は必ず明示的な経過時間から算出する。

```js
const t = performance.now() - t0;                       // 経過時間
el.style.transform = `translateX(${20 + t * 0.5}px)`;    // そこから位置を決める
```

描画は `requestAnimationFrame` から `render(t)` を呼ぶ形にし、CSS は静的な見た目の指定（色・レイアウト・罫線）にだけ使う。

## .check-frames.ts — プレビューが本当に進んでいるか検証する

```
bun run production/web/tools/check-frames.ts <frames ディレクトリ> [--json]
bun run production/web/tools/check-frames.ts --reproduce <dirA> <dirB>
```

- distinct フレーム比が 0.8 以上なら「進んでいる」と判定する。差分の大きさではなく、**各フレームが別物かどうか**で判定する（画面内の小さな要素が動いても平均の灰度差はほとんど変わらないため、差分の大きさでは判定できない）。
- 同一フレームの混入数、フレーム間デルタも報告する。
- 進んでいない場合は非0で終了する。Web 素材のプレビュー生成後に一度実行する。

## .contact-sheet.ts — 素材一覧のコンタクトシート

```
bun run production/web/tools/inspect/contact-sheet.ts --out <出力ディレクトリ> [--root <repository root>]
```

`assets/previews/*/still.png` を1枚のラベル付きグリッドにまとめる。**索引であって順位付けではない**（id 順。採否の判断を含まない）。出力: `contact-sheet.png` / `contact-sheet.html` / `contact-sheet.json`。

## 並列実行について

キャプチャは複数のレーンが同時に走らせても壊れない。各 Chrome 起動は使い捨ての `--user-data-dir` を使い、フレームごとに最大3回再試行する。これが無いと、別の Chrome が動いているときに新しい起動が既存のインスタンスへ処理を委譲し、**エラーなくスクリーンショットが書かれない**（Issue #18）。
