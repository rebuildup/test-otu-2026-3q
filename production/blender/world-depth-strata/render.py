"""Render the world-depth-strata previews.

    blender -b scene.blend -P render.py -- --out <dir> [--deliverables <dir>]

Writes still.png (1280x720) and motion.mp4 (960x540, 24fps) into <dir>.
With --deliverables it also renders the full 144-frame image sequence into
<dir>/frames/ for handoff. The command needs only Blender and ffmpeg.
"""

import os
import subprocess
import sys

import bpy

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "lib"))
import kit  # noqa: E402

WORLD_ID = "world-depth-strata"
STILL_FRAME = 72
FRAMES = 144


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out = kit.preview_dir(WORLD_ID)
    deliverables = None
    for i, a in enumerate(argv):
        if a == "--out" and i + 1 < len(argv):
            out = argv[i + 1]
        if a == "--deliverables" and i + 1 < len(argv):
            deliverables = argv[i + 1]
    out = os.path.abspath(out)
    os.makedirs(out, exist_ok=True)

    sc = bpy.context.scene
    sc.frame_start = 1
    # render one extra frame: frame 145 repeats frame 1, so the loop closes
    sc.frame_end = FRAMES + 1

    # --- still ------------------------------------------------------------
    kit.render_still(os.path.join(out, "still.png"), res=kit.RES_STILL,
                     frame=STILL_FRAME, samples=96)

    # --- animation --------------------------------------------------------
    frames_dir = os.path.join(out, "_frames")
    kit.render_range(frames_dir, pattern="frame_####", res=kit.RES_VIDEO,
                     samples=40)

    # --- encode -----------------------------------------------------------
    mp4 = os.path.join(out, "motion.mp4")
    cmd = ["ffmpeg", "-y", "-framerate", str(kit.FPS), "-i",
           os.path.join(frames_dir, "frame_%04d.png"),
           "-vf", "scale=960:540:flags=lanczos", "-c:v", "libx264", "-preset", "slow",
           "-crf", "25", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4]
    subprocess.run(cmd, check=True)
    for f in os.listdir(frames_dir):
        os.remove(os.path.join(frames_dir, f))
    os.rmdir(frames_dir)

    # --- handoff image sequence -------------------------------------------
    if deliverables:
        d = os.path.join(os.path.abspath(deliverables), "frames")
        kit.render_range(d, pattern="frame_####", res=kit.RES_VIDEO, samples=24)

    print("WROTE", out)


if __name__ == "__main__":
    main()
