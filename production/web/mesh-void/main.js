// mesh-void — 網目のなかに開いた穴。場が引いた線が、抜けている部分で輪郭になる。
//
// A dense grid of rules with a shaped absence in it. The grid is the field;
// the void is the drawing. Where the field stops, a contour appears.
//
// substitute() answers a region by its ABSENCE: the grid is drawn everywhere
// except inside the unit, and the hole's edge is the unit's outline.

(function () {
  "use strict";
  const W = 1280, H = 720;

  const RULE = [92, 104, 108];
  const FIELD = [232, 230, 221];
  const EDGE = [186, 92, 62];

  function render(ctx, x, y, w, h, phase, hole) {
    ctx.fillStyle = "rgb(" + FIELD[0] + "," + FIELD[1] + "," + FIELD[2] + ")";
    ctx.fillRect(x, y, w, h);
    const n = 30;
    const cw = w / n, ch = h / Math.round(n * 0.56);
    const drift = Math.sin(phase * Math.PI * 2) * cw * 0.12;
    ctx.strokeStyle = "rgba(" + RULE[0] + "," + RULE[1] + "," + RULE[2] + ",0.55)";
    ctx.lineWidth = Math.max(0.5, w * 0.0016);
    for (let i = 0; i <= n; i++) {
      const px = x + i * cw + drift;
      ctx.beginPath();
      ctx.moveTo(px, y);
      ctx.lineTo(px, y + h);
      ctx.stroke();
    }
    const rows = Math.round(n * 0.56);
    for (let j = 0; j <= rows; j++) {
      const py = y + j * ch;
      ctx.beginPath();
      ctx.moveTo(x, py);
      ctx.lineTo(x + w, py);
      ctx.stroke();
    }
    if (hole) {
      // the void: the grid stops here, and the edge of the hole is drawn
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "#000";
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h / 2, w * 0.34, h * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = "rgba(" + EDGE[0] + "," + EDGE[1] + "," + EDGE[2] + ",0.85)";
      ctx.lineWidth = Math.max(1.2, w * 0.004);
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h / 2, w * 0.34, h * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  window.MATERIAL = {
    id: "mesh-void",
    width: W, height: H,
    palette: { rule: RULE, field: FIELD, edge: EDGE },
    draw(ctx, phase) {
      render(ctx, 0, 0, W, H, phase, true);
    },
    substitute(ctx, spec, phase) {
      render(ctx, spec.x, spec.y, spec.w, spec.h, phase, true);
    },
  };
})();
