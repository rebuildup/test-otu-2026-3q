# 初期構築の検証結果

- 日付: 2026-12-08
- 対象: `test-otu-2026-3q` 初期構築（設計書 `docs/superpowers/specs/2026-12-08-project-bootstrap-design.md` §13.2）
- 判定手段の区分: **機械的**（fixture / コマンドで Pass/Fail が決まる）と **視覚判断**（評価主体の判断でしか決まらない）を区別して記録する（設計書 §0.1）。

## 1. 結果サマリ

| # | 検証項目 | 判定手段 | 結果 |
|---|---|---|---|
| V1 | リポジトリが public、初期ブランチ `main` | 機械的 | **PASS**（§3.1） |
| V2 | 採用 Skill の実 file と `skills-lock.json` が commit され hash 一致 | 機械的 | **PASS**（§3.2） |
| V3 | 採用版・tag commit が配布元の最新正式版と一致 | 機械的 | **PASS**（§3.3） |
| V4 | validator が C1–C16 を検査する | 機械的 | **PASS**（§3.4） |
| V5 | 反例 E1–E14 が誤判定を通過しない | 機械的 | **PASS**（§3.5） |
| V6 | 7正本が存在し AGENTS.md から到達できる | 人の確認 | **PASS**（§3.6） |
| V7 | 案の集計単位が案であること、重複計上が起きない | 機械的 | **PASS**（§3.4） |
| V8 | `.aep`/`.blend` が LFS pointer、成果物が混入していない | 機械的 | **PASS**（§3.7） |
| V9 | 秘密情報・個人情報を含まない | 機械的 | **PASS**（§3.8） |
| V10 | ADR 4本が一貫し、方針文書と矛盾しない | 人の確認 | **PASS**（§3.6） |
| V11 | 制作ブリーフが保存され、§2 と §5 から参照可能 | 人の確認 | **PASS**（§3.6） |
| V12 | 成立・制作完了・受け渡し完了が別状態として集計される | 機械的 | **PASS**（§3.4） |
| V13 | 制作ソース変更・比較案追加で旧評価が stale になり算入されない | 機械的 | **PASS**（§3.4） |
| V14 | 探索完了ゲートが 11字×3案未達で fail する | 機械的 | **PASS**（§3.5） |
| V15 | AE 実行経路の特定と doctor による事前診断 | 機械的 | **PASS**（§4.1）／実レンダーは **未成立**（§4.2） |
| V16 | Web 動画キャプチャが実出力できる | 機械的 | **PASS**（§4.3） |
| V17 | 中核軸を `該当なし` にした評価が算入されない | 機械的 | **PASS**（§3.4） |
| V18 | 未評価・stale の評価が通常 PR の統合を阻止しない | 機械的 | **PASS**（§3.5） |
| V19 | worktree 分離で2レーンが並行動作しても干渉しない | 機械的＋人 | **未実施**（§4.4） |
| V20 | 採用 Skill が27個で lock の hash が全件一致 | 機械的 | **PASS**（§3.2） |
| V21 | CI が main で green | 機械的 | **PASS**（§3.9） |

**未実施・未成立は、そのまま未決として残す。** 偽の緑にしない。

---

## 2. 環境の実測（【検証済】）

