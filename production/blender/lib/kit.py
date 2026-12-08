"""Shared Blender helpers for the material lane.

Pure Blender-Python (no external packages beyond bpy/mathutils). Imported by
each asset's ``build.py`` and by each proposal's correspondence-diagram
script. Nothing in here is asset specific; the assets live under
``production/blender/assets/<asset-id>/``.

Conventions
-----------
* Units: 1 Blender unit == 1 "design unit". Towers are ~3 units tall.
* Colour: linear RGB tuples are given directly to Principled BSDF inputs.
* Materials are created through :func:`material` so every asset shares one
  consistent socket mapping.
"""

from __future__ import annotations

import math
import os
import sys

import bpy
from mathutils import Vector

RES_STILL = (1280, 720)
RES_VIDEO = (960, 540)
FPS = 24
FONT_CANDIDATES = [
    "C:/Windows/Fonts/YuGothM.ttc",
    "C:/Windows/Fonts/msgothic.ttc",
    "C:/Windows/Fonts/meiryo.ttc",
]

HERE = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
LIB_DIR = HERE


def add_lib_to_path():
    """Make ``import kit`` work from any script that lives elsewhere."""
    if LIB_DIR not in sys.path:
        sys.path.insert(0, LIB_DIR)
    return LIB_DIR


def preview_dir(unit_id):
    return os.path.join(REPO_ROOT, "assets", "previews", unit_id)


def asset_dir(asset_id):
    return os.path.join(REPO_ROOT, "production", "blender", "assets", asset_id)


# --------------------------------------------------------------------------
# scene lifecycle
# --------------------------------------------------------------------------

def reset() -> None:
    """Remove every object and purge orphaned data so a build is reproducible."""
    if bpy.context.object and bpy.context.object.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=True)
    for coll in (
        bpy.data.meshes,
        bpy.data.curves,
        bpy.data.materials,
        bpy.data.lights,
        bpy.data.cameras,
        bpy.data.actions,
        bpy.data.node_groups,
    ):
        for block in list(coll):
            if block.users == 0:
                coll.remove(block)


def scene_setup(
    res=RES_VIDEO,
    fps=FPS,
    samples=64,
    start=1,
    end=144,
    view_transform="AgX",
    look="None",
    exposure=0.0,
) -> bpy.context.scene:
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.resolution_percentage = 100
    sc.render.fps = fps
    sc.render.film_transparent = False
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.render.image_settings.compression = 20
    sc.frame_start = start
    sc.frame_end = end
    sc.view_settings.view_transform = view_transform
    try:
        sc.view_settings.look = look
    except TypeError:
        pass
    sc.view_settings.exposure = exposure
    ev = sc.eevee
    ev.taa_render_samples = samples
    ev.use_shadows = True
    ev.shadow_ray_count = 2
    ev.shadow_step_count = 6
    if hasattr(ev, "use_raytracing"):
        ev.use_raytracing = True
    if hasattr(ev, "use_fast_gi"):
        ev.use_fast_gi = True
        ev.fast_gi_resolution = "2"
    return sc


def world_background(color=(0.02, 0.022, 0.028), strength=1.0) -> None:
    sc = bpy.context.scene
    w = bpy.data.worlds.get("World") or bpy.data.worlds.new("World")
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = (*color, 1.0)
    bg.inputs[1].default_value = strength


def save_blend(path: str) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=path)


# --------------------------------------------------------------------------
# materials
# --------------------------------------------------------------------------

def material(
    name,
    base=(0.8, 0.8, 0.8),
    metallic=0.0,
    roughness=0.5,
    emission=None,
    emission_strength=0.0,
    transmission=0.0,
    ior=1.45,
    alpha=1.0,
    coat=0.0,
    sheen=0.0,
):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*base, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["IOR"].default_value = ior
    bsdf.inputs["Alpha"].default_value = alpha
    bsdf.inputs["Transmission Weight"].default_value = transmission
    bsdf.inputs["Coat Weight"].default_value = coat
    bsdf.inputs["Sheen Weight"].default_value = sheen
    if emission is not None:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    if transmission > 0.0 or alpha < 1.0:
        mat.blend_method = "BLEND" if hasattr(mat, "blend_method") else mat.blend_method
    return mat


