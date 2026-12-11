# 2026年度3Q 期末試験お疲れ様でした — プロジェクト初期構築 設計書（修正2版）

- 日付: 2026-12-08（第2回レビュー指摘 R11–R19 を反映）
- 状態: **再提出・承認待ち**
- リポジトリ: `https://github.com/rebuildup/test-otu-2026-3q`（public、初期ブランチ `main`）
- 採用ベース: `rebuildup/aude-skills` **v0.15.3**（tag commit `43d6393ba5bc2fe62df3123ccea9492ce51c4b04`）／`rebuildup/design-skills` **v0.7.1**（tag commit `5ca210a1b8a72ec3857a50caf7f25971b1b111b6`）
- 制作の背景: `docs/research/brief-2026-12-08.md`（原典保存）

## 0. この文書の読み方と状態区分

本設計書で扱う記述は、次の4種を区別する。本文中の先頭タグで明示する。

| タグ | 意味 |
|---|---|
| 【設計】 | 採用した設計。実装方針そのもの |
| 【検証済】 | この環境で実際に実行して確認済みの事実 |
| 【実装予定】 | まだ実行していない作業。順序は §13 |
| 【未確定】 | 未決。値は決めない。正本は `docs/decisions/open-questions.md` |

前提の読み替え:

- **設計上の事実** = 【設計】。正本文書として固定するものは `docs/policies/` に置く。
- **実装予定** = §13 の作業順序と `docs/policies/` の導入計画。
- **検証済み事項** = §3 の能力表（【検証済】印の行）と `docs/verification/` に記録する初期構築の検証結果。
- **未確定事項** = `docs/decisions/open-questions.md` にのみ置く。方針文書の `【未確定】` 節は台帳の mirror ではなく、台帳のIDで参照する。

### 0.1 検証手段の区分（R19）

設計上の検査には2種類あり、混同しない。

| 種類 | 内容 | 確認手段 |
|---|---|---|
| **機械的** | schema、未知キー、参照の実在、sha256一致、鮮度（stale）判定、集計の算入ルール、成果物の取得可否 | fixture による自動テスト。**Pass/Fail で決まる** |
| **視覚判断** | 表現意図が造形・構図・運動・デザインにおいて実現されているか、意図しない破綻があるか、他案との差異があるか | 視覚評価能力をもつ評価主体（§7.3）の判断。**機械的には判定しない** |

「fixture で検証できること」と「視覚評価主体の判断でしか確認できないこと」を、実装・報告の双方で区別して記述する（§8.4 にも同じ区別を明記）。

### 0.1 検証手段の区分（R19）

設計上の検査には2種類あり、混同しない。

| 種類 | 内容 | 確認手段 |
|---|---|---|
| **機械的** | schema、未知キー、参照の実在、sha256一致、鮮度（stale）判定、集計の算入ルール、成果物の取得可否 | fixture による自動テスト。**Pass/Fail で決まる** |
| **視覚判断** | 表現意図が造形・構図・運動・デザインにおいて実現されているか、意図しない破綻があるか、他案との差異があるか | 視覚評価能力をもつ評価主体（§7.3）の判断。**機械的には判定しない** |

「fixture で検証できること」と「視覚評価主体の判断でしか確認できないこと」を、実装・報告の双方で区別して記述する（§8.4 にも同じ区別を明記）。

### 0.1 検証手段の区分（R19）

設計上の検査には2種類あり、混同しない。

| 種類 | 内容 | 確認手段 |
|---|---|---|
| **機械的** | schema、未知キー、参照の実在、sha256一致、鮮度（stale）判定、集計の算入ルール、成果物の取得可否 | fixture による自動テスト。**Pass/Fail で決まる** |
| **視覚判断** | 表現意図が造形・構図・運動・デザインにおいて実現されているか、意図しない破綻があるか、他案との差異があるか | 視覚評価能力をもつ評価主体（§7.4）の判断。**機械的には判定しない** |

「fixture で検証できること」と「視覚評価主体の判断でしか確認できないこと」を、実装・報告の双方で区別して記述する。

---

## 1. 目的とスコープ

2026年度3Qの期末試験終了を記念する短尺モーショングラフィックス作品のための **素材制作リポジトリ** を新規に立ち上げる。After Effects・Blender・Web による独立した素材制作を並列に進められる環境を整備する。

本設計のスコープは **プロジェクト初期構築** に限る。制作方針の正本化、探索要件と評価要件の正本化、素材・案・世界レイヤーの管理構造の整備が到達点である。完成映像、絵コンテ、33案の実制作、素材の採否決定は後続タスクへ引き継ぐ。

### 1.1 ゴール

1. `rebuildup/test-otu-2026-3q` を作成し、初期ブランチ `main` に初期構造を push する。
2. 採用版と tag commit を **配布元で再確認** したうえで適用し、Skill file・`skills-lock.json`・証跡を commit する。
3. エージェントの恒久的な責務境界を正本として記録する（§4）。
4. 制作原則を正本化する（§5）。
5. 探索要件（4軸・11字×3案）と、その **完了ゲート** を正本化する（§6）。
6. 視覚評価の要件（表現意図に基づく軸・観測基準・証跡・主体分離・鮮度）を正本化する（§7）。
7. 素材・字形対応案・世界レイヤーの管理単位と schema を正本化する（§8）。
8. 制作環境の実測可能な経路と制約を記録し、受け渡しの取得経路を設計する（§9）。
9. 並列制作を妨げない Git 構成と、変更範囲に応じた検証を設計する（§10）。
10. 確定事項と未確定事項の区別を保つ。

### 1.2 非ゴール

- 素材の大量制作、33案以上の実制作、世界レイヤーの実制作
- 素材の採否・優先順位の決定、全体のコンセプト確定、映像全体の展開設計
- 絵コンテ、最終組版、最終コンポジット、完成映像の制作
- 専用の大規模な制作支援基盤やプラグイン開発、管理システム自体の完成

### 1.3 反ゴール

- 未確定の事項が確定仕様のように読めてしまう文書
- 素材が「字形を装飾したもの」にしか見えない状態での成立記録
- エージェントが §4 の本人所管領域へ踏み込んだ形跡のある成果物
- レンダー成果物が Git に混入し、リポジトリが機械的に肥大化する状態
- 素材レコードに順位情報（採用候補・本命案・優先度等）が入っている状態
- 視覚評価未実施の素材が成立数に算入されている状態
- 別エージェントのローカルにのみ存在する成果物が受け渡し成立と判定されている状態
- **意図的な非対称・はみ出し・非周期運動・静止・単色・活字の素材が、評価軸の「普遍的なLucidity」を理由に不成立と判定されている状態**（§7.2 で解消）
- **Web/Blender で取得した代替プレビューが、AE 素材の検証済み証跡として扱われている状態**（§9.2 で解消）
- **11字×3案の未達状態で探索探索完了が宣言できる状態**（§6.5 で解消）

---

## 2. 正本の体系

【設計】文書は8本に集約する。

| 正本 | 場所 | 種別 |
|---|---|---|
| エージェントの責務境界 | `docs/policies/agent-boundary.md` | 恒久的制作方針 |
| 制作原則 | `docs/policies/expression-principles.md` | 恒久的制作方針 |
| 探索要件 | `docs/policies/exploration.md` | 恒久的制作方針 |
| 評価要件 | `docs/policies/evaluation.md` | 恒久的制作方針 |
| 素材・案・世界レイヤーの仕様 | `docs/policies/asset-spec.md` | 恒久的制作方針 |
| 受け渡し | `docs/policies/handoff.md` | 恒久的制作方針 |
| リリース駆動の運用 | `docs/policies/delivery.md` | 恒久的制作方針 |
| Git・成果物・並列制作・CI | `docs/policies/repo-policy.md` | 恒久的制作方針 |
| 未決事項の一覧 | `docs/decisions/open-questions.md` | 未確定の唯一の一覧 |
| 決定の経緯 | `docs/adr/`（5本） | 決定の履歴 |
| **制作の背景と探索資源（原典）** | `docs/research/brief-2026-12-08.md` | 背景・資源。**方針ではない** |
| 実作品調査・科目原理の確認 | `docs/research/` | 調査記録 |
| 初期構築の検証結果 | `docs/verification/` | 証跡 |

同じ事実を2箇所に書かない。方針文書は未決台帳の mirror ではなく、台帳のIDで参照する。

**制作の背景は原典1箇所に保持する**（R11）。TEMACA氏を参考とした表現探索、2D→2D→3D→2Dの横断構想、局所独立／全体で文字認識という二重性、最終字形を先に見せないことによる意外性、異質な表現の共存というコラージュ構造、字形外のモチーフと世界レイヤーそのものの重要性、5科目の表現資源、過去の素材案は **すべて** `docs/research/brief-2026-12-08.md` にあり、方針文書へ重複記載しない。方針文書からは ID で参照する。

**【設計】記法の検査スクリプトは作らない。** 未確定の区別は台帳を唯一の場所として維持し、方針の変更時に ADR とセットで人手で同期する。漂移リスクは §12 の Q-007 として明示的に受け入れる。

**【設計】探索由来の分類語彙は閉集合にしない。** 追加に ADR を要求しない。§8.4 で検証するのは `kind` と `status` という小さな閉集合のみ。

---

