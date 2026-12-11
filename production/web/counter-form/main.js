// counter-form — 文字を_negative として持つ面。型抜きの穴。
//
// A solid sheet of paper with the character's own shape CUT OUT of it. The
// character is what is missing, not what is present: the light comes through
// the holes, and the sheet around them is one continuous surface.
//
// This is the counterpart of dot-field, which makes the character out of
// points that ARE there. Here the points are gone and the shape is the
// absence. So the two answer a whole-character unit with opposite figures:
// positive points against a negative hole.
//
// substitute() answers the unit with the unit's own shape: the sheet is
// punched where the character is, so the hole IS the character, and the sheet
// keeps its own form around it.

(function () {
  "use strict";
  const W = 1280;
  const H = 720;

  const SHEET = [226, 219, 202];
  const SHEET_DARK = [176, 166, 146];
  const CUT = [246, 243, 232];
  const EDGE = [92, 84, 70];

  /**
   * The sheet, with a hole of the given shape punched through it.
   *
   * `holes` is a canvas holding the character's ink, already scaled into the
   * sheet's own rectangle. The hole is that ink, removed from the sheet.
   */
  function sheet(ctx, x, y, w, h, phase, holes) {
    ctx.save();
    // the sheet, lit from the upper left
    const g = ctx.createLinearGradient(x, y, x + w * 0.4, y + h);
    g.addColorStop(0, "rgb(" + SHEET[0] + "," + SHEET[1] + "," + SHEET[2] + ")");
    g.addColorStop(1, "rgb(" + SHEET_DARK[0] + "," + SHEET_DARK[1] + "," + SHEET_DARK[2] + ")");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);

    // the sheet's own grain: faint horizontal fibres, denser toward the bottom
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.strokeStyle = "rgba(" + EDGE[0] + "," + EDGE[1] + "," + EDGE[2] + ",0.10)";
    ctx.lineWidth = 1;
    const rows = Math.round(h / 7);
    for (let i = 0; i < rows; i += 1) {
      const yy = y + (i + 0.5) * (h / rows);
      const a = 0.05 + 0.05 * Math.sin(i * 0.7 + phase * Math.PI * 2);
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.moveTo(x, yy);
      ctx.lineTo(x + w, yy);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;

    // the hole: the character's own shape, removed
    if (holes) {
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      ctx.drawImage(holes, x, y, w, h);
      ctx.restore();
    }

    // the rim of the hole: the light catching the cut edge
    if (holes) {
      ctx.save();
      ctx.globalCompositeOperation = "source-atop";
      ctx.strokeStyle = "rgba(" + CUT[0] + "," + CUT[1] + "," + CUT[2] + ",0.85)";
      ctx.lineWidth = Math.max(1.2, h * 0.008);
      ctx.drawImage(holes, x, y, w, h);
      ctx.restore();
    }
    ctx.restore();
  }

  /**
   * The character's ink, drawn into its own canvas, for punching the hole.
   *
   * The material does not know the character: it asks the correspondence page
   * for the character's mask, and the shape of the hole is whatever the
   * character is.
   */
  function maskCanvas(spec) {
    const mask = spec.mask;
    const mr = spec.maskRect;
    if (!mask || !mr || !(mr.w > 0)) return null;
    const c = document.createElement("canvas");
    c.width = 520;
    c.height = 520;
    const g = c.getContext("2d");
    g.drawImage(mask, 0, 0);
    return c;
  }

  window.MATERIAL = {
    id: "counter-form",
    width: W,
    height: H,
    palette: { sheet: SHEET, cut: CUT, edge: EDGE },
    draw(ctx, phase) {
      // without a character to punch, the sheet carries a punched band of its
      // own: the material's form is the sheet with a hole in it.
      const holes = document.createElement("canvas");
      holes.width = W;
      holes.height = H;
      const hg = holes.getContext("2d");
      hg.fillStyle = "#000";
      const cx = W / 2;
      const cy = H / 2;
      const r = 150 + 8 * Math.sin(phase * Math.PI * 2);
      hg.beginPath();
      hg.ellipse(cx, cy, r, r * 0.62, 0, 0, Math.PI * 2);
      hg.fill();
      sheet(ctx, W * 0.08, H * 0.1, W * 0.84, H * 0.8, phase, holes);
    },
    substitute(ctx, spec, phase) {
      const holes = maskCanvas(spec);
      sheet(ctx, spec.x, spec.y, spec.w, spec.h, phase, holes);
    },
  };
})();
