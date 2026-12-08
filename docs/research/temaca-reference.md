# 参考作品調査 — TEMACA

- 調査日: 2026-12-08
- 目的: `docs/brief/creative-brief.md` §1 の参照方向（表現の成立原理を素材設計に解消する）について実作品を確認し、**表層的な模倣をせずに** 素材設計に使える観点を抽出する。
- 位置づけ: **背景と参考資料**。方針でも採否記録でもない。参照対象の特定の作品・画面・色・構図を模倣しない。

## 1. 実際に取得したもの

| 情報源 | URL | 取得範囲 |
|---|---|---|
| 公式サイト | https://temaca.work/en/ | 見出し・概要・肩書き |
| Works | https://temaca.work/en/works/ | 作品一覧 |
| Behind the work | https://temaca.work/en/behind/ | 制作のNotes（2件） |
| TMC Plugins | https://temaca.work/en/tmc/ | 自作プラグインの紹介 |
| YouTube フィード | https://www.youtube.com/feeds/videos.xml?channel_id=UCzzSafL7AkbsPaFG-K6CQNA | 動画タイトル・説明・公開日（最新15件） |

**取得していないもの**: 実際の動画映像。各作品の画面構成・配色・タイミングは映像を見ていないため本書に書かない。記述は「タイトル・説明・サイト構成・制作時間・使用ツール」だけに限る。

## 2. 観測できた事実

### 2.1 仕事の内容

- 公式サイトの一行: "Video you feel with your heart, not just follow with your eyes."
- About 頁: "Music videos, motion graphics, and design work since 2018."
- 肩書き: Music Video Director / Motion Graphics Designer
- 作品群は MV・PV・ライブ映像（"AKANE LIZE : OVT. FIRST SOLO CONCERT"、"2025 1ST STELLIVE Festival 'StarTrail'"）・単独のモーショングラフィックス作品（"Seed" | motion graphics）で構成される。

### 2.2 制作過程が発表物である

- YouTube フィードの最新15件のうち、代表作以外の多くのエントリが breakdown / wip 形式:
  - `Breakdown (Making Film)`（複数作品）
  - `Character Rigging Animation`
  - `Wireframe & Wip`
- つまり制作過程そのもの（構造・rigging 状態・wireframe）が公開単位になっている。

### 2.3 役割の分離

- 各動画のクレジット: "Music Video Director (with Tebin) & Motion Graphics Designer"
- 演出（映像演出）と実行（モーショングラフィックス）が別の役割として並び、共著でクレジットされる。

### 2.4 使用ツールと制作の周期性

- `BOW AND ARROW • motion graphics (alight motion)` の説明で、**Alight Motion を iPhone 14 Pro / iPad Pro M2 で約1年間使った**と明記されている（`#alightmotion`）。同じモーショングラフィックスをモバイル端末で作っている。
- 2025 Motion Graphics Reel では「約1年 OVER After Effects を使えなかった」と振り返っている。主力ツールは行き来する。

### 2.5 制作時間

- Behind the work（2件のNotes）:
  - `BOW AND ARROW - Motion Graphics`: **制作3週間**（idea出しを除く、1日2時間）
  - `MAJUK - 解けない夏 MV`: **制作10日**（idea出しを除く、1日2時間）
- 短い作品に長い制作時間をかけている。idea出し（アイデATION）は制作時間とは別に扱われている。

### 2.6 自作ツールが示す語彙

- TMC Plugins は After Effects 用プラグイン集（25 plugins / Toolbox 67 tools）で、 Engineers は "color grading, light, layer styles, and workflow tools" を領域として挙げている。**カリング・光・レイヤースタイル・ワークフロー** が制作の中心語彙である。

## 3. 素材設計に使える観点（抽出）

以下は §2 の観測から導いた **設計の指针** であり、作品や画面の模倣ではない。

| # | 観測 | 素材設計への指針 |
|---|---|---|
| O1 | 制作過程が breakdown / wireframe / rigging として公開される | 素材の **生成規則が読者の目に読める** ようにする。過程を隠した完成値ではなく、規則そのものを造形にする。「なぜこうなっているか」が形から分かる |
| O2 | 演出と実行が分離され、共著でクレジットされる | 素材は **演出と切り離して成立し、誰かが別の演出に乗せられる** こと。字形も最終画面も知らない状態で成立する（制作原則 §1 の再確認） |
| O3 | モバイル（Alight Motion / iPad）で長い期間の制作を続けている | 小さな画面でも読める **強い輪郭・少ない要素・決定的なタイミング** を目指す。1枚の静止画と数秒の動画で成立することが基本条件になる |
| O4 | 短い作品に数週間〜10日をかける | 案の数を埋めることより **1件の密度** を優先する。未成立の案を数で誤魔化さない |
| O5 | 制作の語彙がカリング・光・レイヤースタイル | 世界レイヤーは **光とレイヤーの積み上げ** を軸に設計すると、素材群と worlds がつながる。異素材を同じ画面で成立させる基準が要る |
| O6 | 英語・韓国語・日本語のタイトルが混在し、言語ごとの表記が簡潔 | 作品群は多言語で読まれる前提である。文字を「説明する」のではなく「見せる」ための表現が要る。ラベルの貼付ではなく形での提示（制作原則 §1） |

## 4. 使わないもの

- 特定の作品の色・構図・タイミング・キャラクターを再現しない。
- 画面の構成を真似た图形を作らない。
- O1–O6 は **素材設計の観点** として使い、作品そのものの引用はしない。

## 5. 残った未確認

- 各作品の実際の映像は未視聴。映像に固有の観測（配色・遷移・ 마음）は本研究には含まれない。映像の確認が必要になった時点で本書を更新する。
- クライアント一覧・各作品の尺・制作担当の内訳は未取得。
