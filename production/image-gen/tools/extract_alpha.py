#!/usr/bin/env python3
"""
Extract straight-alpha RGBA PNG cutouts from opaque generated images.

Modes:
  - black-flood : floodfill connected near-black background from image edges,
                  preserving interior dark surfaces, then feather + defringe edge.
  - white-flood : floodfill connected near-white background from image edges,
                  preserving interior highlights, then feather + defringe edge.
  - luma        : smooth luminance-key alpha for glowing light/optical layers
                  on dark backgrounds (color un-premultiplied).
  - opaque      : copy/convert to RGB PNG with no transparency.
"""

import argparse
import json
from collections import deque
from pathlib import Path
from PIL import Image, ImageFilter


def flood_background(img: Image.Image, mode: str, thresh: int) -> Image.Image:
    rgb = img.convert("RGB")
    w, h = rgb.size
    px = rgb.load()
    visited = bytearray(w * h)
    q = deque()

    # Sample corner paper color for paper-flood mode
    corners = [px[0, 0], px[w - 1, 0], px[0, h - 1], px[w - 1, h - 1]]
    pr = sum(c[0] for c in corners) / 4.0
    pg = sum(c[1] for c in corners) / 4.0
    pb = sum(c[2] for c in corners) / 4.0

    def is_bg(r: int, g: int, b: int) -> bool:
        if mode == "black-flood":
            return max(r, g, b) <= thresh
        if mode == "paper-flood":
            return max(abs(r - pr), abs(g - pg), abs(b - pb)) <= thresh
        # white-flood
        return min(r, g, b) >= 255 - thresh and (max(r, g, b) - min(r, g, b)) <= 24

    def seed(x: int, y: int) -> None:
        idx = y * w + x
        if not visited[idx]:
            r, g, b = px[x, y]
            if is_bg(r, g, b):
                visited[idx] = 1
                q.append((x, y))

    for x in range(w):
        seed(x, 0)
        seed(x, h - 1)
    for y in range(h):
        seed(0, y)
        seed(w - 1, y)

    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                idx = ny * w + nx
                if not visited[idx]:
                    r, g, b = px[nx, ny]
                    if is_bg(r, g, b):
                        visited[idx] = 1
                        q.append((nx, ny))

    # Build initial binary alpha mask (0 = bg, 255 = fg)
    alpha_bytes = bytes(0 if visited[i] else 255 for i in range(w * h))
    mask = Image.frombytes("L", (w, h), alpha_bytes)
    # Slight erosion-like inward feather so dark JPEG fringe isn't left around edge
    eroded = mask.filter(ImageFilter.MinFilter(3))
    feathered = eroded.filter(ImageFilter.GaussianBlur(radius=0.8))

    out = rgb.convert("RGBA")
    out.putalpha(feathered)
    return out


def luma_alpha(img: Image.Image, floor: int = 10, ceil: int = 110) -> Image.Image:
    rgb = img.convert("RGB")
    w, h = rgb.size
    src = rgb.tobytes()
    out = bytearray(w * h * 4)
    span = max(1, ceil - floor)
    for i in range(w * h):
        r = src[i * 3]
        g = src[i * 3 + 1]
        b = src[i * 3 + 2]
        m = max(r, g, b)
        if m <= floor:
            a = 0
        elif m >= ceil:
            a = 255
        else:
            t = (m - floor) / span
            t = t * t * (3.0 - 2.0 * t)
            a = int(round(t * 255))
        if a > 8:
            scale = 255.0 / max(a, 1)
            ur = min(255, int(round(r * scale)))
            ug = min(255, int(round(g * scale)))
            ub = min(255, int(round(b * scale)))
        else:
            ur, ug, ub = r, g, b
        j = i * 4
        out[j] = ur
        out[j + 1] = ug
        out[j + 2] = ub
        out[j + 3] = a
    return Image.frombytes("RGBA", (w, h), bytes(out))


def analyze_alpha(im: Image.Image) -> dict:
    w, h = im.size
    total = w * h
    if im.mode != "RGBA":
        return {
            "width": w,
            "height": h,
            "mode": im.mode,
            "has_alpha": False,
            "transparent_ratio": 0.0,
            "semi_transparent_ratio": 0.0,
            "opaque_ratio": 1.0,
        }
    alpha = im.getchannel("A").tobytes()
    t0 = sum(1 for a in alpha if a <= 8)
    t1 = sum(1 for a in alpha if 8 < a < 248)
    t2 = total - t0 - t1
    return {
        "width": w,
        "height": h,
        "mode": im.mode,
        "has_alpha": True,
        "transparent_ratio": round(t0 / total, 4),
        "semi_transparent_ratio": round(t1 / total, 4),
        "opaque_ratio": round(t2 / total, 4),
    }


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--in", dest="inp", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--mode", choices=["black-flood", "white-flood", "paper-flood", "luma", "opaque"], required=True)
    p.add_argument("--thresh", type=int, default=24)
    args = p.parse_args()

    im = Image.open(args.inp)
    if args.mode in ("black-flood", "white-flood", "paper-flood"):
        res = flood_background(im, args.mode, args.thresh)
    elif args.mode == "luma":
        res = luma_alpha(im)
    else:
        res = im.convert("RGB")

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    res.save(out_path, format="PNG", optimize=True)
    stats = analyze_alpha(res)
    stats["out"] = str(out_path)
    stats["extraction_mode"] = args.mode
    print(json.dumps(stats))


if __name__ == "__main__":
    main()
