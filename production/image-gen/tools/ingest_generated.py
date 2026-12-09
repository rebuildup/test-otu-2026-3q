#!/usr/bin/env python3
"""Copy generated image-generator outputs into production/web/<id>/, extract RGBA cutouts,
derive cropped/sliced compositing sub-assets, and write provenance.json per asset."""

import json
import shutil
import subprocess
import sys
from pathlib import Path
from PIL import Image

ARTIFACT_DIR = Path(r"C:\Users\rebui\.gemini\antigravity-cli\brain\20c2d4d0-5931-4421-8968-0e23d0f984f7")
REPO_ROOT = Path(__file__).resolve().parents[3]
EXTRACT = REPO_ROOT / "production" / "image-gen" / "tools" / "extract_alpha.py"

ASSETS = [
    {
        "id": "phase-prism-loop",
        "src": "phase_prism_loop_gauge_1796820651190.jpg",
        "mode": "black-flood",
        "thresh": 8,
        "model_note": "Antigravity image-generator (generate_image); underlying model name not exposed in tool schema or success output",
        "reuse": "RGBA cutout of 3D prism-loop module; suitable for AE/Blender card projection, Web canvas compositing, and 3-stage vertical stroke substitution.",
    },
    {
        "id": "brass-partition-ledger",
        "src": "inheritance_ledger_scale_asset_clean_1796820766659.jpg",
        "mode": "white-flood",
        "thresh": 18,
        "model_note": "Antigravity image-generator (generate_image); underlying model name not exposed in tool schema or success output",
        "reuse": "RGBA cutout on pure white origin; two symmetrical ledger arms can be split left/right for independent pivot rotation in AE or Web.",
    },
    {
        "id": "riso-register-grid",
        "src": "risograph_registration_grid_1796820745469.jpg",
        "mode": "opaque",
        "thresh": 0,
        "model_note": "Antigravity image-generator (generate_image); underlying model name not exposed in tool schema or success output",
        "reuse": "Full-bleed 2-color risograph print plate; can be cropped into grid cells, multiply-blended over world paper, or sliced for lattice glyphs.",
    },
    {
        "id": "pole-zero-scales",
        "src": "quartz_balance_beams_pole_zero_1796820777751.jpg",
        "mode": "black-flood",
        "thresh": 8,
        "model_note": "Antigravity image-generator (generate_image); underlying model name not exposed in tool schema or success output",
        "reuse": "RGBA cutout + separable upper/lower beam crops for unequal-beam balance animation in AE/Web.",
    },
    {
        "id": "ceramic-spine-joint",
        "src": "porcelain_clock_spine_1796820748008.jpg",
        "mode": "black-flood",
        "thresh": 8,
        "model_note": "Antigravity image-generator (generate_image); underlying model name not exposed in tool schema or success output",
        "reuse": "RGBA cutout of vertical porcelain spine; supports vertical segment slicing, pin-pulse overlay, and AE puppet/mesh warp.",
    },
    {
        "id": "woodcut-root-fan",
        "src": "mokuhanga_botanical_roots_v3_1796820809840.jpg",
        "mode": "paper-flood",
        "thresh": 28,
        "model_note": "Antigravity image-generator (generate_image); underlying model name not exposed in tool schema or success output",
        "reuse": "RGBA cutout of carved mokuhanga ink strokes (kozo paper removed); suitable for multiply/alpha overlay and left/right leg splitting.",
    },
    {
        "id": "prompt-echo-cards",
        "src": "archival_index_cards_editorial_1796820747593.jpg",
        "mode": "black-flood",
        "thresh": 10,
        "model_note": "Antigravity image-generator (generate_image); underlying model name not exposed in tool schema or success output",
        "reuse": "RGBA cutout of 4 fanned archival cards; individual card crops can be staggered or flipped for 4-step iterative UI/print motion.",
    },
    {
        "id": "glazed-hook-pendulum",
        "src": "j_curved_pendulum_artifact_1796820819446.jpg",
        "mode": "black-flood",
        "thresh": 8,
        "model_note": "Antigravity image-generator (generate_image); underlying model name not exposed in tool schema or success output",
        "reuse": "RGBA cutout with clear top brass pivot point for true damped pendulum rotation in AE/Web.",
    },
    {
        "id": "micro-aperture-box",
        "src": "optical_shutter_aperture_asset_1796820815241.jpg",
        "mode": "black-flood",
        "thresh": 8,
        "model_note": "Antigravity image-generator (generate_image); underlying model name not exposed in tool schema or success output",
        "reuse": "RGBA cutout of square shutter chassis; center aperture opens cleanly for compositing live layers behind/inside the iris.",
    },
    {
        "id": "solenoid-relay-bank",
        "src": "solenoid_relay_modules_1796820848260.jpg",
        "mode": "black-flood",
        "thresh": 8,
        "model_note": "Antigravity image-generator (generate_image); underlying model name not exposed in tool schema or success output",
        "reuse": "RGBA cutout of 4-relay bank plus 4 individual relay sprite cutouts (relay_1..4.png) for independent per-dot actuation.",
    },
    {
        "id": "mobius-grid-slice",
        "src": "mobius_conformal_vortices_1796820860095.jpg",
        "mode": "luma",
        "thresh": 0,
        "model_note": "Antigravity image-generator (generate_image); underlying model name not exposed in tool schema or success output",
        "reuse": "Luma-keyed straight-alpha RGBA field + screen/additive ready; ideal for dual-pole glyph fields and mathematical world overlays.",
    },
    {
        "id": "woodcut-inheritance-tree",
        "src": "mokuhanga_two_roots_v2_1796820784448.jpg",
        "mode": "paper-flood",
        "thresh": 28,
        "model_note": "Antigravity image-generator (generate_image); underlying model name not exposed in tool schema or success output",
        "reuse": "RGBA cutout of symmetric woodblock branching tree (paper removed) for independent Axis B motif and world print compositing.",
    },
]

