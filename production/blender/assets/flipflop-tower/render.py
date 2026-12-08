"""Render the flipflop-tower preview.

    blender -b scene.blend -P render.py -- --out <dir> [--still-frame N]

Writes still.png (1280x720) and motion.mp4 (960x540, 24fps) into <dir>.
"""

import os
import subprocess
import sys

import bpy

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "lib"))
import kit  # noqa: E402

FFMPEG = "ffmpeg"


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out = kit.preview_dir("flipflop-tower")
    still_frame = 96
    for i, a in enumerate(argv):
        if a == "--out" and i + 1 < len(argv):
            out = argv[i + 1]
        if a == "--still-frame" and i + 1 < len(argv):
            still_frame = int(argv[i + 1])
    out = os.path.abspath(out)
    os.makedirs(out, exist_ok=True)

    sc = bpy.context.scene
    sc.frame_start = 1
    sc.frame_end = kit.FRAMES if hasattr(kit, "FRAMES") else sc.frame_end

    # --- still ------------------------------------------------------------
    kit.render_still(os.path.join(out, "still.png"), res=kit.RES_STILL, frame=still_frame,
                     samples=96)

    # --- animation --------------------------------------------------------
    frames_dir = os.path.join(out, "frames")
    kit.render_range(frames_dir, pattern="frame_####", res=kit.RES_VIDEO, samples=48)

    # --- encode -----------------------------------------------------------
    mp4 = os.path.join(out, "motion.mp4")
    cmd = [FFMPEG, "-y", "-framerate", str(kit.FPS), "-i",
           os.path.join(frames_dir, "frame_%04d.png"),
           "-vf", "scale=960:540:flags=lanczos", "-c:v", "libx264", "-preset", "slow",
           "-crf", "24", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4]
    subprocess.run(cmd, check=True)
    print("WROTE", mp4)


if __name__ == "__main__":
    main()