## 3. 制作環境の実測（【検証済】）

R8・R14 が求める経路の確認結果。2026-12-08 に実行して確認した。

### 3.1 ローカル環境

| 経路 | 状態 | 確認方法・結果 |
|---|---|---|
| Blender headless レンダー | 【検証済】 可 | `blender.exe -b --factory-startup --python-expr "..."` で 320×180 の PNG を出力成功（`C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`、Blender 5.3.0） |
| Web 静止画キャプチャ | 【検証済】 可 | `chrome.exe --headless --screenshot=...` で PNG 出力成功 |
| Web 動画キャプチャ | 【検証済】 実体の存在を確認。出力の実行確認は導入時に1回行う（§13.1） | Playwright 1.65.2 と `chromium-1243` / `chromium_headless_shell-1243` / `ffmpeg-1011` のローカルキャッシュを確認 |
| フレーム列からの動画生成 | 【検証済】 可 | `ffmpeg` 2022-07-14 ビルドを確認 |
| 画像の読み取り（視覚評価） | 【検証済】 可 | 上記 Blender レンダー出力を読み取り、像の輪郭と陰影を確認できた |
| After Effects | **不可** | `C:\Program Files\Adobe\Adobe After Effects 2026\` は **Support Files のみ**。`AfterFX.exe`・`aerender.exe` は Programme Files 配下・ユーザー領域のいずれにも存在せず、卸载レジストリ登録も無い |
| mise / git / git-lfs / bun / gh | 【検証済】 可 | mise 2026.11.7、git 2.55.0、git-lfs 3.7.1、bun 1.4.5、gh 2.106.1（`rebuildup` で認証済） |

### 3.2 ホスト群（別マシンでの制作経路）

【検証済】SSH 設定（`~/.ssh/devices.conf`）と `res ssh` の到達結果より。

| ホスト | 種別 | 到達 | After Effects | Blender | 備考 |
|---|---|---|---|---|---|
| `device-mac` | macOS 27.2.1 | 【検証済】 到達（1147ms） | **【検証済】 有**。`/Applications/Adobe After Effects 2026/` に本体・`aerender`・`Scripts`・`Plug-ins`、`Adobe After Effects 2027` も。`aerender version 26.5.3x9` が **実行可能**（exit 0） | `/Applications/Blender.app` | 空き 487GiB。git 2.54.0、Python 3.14.10。**ffmpeg 無し** |
| `device-windows` | Windows | 【検証済】 到達（371ms） | **不可**。`C:\Program Files\Adobe\Adobe After Effects 2026` はあるが、再帰検索で `AfterFX.exe`・`aerender.exe` は **いずれも無い**（ローカルと同じ部分導入） | `C:\Program Files\Blender Foundation` あり | |
| `device-wsl` | WSL（`device-windows` 同一ホストの `/mnt/c`） | 【検証済】 到達（167ms） | 同上（ローカル/Windows と同一のドライブ） | 同上 | |
| `device-lab-win` | Windows | **到達不可** | — | — | 連続 43 回タイムアウト |
| `herdr-shared-vps` | Linux VPS | SSH 設定あり（未疎通確認） | 未調査 | 未調査 | 本件の制作には不要と判断 |
| `xserver` | Linux VPS | SSH 設定あり（未疎通確認） | 未調査 | 未調査 | 同上 |

**結論**: AE 制作・検証は **`device-mac` 上で完結する経路が存在する**。§9.2 に反映する。

### 3.3 ローカル AE 制約の扱い

【設計】ローカルに AE がないことは **観測事実** として保持する。ただし、それが理由となって AE 素材の制作・導入・動作確認を本人へ転嫁することは **しない**（§4.2 の境界と §9.2 の経路が別物であるため）。

- AE 素材の制作・検証は `device-mac` 上の AE 渲染引擎（`aerender`）と ExtendScript で行う。
- Web / Blender で取得した代替プレビューは、**AE 素材の検証証跡として扱わない**（§9.2 の禁止事項）。
- AE 実行环境下での実レンダーの成功は、この設計時点では **未証明** である（`aerender -version` の実行のみ確認済み）。最初の AE 素材の検証時に成立を確認し、Q-008 として追跡する。
- 大規模な AE 開発基盤は新規に作らない。既存能力（`aerender` + ExtendScript + SSH）を使う。

---

## 4. エージェントの責務境界

【設計】正本: `docs/policies/agent-boundary.md`。**初期構築時だけでなく、後続の素材制作タスクにも恒久的に適用する。** `AGENTS.md` から常時参照する。

### 4.1 担当する範囲

| 領域 | 内容 |
|---|---|
| 素材探索 | 試験科目の表現資源（`docs/research/brief-2026-12-08.md` §5）からの素材候補探索、字形抽象化からの表現案探索 |
| 素材設計 | 造形の生成規則、運動法則、構造、個体間関係、局所的な構図・カメラ・照明・配色 |
| 素材制作 | 独立した2Dグラフィック、独立した3Dオブジェクト、数理/アルゴリズム生成表現、個体・集合体アニメーション、世界構成素材、世界レイヤー |
| 検証 | 造形・構図・運動・デザイン・モチーフの組み込み・独立性・受け渡し可能性・再現性の評価、案の対応の自然さと差異の評価、世界レイヤーの成立性の評価 |
| 管理 | 素材ID・名称・仕様・パラメータ・制作状態・検証結果・既知の制約の記録、探索進捗と成立数の集計 |

### 4.2 担当しない範囲（本人所管）

- 映像全体のコンセプトの確定
- 素材の最終採否（作品への採否・配置）
- 絵コンテ、カット構成、映像全体の時間的展開
- 最終的なタイポグラフィの組版
- 素材同士の最終的な配置
- 全体のカメラワーク、音楽との同期
- 最終コンポジット、完成映像の制作

**代理可行**: 素材制作に必要な **局所的** な構図・カメラ・照明・運動・配色は、素材自体の成立に必要な範囲で設計してよい。

**R14 に基づく区別**: 「本人が最終コンポジットを担当する」ことと、「各素材の実装と動作確認を担当する」ことは別である。**後者はエージェントの担当**であり、本人へ転嫁しない。

### 4.3 境界の運用

- 境界内の判断は自律的に進め、結果を記録する。
- 境界外の要求を受けた場合、**その部分を決定済みとして扱わない**。要求を記録し、決定を本人に委ねる。
- 境界外の結果を前提として素材仕様を書かない。受け渡し可能性の観点でのみ接口を設計する。
- **過去の会話で提示された素材（例: 4ビットカウンタ、開いた本efn）を本命・有力・推奨・暫定採用として扱わない。** これらは原典（`docs/research/brief-2026-12-08.md` §6）に記載された **探索方法の実例** であり、優先度を持たない。**過去の案も新規案と同列に探索する。**
- 素材の成立性の評価と、最終作品への採否の判断を混同しない（§8 の schema に後者の欄を作らない）。

### 4.4 リポジトリ構造への反映

【設計】完成映像制作と解釈できる構造を **除去** する。

- `production/ae/` にマスター合成プロジェクトを置かない。AE の制作物は素材単位のソースと ExtendScript に限る。
- 「最終稿」「final」「master」に相当するディレクトリ・ブランチ・成果物を作らない。
- 受け渡し成果物は素材単位の `deliverables/<asset-id>/` に置く。

---

## 5. 制作原則

【設計】正本: `docs/policies/expression-principles.md`（1本に集約）。制作の背景は原典 `docs/research/brief-2026-12-08.md` にあり、ここには原則のみを書く。

### 5.1 素材の独立成立

各素材は、最終的な文字列や配置について **知らない** 状態で見ても、独立した作品として成立しなければならない。成立性を文字の対応によって補ってはならない。

試験内容は記号や説明文として付すのではなく、表現自体の性質に取り込む: 造形の生成規則、個体の運動、集合体の運動、状態遷移、形態変化、空間構造、個体間の関係、物理的な構造、グラフィックのレイアウト、時間的性質。試験内容に由来しない純粋な造形素材も許容する。

**判定は §7 の評価軸による**。説明文・画像ファイルの存在・レンダリング成功・schema 準拠は、いずれも視覚的な成立の証明にならない。

### 5.2 字形の抽象化と置換

- 既存文字への装飾・重ね描き・テクスチャ充填を基本アプローチにしない。
- 文字を一度抽象的な形状として観察し、自然に対応する別の造形・表現へ探索する。
- 抽象化の単位は自由: 文字全体／部首／複数筆画の集合／シルエット／個数／面積／空洞／接続関係／曲線／幾何学的領域／物体の投影形状。
- 元の筆画数・輪郭を忠実に維持する必要はない。例: 複雑な曲線→単一の楕円、折れ曲がった筆画の集合→一つの三角形。
- 一部の文字を通常の活字や背景付きのドットグラフィックとして扱うことを許容する。
- **字形との対応 为了 に素材自体の造形的な自然さを損なってはならない。**

**参考例**は原典 `docs/research/brief-2026-12-08.md` §6 に保存する。方針文書の `expression-principles.md` はそこへの参照と、**優先度を持たない**ことの明記のみとする。

### 5.3 世界の独立成立

字形対応素材とは別軸で世界を構成する素材と、世界レイヤーそのものを探索・制作する。

- **世界構成素材**: 背景そのもののデザイン、大きな色面、数理的な座標空間、グリッド・空間分割、床・壁・地形・建築的構造、前景・中景・遠景、光・影・反射、印刷物・パターン・質感、独立した補助オブジェクト、字形外の試験科目モチーフ。
- **世界レイヤー**: 上記の素材を組み合わせて、**局所的に独立した映像表現として成立する**もの。背景画像や補助オブジェクトの一覧は world layer にならない。

対象は 2D、数理生成、3D、印刷物的なグラフィック、個体と集合など、**異なる表現媒体**から幅広く探索する（§7.3）。

### 5.4 表現の多様性

単一の表現手法・モチーフ・コンセプト・質感・配色へ全素材を統一しない。以下を積極的に探索する: 2D/3D、連続的/離散的、個体/集合、抽象図形/具体的物体、大きな色面/微細な情報、印刷物/物理的造形、数理の運動/機械の運動、静的構造/動的構造、単純造形/複雑造形。

**意図的な非対称、はみ出し、異素材の混在、非周期運動、連続的変形、単純な図形、多色構成も、表現の選択肢として排除しない**（§7.2 の評価と整合）。

同一の特徴的な表現を、対象の違いだけで繰り返さない。

### 5.5 採否と優先順位の設定禁止

- 採用候補・本命案・有力案・推奨案の **区別を設けない**。
- 過去の議論に登場した例も、未探索の案より優先しない。
- すべての案を同列に探索し、各案の成立性・特徴・制約・プレビューを記録する。
- 評価は **素材自体の成立性と技術的な品質** を対象とする。完成映像への採否は本人に委ねる。
- 採用されない素材の制作も許容する。

【設計】実装上の帰結: 素材・案の schema に優先度・採用区分・順序のフィールドを **持たない**。§8.4 の validator が未知キーを拒否することで、順位情報を構造的に持てないようにする。

---

## 6. 探索要件

【設計】正本: `docs/policies/exploration.md`。探索の背景と資源は原典 `docs/research/brief-2026-12-08.md` を参照する。

### 6.1 4つの探索軸

| 軸 | 対象 | 管理単位 |
|---|---|---|
| **A. 字形対応案の探索** | 11字 × 3案以上の独立した表現案 | 案（proposal） |
| **B. 字形非依存の素材探索** | 試験内容から着想する表現、集合/個体のアニメーション、数理生成作品、独立した3D作品、グラフィックデザイン作品、字形外のモチーフ、純粋な造形素材 | 素材（material） |
| **C. 世界構成素材の制作** | 世界を構成する部品となる素材 | 素材（material、`role` に `world-structure`） |
| **D. 独立した世界レイヤーの制作** | 単独で映像表現として成立する世界 | 世界レイヤー（world-layer） |

- 分類は排他的でない（世界レイヤーは字形に対応しうる素材を含む）。
- **A の成立数が B・C・D の達成を代替してはならない。** 集計は軸ごとに独立に報告する（§10.4）。
- B の最低制作数は **未確定**（Q-002）。ただし未確定を理由に探索を停止しない、単一案で探索完了と扱わない、という運用ルールを §6.5 に置く。
- 最終映像の展開設計には踏み込まない。

### 6.2 軸A: 11字×3案の成立条件

**対象11字**: 期・末・試・験・お・疲・れ・様・で・し・た
**最低条件**: 各字形について **独立した表現案3案以上**、合計 **33案以上**。上限ではない。

**案の単位**: 集計単位は **案** であり **素材件数ではない**。

- 1つの案を複数の素材で成立させてもよい（例: 1字を3部品で構成する案）。
- 1つの素材が1字全体に対応してもよい。
- **ある文字の部位ごとに素材3種を作っただけでは、その文字の3案が成立したとはみなさない。**

**案の成立条件（受入条件）**

| # | 条件 | 検証の仕組み |
|---|---|---|
| P1 | 抽象化した字形の特徴と素材との対応が自然である | 案の `glyph-fit` 軸が成立 |
| P2 | 文字全体について、抽象形状と独立素材との対応関係が成立している | 案の `correspondence` 軸が成立。`glyph_scope: parts` の場合、**構成素材の集合が文字全体対応を成立させる**ことを評価者が確認する（`coverage_complete: true` が必要） |
| P3 | 字形形成の目的から切り離しても素材として成立する | 構成素材すべての `independence` 軸が成立 |
| P4 | 具体的な造形・構造・運動・局所的な構図が検討されている | 構成素材すべての `form`・`motion`・`composition` 軸が成立 |
| P5 | 他案と本質的に異なる表現である | 案の `distinctness` 軸が成立。`approach_key` の相違は **集計上の補助情報にすぎず**、相違したキーがあること自体は差異を保証しない |
| P6 | 視覚的なプレビューによって成立性を確認できる | 静止画（`still`）と、運動評価にはフレーム群または動画が実在し、評価の evidence に sha256 が結び付いている |

**成立数に算入する条件（全案共通）**

- 評価が **未評価・部分成立・不成立** の案は算入しない。**該当なし** の軸は算入を妨げない（§7.3）。
- **同一手法のバリエーション**（色違い・パラメータ違い・同一の表現手法の異形）は算入しない。判定は `distinctness` 軸が担う。
- 評価者が製作者と同一のActs の評価は **自己評価** として算入しない（§7.4）。
- 評価が **鮮度を失っている**（stale）場合は算入しない（§7.5）。
- 同一字形について、算入対象の案どうしが **同一の素材集合** を参照しない（構造チェック）。
- 同一字形について、算入対象の案どうしの `approach_key` が相異なる（補助チェック。本質的差異の保証ではない）。

**タイミング**: これらの受入条件は **後続の探索工程の受入条件** である。初期構築では33案の制作を要求しない（§6.5）。

### 6.3 案の構成単位

```
案 (proposal)                1字に対し1案
 ├─ target_glyph: 期
 ├─ glyph_scope: whole | parts
 ├─ coverage_complete: bool
 ├─ abstraction: 抽象化した字形の特徴
 ├─ parts[]: {asset, region(対応部位), contribution, role}
 ├─ approach_key: 補助キー（集計補助）
 └─ 評価: correspondence / glyph-fit / distinctness
