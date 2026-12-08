"""flipflop-tower - a four-stage asynchronous ripple counter built as a tower.

Generative rule
---------------
A master clock drives the bottom stage directly. Every stage latches its
predecessor's carry, so stage k inverts every 2**k clocks:

    stage 0 : inversion interval 1 clock   -> output waveform period  2 clocks
    stage 1 : inversion interval 2 clocks  -> output waveform period  4 clocks
    stage 2 : inversion interval 4 clocks  -> output waveform period  8 clocks
    stage 3 : inversion interval 8 clocks  -> output waveform period 16 clocks

The inversion interval and the output waveform period are different
quantities, and the picture shows both:

* The **dial** of each stage steps a half turn on every inversion. The dial
  carries two opposed needles - one bright, one dark - so a half turn swaps
  which needle sits at the fixed index mark. The step rate of the dial is the
  inversion interval; one full turn of the dial takes two inversions, which
  is the output waveform period.
* The **telltale lamp** beside each dial is lit while the stage output is
  high. It is high for one inversion interval and low for one, so its square
  wave has twice the period of the dial's stepping.
* The small **carry pip** flashes when a stage's own carry passes; the flashes
  climb the tower, which is the ripple.
* The **engraved comb** on each stage's left cheek carries 2**k marks, so the
  interval of every stage can be counted directly.

Reading the picture
-------------------
Four identical round indicator dials in a column are the four marks under the
horse radical that this asset abstracts: four equal discs, one per stage.

Run headless:
    blender -b -P build.py -- --save scene.blend
"""

import math
import os
import sys

import bpy

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "lib"))
import kit  # noqa: E402

FPS = 24
CLOCKS_PER_SECOND = 3.0
CLOCKS = 48                 # 16 s at 3 clocks/s
FRAMES = int(FPS * CLOCKS / CLOCKS_PER_SECOND)   # 384
STAGES = 4
CLOCK_PERIOD = FPS / CLOCKS_PER_SECOND            # 8 frames
CARRY_DELAY = 2             # frames of carry propagation per stage
FLIP = 3                    # frames for a dial half turn

BODY_DARK = (0.042, 0.045, 0.055)
BODY_MID = (0.085, 0.089, 0.105)
BODY_LIGHT = (0.235, 0.245, 0.270)
BRASS = (0.50, 0.34, 0.120)
BRASS_BRIGHT = (0.82, 0.62, 0.265)
AMBER = (1.0, 0.60, 0.20)
AMBER_DEEP = (0.40, 0.17, 0.035)
ALU = (0.84, 0.85, 0.87)
CHARCOAL = (0.022, 0.024, 0.030)
DIAL_FACE = (0.055, 0.060, 0.072)


