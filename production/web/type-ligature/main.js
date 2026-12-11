// type-ligature — 通常の活字。二つの字形を一つの連字として組み、光の当たる活字面。
//
// Ordinary metal type: a pair of letterforms set tight on one line, with the
// serif, the ink traps and the shoulder of a stem. The letters do not mean
// anything; what the material is is TYPE, and what it substitutes for is a
// piece of writing that a character stands in for.

(function () {
  "use strict";
  const W = 1280, H = 720;

  const INK = [34, 32, 29];
  const SHOULDER = [120, 112, 100];
  const LIGHT = [255, 251, 240];

  // A simple grotesque letterform: a stem with a bowl, drawn as a path.
  function glyphForm(ctx, x, y, w, h, kind) {
    const stem = w * 0.16;
    ctx.beginPath();
    if (kind === 0) {
      // a stem with a shoulder and a foot
      ctx.moveTo(x, y + h);
      ctx.lineTo(x, y + h * 0.16);
      ctx.quadraticCurveTo(x, y, x + stem, y);
      ctx.lineTo(x + w - stem, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + h * 0.2);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x + w - stem, y + h);
      ctx.lineTo(x + w - stem, y + h * 0.28);
      ctx.quadraticCurveTo(x + w - stem, y + h * 0.16, x + w * 0.52, y + h * 0.16);
      ctx.quadraticCurveTo(x + stem, y + h * 0.16, x + stem, y + h * 0.3);
      ctx.lineTo(x + stem, y + h);
    } else {
      // a bowl
      ctx.moveTo(x + w * 0.12, y);
      ctx.quadraticCurveTo(x + w, y + h * 0.1, x + w, y + h * 0.5);
      ctx.quadraticCurveTo(x + w, y + h * 0.9, x + w * 0.12, y + h);
      ctx.lineTo(x + w * 0.12, y + h - h * 0.12);
      ctx.quadraticCurveTo(x + w - h * 0.12, y + h * 0.9, x + w - h * 0.12, y + h * 0.5);
      ctx.quadraticCurveTo(x + w - h * 0.12, y + h * 0.1, x + w * 0.12, y + h * 0.12);
    }
    ctx.closePath();
  }

  function render(ctx, x, y, w, h, phase) {
    // the shoulder of the type, catching the light
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, "rgba(" + LIGHT[0] + "," + LIGHT[1] + "," + LIGHT[2] + ",0.16)");
    g.addColorStop(0.35, "rgba(" + LIGHT[0] + "," + LIGHT[1] + "," + LIGHT[2] + ",0)");
    g.addColorStop(1, "rgba(0,0,0,0.14)");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);

    const gw = w * 0.36;
    // The letterforms keep a cap height of their own. Squashed into the height
    // of a thin stroke they are no longer type, and a material that cannot be
    // recognised is not the material.
    const gh = Math.max(h * 0.74, 26);
    const gap = w * 0.015;
    const oy = y + (h - gh) / 2;
    const set = 0.02 * Math.sin(phase * Math.PI * 2);
    for (let i = 0; i < 2; i++) {
      const gx = x + w * 0.12 + i * (gw + gap) + w * set;
      ctx.fillStyle = "rgba(" + INK[0] + "," + INK[1] + "," + INK[2] + ",1)";
      glyphForm(ctx, gx, oy, gw, gh, i);
      ctx.fill();
      // the shoulder of the metal: a hairline along the top of the letter
      ctx.strokeStyle = "rgba(" + SHOULDER[0] + "," + SHOULDER[1] + "," + SHOULDER[2] + ",0.5)";
      ctx.lineWidth = Math.max(0.6, w * 0.002);
      ctx.stroke();
    }
    // the baseline the two are set on
    ctx.fillStyle = "rgba(" + INK[0] + "," + INK[1] + "," + INK[2] + ",0.9)";
    ctx.fillRect(x + w * 0.08, oy + gh, w * 0.84, Math.max(1.4, h * 0.018));
  }

  window.MATERIAL = {
    id: "type-ligature",
    width: W, height: H,
    palette: { ink: INK, shoulder: SHOULDER },
    draw(ctx, phase) {
      ctx.fillStyle = "#f4f1e8";
      ctx.fillRect(0, 0, W, H);
      render(ctx, W * 0.18, H * 0.16, W * 0.64, H * 0.7, phase);
    },
    substitute(ctx, spec, phase) {
      // Each piece of the unit is one LIGATURE — two letterforms set on a
      // baseline — standing on that piece's own ink.
      const groups = spec.groups || [];
      if (spec.mode === "group") {
        for (let i = 0; i < groups.length; i++) {
          const g = groups[i];
          render(ctx, g.x, g.y, g.w, g.h, phase + i * 0.05);
        }
        return;
      }
      render(ctx, spec.x, spec.y, spec.w, spec.h, phase);
    },
  };
})();