def emissive(name, color=(1.0, 0.72, 0.35), strength=6.0):
    return material(
        name,
        base=color,
        roughness=0.35,
        emission=color,
        emission_strength=strength,
    )


def add_mix_emission(mat, color, strength):
    """Add a second emission contribution on top of an existing material."""
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    out = nt.nodes["Material Output"]
    mix = nt.nodes.new("ShaderNodeMixShader")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs[0].default_value = (*color, 1.0)
    em.inputs[1].default_value = strength
    nt.links.new(bsdf.outputs[0], mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs[0])
    return mix, em


# --------------------------------------------------------------------------
# geometry helpers
# --------------------------------------------------------------------------

def _finish(obj, name, mat=None, bevel=0.0, segments=3, smooth=False):
    obj.name = name
    if mat is not None:
        obj.data.materials.append(mat)
    if bevel > 0.0:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = segments
        mod.limit_method = "ANGLE"
        mod.angle_limit = math.radians(40)
        mod.harden_normals = False
        obj.modifiers.new("Normals", "WEIGHTED_NORMAL")
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    return obj


def box(name, size, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, bevel=0.0, segments=3):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.object
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return _finish(obj, name, mat, bevel, segments)


def cylinder(name, radius, depth, loc=(0, 0, 0), rot=(0, 0, 0), verts=48, mat=None,
             bevel=0.0, smooth=True):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth,
                                        location=loc, rotation=rot)
    obj = bpy.context.object
    if bevel > 0.0:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 3
        mod.limit_method = "ANGLE"
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = len(p.vertices) == 4
    return _finish(obj, name, mat)


def sphere(name, radius, loc=(0, 0, 0), mat=None, segs=32, rings=16, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings,
                                          radius=radius, location=loc)
    obj = bpy.context.object
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    for p in obj.data.polygons:
        p.use_smooth = True
    return _finish(obj, name, mat)


def torus(name, major, minor, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, mseg=64, nseg=16):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor,
                                     major_segments=mseg, minor_segments=nseg,
                                     location=loc, rotation=rot)
    obj = bpy.context.object
    for p in obj.data.polygons:
        p.use_smooth = True
    return _finish(obj, name, mat)


def plane(name, size, loc=(0, 0, 0), rot=(0, 0, 0), mat=None):
    bpy.ops.mesh.primitive_plane_add(size=size, location=loc, rotation=rot)
    obj = bpy.context.object
    return _finish(obj, name, mat)


