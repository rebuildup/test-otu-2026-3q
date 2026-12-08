"""world-depth-strata — a world layer of receding light-strata.

Seven tall planes stand in depth like glass strata in a dark volume. Each is
textured with contour-like wave bands and drifts sideways at a speed tied to
its depth, so near layers sweep while far ones crawl — a parallax field of
independent motion planes under depth fog. The camera pushes slowly forward,
so the strata slide past and reveal new spacing.

Built with shared ``production/blender/lib/kit.py`` helpers. Run headless:

    blender -b --python build.py -- --out scene.blend
"""

from __future__ import annotations

import math
import os
import sys

import bpy

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "lib"))
import kit  # noqa: E402

FRAMES = 144  # 6 s loop at 24 fps; every drift period below divides 144

# near -> far: (distance, bottom z, height, drift period, amplitude,
#              wave scale, line width, hue, emission strength)
# The slabs step upward as they recede, so their lit top edges draw a
# descending-then-rising skyline in negative space. Drift periods all divide
# FRAMES; nearer strata move faster and wider.
STRATA = [
    # dist, bottom z, height, period, amp, wave scale, line width, hue,
    # strength, x offset, yaw, band tilt
    (10.0, 0.8, 2.2,  24, 0.35, 24.0, 0.09, (1.00, 0.80, 0.52), 3.4, -0.9, -0.09,  0.00),
    (14.0, 1.3, 2.4,  36, 0.30, 18.0, 0.11, (0.95, 0.85, 0.64), 2.6,  0.7,  0.06,  0.55),
    (19.0, 1.9, 2.6,  48, 0.24, 13.0, 0.14, (0.82, 0.86, 0.98), 1.9, -0.4, -0.04, -0.40),
    (25.0, 2.6, 2.8,  72, 0.16,  9.5, 0.18, (0.58, 0.74, 1.00), 1.3,  0.9,  0.08,  0.95),
    (32.0, 3.4, 3.0, 144, 0.10,  7.0, 0.24, (0.44, 0.60, 0.95), 0.9, -0.8, -0.07, -0.85),
]

CAM_Y = -25.0
CAM_Z = 2.0


def strata_material(name, wave_scale, line_width, color, strength, tilt):
    """Dark slab + thin emissive contour bands (Wave Texture -> ColorRamp)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    emit = nt.nodes.new("ShaderNodeEmission")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"
    wave.bands_direction = "X"
    wave.inputs["Scale"].default_value = wave_scale
    wave.inputs["Distortion"].default_value = 3.0
    wave.inputs["Detail"].default_value = 2.0
    wave.inputs["Detail Scale"].default_value = 1.5
    # thin bright lines on dark ground
    ramp.color_ramp.elements[0].position = 0.5 - line_width
    ramp.color_ramp.elements[0].color = (0.012, 0.014, 0.020, 1.0)
    ramp.color_ramp.elements[1].position = 0.5 + line_width * 0.4
    ramp.color_ramp.elements[1].color = (*color, 1.0)
    ramp.color_ramp.elements.new(0.5).color = (*color, 1.0)
    emit.inputs["Strength"].default_value = strength
    tex = nt.nodes.new("ShaderNodeTexCoord")
    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.inputs["Rotation"].default_value = (0.0, 0.0, tilt)
    nt.links.new(tex.outputs["Generated"], mapping.inputs["Vector"])
    nt.links.new(mapping.outputs["Vector"], wave.inputs["Vector"])
    nt.links.new(wave.outputs["Color"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], emit.inputs["Color"])
    nt.links.new(emit.outputs[0], out.inputs["Surface"])
    return m


def add_drift(obj, period, amp, phase, xoff):
    """Keyframed sway: location.x = xoff + amp*sin(2*pi*f/period + phase).

    Sampled densely enough for the shortest period; keys at frames 1 and
    FRAMES+1 carry the same value so the loop closes seamlessly.
    """
    step = max(2, period // 6)
    y, z = obj.location.y, obj.location.z
    for f in range(1, FRAMES + 2, step):
        v = xoff + amp * math.sin(2.0 * math.pi * (f - 1) / period + phase)
        kit.key(obj, "location", f, (v, y, z), interp="BEZIER")
    kit.key(obj, "location", FRAMES + 1,
            (xoff + amp * math.sin(phase), y, z), interp="BEZIER")


def build():
    kit.scene_setup(res=kit.RES_VIDEO, fps=kit.FPS, samples=48,
                    start=1, end=FRAMES)
    kit.world_background((0.004, 0.005, 0.008), 1.0)

    # depth fog so far strata dissolve instead of popping
    w = bpy.context.scene.world
    if hasattr(w, "mist_settings"):
        w.mist_settings.use_mist = True
        w.mist_settings.start = 18.0
        w.mist_settings.depth = 16.0
        w.mist_settings.falloff = "LINEAR"

    # soft key/rim so the slabs' edges catch light; emission carries the lines
    kit.area_light("Key", (-4.0, CAM_Y - 2.0, 7.0), (0.0, CAM_Y + 12.0, 3.0),
                   energy=900, size=5.0, color=(0.8, 0.9, 1.0))
    kit.area_light("Rim", (5.0, CAM_Y + 2.0, 6.0), (0.0, CAM_Y + 12.0, 3.0),
                   energy=700, size=4.0, color=(0.5, 0.65, 1.0))

    for i, (dist, z0, h, period, amp, scale, lw, color, strength,
            xoff, yaw, tilt) in enumerate(STRATA):
        mat = strata_material(f"Strata_{i:02d}", scale, lw, color, strength, tilt)
        y = CAM_Y + dist
        # plane() lies flat in XY; rotate 90 deg about X to stand facing -Y,
        # then yaw about world Z so each slab presents a slightly different face
        ob = kit.plane(f"Stratum_{i:02d}", 1.0, loc=(xoff, y, z0 + h / 2),
                       rot=(math.pi / 2, 0, yaw), mat=mat)
        ob.scale = (6.5 * (1.0 - 0.05 * i), h, 1.0)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        add_drift(ob, period, amp, phase=i * 0.9, xoff=xoff)

    # camera: low, near the front stratum, looking down the row with a slow push
    cam = kit.camera("Camera", (0.5, CAM_Y - 0.6, CAM_Z), (0.0, CAM_Y + 13.0, 3.4),
                     lens=50.0, dof=18.0, fstop=5.0)
    # slow dolly: y eases 0.4 units toward the strata and back over the loop
    cy = CAM_Y - 0.6
    for f in range(1, FRAMES + 2, 18):
        v = cy - 0.4 * math.cos(2.0 * math.pi * (f - 1) / FRAMES)
        kit.key(cam, "location", f, (cam.location.x, v, cam.location.z),
                interp="BEZIER")
    kit.key(cam, "location", FRAMES + 1,
            (cam.location.x, cy - 0.4, cam.location.z), interp="BEZIER")


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    save = None
    for i, a in enumerate(argv):
        if a == "--save" and i + 1 < len(argv):
            save = argv[i + 1]
    build()
    if save:
        kit.save_blend(os.path.abspath(save))
        print("SAVED", save)
