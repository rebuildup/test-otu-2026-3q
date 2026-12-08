# Web キャプチャの時間軸検証

- 日付: 2026-12-08
- 対象: `production/web/tools/capture.ts`（Web 素材の静止画・動画プレビューを作る経路）
- 動機: 制作フェーズで「時間軸と出力fpsの一致」「古いフレームの混入防止」「時間の再現性」を確認する必要があるため。

## 1. 問い

`capture.ts` は Chrome の `--virtual-time-budget` でページを切り刻む。このとき、

1. 切り刻まれたフレームは **出力fps どおりに** 時間が進むか。
2. 古いフレームや重複フレームが混入しないか。
3. 同じ入力から同じフレーム列が再現されるか。

そして “¿ motions that move, actually move”。

## 2. 測定方法

ページは 2 種類。どちらも 640×180 の黒背景に 80×80 の青い矩形。

- **JS 駆動**: `transform = translateX(20 + t * 0.5)`、`t = performance.now() - t0`、`requestAnimationFrame` で更新。
- **CSS 駆動**: `@keyframes m { from { translateX(20px) } to { translateX(320px) } }`、`animation: m 1s linear infinite`。

キャプチャ条件は両者とも `--frames 8 --fps 24 --size 640x180 --step 41`。

各フレームを ffmpeg で 8bit grayscale に落とし、輝度 50 以上のピクセルの x 重心（円心）を測る。

## 3. 結果

| 駆動方式 | フレームごとの x 重心 | 判定 |
|---|---|---|
| **JS（`performance.now()`）** | 64 → 86 → 110 → 126 → 149 → 170 → 187 → 211 | **前進する。** 差分は +22,+24,+16,+23,+21,+17,+24，平均約 21px/frame。`step(41ms) × rate(0.5px/ms) = 20.5px` と一致する |
| **CSS `@keyframes`** | 80 → 75 → 80 → 85 → 85 → 80 → 90 → 85 | **前進しない。** 位置が1点Completedの周囲を揺れ続ける |

### 解釈

`--virtual-time-budget` が制御するのは **ページの時計** であり、CSS アニメーションを駆動するコンポジッタの時計ではない。よって CSS `@keyframes` で動かした要素は、キャプチャした全フレームでほぼ同じ位置になる。**その動画には時間軸がなく、運動の証跡にならない。**

一方 `performance.now()` のような明示的な経過時間から写像した値は、仮想時計と一致するため、フレームあたりに `step` ミリ秒だけ正しく進む。

## 4. 確定した規約

- **運動は JS で駆動する。** すべての動く値は `performance.now()`（または明示的な経過時間）から算出して描画する。描画は `requestAnimationFrame` から `render(t)` を呼ぶ形にする。
- **CSS は静的な見た目の指定（色・レイアウト・罫線）にだけ使う。**
- 1フレームあたり `step` ミリ秒で進めたいなら `step ≈ 1000 / fps` を用いる（24fps なら約 41ms）。

## 5. 再現性

**再生成は等価だが、バイト一致ではない（実測）**: `plate-field` の再生成コマンドを実行すると、生成された still と mp4 の sha256 は commit 済みとは **一致しなかった**（still `1b6505e1…` → `593d3f1a…`、mp4 `b406c4bb…` → `3080a959…`）。Chrome の取り込み時刻が数フレーム分揺れるためである。

したがって:
- 再生成の成果物は **等価** であり、**同一** ではない。
- 来歴の担保はハッシュ一致ではなく **再生成コマンドと証跡ログ** による（`docs/policies/evaluation.md` §7 も同じ区別を明記している）。
- `check-frames.ts --reproduce <dirA> <dirB>` で 2 回のキャプチャ列を 1 フレームずつ比較できる（完全一致を要求する比較）。

## 6. 追加したツール

- `production/web/tools/check-frames.ts` — 連続フレームの dHash 差分を測り、distinct フレーム数・同一フレームの混入・フレーム間デルタ・**前進の有無**を報告する。前進しない場合は非0で終了する。制作フェーズの全 Web 素材について、プレビュー生成後に一度実行する。
