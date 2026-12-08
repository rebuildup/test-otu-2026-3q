# Blender 素材の雛形

- `scene.blend` — 作者ファイル（LFS）
- `build.py` — シーン生成・パラメータ反映
- `render.py` — プレビュー出力（静止画・連番）

## 実行例

```bash
blender -b scene.blend --python render.py -- --out assets/previews/materials/<asset-id>
```

record の `regenerate.command` には、このリポジトリ内で実行できるコマンドを書く。`regenerate.verified` は別マシンで再現を確認した場合のみ true にする。