def build():
    kit.reset()
    sc = kit.scene_setup(res=kit.RES_VIDEO, fps=FPS, samples=32, start=1, end=FRAMES,
                          view_transform="Khronos PBR Neutral")
    kit.world_background((0.005, 0.006, 0.009), 1.0)

    mat_body = kit.material("Body", base=BODY_DARK, metallic=0.8, roughness=0.32)
    mat_body_mid = kit.material("BodyMid", base=BODY_MID, metallic=0.85, roughness=0.24)
    mat_body_light = kit.material("BodyLight", base=BODY_LIGHT, metallic=0.9, roughness=0.18)
    mat_brass = kit.material("Brass", base=BRASS, metallic=1.0, roughness=0.26)
    mat_brass_bright = kit.material("BrassBright", base=BRASS_BRIGHT, metallic=1.0,
                                    roughness=0.10)
    mat_dial = kit.material("DialFace", base=(0.085, 0.090, 0.105), metallic=0.35,
                            roughness=0.46)
    mat_needle = kit.material("Needle", base=(0.92, 0.93, 0.95), metallic=0.25,
                               roughness=0.15, emission=(0.85, 0.87, 0.92),
                               emission_strength=0.55)
    mat_needle_dark = kit.material("NeedleDark", base=(0.30, 0.305, 0.325), metallic=0.65,
                                   roughness=0.3)
    mat_recess = kit.material("Recess", base=(0.016, 0.017, 0.021), metallic=0.5,
                              roughness=0.5)
    mat_needle_hot = kit.material("NeedleHot", base=AMBER, roughness=0.25,
                                  emission=AMBER, emission_strength=0.5)

    # --- studio ----------------------------------------------------------
    kit.cyclorama("Cove", width=46, depth=30, height=18, radius=7.0, loc=(0, 2.0, 0),
                  mat=kit.material("Cove", base=(0.030, 0.034, 0.044), metallic=0.05,
                                   roughness=0.62))

    # --- tower -----------------------------------------------------------
    stage_h = 0.56
    gap = 0.14
    tower_x = -0.30
    base_z = 0.40
    tower_top = base_z + (STAGES - 1) * (stage_h + gap) + stage_h / 2

    modules = []
    for i in range(STAGES):
        z = base_z + i * (stage_h + gap)
        modules.append(build_module(i, z, tower_x, stage_h, tower_top, base_z,
                                    mat_body, mat_body_mid, mat_body_light, mat_brass,
                                    mat_brass_bright, mat_dial, mat_needle,
                                    mat_needle_dark, mat_recess, mat_needle_hot))

    # --- spine: one continuous body binding the four stages ---------------
    spine_x = tower_x + 0.30
    kit.box("Spine", (0.16, 0.20, tower_top - base_z + stage_h + 0.12),
            loc=(spine_x, 0.28, (tower_top + base_z - stage_h / 2) / 2),
            mat=mat_body_mid, bevel=0.014, segments=2)
    # brackets tying each module to the spine
    for i in range(STAGES):
        z = base_z + i * (stage_h + gap)
        kit.box(f"SpineArm{i}", (0.24, 0.13, 0.10), loc=(spine_x - 0.10, 0.26, z + 0.14),
                mat=mat_body_mid, bevel=0.01, segments=2)
        kit.box(f"SpineRib{i}", (0.86, 0.09, 0.08), loc=(tower_x + 0.10, 0.30, z - 0.16),
                mat=mat_body, bevel=0.01, segments=2)
    # a continuous brass carry rail running up the spine
    kit.cylinder("Bus", radius=0.019, depth=tower_top - base_z + stage_h * 0.6,
                 loc=(spine_x + 0.10, 0.19, (tower_top + base_z) / 2 + 0.06),
                 verts=16, mat=mat_brass)

    # --- side frame: the machine stands on its own structure --------------
    frame_x = tower_x - 0.60
    kit.box("FramePost", (0.11, 0.18, tower_top - 0.30 + 0.42),
            loc=(frame_x, 0.18, (tower_top + 0.30) / 2), mat=mat_body_mid,
            bevel=0.012, segments=2)
    kit.box("FrameFoot", (0.28, 0.32, 0.09), loc=(frame_x, 0.18, 0.25), mat=mat_body,
            bevel=0.012, segments=2)
    for i in range(STAGES):
        z = base_z + i * (stage_h + gap)
        kit.box(f"FrameArm{i}", (0.60, 0.10, 0.075), loc=(frame_x + 0.31, 0.19, z + 0.18),
                mat=mat_body_mid, bevel=0.01, segments=2)

    # --- plinth -----------------------------------------------------------
    kit.box("Plinth", (2.60, 1.15, 0.18), loc=(0.10, 0.06, 0.09), mat=mat_body,
            bevel=0.016, segments=2)
    kit.box("PlinthTop", (2.40, 0.98, 0.035), loc=(0.10, 0.06, 0.197),
            mat=mat_body_light, bevel=0.008, segments=2)
    kit.box("PlinthLip", (2.60, 0.05, 0.045), loc=(0.10, -0.50, 0.175), mat=mat_brass,
            bevel=0.008, segments=2)

    # --- master clock assembly ---------------------------------------------
    clock_x = 0.86
    clock_z = 0.215 + 0.255
    # a bracket that carries the wheel, so it is not floating
    kit.box("ClockBracket", (0.16, 0.22, 0.52), loc=(clock_x, 0.14, clock_z - 0.10),
            mat=mat_body_mid, bevel=0.012, segments=2)
    kit.box("ClockBracketFoot", (0.30, 0.34, 0.09), loc=(clock_x, 0.14, 0.235),
            mat=mat_body, bevel=0.012, segments=2)
    clock = kit.cylinder("ClockWheel", radius=0.245, depth=0.05,
                         loc=(clock_x, -0.04, clock_z), rot=(math.pi / 2, 0, 0),
                         verts=72, mat=mat_brass_bright)
    kit.annulus("ClockRim", outer=0.272, inner=0.240, depth=0.030,
                loc=(clock_x, -0.04, clock_z), mat=mat_body_light)
    kit.cylinder("ClockHub", radius=0.048, depth=0.12, loc=(clock_x, -0.04, clock_z),
                 rot=(math.pi / 2, 0, 0), verts=28, mat=mat_body_light)
    # one index mark: the wheel turns exactly once per clock
    kit.box("ClockMark", (0.020, 0.070, 0.20), loc=(clock_x, -0.080, clock_z + 0.145),
            mat=mat_body_light)
    # spokes
    for s in range(4):
        a = math.pi * s / 4
        kit.box(f"ClockSpoke{s}", (0.030, 0.030, 0.46),
                loc=(clock_x + 0.0 * math.sin(a), -0.055, clock_z), mat=mat_body_light,
                rot=(0, a, 0))

    # eight phase telltales set into a brass phase ring around the wheel:
    # the clock, made countable
    ring = []
    ring_n = 8
    phase_r = 0.375
    kit.arc_band("PhaseRing", radius=phase_r, width=0.13, depth=0.05,
                 loc=(clock_x, -0.06, clock_z), mat=mat_brass, segs=64)
    kit.arc_band("PhaseRingBack", radius=phase_r, width=0.16, depth=0.09,
                 loc=(clock_x, -0.02, clock_z), mat=mat_body_mid, segs=64)
    for i in range(ring_n):
        a = 2 * math.pi * i / ring_n + math.pi / 8
        lm = kit.material(f"RingLamp{i}", base=(0.055, 0.026, 0.008), roughness=0.2,
                          emission=AMBER, emission_strength=0.0)
        kit.annulus(f"RingBezel{i}", outer=0.048, inner=0.034, depth=0.026,
                    loc=(clock_x + phase_r * math.cos(a), -0.095,
                         clock_z + phase_r * math.sin(a)), mat=mat_body_light)
        lamp = kit.sphere(f"Ring{i}", 0.030,
                          loc=(clock_x + phase_r * math.cos(a), -0.098,
                               clock_z + phase_r * math.sin(a)), mat=lm)
        ring.append((lamp, lm))

    # --- lighting ----------------------------------------------------------
    kit.area_light("Key", (-2.4, -3.6, 4.0), (tower_x, 0.0, 1.6),
                   energy=2000, size=2.0, color=(1.0, 0.94, 0.86))
    kit.area_light("Rim", (3.0, 2.6, 3.2), (tower_x + 0.2, 0.1, 1.8),
                   energy=1500, size=1.5, color=(0.50, 0.66, 1.0))
    kit.area_light("Fill", (2.6, -3.4, 1.1), (0.2, 0.0, 1.1),
                   energy=300, size=3.4, color=(0.86, 0.90, 1.0))
    kit.area_light("Top", (-0.2, 0.6, 4.8), (tower_x, 0.0, 2.2),
                   energy=520, size=1.3, color=(0.90, 0.94, 1.0))
    kit.point_light("ClockGlow", (clock_x, -0.30, clock_z), energy=16,
                    color=(1.0, 0.60, 0.25), radius=0.11)

    # --- camera -------------------------------------------------------------
    cam = kit.camera("Camera", (-2.35, -7.15, 2.30), (0.06, 0.0, 1.45),
                     lens=44, dof=8.0, fstop=4.5)

    animate(modules, clock, ring, cam)
    return sc


