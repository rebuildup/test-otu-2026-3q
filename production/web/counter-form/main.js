// counter-form — 文字を「ないもの」として持つ面。型抜きの穴。
//
// A solid sheet of paper with the character's own shape CUT OUT of it. The
// character is what is missing, not what is present: the light comes through
// the hole, and the sheet around it is one continuous surface.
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
   * `holes` is a canvas holding the character's ink, already cut to the ink
   * box and scaled into the hole's own rectangle. The hole is that ink,
   * removed from the sheet.
   */
  function sheet(ctx, x, y, w, h, phase, holes, hx, hy, hw, hh) {
    const holeX = hx === undefined ? x : hx;
    const holeY = hy === undefined ? y : hy;
    const holeW = hw === undefined ? w : hw;
    const holeH = hh === undefined ? h : hh;
    ctx.save();
    // the sheet, lit from the upper left
    const g = ctx.createLinearGradient(x, y, x + w * 0.4, y + h);
    g.addColorStop(0, "rgb(" + SHEET[0] + "," + SHEET[1] + "," + SHEET[2] + ")");
    g.addColorStop(1, "rgb(" + SHEET_DARK[0] + "," + SHEET_DARK[1] + "," + SHEET_DARK[2] + ")");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);

    // the sheet's own grain: faint horizontal fibres, each one a little late
    // of the next, so the paper drifts across its own form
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
      const drift = Math.sin(i * 0.31 + phase * Math.PI * 2) * (h * 0.006);
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.moveTo(x + drift, yy);
      ctx.lineTo(x + w + drift, yy);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;

    // the hole: the character's own shape, removed
    if (holes) {
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      ctx.drawImage(holes, holeX, holeY, holeW, holeH);
      ctx.restore();
    }

    // the rim of the hole: the light catching the cut edge. The ink is laid
    // down four times, each a little to one side of the hole, so the sheet
    // keeps only the sliver that lies around the cut.
    if (holes) {
      const o = Math.max(1.5, w * 0.004);
      const rim = document.createElement("canvas");
      rim.width = holes.width;
      rim.height = holes.height;
      const rg = rim.getContext("2d");
      rg.drawImage(holes, 0, 0);
      rg.globalCompositeOperation = "source-in";
      rg.fillStyle = "rgba(" + CUT[0] + "," + CUT[1] + "," + CUT[2] + ",0.9)";
      rg.fillRect(0, 0, rim.width, rim.height);
      ctx.save();
      ctx.globalCompositeOperation = "source-atop";
      ctx.drawImage(rim, holeX + o, holeY, holeW, holeH);
      ctx.drawImage(rim, holeX - o, holeY, holeW, holeH);
      ctx.drawImage(rim, holeX, holeY + o, holeW, holeH);
      ctx.drawImage(rim, holeX, holeY - o, holeW, holeH);
      ctx.restore();
    }
    ctx.restore();
  }

  /**
   * The character's ink, cut to its ink box, for punching the hole.
   *
   * The material does not know the character: it asks the correspondence page
   * for the character's mask and for where that mask's ink box sits inside
   * it, and the shape of the hole is whatever the character is. Only the ink
   * box is taken, so the hole is the character's own proportions and not the
   * canvas's.
   */
  function holeCanvas(spec) {
    const mask = spec.mask;
    const mr = spec.maskRect;
    if (!mask || !mr || !(mr.w > 0) || !(spec.w > 0) || !(spec.h > 0)) return null;
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(spec.w));
    c.height = Math.max(1, Math.round(spec.h));
    const g = c.getContext("2d");
    g.drawImage(mask, mr.x, mr.y, mr.w, mr.h, 0, 0, c.width, c.height);
    return c;
  }

  function drawCutout(ctx, phase, spec) {
    const holes = holeCanvas(spec);
    // Keep the input shape at the same measured bounds and scale used by the
    // correspondence renderer. The page and the proposal both call this
    // material implementation; only the supplied mask differs by glyph.
    const mx = spec.w * 0.12;
    const my = spec.h * 0.12;
    sheet(
      ctx,
      spec.x - mx, spec.y - my, spec.w + 2 * mx, spec.h + 2 * my,
      phase, holes,
      spec.x, spec.y, spec.w, spec.h,
    );
  }

  window.MATERIAL = {
    id: "counter-form",
    width: W,
    height: H,
    palette: { sheet: SHEET, cut: CUT, edge: EDGE },
    draw(ctx, phase, shapeSpec) {
      if (shapeSpec) {
        drawCutout(ctx, phase, shapeSpec);
        return;
      }
      // Without a character to punch, the sheet carries a form cut out of it
      // of its own: a written stroke with a stem, a cross stroke and tapered
      // ends. An oval hole would read as a hole of no shape; a cut stroke
      // reads as what the material is for -- a form removed from the sheet.
      const holes = document.createElement("canvas");
      holes.width = W;
      holes.height = H;
      const hg = holes.getContext("2d");
      hg.fillStyle = "#000";
      const cx = W / 2;
      const cy = H / 2;
      const stemW = 44, stemH = 296, armW = 250, armH = 38;
      hg.save();
      hg.translate(cx, cy);
      hg.beginPath();
      hg.moveTo(-stemW / 2, -stemH / 2);
      hg.lineTo(stemW / 2, -stemH / 2 + 16);
      hg.lineTo(stemW / 2, stemH / 2 - 16);
      hg.lineTo(-stemW / 2, stemH / 2);
      hg.closePath();
      hg.fill();
      hg.beginPath();
      hg.moveTo(-armW / 2, -armH / 2 + 11);
      hg.lineTo(-armW / 2 + 15, -armH / 2);
      hg.lineTo(armW / 2 - 15, -armH / 2);
      hg.lineTo(armW / 2, -armH / 2 + 11);
      hg.lineTo(armW / 2, armH / 2 - 11);
      hg.lineTo(armW / 2 - 15, armH / 2);
      hg.lineTo(-armW / 2 + 15, armH / 2);
      hg.lineTo(-armW / 2, armH / 2 - 11);
      hg.closePath();
      hg.fill();
      hg.restore();
      sheet(ctx, W * 0.08, H * 0.1, W * 0.84, H * 0.8, phase, holes);
    },
    substitute(ctx, spec, phase) {
      drawCutout(ctx, phase, spec);
    },
  };
})();
