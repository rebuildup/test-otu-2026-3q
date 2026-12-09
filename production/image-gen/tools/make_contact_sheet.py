#!/usr/bin/env python3
"""Build visual contact sheets for all new proposals, materials, and world layers."""

from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[3]
OUT_DIR = ROOT / "production" / "image-gen" / "sheets"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def make_grid(items: list[tuple[str, Path]], out_path: Path, cols: int, cell_w: int, cell_h: int):
    rows = (len(items) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * cell_w, rows * cell_h), (24, 24, 28))
    draw = ImageDraw.Draw(sheet)
    for idx, (label, path) in enumerate(items):
        r, c = divmod(idx, cols)
        x0, y0 = c * cell_w, r * cell_h
        if path.exists():
            im = Image.open(path).convert("RGB").resize((cell_w - 8, cell_h - 24), Image.Resampling.LANCZOS)
            sheet.paste(im, (x0 + 4, y0 + 4))
        draw.text((x0 + 8, y0 + cell_h - 18), label, fill=(225, 220, 210))
    sheet.save(out_path, optimize=True)


# Read catalog slugs via simple grep from assets/proposals for agent:image-gen-01
proposal_items = []
for glyph in ["期", "末", "試", "験", "お", "疲", "れ", "様", "で", "し", "た"]:
    for yml in sorted((ROOT / "assets" / "proposals" / glyph).glob("*.yaml")):
        txt = yml.read_text(encoding="utf-8")
        if "produced_by: agent:image-gen-01" in txt:
            png = ROOT / "assets" / "previews" / "proposals" / glyph / f"{yml.stem}.png"
            proposal_items.append((f"{glyph}/{yml.stem}", png))

make_grid(proposal_items[:18], OUT_DIR / "proposals_part1.png", cols=3, cell_w=480, cell_h=286)
make_grid(proposal_items[18:], OUT_DIR / "proposals_part2.png", cols=3, cell_w=480, cell_h=286)

mat_items = []
for rec in sorted((ROOT / "production" / "web").glob("*/record.yaml")):
    txt = rec.read_text(encoding="utf-8")
    if "produced_by: agent:image-gen-01" in txt and "kind: material" in txt:
        mid = rec.parent.name
        mat_items.append((mid, ROOT / "assets" / "previews" / "materials" / mid / "still.png"))

make_grid(mat_items[:21], OUT_DIR / "materials_part1.png", cols=3, cell_w=480, cell_h=286)
make_grid(mat_items[21:], OUT_DIR / "materials_part2.png", cols=3, cell_w=480, cell_h=286)

print(f"proposals={len(proposal_items)}, materials={len(mat_items)}")