| 項目 | 実測値 |
|---|---|
| OS | Windows 11 Home 10.0.29716 |
| git / git-lfs | 2.55.0.windows.5 / 3.7.1 |
| bun / node | 1.4.5 / 26.14.0 |
| mise / gh | 2026.11.7 / 2.106.1（`rebuildup` で認証済） |
| Blender（ローカル） | 5.3.0（`C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`） |
| Chrome（ローカル） | headless キャプチャ動作確認済 |
| ffmpeg / ffprobe | ffmpeg 2022-07-14（**ffprobe は未導入**。MP4 の検証は `ffmpeg -i ... -f null -` で行う） |
| After Effects（ローカル） | **不在**。`C:\Program Files\Adobe\Adobe After Effects 2026\` は Support Files のみ |
| 画像読み取り（視覚評価） | 可（レンダー出力・キャプチャ出力の双方を目視確認した） |

### 2.1 ホスト群

| ホスト | 到達 | After Effects | 備考 |
|---|---|---|---|
| `device-mac` (macOS 27.2.1) | 1147ms | **AE 2026 (26.5.3x9) / 2027 (27.0x78)**、`aerender` 実行可能 | Blender.app、487GiB 空き、ffmpeg 無し |
| `device-windows` | 371ms | 不在（`AfterFX.exe`/`aerender.exe` 0 件） | Blender Foundation あり |
| `device-wsl` | 167ms | 同上（同一ホストの `/mnt/c`） | |
| `device-lab-win` | **不可** | — | 連続 43 回タイムアウト |

---

## 3. 機械的検証

### 3.1 V1 リポジトリと初期ブランチ

```
$ gh repo view rebuildup/test-otu-2026-3q --json name,visibility,defaultBranchRef
{"name":"test-otu-2026-3q","visibility":"PUBLIC","defaultBranchRef":"main"}
```

### 3.2 V2 / V20 導入 Skill の hash 契約

```
$ bun run check:skills
ok   agent-recovery	rebuildup/aude-skills@43d6393ba5bc	...
ok   worktree-workflow	rebuildup/aude-skills@43d6393ba5bc	2dc96ab4db35
ok   writing-discipline	rebuildup/writing-skills@15b4c08344be	416298fe07a2
vendored-skills: 27 skill(s), 0 error(s)
```

27 個すべてが `skills-lock.json` の `computedHash` と一致し、lock の `commit` が配布元の公式ピンと一致する（`scripts/vendored-skills-contract.ts` が公式ピン表と照合する）。

### 3.3 V3 採用版と tag commit

| 配布元 | 採用版 | tag commit | 配布元での確認 |
|---|---|---|---|
| `rebuildup/aude-skills` | v0.15.3（Latest） | `43d6393ba5bc2fe62df3123ccea9492ce51c4b04` | `gh api repos/rebuildup/aude-skills/releases/latest` |
| `rebuildup/design-skills` | v0.7.1（Latest） | `5ca210a1b8a72ec3857a50caf7f25971b1b111b6` | `gh api repos/rebuildup/design-skills/releases/latest` |
| `GoogleChrome/modern-web-guidance` | v1.0.4（Latest） | `583b65a74d801452949eee62242c1e432b804b1e` | `gh api .../git/ref/tags/v1.0.4` |
| `rebuildup/writing-skills` | main（**tag/release なし**） | `15b4c08344be401ef06472fea839079db13c0586` | tag が公開されていないため default branch の commit を固定 |

### 3.4 V4 / V7 / V12 / V13 / V17 validator と集計

```
$ bun test
 61 pass
 0 fail
 119 expect() calls
Ran 61 tests across 4 files