summary = []
for item in ASSETS:
    aid = item["id"]
    out_dir = REPO_ROOT / "production" / "web" / aid
    out_dir.mkdir(parents=True, exist_ok=True)
    src_path = ARTIFACT_DIR / item["src"]
    dst_jpg = out_dir / "generated.jpg"
    shutil.copy2(src_path, dst_jpg)

    cutout_png = out_dir / "cutout.png"
    res = subprocess.run(
        [
            sys.executable,
            str(EXTRACT),
            "--in",
            str(dst_jpg),
            "--out",
            str(cutout_png),
            "--mode",
            item["mode"],
            "--thresh",
            str(item["thresh"]),
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    stats = json.loads(res.stdout.strip())

    extra_files = []
    # Derive individual sub-sprites for multi-part assets
    if aid == "solenoid-relay-bank":
        im = Image.open(cutout_png)
        w, h = im.size
        # Slice 4 relay columns horizontally
        bounds = [(int(w * 0.17), int(w * 0.35)), (int(w * 0.35), int(w * 0.51)), (int(w * 0.50), int(w * 0.66)), (int(w * 0.65), int(w * 0.84))]
        for idx, (x0, x1) in enumerate(bounds, start=1):
            crop = im.crop((x0, int(h * 0.08), x1, int(h * 0.85)))
            sp = out_dir / f"unit_{idx}.png"
            crop.save(sp, optimize=True)
            extra_files.append(f"production/web/{aid}/unit_{idx}.png")
    elif aid == "pole-zero-scales":
        im = Image.open(cutout_png)
        w, h = im.size
        im.crop((0, int(h * 0.18), w, int(h * 0.52))).save(out_dir / "beam_upper.png", optimize=True)
        im.crop((0, int(h * 0.50), w, int(h * 0.86))).save(out_dir / "beam_lower.png", optimize=True)
        extra_files.extend([f"production/web/{aid}/beam_upper.png", f"production/web/{aid}/beam_lower.png"])

    prov = {
        "asset_id": aid,
        "origin": "image-generator",
        "artifact_source": str(src_path),
        "repo_raw_image": f"production/web/{aid}/generated.jpg",
        "repo_cutout_png": f"production/web/{aid}/cutout.png",
        "derived_subsprites": extra_files,
        "model_reported": item["model_note"],
        "transparency": {
            "raw_jpg_alpha": False,
            "cutout_png_alpha": stats["has_alpha"],
            "alpha_type": "straight" if stats["has_alpha"] else "opaque",
            "extraction_mode": item["mode"],
            "dimensions": [stats["width"], stats["height"]],
            "transparent_ratio": stats["transparent_ratio"],
            "semi_transparent_ratio": stats["semi_transparent_ratio"],
            "opaque_ratio": stats["opaque_ratio"],
        },
        "editability_and_reusability": item["reuse"],
    }
    (out_dir / "provenance.json").write_text(json.dumps(prov, ensure_ascii=False, indent=2), encoding="utf-8")
    summary.append({"id": aid, "size": f"{stats['width']}x{stats['height']}", "alpha": stats["has_alpha"], "transparent_ratio": stats["transparent_ratio"]})

# Also derive a seamless-style warm riso paper + cropped registration grid tile for world-structure `riso-washi-backdrop`
riso_src = REPO_ROOT / "production" / "web" / "riso-register-grid" / "generated.jpg"
riso_world_dir = REPO_ROOT / "production" / "web" / "riso-washi-backdrop"
riso_world_dir.mkdir(parents=True, exist_ok=True)
riso_im = Image.open(riso_src).convert("RGB")
rw, rh = riso_im.size
# Crop clean inner paper/grid region and create a soft warm paper plate
riso_crop = riso_im.crop((int(rw * 0.08), int(rh * 0.08), int(rw * 0.92), int(rh * 0.92))).resize((1280, 720), Image.Resampling.LANCZOS)
riso_crop.save(riso_world_dir / "plate_base.png", optimize=True)

print(json.dumps(summary, indent=2))
