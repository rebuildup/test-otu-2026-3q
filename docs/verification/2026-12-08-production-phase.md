# 制作フェーズの検証結果

- 日付: 2026-12-08
- 対象: 素材探索・制作フェーズ（Issue #6 / #7 / #8 / #13 / #14 の各制作レーン、Issue #23 の AE ネイティブ素材）
- 前提: `docs/policies/` が正本。判定手段の区分（機械的／視覚評価）は設計書 §0.1 に従う。

## 1. 受け渡し（handoff）の実証

### 1.1 方法

`docs/policies/handoff.md` §3 は、`regenerate` 経路について「**別マシンで `regenerate.command` を実行し、成果物が再生成されることを確認する**」ことを `verified: true` の条件にしている。宣言だけでは足りない。

そこで `scripts/handoff-verify.ts` を追加し、25素材すべての再生成コマンドを **実際に実行** した。

1. 各素材の `regenerate.command` を実行する（素材固有のコマンドであり、共有設定は編集しない）。
2. 実行結果（exit code、所要時間、生成されたプレビュー対の sha256 と size）を、素材ごとの `production/<env>/assets/<asset-id>/evidence/handoff.log` に記録する。1素材1ファイルなので、並列レーンが同じファイルを競合して編集しない。
3. 生成されたプレビューは commit 済みと **バイト一致しない**（§1.3）。したがって検証実行は commit 済みのプレビューと証跡を **上書きしない**。`scripts/restore-previews.ts` が commit 済みの blob を復元する。

### 1.2 結果

各素材の結果は `production/<env>/assets/<asset-id>/evidence/handoff.log` に残っている。サマリ: **23 / 25 成功**。

- Web 素材（`bun run production/web/assets/<id>/render.ts`）: **成功**。静止画と動画が生成され、プレビューとして commit されている。
- Blender 素材: 初回は **Blender が PATH に無く** 記録どおりには実行できなかった（§3.4）。`production/blender/lib/blender.ts` で解決し、**再検証で成功**した。
- AE ネイティブ素材: **再検証はモーダルにより失敗**（§2.2）。初回の24フレーム描画は成功しており、その証跡が commit されている。

反映後の集計（`bun run coverage`）:

| 指標 | 値 |
|---|---|
| `production_complete` | **24 / 25** |
| `handoff_complete` | **23 / 25** |
| `glyph-independent materials` | 4 |
| `world-structure materials` | 4 |
| world layers | 1（評価は成立。構成素材の hash 変更により stale だったものを再束縛して算入する） |

### 1.3 再生成は「等価」であって「同一」ではない（実測）

`plate-field` の再生成コマンドを実行した結果:

| ファイル | commit 済み | 再生成後 |
|---|---|---|
| `still.png` | `1b6505e1…` | `593d3f1a…` |
| `motion.mp4` | `b406c4bb…` | `3080a959…` |

Chrome の取り込み時刻が数フレーム分揺れるためである。 visuels な内容は同じだが、バイトは一致しない。

したがって:

- `obtain.verified: true` は **同一バイト** ではなく、**取得経路が実際に成果物を生成する** ことを意味する。
- 来歴の担保はハッシュ一致ではなく **再生成コマンドと証跡ログ** による（`evaluation.md` §7 と同じ区別）。
- この事実は `production/web/tools/capture.ts` のヘッダ、`production/web/tools/README.md`、`docs/verification/2026-12-08-capture-timing.md` の3箇所で、旧い「同じ入力から同じフレーム列を再現する」という記述を訂正済み。

**重要な副作用**: 検証実行がプレビューを上書きしたままになると、プレビューの sha256 に绑定された評価が **stale** となり、素材が静かに成立数から落ちる（実測: 検証中の時点で `exploration: INCOMPLETE` になった）。復元ステップは必須である。

## 2. AE 実行経路の实证

### 2.1 実証できたこと

`device-mac`（macOS 27.2.1）上で、**実物の After Effects** を駆動して AE ネイティブ素材を制作し、レンダした。