def poly_curve(name, points, mat=None, radius=0.02, cyclic=False, res=6):
    """A poly curve with round bevel - used for wires, orbits and glyph traces."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius
    cu.bevel_resolution = res
    cu.resolution_u = 1
    spline = cu.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for i, p in enumerate(points):
        spline.points[i].co = (p[0], p[1], p[2], 1.0)
    spline.use_cyclic_u = cyclic
    obj = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(obj)
    if mat is not None:
        obj.data.materials.append(mat)
    return obj


def mesh_from(name, verts, faces, mat=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    if mat is not None:
        obj.data.materials.append(mat)
    return obj


def annulus(name, outer, inner, depth, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, segs=72):
    """A ring (washer) whose axis is Y, so it can be used as a face bezel."""
    half = depth / 2.0
    verts = []
    for y in (-half, half):
        for r in (outer, inner):
            for i in range(segs):
                a = 2.0 * math.pi * i / segs
                verts.append((r * math.cos(a), y, r * math.sin(a)))
    O0, I0, O1, I1 = 0, segs, 2 * segs, 3 * segs
    faces = []
    for i in range(segs):
        j = (i + 1) % segs
        faces.append((O0 + i, O0 + j, I0 + j, I0 + i))       # front annulus
        faces.append((O1 + j, O1 + i, I1 + i, I1 + j))       # back annulus
        faces.append((O0 + j, O0 + i, O1 + i, O1 + j))       # outer wall
        faces.append((I0 + i, I0 + j, I1 + j, I1 + i))       # inner wall
    obj = mesh_from(name, verts, faces)
    obj.location = loc
    obj.rotation_euler = rot
    if mat is not None:
        obj.data.materials.append(mat)
    return obj


def studio(cove=(0.030, 0.034, 0.044), key=(1.0, 0.94, 0.86), key_energy=2000,
           rim=(0.52, 0.68, 1.0), rim_energy=1500, fill=(0.86, 0.90, 1.0),
           fill_energy=300, top_energy=520, key_loc=(-2.4, -3.6, 4.0),
           rim_loc=(3.0, 2.6, 3.2), fill_loc=(2.6, -3.4, 1.1), top_loc=(-0.2, 0.6, 4.8),
           aim_point=(0.0, 0.0, 1.5), width=46.0, depth=30.0, height=18.0,
           radius=7.0):
    """A shared studio: seamless cove, world, and a four-light rig.

    Every asset gets the same physical room so the previews read as one
    family of work, while each asset keeps its own palette and form.
    """
    kit = sys.modules[__name__]
    kit.world_background((0.005, 0.006, 0.009), 1.0)
    cove_mat = kit.material("Cove", base=cove, metallic=0.05, roughness=0.62)
    kit.cyclorama("Cove", width=width, depth=depth, height=height, radius=radius,
                  loc=(0, 2.0, 0), mat=cove_mat)
    kit.area_light("Key", key_loc, aim_point, energy=key_energy, size=2.0, color=key)
    kit.area_light("Rim", rim_loc, aim_point, energy=rim_energy, size=1.5, color=rim)
    kit.area_light("Fill", fill_loc, aim_point, energy=fill_energy, size=3.4, color=fill)
    kit.area_light("Top", top_loc, (aim_point[0], aim_point[1], aim_point[2] + 0.7),
                   energy=top_energy, size=1.3, color=(0.90, 0.94, 1.0))
    return cove_mat


def cyclorama(name, width=40.0, depth=26.0, height=16.0, radius=6.0, loc=(0, 0, 0),
              mat=None, segments=24):
    """A seamless studio cove: a floor that sweeps up into a back wall.

    Built as a lofted profile so there is no visible horizon line.
    """
    prof = []
    # flat floor from the front edge back to the start of the fillet
    for i in range(segments + 1):
        t = i / segments
        prof.append((depth * (0.5 - t), 0.0))
    # quarter-circle fillet
    for i in range(1, segments + 1):
        a = (math.pi / 2) * i / segments
        prof.append((-depth * 0.5 - radius * math.sin(a), radius * (1 - math.cos(a))))
    # vertical wall
    wall_h = height - radius
    for i in range(1, segments + 1):
        t = i / segments
        prof.append((-depth * 0.5 - radius, radius + wall_h * t))

    verts = []
    for x in (-width / 2, width / 2):
        for (y, z) in prof:
            verts.append((x, y, z))
    n = len(prof)
    faces = []
    for i in range(n - 1):
        faces.append((i, i + 1, n + i + 1, n + i))
    obj = mesh_from(name, verts, faces)
    obj.location = loc
    for p in obj.data.polygons:
        p.use_smooth = True
    if mat is not None:
        obj.data.materials.append(mat)
    return obj


def blade(name, radius, depth, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, segs=48,
          start=0.0, span=math.pi):
    """A half-disc blade (a pie slice) whose axis is Y.

    Used as a rotating state indicator: the blade sweeps and points up or
    down, which reads far more clearly than a two-tone pie chart.
    """
    half = depth / 2.0
    verts = [(0.0, -half, 0.0), (0.0, half, 0.0)]
    for i in range(segs + 1):
        a = start + span * i / segs
        verts.append((radius * math.cos(a), -half, radius * math.sin(a)))
    for i in range(segs + 1):
        a = start + span * i / segs
        verts.append((radius * math.cos(a), half, radius * math.sin(a)))
    faces = []
    back = 2 + segs + 1
    for i in range(segs):
        j = i + 1
        faces.append((0, 1 + i, 1 + j))
        faces.append((1, back + j, back + i))
        faces.append((1 + i, back + i, back + j, 1 + j))
    obj = mesh_from(name, verts, faces)
    obj.location = loc
    obj.rotation_euler = rot
    if mat is not None:
        obj.data.materials.append(mat)
    return obj


def arc_band(name, radius, width, depth, start=0.0, span=2 * math.pi, loc=(0, 0, 0),
             rot=(0, 0, 0), mat=None, segs=48):
    """A partial annulus in the XZ plane, extruded along Y by ``depth``."""
    closed = abs(span - 2 * math.pi) < 1e-6
    n = segs if closed else segs + 1
    outer = radius + width / 2
    inner = radius - width / 2
    half = depth / 2.0
    verts = []
    for i in range(n):
        a = start + span * (i / segs if closed else i / segs)
        c, s = math.cos(a), math.sin(a)
        verts.append((outer * c, -half, outer * s))
        verts.append((inner * c, -half, inner * s))
        verts.append((outer * c, half, outer * s))
        verts.append((inner * c, half, inner * s))
    faces = []
    count = n if closed else n - 1
    for i in range(count):
        j = (i + 1) % n
        a = 4 * i
        b = 4 * j
        faces.append((a + 0, a + 1, b + 1, b + 0))       # front
        faces.append((b + 2, b + 3, a + 3, a + 2))       # back
        faces.append((a + 0, b + 0, b + 2, a + 2))       # outer wall
        faces.append((a + 3, b + 3, b + 1, a + 1))       # inner wall
    if not closed:
        faces.append((0, 1, 3, 2))
        e = 4 * (n - 1)
        faces.append((e + 2, e + 3, e + 1, e + 0))
    obj = mesh_from(name, verts, faces)
    obj.location = loc
    obj.rotation_euler = rot
    if mat is not None:
        obj.data.materials.append(mat)
    return obj


def join(name, objects, mat=None):
    """Join a list of objects into one (keeps the first object's transform)."""
    objects = [o for o in objects if o is not None]
    if not objects:
        return None
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1:
        bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = name
    if mat is not None:
        obj.data.materials.clear()
        obj.data.materials.append(mat)
    return obj


def parent_to(child, parent):
    child.parent = parent
    child.matrix_parent_inverse = parent.matrix_world.inverted()
    return child


def attach(child, parent, loc=(0, 0, 0), rot=(0, 0, 0)):
    """Parent ``child`` to ``parent`` with ``loc`` as its local offset.

    The parent inverse is left as identity, so the child's transform is
    expressed directly in the parent's frame.
    """
    child.parent = parent
    child.matrix_parent_inverse.identity()
    child.location = loc
    child.rotation_euler = rot
    child.scale = (1, 1, 1)
    return child


def empty(name, loc=(0, 0, 0), rot=(0, 0, 0)):
    """A bare transform node used as a pivot."""
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = "PLAIN_AXES"
    obj.empty_display_size = 0.2
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    return obj


def duplicate(obj, name, loc=None, rot=None, scale=None):
    new = obj.copy()
    new.data = obj.data.copy()
    new.name = name
    bpy.context.scene.collection.objects.link(new)
    if loc is not None:
        new.location = loc
    if rot is not None:
        new.rotation_euler = rot
    if scale is not None:
        new.scale = scale
    return new


# --------------------------------------------------------------------------
# lights and camera
# --------------------------------------------------------------------------

def area_light(name, loc, target, energy=400.0, size=2.0, color=(1, 1, 1), shape="SQUARE",
               size_y=None, spread=math.radians(120)):
    bpy.ops.object.light_add(type="AREA", location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.data.energy = energy
    obj.data.color = color
    obj.data.shape = shape
    obj.data.size = size
    if size_y is not None:
        obj.data.size_y = size_y
    if hasattr(obj.data, "spread"):
        obj.data.spread = spread
    aim(obj, target)
    return obj


def point_light(name, loc, energy=60.0, color=(1, 1, 1), radius=0.1):
    bpy.ops.object.light_add(type="POINT", location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.data.energy = energy
    obj.data.color = color
    obj.data.shadow_soft_size = radius
    return obj


def sun_light(name, direction, energy=2.0, color=(1, 1, 1), angle=math.radians(3)):
    bpy.ops.object.light_add(type="SUN", location=(0, 0, 6))
    obj = bpy.context.object
    obj.name = name
    obj.data.energy = energy
    obj.data.color = color
    obj.data.angle = angle
    obj.rotation_euler = Vector(direction).to_track_quat("-Z", "Y").to_euler()
    return obj


def aim(obj, target) -> None:
    d = Vector(target) - obj.location
    obj.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


def camera(name, loc, target, lens=55.0, ortho=None, dof=None, fstop=2.8, clip=0.05):
    bpy.ops.object.camera_add(location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.data.lens = lens
    obj.data.clip_start = clip
    obj.data.clip_end = 200.0
    if ortho is not None:
        obj.data.type = "ORTHO"
        obj.data.ortho_scale = ortho
    if dof is not None:
        obj.data.dof.use_dof = True
        obj.data.dof.focus_distance = dof
        obj.data.dof.aperture_fstop = fstop
    aim(obj, target)
    bpy.context.scene.camera = obj
    return obj


# --------------------------------------------------------------------------
# animation
# --------------------------------------------------------------------------

def key(obj, path, frame, value=None, index=-1, interp="BEZIER"):
    """Insert a keyframe; with ``value=None`` the current value is kept.

    ``value`` may be a whole vector (for ``index=-1``) or a scalar when
    ``index`` selects one component.
    """
    if value is not None:
        if index >= 0:
            if isinstance(value, (tuple, list)):
                value = value[index]
            getattr(obj, path)[index] = value
        else:
            setattr(obj, path, value)
    obj.keyframe_insert(data_path=path, frame=frame, index=index)
    for fc in _fcurves(obj):
        for kp in fc.keyframe_points:
            if abs(kp.co.x - frame) < 0.001:
                kp.interpolation = interp
                kp.handle_left_type = kp.handle_right_type = "AUTO_CLAMPED"


def key_custom(obj, path, frame, value, index=-1, interp="BEZIER"):
    """Keyframe an arbitrary property path such as ``nodes["X"].inputs[1]``."""
    obj.keyframe_insert(data_path=path, frame=frame, index=index)
    for fc in _fcurves(obj):
        for kp in fc.keyframe_points:
            if abs(kp.co.x - frame) < 0.001:
                kp.interpolation = interp
                kp.handle_left_type = kp.handle_right_type = "AUTO_CLAMPED"


def _fcurves(obj):
    ad = obj.animation_data
    if not ad or not ad.action:
        return []
    try:
        return list(ad.action.fcurves)
    except AttributeError:
        out = []
        for layer in ad.action.layers:
            for strip in layer.strips:
                bags = getattr(strip, "channelbags", None)
                if bags is None:
                    continue
                for cb in bags:
                    out.extend(cb.fcurves)
        return out


def set_interpolation(obj, interp="LINEAR") -> None:
    for fc in _fcurves(obj):
        for kp in fc.keyframe_points:
            kp.interpolation = interp


def linear(obj):
    set_interpolation(obj, "LINEAR")


def bezier(obj):
    set_interpolation(obj, "BEZIER")


def constant(obj):
    set_interpolation(obj, "CONSTANT")


def ease_range(obj, path, frames_values, index=-1, interp="BEZIER"):
    """Key a list of (frame, value) pairs with a chosen interpolation."""
    for f, v in frames_values:
        key(obj, path, f, v, index=index, interp=interp)


def drivers_on(obj):
    return obj.animation_data.drivers if obj.animation_data else []


def _node_fcurves(node_tree):
    ad = getattr(node_tree, "animation_data", None)
    if not ad or not ad.action:
        return []
    try:
        return list(ad.action.fcurves)
    except AttributeError:
        out = []
        for layer in ad.action.layers:
            for strip in layer.strips:
                bags = getattr(strip, "channelbags", None)
                if bags is None:
                    continue
                for cb in bags:
                    out.extend(cb.fcurves)
        return out


def key_socket(sock, frame, value, interp="BEZIER"):
    """Keyframe a shader node input (e.g. Emission Strength)."""
    sock.default_value = value
    sock.keyframe_insert("default_value", frame=frame)
    for fc in _node_fcurves(sock.id_data):
        for kp in fc.keyframe_points:
            if abs(kp.co.x - frame) < 0.001:
                kp.interpolation = interp
                kp.handle_left_type = kp.handle_right_type = "AUTO_CLAMPED"


def set_node_interp(node_tree, interp="LINEAR") -> None:
    for fc in _node_fcurves(node_tree):
        for kp in fc.keyframe_points:
            kp.interpolation = interp


def split_disc(name, radius, depth, loc, mat_a, mat_b, segs=72, bright=(0.0, math.pi)):
    """A disc facing -Y whose face is split into two sectors by material.

    Used as a rotating state indicator: the bright sector swings to the other
    side when the disc is turned 180 degrees.
    """
    half = depth / 2.0
    verts = [(0.0, -half, 0.0), (0.0, half, 0.0)]
    for i in range(segs):
        a = 2.0 * math.pi * i / segs
        verts.append((radius * math.cos(a), -half, radius * math.sin(a)))
    for i in range(segs):
        a = 2.0 * math.pi * i / segs
        verts.append((radius * math.cos(a), half, radius * math.sin(a)))
    faces = []
    mid_ang = []
    for i in range(segs):
        j = (i + 1) % segs
        a_mid = 2.0 * math.pi * (i + 0.5) / segs
        faces.append((0, 2 + i, 2 + j))
        mid_ang.append(a_mid)
        faces.append((1, 2 + segs + j, 2 + segs + i))
        mid_ang.append(a_mid)
        faces.append((2 + i, 2 + segs + i, 2 + segs + j, 2 + j))
        mid_ang.append(a_mid)
    obj = mesh_from(name, verts, faces)
    obj.location = loc
    obj.data.materials.append(mat_a)
    obj.data.materials.append(mat_b)
    lo, hi = bright
    for poly, a in zip(obj.data.polygons, mid_ang):
        a = a % (2.0 * math.pi)
        in_bright = lo <= a <= hi
        poly.material_index = 1 if in_bright else 0
    obj.data.update()
    return obj


# --------------------------------------------------------------------------
# text (used by the correspondence diagrams)
# --------------------------------------------------------------------------

def load_jp_font():
    for path in FONT_CANDIDATES:
        if os.path.exists(path):
            try:
                return bpy.data.fonts.load(path)
            except RuntimeError:
                continue
    return None


def text_object(name, body, size=1.0, loc=(0, 0, 0), rot=(0, 0, 0), mat=None,
                align_x="CENTER", align_y="CENTER", extrude=0.0, font=None):
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    cu.size = size
    cu.extrude = extrude
    cu.align_x = align_x
    cu.align_y = align_y
    if font is None:
        font = load_jp_font()
    if font is not None:
        cu.font = font
    obj = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    if mat is not None:
        obj.data.materials.append(mat)
    return obj


def glyph_mesh(name, body, size=1.0, mat=None, font=None, extrude=0.0):
    """A flat filled glyph as a mesh (so faces can be coloured individually)."""
    obj = text_object(name, body, size=size, mat=mat, extrude=extrude, font=font)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target="MESH")
    obj = bpy.context.object
    obj.name = name
    return obj


def glyph_plane(name, body, size=1.0, mat=None, font=None, scale_y=None):
    """A glyph flattened into a filled 2D silhouette lying in XY."""
    obj = glyph_mesh(name, body, size=size, mat=mat, font=font)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target="MESH")
    obj = bpy.context.object
    # collapse the extruded depth
    for v in obj.data.vertices:
        v.co.z = 0.0
    if scale_y is not None:
        for v in obj.data.vertices:
            v.co.y *= scale_y
    obj.data.update()
    return obj


# --------------------------------------------------------------------------
# render helpers
# --------------------------------------------------------------------------

def render_still(path, res=RES_STILL, frame=None, samples=64, view_transform=None):
    sc = bpy.context.scene
    old = (sc.render.resolution_x, sc.render.resolution_y, sc.render.filepath,
           sc.eevee.taa_render_samples, sc.view_settings.view_transform)
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.eevee.taa_render_samples = samples
    if view_transform:
        sc.view_settings.view_transform = view_transform
    if frame is not None:
        sc.frame_set(frame)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    (sc.render.resolution_x, sc.render.resolution_y, sc.render.filepath,
     sc.eevee.taa_render_samples, sc.view_settings.view_transform) = old


def render_range(out_dir, pattern="frame_####", res=RES_VIDEO, samples=64):
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.eevee.taa_render_samples = samples
    os.makedirs(out_dir, exist_ok=True)
    sc.render.filepath = os.path.join(out_dir, pattern)
    bpy.ops.render.render(animation=True)