素材 (material)              案から独立して製作・評価・再利用可能
 └─ 評価: form / composition / motion / design / motif-embedding / independence
                                  + handoff-readiness / reproducibility
世界レイヤー (world-layer)    単独で映像表現として成立する世界
 └─ 評価: world-intent / world-coherence / world-autonomy
           + media_profile で宣言した媒体固有軸
```

### 6.4 軸B・C・Dの受入条件

| 軸 | 受入条件 |
|---|---|
| B | 素材として制作され、§7.2 の適用軸が成立している（`motif-embedding` は該当なしになり得る）。字形への依存はない |
| C | 素材として制作され、適用軸が成立し、`role` に `world-structure` を含む |
| D | 世界レイヤーとして制作され、§7.3 の共通軸と、宣言した媒体固有軸がすべて成立している。**背景画像や補助オブジェクトの一覧は world layer として数えない** |

**未確定の扱い**: B の最低制作数、D の最低制作数は未確定（Q-002 / Q-003）。ただし以下を運用ルールとして固定する。

- 未確定であることを理由に探索を停止しない。
- 単一案で探索完了と扱わない。
- 未確定の解消は台帳のみで追跡し、方針変更を伴わない限り ADR を起こさない。

### 6.5 探索完了のゲート（R18）

【設計】coverage 不足を常に警告のみとすると、探索完了を誤って宣言できる。**段階によってゲートを切り替える。**

| 段階 | ゲート | 挙動 |
|---|---|---|
| 初期構築 | なし（33案未達を許容） | coverage は警告のみ。`bun run coverage` は exit 0 |
| 字形対応探索（A軸）の track 完了時 | **必須** | `bun run coverage --gate=exploration` は、全11字それぞれで `counted_proposals >= 3` を満たさないとき **exit 1** |
| 全体リリース | release ブランチで必須チェックとして実行（§10.3） | ゲート違反はリリース候補を保留 |

- **ゲートは track の完了判定に紐づける。** 通常の素材制作 PR は警告のみ（§10.3 の最小十分検証）。A軸の探索 Issue を閉じるときに、A軸のゲートを必須チェックとして実行し、通らなければ閉じない。
- ゲートは **機械的に判定可能**（fixture で検証可）。視覚判断は要らない。

---

## 7. 評価要件

【設計】正本: `docs/policies/evaluation.md`。

### 7.1 基本方針（表現意図に基づく）

- 評価するのは **素材固有の表現意図が造形・構図・運動・デザインにおいて実現されているか**、 그리고 **その実現方法に不整合や意図しない破綻がないか** である。
- **特定のデザイン様式を強制する不成立条件を用いない。** 次のものを一律の不成立条件にしない: 運動の周期性、状態遷移の存在、構図の均衡、色数の制限、単一視覚言語、画面内への収まり。
- したがって、**意図的な非対称、はみ出し、異素材の混在、非周期運動、連続的変形、単純な図形、多色構成、静的な素材** はいずれも成立し得る。
- 説明文・画像ファイルの存在・レンダリング成功・schema 準拠は、視覚的な成立の証明にならない。
- 静止画による造形評価と、動画または時間順のフレーム群による運動評価を区別する。
- 視覚評価を実施できない場合は **未評価** を保持する。**未評価は成立数に算入しない。**

### 7.2 素材（material）の評価軸 — 8軸

各軸は「表現意図の観点」で判定する。

| 軸 | 評価の観点 | 成立の兆候 | 不成立の兆候 | 証跡 | 該当なしになり得るか |
|---|---|---|---|---|---|
| `form` 造形 | 表現意図が意図した造形上の特徴（生成規則・構造・素材感）が形として実現しているか | 意図した特徴が観察でき、形がその意図で一貫している | 意図した特徴が観測されない／意図しない破綻（継ぎ目の不整合、偶然の突起、意図と別の意味の混入） | still | 純抽象素材でも適用可。意図した抽象性そのものを評価する |
| `composition` 構図 | 表現意図が想定する画面内の関係（配置・大小・はみ出し・余白・密度）が実現しているか | 意図した関係が観察でき、意図しない重み・消失・不能在生じていない | 意図した関係が欠落／意図しない要素が主役になっている | still | はみ出しを意図する素材にも適用（はみ出し自体が意図なら成立） |
| `motion` 運動 | 表現意図が想定する時間的変化（周期的なもの、非周期的なもの、連続変形、状態遷移、静止）が実現しているか | 意図した変化様式が観察でき、変化の規則が意図と一致する | 意図した変化様式が観測されない／意図しない破綻（不連続な跳躍、無関係な揺れ） | frames / video | **運動のない静的素材は該当なし**（理由を記録）。ただし「静止を意図した素材」では運動そのものが成立対象になる |
| `design` デザイン | 表現意図が想定する視覚言語（色・面・質感・タイポグラフィとの関係）が素材内で一貫しているか | 意図した言語が一貫して現れ、素材内で破綻しない | 意図しない言語の混入／意図した言語の欠落 | still | — |
| `motif-embedding` モチーフの組み込み | 試験内容の概念が表現の規則・構造・運動として埋め込まれているか | 概念の形・構造・運動への変換が観察できる | ラベル・アイコン・説明文の貼付のみ | still（運動を伴う場合は frames） | **試験内容に由来しない素材（純粋な造形素材・活字・抽象図形）は該当なし** |
| `independence` 独立性 | 字形・最終画面・未提示の文脈なしで成立するか | 説明なしに成立し、構造が読み取れる | 字形の一部にしか見えない／説明なしだと意味不明 | still | — |
| `handoff-readiness` 受け渡し可能性 | §9.3 の4条件が **実際に** 満たされているか | ソース・プレビュー・再生成方法・取得経路が実在し、取得を実際に試せる | 宣言のみで取得できない／取得経路が実在しない | evidence（取得試行の記録） | — |
| `reproducibility` 再現性と編集可能性 | 記録されたソースとパラメータから同等な結果を再生成できるか | 再生成の結果が既存プレビューと一致し、編集可能な形式で保持されている | ソースが編集不能／生成が再現しない／パラメータが実装に対応していない | evidence（再生成と照合の記録） | — |

**R12 の帰結**: `motif-embedding` が該当なしでも、`form`・`composition`・`design`・`independence` が成立していれば **成立数に算入する**（§7.3）。運動のない静的な色面・活字・単純図形が、運動軸の非該当を理由に成立できなくなることはない。

### 7.3 「該当なし」と「未評価」の区別（R12）

`verdict` の値:

| 値 | 意味 | 成立数への影響 | 理由の記録 |
|---|---|---|---|
| `成立` | 表現意図が実現され、破綻がない | 算入可 | — |
| `部分成立` | 一部は実現されるが意図との不整合がある | **算入不可** | — |
| `不成立` | 意図が実現されていない、または意図しない破綻がある | **算入不可** | — |
| `未評価` | 適用される軸だが、評価していない | **算入不可** | 評価主体・未実施の理由 |
| `該当なし` | その軸は当該素材に適用されない | **算入を妨げない** | `na_reason` 必須 |

- **算入ルール**: 対象単位に **適用される軸がすべて `成立`** であるときに算入する。`該当なし` の軸は要求に含めない。`未評価` の軸が1つでもあれば算入しない。
- `該当なし` と `未評価` は混同しない。`該当なし` は「適用されない」の意思 表示、`未評価` は「適用されるが未確認」の意思表示。
- `該当なし` にする根拠は **評価主体が記録する**（機械的検査では判定しない）。

### 7.4 主体分離（自己申告による成立计上の防止）

【設計】評価主体と製作主体を **ファイル単位で分離** する。

- 製作主体が書くのは `assets/records/`, `assets/proposals/`, `assets/worlds/` のみ。
- 評価主体が書くのは `assets/evaluations/` のみ。
- 評価記録は **評価対象ファイルとは別のファイル** に置く。製作主体が自分のレコードを編集しても判定を反転できない。
- 各評価エントリは `evaluator` と `produced_by` を宣言する。**両者が同一の場合は `self-evaluated` として扱い、成立数に算入しない**（validator が検出し集計から除外する）。
- 評価は **証跡の sha256** に結び付ける。
- 各評価に `method`（`still` / `frames` / `video`）を記録し、軸の種別と整合しない組み合わせを validator が拒否する（運動軸に `still` は不可）。
- **脅威モデルの限界（明記）**: `produced_by` と `evaluator` の宣言は自己申告である。悪意による偽装は防げない。防止対象は **視覚評価能力のない製作主体が、偶発的に自己申告で成立扱いにすること** である。実効性は、製作主体と評価主体を別セッション（別Issue/PRレーン）で運用することで確保する。

### 7.5 評価の鮮度（R16）

【設計】証跡の sha256 による評価対象の特定を維持し、さらに **評価がどの制作ソース・素材仕様・プレビュー・対象案に対応するか** を識別可能にする。

- 各評価は `target` として次を記録する。
  - `spec_digest`: 対象単位の仕様ダイジェスト
  - `previews`: 参照したプレビューの path と sha256
  - `sources`: 参照した制作ソースの path と sha256
  - `comparison`: `distinctness` の比較対象（単位IDと `spec_digest` の一覧）
- `spec_digest` = 単位ファイルの YAML から `updated` と `notes` を除いた正規化表現の sha256。
- **評価対象が変更された場合、旧評価を無条件に成立扱いしない。** 対象単位の `spec_digest` が評価時の値と異なれば、その評価は **stale** となり、集計から除外する（再評価まで `未評価` として扱う）。
- **`distinctness` の比較対象が新增・変更された場合も stale** とする。比較対象集合の `spec_digest` 一覧を記録し、集合が変われば stale。
- 鮮度判定は **機械的** であり、fixture で検証できる（§0.1）。

### 7.6 世界レイヤー（world-layer）の評価（R13）

【設計】独立成立は維持するが、**表現媒体に応じた評価**を可能にする。

**共通軸（すべての表現媒体に適用）**

| 軸 | 評価の観点 | 成立の兆候 | 不成立の兆候 | 証跡 |
|---|---|---|---|---|
| `world-intent` 表現意図の実現 | 世界の設計意図（何である世界か）が空間・素材・時間設計として実現しているか | 意図した性格が観察でき、意図しない破綻がない | 意図しない性格が現れる／構成が意図と矛盾する | still |
| `world-coherence` 構成の整合 | 素材同士の関係・規格・時間の状態が整合しているか | 各素材が一つの世界の規則に従っている | 素材が任意に寄せ集められている（連動・規格・時間の不整合） | still |
| `world-autonomy` 単独成立 | 単独で一つの映像表現として成立しているか | 背景1枚でも部品の羅列でもなく、一続きの表現として成立する | 部品の羅列／背景画像1枚 | still + frames |

**媒体固有軸（世界 record の `media_profile` で宣言したものにのみ適用）**

| 軸 | 適用する `media_profile` | 観測点 |
|---|---|---|
| `spatial-depth` | `spatial-3d` | 遠近・消失点・スケール勾配・視差・床と壁の関係 |
| `planar-structure` | `planar-2d` | 面構成・領域分割・重ね合わせ・印刷的質感 |
| `generative-rule` | `generative` | 生成規則の可視性・パラメータ変化・変化の規則性 |
| `typographic-world` | `typographic` | 文字と空間の関係・字間の自律性・可読性の扱い |
| `motion-layering` | `mixed` / 複数層 | レイヤーの相対運動（視差・速度差・位相） |

- **遠近・消失点・床・壁・視差を全世界レイヤーの必須条件にしない。** 平面的な色面、数理的なグラフィック、印刷物、実験的タイポグラフィ、抽象的な空間分割による世界も成立対象とする。
- `media_profile` の宣言がない媒体固有軸は **該当なし**（理由を記録）。宣言 matrimonialした軸は `該当なし` にできない。
- **字形素材の寄せ集めや背景画像一枚を world layer として扱わない条件は維持する**（`world-autonomy` 軸）。

### 7.7 受け渡し可能性・再現性の扱い（R17）

【設計】§7.2 の `handoff-readiness` と `reproducibility` は **独立した軸** であり、表現案の成立とは別である。

- **取得経路の宣言だけで受け渡し完了とみなさない。** 外部保存先・LFS・再生成経路について、**実際に取得を試行**して確認し、その試行を記録する。
- 再現性の確認は、記録されたソースとパラメータから再生成し、既存プレビューと照合する。
- **本人による個々の素材の手動確認は、全素材の完了条件にしない。** 受け渡し完了は §9.3 の機械的に確認可能な条件と §7.2 の軸の成立で判定する。
- 受け渡し完了の状態は §8.2 の `completion.handoff` に記録し、**表現案の成立（`completion.establishment`）とは別の状態**として扱う。

### 7.8 評価経路

【設計】評価経路は §3 の実測に基づく。

| 対象 | 証跡の取得 | 評価 |
|---|---|---|
| Blender 素材 | `blender -b` でPNG/連番を出力（ローカル、または `device-windows` / `device-mac`） | 静止画はPNG、運動は連番PNG→mp4 |
| Web 素材 | Playwright または headless Chrome で静止画／動画（ローカル） | 同上 |
| AE 素材 | **`device-mac` 上の `aerender`** で AE ネイティブにレンダー（§9.2） | 同上。**Web/Blender の代替プレビューは AE 検証証跡にしない** |

評価主体は §3.2 の「画像の読み取り」経路を使用できるセッションに限定する。読み取り経路のないセッションは評価主体を選任しない。

---

## 8. 素材・案・世界レイヤーの仕様

【設計】正本: `docs/policies/asset-spec.md`。

### 8.1 3つの管理単位

| 単位 | ディレクトリ | 識別 | 独立性 |
|---|---|---|---|
| 素材 material | `assets/records/<asset-id>.yaml` | `id`（`^[a-z0-9][a-z0-9-]*$`） | 案から独立して製作・評価・再利用可能 |
| 案 proposal | `assets/proposals/<proposal-id>.yaml` | `id`（`proposal-<glyph>-<slug>`） | 複数の素材から構成され得る |
| 世界レイヤー world-layer | `assets/worlds/<world-id>.yaml` | `id`（`world-<slug>`） | 複数の素材から構成される |

- **同じ素材が複数の案から参照されてよい**（再利用）。ただし §8.4 C8 で「同一字形の算入対象案どうしが同一の素材集合を参照しない」を検査し、**重複計上を構造的に拒否**する。
- 評価は `assets/evaluations/<unit-id>.yaml`（単位ごとに1ファイル）。

### 8.2 素材 record

```yaml
id: hero-counter-4bit
kind: material
name: 4ビットカウンタのキネティック・オブジェクト
created: 2026-12-08
updated: 2026-12-08
status: exploring            # idea | exploring | prototyped
produced_by: agent:prod-01
intent: 状態遷移を実動作として見せる小型の機械。
subjects:
  - subject: logic-circuit-a
    terms: [4ビットカウンタ, 状態遷移, クロック]
    provenance: user-brief   # user-brief | verified | to-verify
