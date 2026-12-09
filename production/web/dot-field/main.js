// dot-field — 背景付きのドットグラフィック。点の面が文字のシルエットになる。
//
// A grid of dots on a dark ground, where the dots inside a silhouette are lit
// and the ones outside are dim. The silhouette drifts by a fraction of a cell
// so the edge shimmers.
//
// This is the ONE proposal that treats the character as a dot graphic. It is a
// legitimate way to abstract a glyph, and it is not to be generalised.

(function () {
  "use strict";
  const W = 1280, H = 720;

  const LIT = [255, 196, 118];
  const DIM = [120, 46, 34];
  const FIELD = [12, 8, 10];

  function render(ctx, x, y, w, h, phase, silhouette) {
    ctx.fillStyle = "rgb(" + FIELD[0] + "," + FIELD[1] + "," + FIELD[2] + ")";
    ctx.fillRect(x, y, w, h);
    const cols = 34, rows = 20;
    const cw = w / cols, ch = h / rows;
    const r = Math.min(cw, ch) * 0.3;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const px = x + cw * (i + 0.5);
        const py = y + ch * (j + 0.5);
        let on = false;
        if (silhouette) {
          const u = (i + 0.5) / cols, v = (j + 0.5) / rows;
          on = silhouette(u, v, phase);
        }
        const wob = Math.sin(phase * Math.PI * 2 + i * 0.7 + j * 1.3) * 0.5 + 0.5;
        ctx.beginPath();
        ctx.arc(px, py, r * (on ? 0.75 + wob * 0.35 : 0.5), 0, Math.PI * 2);
        ctx.fillStyle = on
          ? "rgba(" + LIT[0] + "," + LIT[1] + "," + LIT[2] + "," + (0.55 + wob * 0.45) + ")"
          : "rgba(" + DIM[0] + "," + DIM[1] + "," + DIM[2] + ",0.8)";
        ctx.fill();
      }
    }
  }

  window.MATERIAL = {
    id: "dot-field",
    width: W, height: H,
    palette: { lit: LIT, dim: DIM, field: FIELD },
    draw(ctx, phase) {
      render(ctx, 0, 0, W, H, phase, (u, v, p) => {
        const d = Math.hypot(u - 0.5, v - 0.5);
        return d < 0.26 + 0.05 * Math.sin(p * Math.PI * 2);
      });
    },
    substitute(ctx, spec, phase) {
      // the character's own ink decides which dots are lit: the material is the
      // dot field, the character supplies the shape it is standing in for
      const mask = spec.mask, mr = spec.maskRect;
      render(ctx, spec.x, spec.y, spec.w, spec.h, phase, function (u, v, p) {
        if (!mask || !mr || !(mr.w > 0)) {
          const d = Math.hypot(u - 0.5, v - 0.5);
          return d < 0.3 + 0.05 * Math.sin(p * Math.PI * 2);
        }
        // where this dot sits on the panel, mapped back into the mask canvas
        const panelX = spec.x + u * spec.w;
        const panelY = spec.y + v * spec.h;
        const go = spec.glyphOrigin, gs = spec.glyphScale;
        const cx = Math.round((panelX - go.x) / gs);
        const cy = Math.round((panelY - go.y) / gs);
        if (cx < 0 || cy < 0 || cx > 519 || cy > 519) return false;
        const mc = mask.getContext("2d");
        const d2 = mc.getImageData(cx, cy, 1, 1).data;
        return d2[3] > 90;
      });
    },
  };
})();