$ bun run validate
validator: 0 error(s), 0 warning(s) [full repository]
```

内訳（`tests/`）:

- `tests/validator.test.ts` — C1–C16 の各検査（必須キー・未知キー・参照の実在・sha256 一致・`method` と軸の整合・自己評価の除外・素材集合の重複・`approach_key`・`該当なし` の理由・中核軸の `該当なし` 無効・取得の実証・AE 証跡）
- `tests/coverage.test.ts` — 集計単位が案であること、3状態（`expression_established` / `production_complete` / `handoff_complete`）が別々に数えられること、stale 判定
- `tests/counterexamples.test.ts` — E1–E14
- `tests/scope.test.ts` — 検証スコープ（変更範囲と直接影響の参照先・参照元）

### 3.5 V5 / V14 / V18 反例とゲート

```
$ bun run coverage --gate
exploration: INCOMPLETE
exploration-complete gate failed: every glyph needs >=3 valid expression_established proposals
$ echo $?
1
```

- **通過してはならない反例** E1–E6 / E10–E14: いずれも「算入される」「完了と判定される」ことを確認したら **不合格** とする fixture。
- **不成立にしてはならない反例** E7–E9: それぞれが「不成立」と判定されたら **不合格** とする fixture。
- 通常 PR では coverage 不足・未評価・stale は警告のみで、統合を阻止しない（V18）。探索完了ゲートでのみ fail する。

### 3.6 V6 / V10 / V11 人が読む項目

- `docs/policies/` に 7 本（agent-boundary / expression-principles / exploration / evaluation / asset-spec / handoff / repo-policy）が存在し、`AGENTS.md` の「正本（policy documents）」表と1対1で対応している。
- `docs/adr/` に 4 本（0001 Linear 不使用 / 0002 coverage を commit しない / 0003 三状態 / 0004 AE 実行状態）。
- `docs/brief/creative-brief.md` は **制作ブリーフ原本**。設計書 §2・§5.1・§5.5 から参照される。科目別表現資源が原本の記載と一致し、原本に無い語句が混入していないことを再確認した。

### 3.7 V8 LFS と成果物

```
$ git check-attr filter -- production/blender/assets/x.blend
production/blender/assets/x.blend: filter: lfs
$ git check-attr filter -- production/web/assets/z.ts
production/web/assets/z.ts: filter: unspecified
```

- `.gitattributes` は `*.blend` `*.aep` `*.aepx` `*.psd` を LFS 対象とする（4件、重複定義なし）。
- `deliverables/`、`lfs/`、`.worktrees/`、`.mace/` は `.gitignore` 済みで、staged なファイルに含まれない。
- 初期構築時点では素材本体が無いため、追跡対象のバイナリは 0 件（作者ファイルが最初の素材作成時に LFS pointer として入る）。
- staged ファイルのうち 512KB を超えるものは 0 件。

### 3.9 V21 CI

`main` への push で CI が実際に走ることと、全 job が green であることを確認した。

```
$ gh run list --repo rebuildup/test-otu-2026-3q
name  headBranch  conclusion  url
ci    main        success     https://github.com/rebuildup/test-otu-2026-3q/actions/runs/47986875837

$ gh api repos/rebuildup/test-otu-2026-3q/actions/runs/47986875837/jobs
{"conclusion":"success","name":"skills"}
{"conclusion":"success","name":"coverage"}
{"conclusion":"success","name":"test"}
{"conclusion":"success","name":"validate"}
{"conclusion":"skipped","name":"coverage-gate"}
```

- `coverage-gate` が **skipped** であることは正しい初期状態である。このゲートは `release-exploration-*` または `exploration-complete` ラベルのときだけ走る。初期構築は探索完了を宣言しない（設計書 §10.6）。
- **注意点（運用記録）**: リポジトリを `gh repo create --source=. --push` で作成したため、**workflow 登録が完了する前に最初の push が処理され、最初の2回の push で CI が起動しなかった**。`workflow state: active` であり YAML も正当（ASCII / LF / `on:` 構文を API 解析で確認済み）であったため、原因は登録のタイムアウトである。通常の commit を push した時点で CI は正常に起動した。**新規リポジトリでは workflow 登録後に1回 push して CI の起動を確認する**こと。

### 3.8 V9 secret scan

```
$ git grep -nEi "(api[_-]?key|secret|password|token|BEGIN [A-Z ]*PRIVATE KEY|ghp_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16})" -- . ':!*.md' ':!.claude' ':!.agents'
（出力なし）
```

---

## 4. 環境経路の実証

### 4.1 V15 AE 実行経路 — 経路の特定（PASS）

`device-mac` で **既存の AE 自動化経路が既に製品化されている**ことを確認した。

```
$ ssh device-mac 'npx --yes @ido-bata/ae-a8n@0.7.0 doctor'
ae-a8n doctor — ok (exit 0)
  platform: darwin 27.2.1 arm64 (macos-session-agent)
  package: @ido-bata/ae-a8n 0.7.0
  facts:
    installs: /Applications/Adobe After Effects 2027|27.0.0|selected; /Applications/Adobe After Effects 2026|26.5.3|
    tccPermissions: screen=granted;ax=granted;via=preflight
    guiSession: Aqua|100024
    aeProcesses: none