role: [hero-object, collective-system]     # 自由語彙
media: [3d]                                # 自由語彙
form_properties: [concrete, physical, discrete]   # 自由語彙
motion_properties: [mechanical, dynamic]           # 自由語彙
form: 4段のフリップフロップを表す直方体の積層。各段は反転周期ごとに異なる面を持つ。
motion: クロックごとに下位段が反転し、上位段へ順に反転が伝わる（反転間隔が1,2,4,8クロック）。
local_composition: 斜め上方の3/4視点。中央に据え、四隅に支持脚。
standalone_criteria:
  - 字形の輪郭を一切与えずに見ても、面白い機構として成立する
  - 音や説明なしで遷移の規則が読み取れる
parameters:
  - {name: bitCount, type: int, default: 4, range: "2..8"}
output_conditions:              # 素材固有の出力条件（§9.4）
  fps: 30
  resolution: 1920x1080
  alpha: premultiplied
  colorspace: sRGB
sources:
  - {env: blender, path: production/blender/assets/hero-counter-4bit/scene.blend}
preview:
  still: assets/previews/hero-counter-4bit/still.png
  video: assets/previews/hero-counter-4bit/motion.mp4
deliverables:
  - {kind: image-sequence, path: deliverables/hero-counter-4bit/exr, obtain: regenerate}
