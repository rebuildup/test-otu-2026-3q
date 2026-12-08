"""Glyph geometry helpers.

Loads a kanji from a Windows Japanese font as a flat filled mesh so that
individual faces can be classified by position. Used by the correspondence
diagrams to tint the part of the character that a material abstracts.
"""

from __future__ import annotations

import bpy

from . import kit


def glyph_object(name, body, size=1.0, font=None):
    """A filled glyph mesh centred on the origin, lying in the XY plane."""
    if font is None:
        font = kit.load_jp_font()
    obj = kit.text_object(name, body, size=size, font=font)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target="MESH")
    obj = bpy.context.object
    obj.name = name
    # Flatten the extrusion and centre the glyph on its own bounding box.
    verts = obj.data.vertices
    for v in verts:
        v.co.z = 0.0
    xs = [v.co.x for v in verts]
    ys = [v.co.y for v in verts]
    cx = (min(xs) + max(xs)) / 2.0
    cy = (min(ys) + max(ys)) / 2.0
    for v in verts:
        v.co.x -= cx
        v.co.y -= cy
    obj.data.update()
    return obj


def glyph_bounds(obj):
    xs = [v.co.x for v in obj.data.vertices]
    ys = [v.co.y for v in obj.data.vertices]
    return min(xs), max(xs), min(ys), max(ys)


def tint_region(obj, base_mat, focus_mat, boxes):
    """Assign ``focus_mat`` to faces whose centre lies inside any of ``boxes``.

    ``boxes`` is a list of (x0, x1, y0, y1) rectangles in the glyph's own
    centred coordinates.
    """
    obj.data.materials.clear()
    obj.data.materials.append(base_mat)
    obj.data.materials.append(focus_mat)
    for poly in obj.data.polygons:
        c = poly.center
        inside = any(x0 <= c.x <= x1 and y0 <= c.y <= y1 for (x0, x1, y0, y1) in boxes)
        poly.material_index = 1 if inside else 0
    obj.data.update()


def region_masks(obj, boxes):
    """Return a list of booleans, one per face, for faces inside ``boxes``."""
    out = []
    for poly in obj.data.polygons:
        c = poly.center
        out.append(any(x0 <= c.x <= x1 and y0 <= c.y <= y1 for (x0, x1, y0, y1) in boxes))
    return out
