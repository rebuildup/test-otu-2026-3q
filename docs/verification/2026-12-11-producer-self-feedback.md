# 制作主体の視覚自己フィードバック — 2026-12-11

Issue #36 の最新本文（2026-12-10 本人差し戻し）と PR #83 の制作・評価方針
（`expression-principles.md` §6 / `evaluation.md` §1・§6・§7）に対応する、制作主体が
自ら実出力を見て検出し、直した記録。

## 1. 制作主体が自分で見たもの

対象は既存成果物の実画像である。**誰の指摘から始めたのではない**。制作主体が
`assets/previews/proposals/<字>/reconstructions/<案>.png`（下絵なしの一字再構成）と
`assets/previews/proposals/<字>/<案>.png`（対応図）を自分で開き、さらに索引
（`docs/preview-index/contact-sheet.png`）で「引き」の視点で全案を並べた。

### 1.1 検出した欠陥

`末/pole_zero_balance`（素材 `pole-zero-scales`）の再構成面:

- 素材側の**二つの石英ビームは淡い色**で、**発光するレティクルがほぼ見えない**。
- そのため再構成面は「重い活字の上にぼんやりした跡がある」状態になり、
  「素材が二つの画に置き換わっている」ことが読めない。
- 索引（引き）で全案を並べたとき、この種の淡い素材だけが**消えて不见え**になる。
  活字側だけが残り、置換が成立していない。

### 1.2 原因の判断（制作側）

`pole-zero-scales` のカットアウトは**暗いスタジオ背景で描かれており**
（`renderers.js` の `studioBg`）、**対応図の地面は明るい紙色**である。素材が前提
とする地を持ちこしていないため、淡い部分が消える。加えて `img-pole-zero` の
`cleanBeam` は「明るい紙に乗せるために暗いマットを落とす」処理で、**ビームの实体
まで一緒に落としていた**。光る部分が何ものの上になく、光っているだけになる。

## 2. 改善（制作側）

`production/image-gen/tools/renderers.js` の `img-pole-zero`:

- ビームは**自分のシルエットの形をした地面**を先に敷く（`brightness(0)` で
  シルエットだけ暗くする）。長方形の地面ではなく**シルエット**であるのは、実際に
  確かめたためである。長方形だと、ビームと交差する**文字の縦画が切られてしまう**。
  素材自身のシルエットなら、文字の残りは残る。
- `cleanBeam` は**ビームの实体を落とさない**。光る部分だけが残ると、何ものの上に
  ない光になり、素材として消える。

再取得: `assets/previews/proposals/末/pole_zero_balance.png` と
`assets/previews/proposals/末/reconstructions/pole_zero_balance.png`。
（変更前は base `9191114` の同じパス。差分がそのまま前後画像になる。）

## 3. 再確認（制作側）

- **再構成面**: ビームが淡い形から「発光レティクルを持つ測定器」になり、画面に
  残る。文字の縦画は交点を切られずに通っている（長方形の地面なら切れていた）。
- **索引（引き）**: 該当案は「重い活字と、読める測定器」になる。同じ原因の素材が
  ほかにあることも分かった（例: `お/curve_ellipse` の環は gyre-ellipse の細線）。
  **今回は1件だけ直した。** 他の素材にも同じ直し方を適用するには、その素材が
  前提とする地面を像上で確かめる必要があり、指摘された項目だけをチェック
  リストで埋めることはしない（本文 §2）。

## 4. 独立評価（評価主体）

制作主体は評価を書いていない。
`assets/evaluations/proposals/末/pole_zero_balance.yaml` は**別の評価主体**が古い像と
新しい像の両方を見て書き直した（correspondence / glyph-fit / distinctness の3軸）。

再取得で評価が古くなったものは、**再評価されるまで stale のまま**になる
（`evaluation.md` §7）。

## 5. 評価機構の健全性（同時に直した統合阻害要因）

PR #85 のレビューで指摘された点: `scripts/resync-evaluations.ts` が
`comparisonChanged` を計算しても早期 return せず、**全評価の subject を無条件で
書き換えていた**。ハッシュ一致は内容の完全性を示すだけで、**誰かがそれを見た
ことまでは保証しない**。その結果、`fold_plane` の評価のように、素材だけが変わって
再評価していない評価が「有効な評価」として数えられていた。

- `scripts/resync-evaluations.ts` は**何も書かなくなった**。何が変わったか、
  比較集合が変わったかを報告するだけ。
- 評価主体は、その像をもう一度見て、自分で束縛を書き直す
  （`scripts/lib/apply-observations.ts` が案評価の束縛を書く）。
- `tests/rebind.test.ts` が回帰を留める: **ソースが変わっても、プレビューが
  変わっても、比較集合が変わっても、評価は stale のままであり、ファイルは書き
  換えられない**。
- 黙って再束縛されていた評価は base の状態に戻した。評価の記録は「正しいが
  古い」状態で残し、集計からは外れる。

## 6. 検証

| 検証 | 結果 |
|---|---|
| `bun run validate` | 0 error / 0 warning |
| `bun test` | 72 pass（回帰4件を含む） |
| `bun run coverage --gate` | `exploration: COMPLETE` |
| `guard check` | violations 0 |

統合SHAと PR: PR #85（`release-0-1-0` → `36-counter-form`）。`main` へはマージしていない。
いない。