regenerate:
  command: "mise run assets:render hero-counter-4bit"
  verified: false             # 別マシンで再現を確認したか
constraints:
  - 現状は stand-by のみ。未検証
completion:                     # §8.5 の3状態を独立に保持する
  establishment: {state: not-started, evidence: []}
  production: {state: not-started, evidence: []}
  handoff: {state: not-started, evidence: []}
```

**規定**

- `id` / `kind` / `name` / `status` / `produced_by` / `created` / `updated` / `completion` は必須。
- `status` が `prototyped` 以上なら `form` / `motion` / `local_composition` / `standalone_criteria` / `preview.still` / `sources` を必須とする。
- `preview.still` は **Git 管理下の実在ファイル**（2MB 上限）。
- `sources[].path` は repository 内の実在パス。Git LFS 対象でもよい。
- `deliverables[].path` は `deliverables/` 配下でもよいが、**それだけでは受け渡し成立にならない**（§9.3）。
- `regenerate.command` は repository 内で実行可能なコマンド。`verified: true` は別マシンで再現を確認した事実のみ。
- `completion` の各 `state` は `not-started` / `in-progress` / `complete` / `unverified`。**`complete` には evidence が必須**。

### 8.3 案 proposal / 世界レイヤー world-layer

```yaml
# assets/proposals/proposal-期-counter.yaml
id: proposal-期-counter
kind: glyph-proposal
name: 4ビットカウンタによる「期」の表現
target_glyph: 期
glyph_scope: parts             # whole | parts
coverage_complete: true        # parts の場合、構成素材が文字全体対応，成立するか
abstraction: 右側が縦長の帯に見える部分を、並んだ機械段の集合に置き換える
parts:
  - {asset: hero-counter-4bit, region: "右側の縦長部", contribution: 四つの機械段が右の帯になる, role: primary}
  - {asset: <other>, region: "左部", contribution: ..., role: supporting}
approach_key: counter-state-machine   # 集計補助。差異の保証ではない
status: exploring
produced_by: agent:prod-01
preview:
  still: assets/previews/proposal-期-counter/correspondence.png   # 字形と素材の対応図
  video: assets/previews/proposal-期-counter/motion.mp4
standalone_criteria:
  - 文字を見ないでも、機構として成立する
completion:
  establishment: {state: not-started, evidence: []}
notes: ""
```

**案の規定**: `status: prototyped` 以上では `preview.still`（字形と素材の対応図）を必須とする。案の `correspondence` 軸はこの対応図を観測対象とする。案の `completion.production` / `completion.handoff` は、構成素材側の状態で代表する（案自体に制作物はない）。

```yaml
# assets/worlds/world-studio-floor.yaml
id: world-studio-floor
kind: world-layer
name: 床と遠景のみからなる世界レイヤー
status: exploring
produced_by: agent:prod-01
intent: インクと金属の床が交わる無人の空間
media_profile: planar-2d        # spatial-3d | planar-2d | generative | typographic | mixed
media_axes: [planar-structure]  # 宣言した媒体固有軸のみ適用。それ以外は該当なし
space: 原点は床面中央。床は正方格の板敷き。遠景は一枚の平面。光源は左上手。
materials: [floor-plate, distant-plane]
standalone_criteria:
  - 単独の映像表現として成立する
output_conditions: {fps: 30, resolution: 1920x1080, alpha: premultiplied, colorspace: sRGB}
sources: []
preview: {still: assets/previews/world-studio-floor/still.png, video: null}
deliverables: []
regenerate: {command: "", verified: false}
constraints: []
completion:
  establishment: {state: not-started, evidence: []}
  production: {state: not-started, evidence: []}
  handoff: {state: not-started, evidence: []}