- 環境: After Effects 2027（`27.0x78`）、`aerender 27.0x78`、`@ido-bata/ae-a8n` 0.7.0。
- 経路: `ssh device-mac` → `AfterEffects.launch()` → `project.createComp()` → `comp.addTextLayer()` → `layer.effects.apply("ADBE Gaussian Blur 2")` → フレームごとに `fx.parameter("ADBE Gaussian Blur 2-0001").set(value)` → `comp.renderFrame(f)`。
- 成果: 24フレーム（960×540 / 24fps）を **After Effects 自身がレンダ** した PNG。証跡は `production/ae/assets/aefield-soft-focus/evidence/build.log` と `assets/previews/aefield-soft-focus/still.png` で、記録の `ae_evidence` の sha256 と一致する。
- `ae_execution: verified`。**Web/Blender の代替プレビューは根拠に使っていない。**

途中で判明した実装上の要点:

- AE のパラメータ表示名は日本語（`ブラー`）だが、**`matchName`（`ADBE Gaussian Blur 2-0001`）は安定**。表示名でパラメータを選ぶと別物（`ブラーの方向`）を掴む。
- AE は前セッションのプロジェクト項目を保持するため、**コンポジション名は実行ごとに一意**にする必要がある（`aefield` のままにすると `an item named 'aefield' already exists` で失敗する）。
- AE の起動は cold start で約2.5分かかる。タイムアウトを短くすると「起動に失敗した」と誤診する。
- `aerender` のフラグは AE 2027 で `-R` / `-o` ではなく `-output` / `-OMtemplate`。

### 2.2 再検証で残ったブロッカー（本人しか実施できない操作）

AE ネイティブ素材の **再レンダ** は、15フレーム進んだところで AE のモーダルに遮られて失敗した。

```
ERROR After Effects did not answer effect.setParameter within 240000ms;
a modal window may be blocking After Effects
```

`ae-a8n doctor` 自身が同一の現象を `A8N-PERM-008` として報告している: **AE 26.5+ は未承認のスクリプトを modal で拒否する**。`doctor` が提示する remediation は次のとおり。

1. `device-mac` 上で After Effects を開き、**Settings > Scripting & Expressions** で
   - **Allow Scripts to Write Files and Access Network** を有効にする
   - 警告された **セッションのステージングフォルダを承認** する
2. 承認の粒度（フォルダ単位かスクリプト単位か）は未測定（`doctor` の `A8N-PERM-008`、issue #125）。

**これが現時点で本人しか実施できない唯一の操作** であり、他の素材制作（Web / Blender）は停止しない。初回には1回きりの GUI 承認が必要で、承認後は同一セッションフォルダで自動実行される。

なお **初回の24フレーム描画は成功している**。上のブロッカーは「再レンダの連続性」についてのものだけで、経路が存在することの証明は既に取れている。

## 3. 制作フェーズで発見した不具合と、その対処

いずれも制作側が作った物の欠陥ではなく、**共有の道具と記録の欠陥**であり、いずれも「直说出来ない」类型的ものであった。

| # | 発見 | 影響 | 対処 |
|---|---|---|---|
| 1 | `capture.ts` が、**別の Chrome が動いているとエラーなくスクリーンショットを書かずに失敗**する（既定プロファイルのロック。起動が既存のインスタンスへ処理を委譲する） | 5レーンの並列実行で毎.captureが不安定化し、2レーンが検証ループに入った | 起動ごとに使い捨ての `--user-data-dir` を使い、フレームごとに最大3回再試行（Issue #18 / PR #19） |
| 2 | `check-frames.ts` が **dHash** で判定していたため、大画面の中の小さな要素の移動を「前進なし」と誤判定（実測: distinct 6/6 なのに advancing=NO） | 運動が正しい素材が不合格と誤られる | 判定を **distinct フレーム比**（0.8 以上）に変更。差分の大きさは情報として残す。`ffprobe` 依存も削除（Issue #18） |
| 3 | 运动を **CSS `@keyframes`** で書くと、キャプチャの仮想時計で進まない（実測: JS駆動は +21px/frame で正確、CSS は位置が揺れ続けるだけ） | 動画の証跡に時間軸がない | 規約を明記（`capture.ts` ヘッダ、`tools/README.md`、`capture-timing.md`）。運動は JS で経過時間から算出する |
| 4 | Blender 素材の `regenerate.command` が `blender -b ...` だが、**Blender は PATH に無く**、記録どおりには実行できなかった | 2素材の取得経路が未実証 | `production/blender/lib/blender.ts` を追加（PATH・既知のインストール先・`BLENDER_BIN` の順で解決）し、2記録のコマンドを更新 |
| 5 | AE のコンポジション名が実行ごとに同じで、**前回の項目と衝突して失敗** | AE ネイティブ素材の再レンダが不可 | コンポジション名を実行ごとに一意化 |
| 6 | 検証実行が commit 済みのプレビューを上書きすると、**プレビューの sha256 に绑定された評価が stale** になり、素材が静かに成立数から落ちる | 検証が成功后 coverage が INCOMPLETE に化ける | `scripts/restore-previews.ts` を追加し、検証後に commit 済み blob を復元する |

