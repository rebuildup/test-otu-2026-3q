"""address-slabs - an address space made of stacked slabs, each owning its own
page allocation.

Generative rule
---------------
The address space is a fixed column of ``N`` slots. Each slot holds one page.
A page is *allocated* when it slides home into its slot and lights; it is
*freed* when it slides forward out of the column and goes dark, waiting in
the free list below.

Allocation is decided per slot by a cheap deterministic hash of the slot
index and the tick:

    allocated(i, t)  <=>  hash(i, t) mod 3 != 0

so every slot keeps its own independent rhythm and the column never
synchronises - which is the point of an address space: many owners, one
space, no order.

The abstraction
---------------
The upper part of the character being explored is a set of stacked horizontal
bars. Here those bars become *slots* rather than strokes: the same stacked
silhouette carries a memory-management rule instead of a calligraphic one.
The slabs are cold glass; the whole piece is lit like a piece of laboratory
glassware rather than a machine.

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
TICKS_PER_SECOND = 2.0
TICKS = 40
FRAMES = int(FPS * TICKS / TICKS_PER_SECOND)     # 480
SLOTS = 7
SLOT_GAP = 0.145
COL_X = 0.0
BASE_Z = 0.98

SHELL = (0.070, 0.085, 0.105)
SHELL_EDGE = (0.26, 0.30, 0.35)
PAGE_COLD = (0.018, 0.028, 0.042)
PAGE_HOT = (0.35, 0.80, 0.95)
CYAN = (0.16, 0.72, 1.0)
SLOT_FLOOR_Y = 0.12
FREE_Y = 0.72


def hash2(i, t):
    """A cheap deterministic mixing function over a slot index and a tick."""
    x = (i * 73856093) ^ (t * 19349663)
    x &= 0xFFFFFFFF
    x ^= x >> 13
    x = (x * 1274126177) & 0xFFFFFFFF
    x ^= x >> 16
    return x


def build():
    kit.reset()
    sc = kit.scene_setup(res=kit.RES_VIDEO, fps=FPS, samples=40, start=1, end=FRAMES,
                          view_transform="Khronos PBR Neutral")
    kit.studio(
        cove=(0.020, 0.028, 0.040),
        key=(0.86, 0.94, 1.0), key_energy=1500,
        rim=(0.35, 0.75, 1.0), rim_energy=2100,
        fill=(0.55, 0.75, 1.0), fill_energy=340,
        top_energy=560,
        key_loc=(-3.0, -3.2, 3.2), rim_loc=(3.2, 1.6, 2.4),
        fill_loc=(3.0, -2.6, 1.0), top_loc=(-0.4, 0.6, 4.2),
        aim_point=(-0.05, 0.0, 1.35),
    )

    mat_shell = kit.material("Shell", base=SHELL, metallic=0.8, roughness=0.30)
    mat_edge = kit.material("ShellEdge", base=SHELL_EDGE, metallic=0.9, roughness=0.15)
    mat_free = kit.material("FreeList", base=(0.035, 0.048, 0.062), metallic=0.5,
                            roughness=0.42)
    mat_core = kit.material("Core", base=(0.75, 0.86, 0.94), roughness=0.22,
                            emission=(0.45, 0.80, 1.0), emission_strength=0.9)

    # --- the column of slots ------------------------------------------------
    slots = []
    for i in range(SLOTS):
        z = BASE_Z + i * SLOT_GAP
        # the cradle: a channel the slab slides into
        kit.box(f"Slot{i}_Back", (0.80, 0.05, 0.042), loc=(COL_X, 0.245, z),
                mat=mat_shell, bevel=0.006, segments=2)
        for sy in (-1, 1):
            kit.box(f"Slot{i}_Rail{sy}", (0.80, 0.030, 0.022),
                    loc=(COL_X, 0.245 + sy * 0.062, z + 0.042),
                    mat=mat_edge, bevel=0.004, segments=2)
            kit.box(f"Slot{i}_Wall{sy}", (0.030, 0.115, 0.090),
                    loc=(COL_X + sy * 0.395, 0.195, z), mat=mat_shell,
                    bevel=0.005, segments=2)
        # a tick comb on the right of each cradle: the slot index, countable
        for k in range(i + 1):
            kit.box(f"Slot{i}_Tick{k}", (0.012, 0.024, 0.024),
                    loc=(COL_X + 0.40 + k * 0.034, 0.245, z + 0.004), mat=mat_edge)
        # the slab: cold glass, lit from inside when the page is allocated
        pm = kit.material(f"Page{i}", base=PAGE_COLD, metallic=0.15, roughness=0.28,
                          emission=CYAN, emission_strength=0.0)
        page = kit.box(f"Page{i}", (0.72, 0.56, 0.088), loc=(COL_X, SLOT_FLOOR_Y, z),
                       mat=pm, bevel=0.008, segments=2)
        # a pull tab on the front edge of every slab
        kit.attach(kit.box(f"Page{i}_Tab", (0.13, 0.055, 0.030),
                           loc=(-0.24, -0.295, 0), mat=mat_edge), page)
        # a bright inclusion bar inside the slab, so a lit slab has a core
        kit.attach(kit.box(f"Page{i}_Core", (0.62, 0.026, 0.026),
                           loc=(0, -0.235, 0), mat=mat_core), page)
        slots.append({"page": page, "mat": pm, "z": z, "index": i})

    # --- the free list: pages wait here when they are released ------------
    kit.box("FreeTray", (1.05, 0.58, 0.055), loc=(COL_X, 0.30, 0.32),
            mat=mat_free, bevel=0.010, segments=2)
    kit.box("FreeTrayLip", (1.05, 0.032, 0.045), loc=(COL_X, 0.025, 0.362),
            mat=mat_edge, bevel=0.006, segments=2)
    for k in range(4):
        kit.box(f"FreeSlot{k}", (0.17, 0.48, 0.009),
                loc=(COL_X - 0.375 + k * 0.25, 0.30, 0.351), mat=mat_edge)

    # --- frame: the column is one object ------------------------------------
    kit.box("ColumnPost", (0.065, 0.065, SLOTS * SLOT_GAP + 0.42),
            loc=(COL_X - 0.52, 0.245, BASE_Z + (SLOTS - 1) * SLOT_GAP / 2),
            mat=mat_shell, bevel=0.009, segments=2)
    kit.box("ColumnFoot", (0.26, 0.30, 0.075), loc=(COL_X - 0.52, 0.21, 0.32),
            mat=mat_shell, bevel=0.011, segments=2)
    kit.box("ColumnHead", (1.14, 0.13, 0.062),
            loc=(COL_X - 0.14, 0.245, BASE_Z + (SLOTS - 1) * SLOT_GAP + 0.115),
            mat=mat_shell, bevel=0.009, segments=2)
    # the address bus: a cold rod running down the post
    kit.cylinder("AddressBus", radius=0.012, depth=SLOTS * SLOT_GAP + 0.26,
                 loc=(COL_X - 0.52, 0.168, BASE_Z + (SLOTS - 1) * SLOT_GAP / 2),
                 verts=12, mat=kit.material("Bus", base=(0.55, 0.72, 0.85),
                                            metallic=1.0, roughness=0.2))

    # --- base ----------------------------------------------------------------
    kit.box("Base", (1.55, 1.05, 0.14), loc=(0.0, 0.10, 0.07), mat=mat_shell,
            bevel=0.013, segments=2)
    kit.box("BaseTop", (1.40, 0.90, 0.026), loc=(0.0, 0.10, 0.153), mat=mat_edge,
            bevel=0.006, segments=2)

    # --- a cold backlight behind the column ----------------------------------
    kit.area_light("BackGlow", (COL_X, 1.10, BASE_Z + 0.4), (COL_X, 0.0, BASE_Z + 0.4),
                   energy=260, size=1.6, color=(0.35, 0.70, 1.0))

    # --- camera ----------------------------------------------------------------
    cam = kit.camera("Camera", (-2.70, -6.30, 2.60), (-0.02, 0.05, 1.05),
                     lens=52, dof=7.0, fstop=5.0)

    animate(slots, cam)
    return sc


def animate(slots, cam):
    period = FPS / TICKS_PER_SECOND

    for s in slots:
        i = s["index"]
        page = s["page"]
        sock = s["mat"].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"]

        allocated = [hash2(i, t) % 3 != 0 for t in range(TICKS + 2)]

        cur = allocated[0]
        home_y = SLOT_FLOOR_Y if cur else FREE_Y
        home_z = s["z"] if cur else 0.40
        kit.key(page, "location", 1, (COL_X, home_y, home_z), interp="BEZIER")
        kit.key_socket(sock, 1, 4.5 if cur else 0.0, interp="CONSTANT")

        for t in range(TICKS):
            f = int(round(1.0 + t * period))
            nxt = allocated[t + 1]
            if nxt == cur:
                continue
            # the slab travels to its new home across one tick
            ty = SLOT_FLOOR_Y if nxt else FREE_Y
            tz = s["z"] if nxt else 0.40
            kit.key(page, "location", f, (COL_X, home_y, home_z), interp="BEZIER")
            kit.key(page, "location", f + int(period), (COL_X, ty, tz), interp="BEZIER")
            # the slab dims as it leaves and lights as it seats
            kit.key_socket(sock, f, 4.5 if cur else 0.0, interp="CONSTANT")
            kit.key_socket(sock, f + int(period * 0.8), 4.5 if nxt else 0.0,
                           interp="BEZIER")
            home_y, home_z, cur = ty, tz, nxt
        kit.key(page, "location", FRAMES, (COL_X, home_y, home_z), interp="BEZIER")
        kit.key_socket(sock, FRAMES, 4.5 if home_y == SLOT_FLOOR_Y else 0.0,
                       interp="CONSTANT")

    # --- slow camera drift -------------------------------------------------------
    kit.key(cam, "location", 1, cam.location[:], interp="BEZIER")
    kit.key(cam, "location", FRAMES,
            (cam.location[0] + 0.85, cam.location[1] - 0.95, cam.location[2] + 0.34),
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