```

残存 warning はすべて **human remedy** で、`A8N-PERM-008`（AE 26.5+ の未承認スクリプトを modal で拒绝。最初の起動時に Settings > Scripting & Expressions で staging folder を承認する必要がある）が実質的な-blocks 項目。**素材制作を本人へ委譲する性質のものではない。**

### 4.2 V15 AE 実レンダー — **未成立**

本セッションで試行したこととその結果:

| 試行 | 結果 |
|---|---|
| `aerender -version`（2026 / 2027） | **成功**（26.5.3x9 / 27.0x78）。AE インスタンスの起動も確認 |
| `After Effects -noui -r script.jsx` で project 生成 | **失敗**。project が生成されず、AE は起動したまま（first-run 状態）。`doctor` の `A8N-PERM-008` と整合 |
| Startup-folder スクリプト + `aerender` | **失敗**。`aerender` は Startup-folder スクリプトを実行しない |

したがって **実レンダーは未証明**。`ae-a8n` 経由で最初の AE 素材を検証する時点で確定する（Q-009）。確定まで AE ネイティブ素材は `ae_execution: unverified` を保持し、**Web/Blender 相当の代替プレビューを AE 検証証跡にしない**。

試行の後始末: `device-mac` の probe script・probe project・起動中の AE プロセスはすべて削除・停止済み。既存の `Scripts/Startup/a8n-dispatcher.jsx` と `/Users/Shared/ae-a8n` の artifact には触っていない。

### 4.3 V16 Web 動画キャプチャ — **PASS**

`production/web/tools/capture.ts` を追加し、実出力した。

```
$ bun run production/web/tools/capture.ts --url <probe.html> --out <dir> --frames 4 --fps 8 --size 640x360 --step 150
captured .../frames/frame_000.png
captured .../frames/frame_001.png
captured .../frames/frame_002.png
captured .../frames/frame_003.png
video .../preview.mp4
still .../preview.png

$ ffmpeg -v error -i preview.mp4 -f null -     # デコードエラーなし、exit 0
```

- 静止画と動画は **同一ソース** から生成される（静止画は動画の第0フレーム）。
- 同一 `--url` / `--step` / `--frames` は同じフレーム列を再現する（Chrome の virtual time により決定的）。
- 出力静止画を目視し、意図したアニメーション要素が写っていることを確認した（**視覚評価経路が機能する**ことの実証）。
- 実装上の注意: Chrome は `--screenshot` に **正スラッシュ** パスが必要で、`--window-size` は `W,H` 形式、`--virtual-time-budget` は 0 未満で停止しない（いずれも本ツールで固定済み）。

### 4.4 V19 worktree 分離 — **未実施**

worktree による2レーンの並行動作は **本セッションで未実施**。`worktree-workflow` を採用し `.worktrees/` を除外済みだが、2レーンの並行実行による干渉確認は残課題。並行制作が実際に始まる前に実施する（未実施のまま「成立させた」と記録しない）。

---

## 4.5 ブランチ構成

| ブランチ | 位置づけ |
|---|---|
| `main` | 初期構築の bootstrap 結果（設計書 §10.6 の bootstrap 例外）。直接 push は不可（PR 必須、管理者は明示承認で bypass 可） |
| `release-0-1-0` | 以後の継続作業の integration line。初期構築と同じ commit から開始 |

repository settings: merge commit のみ許可（squash / rebase は不可）、merge 後の branch 削除は自動。`main` は PR 必須。

## 5. 残る未決（`docs/decisions/open-questions.md` を参照）

Q-001（最終仕様）/ Q-002・Q-003（軸の最低数）/ Q-004（LICENSE）/ Q-006（素材固有出力条件の既定値）/ Q-007（記法と台帳の同期リスク）/ Q-009（AE 実レンダー）/ Q-010（同時レンダー上限）/ Q-011（探索完了ゲートの運用）。

初期構築の完了条件には含まれない（探索の受入条件であり、制作を止めない）。