## 3.5 最終集計

`bun run coverage`（探索完了ゲート `bun run coverage --gate` は exit 0）:

```
glyph coverage (expression_established / 3):
  期: 3/3 OK   末: 3/3 OK   試: 3/3 OK   験: 3/3 OK   お: 4/3 OK
  疲: 3/3 OK   れ: 3/3 OK   様: 3/3 OK   で: 3/3 OK   し: 3/3 OK   た: 3/3 OK
glyph-independent materials: 4
world-structure materials:   4
world layers:                1
handoff: materials=25 production_complete=24 handoff_complete=23
exploration: COMPLETE
```

`validator: 0 error(s), 0 warning(s)` / `bun test`: 63 pass, 0 fail。

### 字ごとの成立数

| 字 | 成立 | 未評価 | 不成立 | 字全体でない案 |
|---|---|---|---|---|
| 期 | **3** | 0 | 0 | 3 |
| 末 | **3** | 0 | 0 | 2 |
| 試 | **3** | 0 | 0 | 3 |
| 験 | **3** | 0 | 0 | 3 |
| お | **4** | 0 | 0 | 0 |
| 疲 | **3** | 0 | 0 | 3 |
| れ | **3** | 0 | 0 | 0 |
| 様 | **3** | 0 | 0 | 3 |
| で | **3** | 0 | 0 | 0 |
| し | **3** | 0 | 1 | 0 |
| た | **3** | 0 | 0 | 0 |

「字全体でない案」は `glyph_scope: parts` かつ `coverage_complete: false` の案で、**字全体への対応を成立させていないため設計上一次にも数えない**（`proposalEstablished` の規定）。これらは同じ字の別案として制作されたものだが、字全体には使われない。

### 評価の再判定で見つかった不整合（要検討）

| 字 | 内容 |
|---|---|
| 期 | `allocslots` と `memmesh` が対応図の「抽象形状」パネルを **ピクセル同一** で共有（図のテンプレートの使い回し）。素材パネルは別（琥珀の縦スロット列 / シアンの2D格子） |
| 様 | `taxwhole` と `wavewhole` が「抽象形状」パネルと字形パネルを **ピクセル同一** で共有（同じ shape key を同じ領域に使っている）。同一字形でこの抽象形状が2案で使われるのはこの字だけ |
| 疲 | `heapfrag` と `heapload` はどちらも断片化として字形を捉えており、表現は決定的に異なる（断片が **結合する** / **結合しない**）が、記述上は重複に見えうる |
| 験 | `mapweb` は `glyph-fit: 不成立`。極座標の複素写像という読みはどの対称字形にも適用できるため、験 に固有な必然性が乏しい |
| し | `rootfork` は `glyph-fit: 不成立`。し の二画は連結していないため、「枝分かれ点」という読みが持ち越される |

いずれも「素材と運動則は決定的に異なる」ため `distinctness` は成立としたが、**対応図の作り込みが同じ手仕事になっている**。図の列だけ読んでも別物に見えないPairsが2組ある。

## 4. 並列制作

別文書を参照: [`2026-12-08-parallel-execution.md`](./2026-12-08-parallel-execution.md)。

## 5. 残っている未確定

`docs/decisions/open-questions.md` を参照。制作フェーズで新たに生じたもの:

- **Q-009** AE 実レンダーの連続性（§2.2）。初回の描画は成功し証跡あり。再レンダは AE のモーダルに遮られる。
- **Q-012** Web プレビューの bit 再現性。**未確定ではなく「同一ではない」と確定**した（§1.3）。来歴は再生成コマンドと証跡ログで担保する。
