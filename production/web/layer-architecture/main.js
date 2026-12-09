// layer-architecture — 積層する水平面。板が層をなし、層と層の間に光が落ちる。
//
// A stack of horizontal plates seen from slightly below, each a different
// depth, each with a lit edge. The plates drift at their own rates, so the
// stack breathes rather than moving as one block.
//
// substitute() answers a set of horizontal bands with the stack: one plate per
// band, plate by plate, at plate scale.

(function () {
  "use strict";
  const W = 1280, H = 720;

  const PLATE = [[196, 214, 206], [160, 188, 186], [220, 200, 166]];
  const EDGE = [246, 238, 214];
  const SHADOW = [22, 34, 38];

  function plate(ctx, x, y, w, h, depth, phase, k) {
    const drift = Math.sin(phase * Math.PI * 2 + k * 0.6) * h * 0.06;
    const inset = depth * w * 0.012;
    ctx.save();
    ctx.fillStyle = "rgba(" + SHADOW[0] + "," + SHADOW[1] + "," + SHADOW[2] + ",0.5)";
    ctx.beginPath();
    ctx.moveTo(x + inset, y + h * 0.9 + drift);
    ctx.lineTo(x + w - inset, y + h * 0.9 + drift);
    ctx.lineTo(x + w - inset * 0.4, y + h * 0.98 + drift);
    ctx.lineTo(x + inset * 0.4, y + h * 0.98 + drift);
    ctx.closePath();
    ctx.fill();
    const c = PLATE[k % PLATE.length];
    ctx.beginPath();
    ctx.moveTo(x + inset, y + drift);
    ctx.lineTo(x + w - inset, y + drift);
    ctx.lineTo(x + w - inset * 1.5, y + h * 0.9 + drift);
    ctx.lineTo(x + inset * 1.5, y + h * 0.9 + drift);
    ctx.closePath();
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, "rgba(" + c[0] + "," + c[1] + "," + c[2] + ",1)");
    g.addColorStop(1, "rgba(" + Math.round(c[0] * 0.62) + "," + Math.round(c[1] * 0.64) + "," + Math.round(c[2] * 0.66) + ",1)");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(" + EDGE[0] + "," + EDGE[1] + "," + EDGE[2] + ",0.75)";
    ctx.lineWidth = Math.max(1, h * 0.05);
    ctx.stroke();
    ctx.restore();
  }

  function render(ctx, x, y, w, h, phase) {
    ctx.save();
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, "#0d1418");
    g.addColorStop(1, "#060a0c");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    const n = 6;
    const gap = h / (n + 1);
    for (let i = 0; i < n; i++) {
      plate(ctx, x + w * 0.06, y + gap * (i + 0.55), w * 0.88, h * 0.11, i, phase, i);
    }
    ctx.restore();
  }

  window.MATERIAL = {
    id: "layer-architecture",
    width: W, height: H,
    palette: { plate: PLATE, edge: EDGE },
    draw(ctx, phase) { render(ctx, 0, 0, W, H, phase); },
    substitute(ctx, spec, phase) {
      const n = spec.mode === "group" ? Math.max(1, spec.count || 1) : 1;
      if (n === 1) { plate(ctx, spec.x, spec.y, spec.w, spec.h * 0.16, 0, phase, 0); return; }
      const gap = spec.h / (n + 1);
      for (let i = 0; i < n; i++) {
        plate(ctx, spec.x, spec.y + gap * (i + 0.55), spec.w, spec.h * 0.09, i, phase, i);
      }
    },
  };
})();