```

### 8.4 validator が検査する範囲

【設計】R5 に従い、**具体的な失敗を防ぐ範囲**に限定する。

| # | 検査 | 失敗の防ぎ先 | 判定手段 |
|---|---|---|---|
| C1 | 必須キーの存在、`kind` と `status` の閉集合、`completion` 3状態の存在 | 記録の欠落 | 機械的 |
| C2 | 未知キーの拒否 | 順位情報の混入（§5.5） | 機械的 |
| C3 | `id` 形式、ファイル名との一致、単位ディレクトリとの一致 | 同一物の重複・取り違え | 機械的 |
| C4 | `preview.still` / `sources[].path` / evidence ファイルの実在 | 存在しない証跡の主張 | 機械的 |
| C5 | `verdict: 成立` に `observation`・実在 evidence・sha256 一致がある | 説明文だけの成立 | 機械的（`observation` の内容判断を除く） |
| C6 | `method` と軸の種別の整合（運動軸は `still` 不可） | 静止画で運動を判定 | 機械的 |
| C7 | `evaluator != produced_by`（同一なら集計から除外） | 自己申告による成立計上 | 機械的 |
| C8 | 同一字形の算入対象案どうしで素材集合が同一でない | 同一素材の重複計上 | 機械的 |
| C9 | 同一字形の算入対象案どうしで `approach_key` が相異なる | 補助整合（本質的差異の保証ではない旨を明記） | 機械的 |
| C10 | 引用する素材IDが実在 | 参照切れ | 機械的 |
| C11 | `sources[].path` が LFS pointer である（Git 管理対象のバイナリの場合） | LFS 未適用による肥大化 | 機械的 |
| C12 | 評価の鮮度（`spec_digest` と比較対象集合の現行値との一致） | 古い評価の流用（§7.5） | 機械的 |
| C13 | `verdict: 該当なし` に `na_reason` がある | 該当なしの根拠なし | 機械的（該当なしの **妥当性** は評価主体の判断） |
| C14 | `media_profile` で宣言していない媒体固有軸に `成立` が付いていない | 未宣言軸の恣意的な使用 | 機械的 |
| C15 | `completion.*.state: complete` に evidence がある | 完了宣言だけ | 機械的 |

**書かない検査**: 記法の検査、分類語彙の閉集合検査、探索上のタグの検査、全体再レンダリング、全体E2E、`observation` の内容の妥当性（§7.1 の表現意図に即しているかは評価主体の判断）。

### 8.5 3つの完了状態（R17）

【設計】**成立・制作完了・受け渡し完了を別の状態**として保持する。

| 状態 | 対象 | 意味 | 主な証拠 |
|---|---|---|---|
| `completion.establishment` | 案・素材・世界レイヤー | **表現案としての成立** | 評価の evidence（§7.2 の軸） |
| `completion.production` | 素材・世界レイヤー | **素材としての制作完了** | 実在する成果物（プレビュー・成果物ファイル）と取得経路 |
| `completion.handoff` | 素材・世界レイヤー | **編集可能なソースと成果物の受け渡し完了** | 取得試行の記録（§7.7）、再生成と照合の記録 |

- **11字×3案の成立要件は `completion.establishment` のみを対象とする。** 完成品質での制作完了や受け渡し完了までを暗黙に要求しない。
- **素材制作完了を報告する場合には、実際に利用可能な成果物の所在と取得経路が必要**である（宣言だけでは足りず、§7.7 の取得試行で裏づけられること）。
- `completion` は単位ごとに記録する。案の `production`/`handoff` は構成素材側の状態で代表する。

### 8.6 集計（`bun run coverage`）

【設計】集計結果は **Git に commit しない**。CI の job summary と artifact として公開する（§10.2 の競合回避）。

```
glyph:             対象11字 × {counted_proposals: n, distinct_approach_keys: n, proposals: [...]}
glyph_independent: {materials: n, items: [...]}
world_materials:   {materials: n, items: [...]}
world_layers:      {counted: n, items: [...]}
```

**算入ルール**（§6.2・§7.3 と整合）:

- 案: `status >= prototyped` かつ、案自身の3軸がすべて `成立` かつ、構成素材すべての適用軸が `成立` かつ、自己評価でない とき算入。
- 素材（軸B）: 適用軸がすべて `成立`（`該当なし` の軸は要求に含めない、`未評価` があれば算入しない）。
- 世界レイヤー: 共通3軸と、宣言した媒体固有軸がすべて `成立`。

---

## 9. 制作環境と受け渡し

### 9.1 制作環境

【設計】正本: `docs/policies/handoff.md`。

| 環境 | 担当 | 実行環境 | エージェントの扱い |
|---|---|---|---|
| After Effects | 独立した2Dグラフィック、モーショングラフィックス、タイポグラフィ素材、世界レイヤー素材 | **`device-mac`**（§3.2） | 素材制作と受け渡し成果物の作成可。**最終コンポジットは担当しない**（§4.2） |
| Blender | 独立した3Dオブジェクト、キネティックアート、Geometry Nodes による集合と個体の制御、空間構造、物理的な造形 | ローカル（5.3）、`device-windows`、`device-mac` | 素材制作可。headless レンダー経路が利用可 |
| Web | 複素写像等の数理生成表現、アルゴリズムアニメーション、動的グラフィック、状態遷移、レイアウト、ネットワーク構造 | ローカル（Chrome / Playwright） | 素材制作可。SVG/Canvas/WebGL は素材の性質に応じて選択 |

制作環境自体を目的にしない。不要な共通フレームワークや大規模な専用制作基盤を先行実装しない。

### 9.2 AE 制作・検証経路（R14）

【設計】**AE 素材の制作・導入・動作確認は `device-mac` 上で完結させる。本人へ転嫁しない。**

- 経路: `ssh device-mac` → `aerender`（26.5.3x9、実行確認済み）で AE ネイティブにレンダー。AE の操作が必要な場合は ExtendScript（`Scripts/`）を `aerender -r` で実行する。
- **禁止**: Web / Blender で取得した代替プレビューを **AE 素材の検証済み証跡として扱うこと**。代替プレビューは「同一ソースから別の経路で取得した参考画像」であり、AE での挙動の証跡ではない。
- AE 実行环境下での実レンダーの成功は未証明（§3.3、Q-008）。最初の AE 素材の検証時に成立を確認する。
- **大規模��� AE 開発基盤は作らない。** 既存能力（`aerender` + ExtendScript + SSH）を使う。
- 実行先が変わること（ローカル → `device-mac`）は §10.6 の配置規則に従う。OS固有機能の一致、実行権限、証拠のSHA、および **別マシンの実行を負荷分散と無条件に同一視しない** ことに注意する。

### 9.3 受け渡し成立の条件

【設計】各素材について、次の **4点** が揃い、**実際に取得を試行して確認**されて初めて受け渡し成立とする。

1. **制作ソース**: Git 追跡下（LFS 可）。別マシンで clone できる。
2. **確認用プレビュー**: 静止画と、運動を評価できる場合の動画。Git 追跡下。2MB 上限。
3. **再生成方法**: repository 内で実行できるコマンドと、必要な環境（§3 の表）。`regenerate.verified` は別マシンでの再現確認結果。
4. **コンポジット用成果物の所在と取得経路**: `obtain` を明示する。`lfs-source` / `regenerate` / `external` のいずれか。**外部保存先を指す場合、取得を実際に試行した記録が evidence として要る。**

**Git 除外されたローカルディレクトリへのパスだけでは受け渡し成立とみなさない。** `deliverables/` は作業場であり、取得経路は (1)〜(4) のいずれかで明示する。

**本人による個々の素材の手動確認は、全素材の完了条件にしない。**

### 9.4 素材固有の出力条件と全体出力条件の分離

【設計】

- **素材固有の出力条件**（`output_conditions`）: fps・解像度・alpha・色空間は、素材ごとに記録し、素材が成立する範囲で決める。同一統一である必要はない。
- **最終作品全体の出力条件**（尺・解像度・フレームレート・色管理・圧縮）: **未確定**（Q-001）。エージェントは独断で決めない。
- 未確定を理由に **個別素材の制作・出力を停止させない**。素材固有の条件は暫定値で記録し、後から全体条件が確定しても差し替え可能なようにする。
- 差替え可能性のため、作者ファイルは編集可能な形式（`.blend` / `.svg` / Web ソース / AE 向け ExtendScript）を保持し、確定済みの書き出し形式のみを成果物とする。

### 9.5 編集可能性と再利用性

- 作者ファイルは編集可能形式で保持する。
- パラメータは record の `parameters` に記録し、値の書き換えで再生成できる形にする。
- 1つの素材が複数の案から参照されることを妨げない。

---

## 10. Git・成果物・並列制作・CI

【設計】正本: `docs/policies/repo-policy.md`（Git・成果物・CI）と `docs/policies/delivery.md`（リリース駆動の運用）。

### 10.1 リポジトリ構造

```
test-otu-2026-3q/
├─ AGENTS.md                       # root contract（dispatcher・責務境界を含む）
├─ README.md
├─ LICENSE                         # 未確定（Q-004）
├─ .gitignore / .gitattributes
├─ mise.toml / package.json        # Bun scripts・依存ゼロ
├─ skills-lock.json
├─ .claude/skills/ .agents/skills/
├─ .github/workflows/ci.yml
├─ scripts/                        # validator / coverage / vendored-skills-contract
├─ docs/
│  ├─ policies/                    # ★ 8本
│  ├─ decisions/open-questions.md
│  ├─ adr/                         # 5本
│  ├─ research/                    # ★ 原典ブリーフを含む
│  ├─ verification/
│  └─ superpowers/specs/
├─ assets/
│  ├─ records/<asset-id>.yaml      # ★ 素材
│  ├─ proposals/<proposal-id>.yaml # ★ 字形対応案
│  ├─ worlds/<world-id>.yaml       # ★ 世界レイヤー
│  ├─ evaluations/<unit-id>.yaml   # ★ 評価（評価主体のみが書く）
│  └─ previews/<unit-id>/          # 静止画・動画（Git管理・2MB上限）
├─ production/
│  ├─ ae/assets/<asset-id>/        # AE 素材ソース + ExtendScript + 導入レシピ（master は置かない）
│  ├─ blender/assets/<asset-id>/   # .blend + スクリプト
│  ├─ blender/worlds/<world-id>/
│  ├─ web/assets/<asset-id>/
│  ├─ web/tools/                   # 共有ランタイム
│  └─ shared/                      # 環境crossな確定分設定
├─ deliverables/                   # ★ Git除外（成果物の作業場。取得経路は§9.3で別途明記）
└─ .worktrees/                     # ★ Git除外（§10.4 の作業分離先）
```

### 10.2 並列制作（台帳の共有をしない）

【設計】素材単位で独立した Issue / PR として進行できる。

- **共有台帳は作らない。** 集計（`assets/index.yaml` 相当）は **commit しない**。`bun run coverage` でその場で求め、CI が job summary と artifact として公開する。生成物を commit すると並列 PR の競合源になるため。
- **1単位1ファイル**。異なる素材のエージェントは異なるファイルを触る。
- **評価ファイルは別ディレクトリ**。評価主体と製作主体が同じファイルを編集しない。
- **共通設定**（`production/shared/`、`.gitattributes`、`mise.toml`）は変更頻度が低く、変更時は専用 Issue で行う。

### 10.3 検証スコープと影響範囲（R16）

【設計】通常の素材制作 PR には、**変更範囲と直接影響の整合**を検査する。

- 検査対象 = **変更ファイル + 直接影響を受ける参照先・参照元**（impact set）。
  - impact set = 変更された単位 ∪ 変更された単位が **参照する** 単位（referents）∪ 変更された単位を **参照している** 単位（referrers）。
  - 例: 素材 record を変更したら、その素材を参照する案（referrers）と、その素材が参照する世界レイヤー（referents）を読み直す。
- **全素材の再レンダリングや全体E2Eは要求しない。**
- リポジトリ全体の validation は `release-0-1-0` ブランチで実行する。
- CI の job 構成: `validate`（impact set のみ）+ `coverage`（集計、通常は警告）。
- **探索完了ゲート**（§6.5）は、A軸の探索 Issue を閉じる Ста Sainz で必須チェックとして実行する。通常のPRでは警告のみ。

### 10.4 作業環境の分離（R15）

【設計】**ファイルが異なることを理由に分離を不要と判断しない。** 同時作業するエージェントは、分離された作業ディレクトリを使用する。

- **方式: native git worktree**（Windows / macOS 共通、既存 git で完結）。`git worktree add .worktrees/<lane-id> -b lane/<asset-id>`。
- 分離されるもの: Git index、作業ツリー、未コミット変更、中間生成物、キャッシュ、ブランチ。
- 共有されるもの（無害）: object database、refs、remote、LFS キャッシュ。**同一ブランチの同時 checkout は禁止**し、lane ごとに別ブランチを使う。
- `.worktrees/` は `.gitignore` に含める。
- worktree が使えない環境では **独立 clone** を代替とする。
- **新規オーケストレーション基盤の開発は非対象。** ローカルには `herdr` 0.9.5 が既に存在するが、SSH で直接到達できるため，本次は素の SSH ＋ native worktree を選び、herdr は必須としない。
- `device-mac` も共有資源である。**AE レンダーの同時実行は lane ごとに作業ディレクトリを分離し**、実行の競合を避ける（上限は Q-009）。
- 採用 Skill: aude-skills の `worktree-workflow` を本要件に応じて導入する（§11.2）。

### 10.5 リリース駆動の運用（R18）

【設計】正本: `docs/policies/delivery.md`。以下を正本として復元する。

- **ブランチ責務**
  - `main`: released / integrated な source state。
  - `release-x-y-z`: 現在のリリース統合線。
  - ticket branch: **Issue 番号のみ**（`123`）。
  - ticket PR の target は release branch。
  - 独立 ticket の PR は release branch へ、依存関係のある stack は直前の predecessor branch を base にしてよい。
- **ticket PR の統合条件**
  - readiness / quality gate を通過した ticket PR は、**追加の user merge 承認を待たず**、依存関係順に release trunk へ自律 landing する（candidate freeze 中の一時停止を除く）。
  - PR 作成時点ですでに readiness を満たす場合は Draft ではなく **Ready for review** で作成する。
  - ticket が release trunk へ land したら、linked Issue を明示 close し、安全なら branch を削除する。
- **release → main の明示承認条件**
  - **`release-* -> main` の merge だけ**、その interaction の **explicit user authorization** を必須とする。generic な merge / cleanup 指示から release 承認を推定しない。
  - release 承認境界を ticket の自律 landing 権限へ伝播させない。
  - `main` への normal integration は current release branch からの release PR だけ。
- **merge method**: merge commit のみ。repository settings は `allow_merge_commit=true` / `allow_squash_merge=false` / `allow_rebase_merge=false`。
- **recovery**: PR なし ticket branch、Ready 未 landing PR、land 済み open Issue、merged 後残存 branch を reconcile する。
- **初期構築の位置づけ**: 初期構築は initial commit として `main` に置く。以後の継続作業は `release-0-1-0` 上で行う。

### 10.6 実行先の配置

【設計】Mac / Windows / WSL 間で作業を配置する場合、`organization/execution-placement.md`（aude-skills v0.15.3）を適用する。OS固有機能の一致、共有資源の判定、実行権限、証拠SHAを判定し、**別端末での実行を負荷分散と無条件に同一視しない**。

---

## 11. 採用スキル

### 11.1 採用版（配布元で再確認済み・【検証済】）

| 配布元 | 採用版 | tag commit | 確認日 |
|---|---|---|---|
| `rebuildup/aude-skills` | v0.15.3（Latest） | `43d6393ba5bc2fe62df3123ccea9492ce51c4b04` | 2026-12-08 |
| `rebuildup/design-skills` | v0.7.1（Latest） | `5ca210a1b8a72ec3857a50caf7f25971b1b111b6` | 2026-12-08 |

### 11.2 能力別の担当

【設計】`scope: single` の能力は担当を1つ、`multi` は併用可。外部 pack の router は導入しない。

| 能力 (scope) | Skill | 配布元 | 適用範囲 |
|---|---|---|---|
| routing (single) | —（root contract が担う） | — | router パックは導入しない |
| delivery (single) | `github-delivery` | aude-skills | Issue / branch / PR / release |
| recovery (single) | `agent-recovery` | aude-skills | |
| orchestration (single) | `parallel-orchestration` | aude-skills | |
| quality-gate (single) | `quality-gate` | aude-skills | |
| design-before-build (single) | `design-refinement` | aude-skills | 素材仕様を実装前に整理 |
| engineering-decisions (single) | `engineering-decisions` | aude-skills | |
| code-naming (single) | `code-naming` | aude-skills | Web/スクリプトのコード |
| debug-execution (single) | `debug-execution` | aude-skills | GUI 操作の非干渉実行 |
| interaction-style (single) | `interaction-discipline` | aude-skills | |
| policy-evaluation (single) | `policy-evaluation` | aude-skills | |
| skill-selection (single) | `skill-selection` | aude-skills | |
| onboarding (single) | `onboarding` | aude-skills | |
| system-quality (single) | `system-quality` | aude-skills | 他 aude 系 Skill の依存 |
| resource-efficiency (single) | `resource-efficiency` | aude-skills | 容量・生成物・作業負荷 |
| **workspace-lifecycle (single)** | **`worktree-workflow`** | aude-skills | **§10.5 の作業環境分離（worktree）の手順。R15 により必須** |
| **workspace-lifecycle (single)** | **`worktree-workflow`** | aude-skills | **§10.5 の作業環境分離（worktree）の手順。R15 により必須** |
| **workspace-lifecycle (single)** | **`worktree-workflow`** | aude-skills | **§10.4 の作業分離。R15 により必須** |
| prose-artifact (single) | `writing-discipline` | writing-skills | 残る文章の書き方 |
| prose-japanese (single) | `natural-japanese` | writing-skills | 日本語文書の自然さ |
| web-platform (single) | `modern-web-guidance` | GoogleChrome | Web 制作環境 |
| visual-design-foundation (single) | `design-discipline` | design-skills | 素材設計の上流整理にのみ |
| visual-design (single) | `design-intent` | design-skills | **素材単体**の視覚方向・brief にのみ |
| visual-composition-audit (single) | `composition-review` | design-skills | **素材単体**の局所構図の監査にのみ |
| visual-review (single) | `visual-review` | design-skills | レンダ済み素材のレビューにのみ |
| compositing (multi) | `compositing` | design-skills | 素材が合成に耐える条件。**最終コンポジットの実行には発火させない** |
| motion-design (multi) | `motion-poster` | design-skills | 素材単体の2D構成の時間化。**カット構成・全体の展開設計には発火させない** |
| motion-design (multi) | `kinetic-typography` | design-skills | **文字自体が視覚的メタファーを担う素材**の時間設計にのみ |
| motion-design (multi) | `loop-animation` | design-skills | 反復再生される素材の closure / entry / exit / phase にのみ |
| motion-design (multi) | `limited-animation` | design-skills | 素材内で **どこを動かし、どこを保持するか** の配分設計にのみ |

**採用 27 個**。

### 11.3 見送り（実読に基づく）

| 候補 | 理由 |
|---|---|
| `motion-system` / `motion-implement` / `motion-review` / `motion-audit` | いずれも description に "Web / mobile UI" と明記された UI インタラクティブ motion 専用。state 遷移・reduced-motion・ブラウザ性能が主題で、本作が扱う非インタラクティブな映像の motion 評価軸を満たさない |
| `title-sequence` | 映像全体（opening / main-title）の temporal threshold 設計。§4.2 の本人所管領域であり、素材単位の作業ではない |
| `typesetting` | 静的な hierarchy / measure / line breaking が主題。本作は文字を地盤とせず抽象化する方針 |
| `hand-drawn-animation` | drawing-to-drawing の pose / breakdown / cleanup が主題。本作の素材群に絵の描画主体は含まれない |
| `functional-aesthetics-review` | upstream 未 release / trial-pending |
| `linear-release-control` | Linear 不使用（ADR-0001） |
| `agent-delivery-estimation` | 見積もり需要が未発生 |
| `herdr-runtime` | `herdr` 0.9.5 は既存だが、SSH で直接到達できるため必須としない（§10.4）。新規オーケストレーション基盤を作らない方針と整合 |
| `sandbox-runtime` | worktree による分離で本件の目的を満たす |
| `security-*` / `secrets-management` | 外部依存・secret なし |
| design-skills の全 88 Skill | pack 丸取り禁止。個別評価のうえ採用 |

**R8 への明示的対応**: `kinetic-typography` は前版で「最終組版＝本人所管」を理由に除外したが、実読の結果、その "When to use" に「typography-led motion graphic」「words / letters 自体が narrative や visual metaphor を担う sequence」が含まれる。文字対応素材の一部はまさに typography-led な素材であり、**責務境界を理由に有効な能力まで除外するのは誤り** であった。よって採用し、発火条件を「文字自体が視覚的メタファーを担う素材」に限定した。

**R15 への明示的対応**: §10.5 は同時作業者に独立 clone / worktree / 同等の分離を **必須** とする。aude-skills の `worktree-workflow` はその手順の canonical source であり、capability `workspace-lifecycle`（scope: single）の担当として導入する。§10.5 の方式選択（独立 clone / worktree / 同等の分離ディレクトリ）は Skill の手順に沿って決める。

### 11.4 導入済み状態（【検証済】）

2026-12-08 11:43–11:45 に、本リポジトリの `.claude/skills/`（26 個）と `skills-lock.json` が配置済みである。lock の `commit` 値は aude-skills `43d6393…` / design-skills `5ca210a…` で、本設計の採用版と一致する。**`worktree-workflow` が1件不足**しているため、導入時にこれを追加して lock の hash を検証する（§13.1 手順3）。

**R15 への明示的対応**: §10.5 は同時作業者に独立 clone / worktree / 同等の分離を **必須** とする。aude-skills の `worktree-workflow` はその手順の canonical source であり、capability `workspace-lifecycle`（scope: single）の担当として導入する。§10.5 の方式選択（独立 clone / worktree / 同等の分離ディレクトリ）は Skill の手順に沿って決める。

### 11.4 導入済み状態（【検証済】）

2026-12-08 11:43–11:45 に、本リポジトリの `.claude/skills/`（26 個）と `skills-lock.json` が配置済みである。lock の `commit` 値は aude-skills `43d6393…` / design-skills `5ca210a…` で、本設計の採用版と一致する。**`worktree-workflow` が1件不足**しているため、導入時にこれを追加して lock の hash を検証する（§13.1 手順3）。

### 11.4 導入済み状態（【検証済】）

2026-12-08 11:43–11:45 に、本リポジトリの `.claude/skills/`（26個）と `skills-lock.json` が配置済みである。lock の `commit` 値は aude-skills `43d6393…` / design-skills `5ca210a…` で、本設計の採用版と一致する。**`worktree-workflow` が1件不足**しているため、導入時にこれを追加する（§13.1 手順3）。

---

## 12. 未確定事項

【設計】正本: `docs/decisions/open-questions.md`。以下を初期状態で登録する。

| ID | 論点 | 影響 | 決定条件 | 状態 |
|---|---|---|---|---|
| Q-001 | 最終作品の尺・解像度・フレームレート・色管理 | 素材固有条件の最終調整 | カット構成と尺の第一版（本人所管）が固まった時点 | 未決 |
| Q-002 | 軸B（字形非依存素材探索）の最低制作数 | 探索の完了判定 | 探査幅の実測から設定する | 未決 |
| Q-003 | 軸D（独立した世界レイヤー）の最低制作数 | 探索の完了判定 | 同上。未確定を理由に探索を停止しない | 未決 |
| Q-004 | LICENSE | 公開リポジトリの権利設定 | 本人の指定 | 未決 |
| Q-005 | AE 制作・検証の実行環境 | — | — | **決定済**: `device-mac`（§3.2・§9.2）。残件は Q-008 へ |
| Q-006 | 素材固有の出力条件の既定値 | 素材ごとの差異 | 制作実態の蓄積 | 未決（暫定値を各素材に記録して進める） |
| Q-007 | 政策文書の記法と未決台帳の同期を人手で行うことの漂移リスク | 未確定事項の取りこぼし | ADR 運用が成熟した時点に再評価 | 未決（受け入れる） |
| Q-008 | `device-mac` での AE 実レンダーの成功（実行とライセンス） | AE 素材の `handoff-readiness` | 最初の AE 素材の検証時に実行して確認 | 未決 |
| Q-009 | `device-mac` の同時レンダー実行数の上限 | AE 並列制作の安全性 | 実測から設定する | 未決 |
| Q-010 | 探索完了ゲートの実行タイミング | A軸探索 Issue の閉じ方 | ゲートを必須チェックとして登録する運用を確定 | 未決（§6.5 の既定案は記載済み） |

**未確定を理由に作業を停止しない。** Q-001〜Q-003・Q-006・Q-009・Q-010 は制作を止めない。影響を受けるものだけを暫定値で進める。

---

## 13. 実装順序と検証計画

### 13.1 実装順序【実装予定】

1. GitHub リポジトリ作成（public）・`git init`・remote・LFS 初期化
2. `.gitignore`（`.worktrees/` と `deliverables/` を含む）/ `.gitattributes` / `mise.toml` / `package.json`
3. Skill 導入（既存26 + `worktree-workflow` の1件追加）→ `skills-lock.json`
4. `scripts/`（vendored-skills-contract / validator / coverage）+ `bun test`
5. `docs/policies/`（8本）/ `docs/decisions/open-questions.md` / `docs/adr/`（5本）
6. `docs/research/brief-2026-12-08.md`（原典・本稿で作成済み）
7. `assets/` の空ディレクトリ（records / proposals / worlds / evaluations / previews）と README
8. `production/` の雛形（`ae/assets/` に ExtendScript と導入レシピの例、blender/web の雛形）
9. `AGENTS.md` / `README.md`
10. CI 定義
11. 検証の実行と記録 → initial commit → push
12. **AE 経路の実証明**: `device-mac` 上で AE プロジェクトを1つレンダーし、実レンダーの成功と証跡の取得経路を確認する（Q-008 の確定）。これは素材の実制作ではなく **経路の確認** であり、§1.2 の非ゴール「素材の大量制作」には該当しない。

### 13.2 検証計画

| # | 検証項目 | 手段 | 判定手段 |
|---|---|---|---|
| V1 | リポジトリが public、初期ブランチ `main` | `gh repo view` / `gh api` | 機械的 |
| V2 | 採用 Skill の実 file と `skills-lock.json` が commit され hash 一致 | `bun run check:skills` | 機械的 |
| V3 | 採用版・tag commit が配布元の最新正式版と一致 | `gh api` との突合 | 機械的 |
| V4 | validator が C1–C15 を検査する | `bun test` | 機械的 |
| V5 | 反例 E1–E8 が算入・完了判定を通過しない | 反例 fixture | 機械的 |
| V6 | 責務境界・制作原則・探索要件・評価要件・素材仕様・受け渡し・リリース駆動・Git方針の8正本が存在し AGENTS.md から到達できる | 読む | 人の確認 |
| V7 | 案の集計単位が案であること、重複計上が起きない | 集計 fixture | 機械的 |
| V8 | `.aep`/`.blend` が LFS pointer、成果物が混入していない | `git lfs ls-files` / `git ls-files` | 機械的 |
| V9 | 秘密情報・個人情報を含まない | 自動 scan | 機械的 |
| V10 | 担当語彙の ADR 5本が一貫し、方針文書と矛盾しない | 読む | 人の確認 |
| V11 | `device-mac` 上で AE レンダーが実際に成功し、証跡が取得できる | 1件をレンダー | 機械的（実行可否）＋人の目視 |
| V12 | worktree 分离が 2レーン並行動作で干渉しない | 2レーンを並行して作業 | 機械的＋人の確認 |

結果は `docs/verification/2026-12-08-bootstrap-verification.md` に証跡付きで記録する。

---

## 14. 受け入れる残存リスク

| リスク | 受け入れる理由 |
|---|---|
| Q-007: 記法と台帳の同期を人手で行う | 検証スクリプトを用意するより、素材制作 spinal 正しいことの方が優先。ADR 運用が成熟したら再評価 |
| actor id の自己申告 (§7.4) | 悪意による偽装への対抗は本件の射程外。偶発的な成立计上の misuse を防ぐことが目的 |
| `observation` の内容の妥当性は機械判定できない (§0.1) | 表現意図の達成度は本質的に視覚判断であり、機械化しない。分離して記述する |
| 集計を commit しないため、branch 間で数値の推移を追いにくい | 競合回避を優先。推移は release ブランチの CI artifact から辿る |
| `device-mac` の実レンダーは未証明 (Q-008) | 経路自体は `aerender` 実行確認済み。最初の AE 素材で確定する。見通しは立っている |
| 期末試験内容の原理の一致は `provenance: user-brief` のまま | 科目資料で確認できるまで `verified` にしない（捏造しない）。原典の指示どおり |