def build_module(index, z, x, h, tower_top, base_z, mat_body, mat_body_mid,
                 mat_body_light, mat_brass, mat_brass_bright, mat_dial, mat_needle,
                 mat_needle_dark, mat_recess, mat_needle_hot):
    """One flip-flop module: a recessed dial bay, opposed needles, a telltale."""
    w = 1.00
    d = 0.64
    face = -d / 2
    dial_r = 0.195

    # --- housing ---------------------------------------------------------
    kit.box(f"M{index}_Back", (w, 0.09, h), loc=(x, d / 2 - 0.045, z), mat=mat_body_mid,
            bevel=0.016, segments=2)
    kit.box(f"M{index}_Floor", (w, d, 0.05), loc=(x, 0, z - h / 2 + 0.025),
            mat=mat_body, bevel=0.016, segments=2)
    kit.box(f"M{index}_Lid", (w, d, 0.05), loc=(x, 0, z + h / 2 - 0.025),
            mat=mat_body, bevel=0.016, segments=2)
    kit.box(f"M{index}_SideL", (0.07, d, h), loc=(x - w / 2 + 0.035, 0, z),
            mat=mat_body, bevel=0.016, segments=2)
    kit.box(f"M{index}_SideR", (0.07, d, h), loc=(x + w / 2 - 0.035, 0, z),
            mat=mat_body, bevel=0.016, segments=2)
    for sx in (-1, 1):
        for sz in (-1, 1):
            kit.cylinder(f"M{index}_Bolt{sx}{sz}", radius=0.020, depth=0.028,
                         loc=(x + sx * (w / 2 - 0.09), face - 0.010, z + sz * (h / 2 - 0.09)),
                         rot=(math.pi / 2, 0, 0), verts=6, mat=mat_body_light)

    # --- the dial bay ------------------------------------------------------
    bay_x = x - 0.14
    kit.annulus(f"M{index}_Recess", outer=dial_r + 0.030, inner=dial_r - 0.002,
                depth=0.22, loc=(bay_x, face + 0.11, z), mat=mat_recess)
    # a pale dial plate deep in the well so the needles read as dark marks
    kit.cylinder(f"M{index}_DialBack", radius=dial_r, depth=0.02,
                 loc=(bay_x, face + 0.215, z), rot=(math.pi / 2, 0, 0), verts=64,
                 mat=mat_dial)
    kit.annulus(f"M{index}_Bezel", outer=dial_r + 0.072, inner=dial_r + 0.026,
                depth=0.042, loc=(bay_x, face - 0.010, z), mat=mat_brass)
    kit.annulus(f"M{index}_BezelLip", outer=dial_r + 0.072, inner=dial_r + 0.054,
                depth=0.058, loc=(bay_x, face - 0.018, z), mat=mat_body_light)

    # graduated scale inside the bezel: the needle's angle is countable
    for k in range(12):
        a = 2 * math.pi * k / 12
        long = (k % 3 == 0)
        r0 = dial_r - 0.020
        r1 = r0 - (0.055 if long else 0.028)
        mx = (r0 + r1) / 2 * math.sin(a)
        mz = (r0 + r1) / 2 * math.cos(a)
        kit.box(f"M{index}_Scale{k}", (0.016, 0.014, (r0 - r1)),
                loc=(bay_x + mx, face + 0.196, z + mz), mat=mat_needle_dark,
                rot=(0, a, 0))

    # --- the dial: two opposed needles that swap at the index -------------
    # The pivot is a bare empty so the dial plate and the needles can be
    # positioned in world coordinates and then spun about the bay axis.
    dial = kit.empty(f"M{index}_DialPivot", loc=(bay_x, face + 0.155, z))
    kit.attach(kit.cylinder(f"M{index}_DialPlate2", radius=dial_r - 0.008, depth=0.018,
                             loc=(0, 0, 0), rot=(math.pi / 2, 0, 0), verts=64,
                             mat=mat_dial), dial)
    kit.attach(kit.box(f"M{index}_NeedleA", (0.030, 0.026, dial_r * 0.94),
                       loc=(0, -0.016, dial_r * 0.30), mat=mat_needle), dial)
    kit.attach(kit.box(f"M{index}_NeedleB", (0.030, 0.026, dial_r * 0.94),
                       loc=(0, -0.016, -dial_r * 0.30), mat=mat_needle_dark), dial)
    kit.attach(kit.cylinder(f"M{index}_Hub", radius=0.032, depth=0.09, loc=(0, -0.005, 0),
                             rot=(math.pi / 2, 0, 0), verts=24, mat=mat_brass_bright),
               dial)
    # an amber pip on the bright needle so its end is unmistakable
    kit.attach(kit.sphere(f"M{index}_NeedlePip", 0.021, loc=(0, -0.028, dial_r * 0.76),
                          mat=mat_needle_hot), dial)
    kit.cylinder(f"M{index}_Axle", radius=0.014, depth=0.20,
                 loc=(bay_x, face + 0.20, z), rot=(math.pi / 2, 0, 0), verts=14,
                 mat=mat_brass)

    # fixed index at the top of the bay
    kit.box(f"M{index}_Index", (0.034, 0.046, 0.050),
            loc=(bay_x, face - 0.028, z + dial_r + 0.088), mat=mat_brass_bright)
    kit.box(f"M{index}_IndexArm", (0.026, 0.030, 0.080),
            loc=(bay_x, face - 0.028, z + dial_r + 0.125), mat=mat_body_light)

    # --- output telltale: lit while the stage output is high --------------
    lamp_x = x + 0.30
    lamp_mat = kit.material(f"Telltale{index}", base=(0.045, 0.020, 0.006), roughness=0.18,
                            metallic=0.0, emission=AMBER, emission_strength=0.0)
    kit.annulus(f"M{index}_TelltaleBezel", outer=0.060, inner=0.044, depth=0.038,
                loc=(lamp_x, face - 0.006, z + 0.07), mat=mat_brass)
    kit.sphere(f"M{index}_Telltale", 0.046, loc=(lamp_x, face - 0.024, z + 0.07),
               mat=lamp_mat)
    kit.box(f"M{index}_Shade", (0.15, 0.11, 0.028), loc=(lamp_x, face - 0.028, z + 0.145),
            mat=mat_body_mid, bevel=0.006, segments=2)

    # --- carry pip ---------------------------------------------------------
    pip_mat = kit.material(f"Pip{index}", base=(0.05, 0.022, 0.007), roughness=0.3,
                           emission=AMBER, emission_strength=0.0)
    kit.sphere(f"M{index}_Pip", 0.025, loc=(x + w / 2 + 0.028, -0.08, z + 0.12),
               mat=pip_mat)

    # --- engraved comb: 2**k marks record the inversion interval ----------
    plate_x = x - w / 2 + 0.042
    kit.box(f"M{index}_Plate", (0.045, 0.24, 0.28), loc=(plate_x, -0.03, z),
            mat=mat_body_light, bevel=0.006, segments=2)
    for k in range(2 ** index):
        kit.box(f"M{index}_Tick{k}", (0.020, 0.038, 0.034),
                loc=(plate_x - 0.028, -0.082 + (k % 4) * 0.050,
                     z + 0.070 - (k // 4) * 0.046),
                mat=mat_brass)

    return {
        "index": index,
        "dial": dial,
        "lamp_mat": lamp_mat,
        "pip_mat": pip_mat,
    }


def toggle_schedule():
    """Frame at which each stage inverts.

    A ripple counter is a binary counter read out one bit at a time. After
    ``m`` clocks the value is ``m``, and bit ``k`` of that value is
    ``floor(m / 2**k) mod 2``. So bit ``k`` changes exactly when ``m``
    reaches a multiple of ``2**k``: stage 0 inverts on every clock, stage 1
    every second clock, stage 2 every fourth, stage 3 every eighth.

    Each stage also waits for the carry to travel up through the stages
    below it, so a high stage inverts a few frames after the clock edge
    that caused it.
    """
    events = {k: [] for k in range(STAGES)}
    for c in range(CLOCKS):
        m = c + 1                      # clocks elapsed after this edge
        t = 1.0 + c * CLOCK_PERIOD
        for k in range(STAGES):
            if m % (2 ** k) == 0:
                events[k].append(t + CARRY_DELAY * (k + 1))
    return events


def animate(modules, clock, ring, cam):
    events = toggle_schedule()

    for k in range(STAGES):
        m = modules[k]
        dial = m["dial"]

        # --- dial: a half turn per inversion ------------------------------
        # The bright needle starts down, so after n inversions it is up
        # exactly when the stage bit is 1.
        theta = math.pi
        kit.key(dial, "rotation_euler", 1, (0, theta, 0), index=1, interp="LINEAR")
        for t in events[k]:
            f = int(round(t))
            nxt = theta + math.pi
            kit.key(dial, "rotation_euler", f, (0, theta, 0), index=1, interp="BEZIER")
            kit.key(dial, "rotation_euler", f + FLIP, (0, nxt, 0), index=1, interp="LINEAR")
            theta = nxt
        kit.key(dial, "rotation_euler", FRAMES, (0, theta, 0), index=1, interp="LINEAR")

        # --- telltale: high for one inversion interval, low for one -------
        sock = m["lamp_mat"].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"]
        kit.key_socket(sock, 1, 0.0, interp="CONSTANT")
        for i, t in enumerate(events[k]):
            f = int(round(t))
            bit = (i + 1) % 2
            kit.key_socket(sock, f, 22.0 if bit else 0.0, interp="CONSTANT")
        kit.key_socket(sock, FRAMES, 0.0, interp="CONSTANT")

        # --- carry pip flashes on this stage's inversion -------------------
        psock = m["pip_mat"].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"]
        kit.key_socket(psock, 1, 0.0)
        for t in events[k]:
            f = int(round(t))
            kit.key_socket(psock, f, 30.0)
            kit.key_socket(psock, f + 6, 0.0)
        kit.set_node_interp(m["pip_mat"].node_tree, "BEZIER")

    # --- master clock wheel: one turn per clock ----------------------------
    kit.key(clock, "rotation_euler", 1, (math.pi / 2, 0, 0), index=2, interp="LINEAR")
    kit.key(clock, "rotation_euler", FRAMES, (math.pi / 2, 0, 2 * math.pi * CLOCKS),
            index=2, interp="LINEAR")
    kit.set_interpolation(clock, "LINEAR")

    # --- clock phase telltales walk around the wheel ----------------------
    ring_n = len(ring)
    for i, (lamp, lm) in enumerate(ring):
        sock = lm.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"]
        kit.key_socket(sock, 1, 0.0)
        for c in range(CLOCKS):
            if (c + i) % ring_n == 0:
                f = int(round(1.0 + c * CLOCK_PERIOD))
                kit.key_socket(sock, f, 16.0)
                kit.key_socket(sock, f + 4, 0.0)
        kit.set_node_interp(lm.node_tree, "BEZIER")

    # --- slow camera drift ----------------------------------------------------
    kit.key(cam, "location", 1, cam.location[:], interp="BEZIER")
    kit.key(cam, "location", FRAMES,
            (cam.location[0] + 0.85, cam.location[1] - 0.60, cam.location[2] + 0.28),
            interp="BEZIER")
    kit.set_interpolation(cam, "BEZIER")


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
