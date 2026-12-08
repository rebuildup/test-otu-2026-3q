# device-mac 再生成検証（2026-12-08）

`release-0-1-0` を device-mac 上の新規 clone (`~/test-otu-verify`, branch `release-0-1-0` @ f33e043 系) で取得し、各素材の `regenerate.command` を実際に実行した記録。受け渡しポリシー §3 の `regenerate` 経路について、別マシンでの再現確認に相当する。

## 環境

- device-mac: macOS 27.2.1 (arm64), bun 1.4.x (mise), Google Chrome (headless), ffmpeg (/opt/homebrew/bin)
- Web素材23件 + world-layer 1件の regenerate コマンドがすべて exit 0 で完了し、`assets/previews/<id>/still.png` と `motion.mp4` が再生成された。
- still.png は 3 件（experimental-type-field / heap-fragment / two-value-transition）で Windows 生成物とバイト一致。残りは macOS のレンダラ差でバイト列が相違するが、再生成自体は全件成功している。

## 結果

| unit | still.png sha256 | bytes | motion.mp4 sha256 | bytes |
|---|---|---|---|---|
| allocation-mesh | `0cda3656ceffbb7b…` | 18925 | `b395ed15ee9dcaf7…` | 103121 |
| allocator-slots | `800b2785d1430745…` | 378212 | `5246493149b10488…` | 55730 |
| book-spread | `a9b8aba2b8b90d04…` | 362995 | `9c0250083e852829…` | 108920 |
| candidate-tree | `950024bfbeabea99…` | 515830 | `991b38bf99281e28…` | 277223 |
| complex-conjugate-pair | `380068014be370f1…` | 154966 | `44cf1f1d5864e8d8…` | 122466 |
| complex-map-web | `4f8d8970e1417381…` | 555599 | `46213796000ecf46…` | 151139 |
| counter-stages | `2f77f85bf3cb7893…` | 58209 | `afb4ea67de65f06c…` | 47315 |
| decay-bar-stack | `4a17a32b29aca478…` | 67208 | `6c8fcedaad57c6bf…` | 61123 |
| dot-matrix-glyph | `4b28cb330475185a…` | 685427 | `13913e8e1aefb9c8…` | 463982 |
| experimental-type-field | `248e03e8989a74eb…` | 510085 | `8f013436ebe045cb…` | 45558 |
| heap-fragment | `944275e1f9a54b6f…` | 251873 | `9ec652562ad867b7…` | 87503 |
| inheritance-fork | `964480f0c3bf6683…` | 91457 | `9f7321d4870cc660…` | 99255 |
| layer-plane-stack | `5d1611778c2e4531…` | 447604 | `67720528df83c9ae…` | 141735 |
| light-shaft-field | `b983b4b6fba7ce4e…` | 644799 | `b27f7612acd0e597…` | 131115 |
| nyquist-locus | `548925e6f3dd1ee8…` | 27900 | `4057595932fa00c2…` | 14432 |
| orthographic-grid | `2c2a549a64142964…` | 540171 | `74febf892da942da…` | 243295 |
| plate-field | `054aede8cc07e11c…` | 671944 | `7f00a9d2aa0d3766…` | 245410 |
| question-refine | `29e8d155510d5a2f…` | 363552 | `f078fd02792c15b0…` | 81019 |
| rooted-hierarchy | `8686a33ddfb89d5a…` | 994015 | `ea45a5f1e4afe400…` | 45715 |
| taxonomy-levels | `227ef18d8f81d5e5…` | 229380 | `00f3ab0b65786b70…` | 75521 |
| two-value-transition | `6204fcf8bb30b4fa…` | 38784 | `539a2f0ff2445b42…` | 165362 |
| waveguide-bundle | `7afad42d88d34288…` | 66634 | `0ee05793511c8a30…` | 85874 |
| world-plate-field | `6dd552350000473a…` | 848081 | `07954a00e674459b…` | 521540 |

## 未検証・注意

- **Blender素材2件も Blender 5.3.1 で再現成功。** device-mac 付属の Blender.app は 5.2.2 LTS で repo 対象の 5.3 系と非互換だったため（`Principled BSDF` ノード名で `KeyError`）、blender-5.3.1-macos-arm64.dmg を `~/tools/Blender.app` に導入して再実行した。`build.py --save` → `render.py --out deliverables/<id>` が完走し、宣言どおりの `deliverables/<id>/frames/` 連番と still/motion を取得した。

| unit | frames | still.png sha256 | bytes | motion.mp4 sha256 | bytes |
|---|---|---|---|---|---|
| flipflop-tower | 384 | `c67e71b957e2cf4f…` | 920182 | `af58842225a79213…` | 739329 |
| address-slabs | 480 | `3e83b01b2506062b…` | 850008 | `60d8be395907f8e9…` | 993619 |
- aefield-soft-focus は AE ネイティブ素材であり、render.sh の実行対象が device-mac そのものであるため「別マシン再現」の枠組みが異なる（obtain 検証は実施済み、reproducibility は未検証のままが正直）。
- 実行ログとフルハッシュは検証実行時の `~/test-otu-verify/results/` に残る（Git 管理外）。
