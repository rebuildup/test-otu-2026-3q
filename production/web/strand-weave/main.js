// strand-weave — 交差する紐。上の紐が下の紐を潜り、網になる。
//
// Strands run across each other with a definite over-under order. The material
// is the weave: the crossing, not the strand.
//
// substitute() answers a set of parallel strokes with the strands: the strokes
// become the strands and the crossings between them become the weave.

(function () {
  "use strict";
  const W = 1280, H = 720;

  const A = [206, 176, 118];
  const B = [128, 146, 138];
  const SHADE = [70, 78, 74];

  function render(ctx, x, y, w, h, phase) {
    ctx.fillStyle = "#efeade";
    ctx.fillRect(x, y, w, h);
    const n = 7;
    const gap = w / n;
    const wave = Math.sin(phase * Math.PI * 2) * h * 0.08;
    // the horizontal strands
    for (let i = 0; i < n; i++) {
      const sx = x + gap * (i + 0.5);
      ctx.save();
      ctx.strokeStyle = "rgba(" + A[0] + "," + A[1] + "," + A[2] + ",1)";
      ctx.lineWidth = Math.max(1.4, w * 0.016);
      ctx.beginPath();
      for (let k = 0; k <= 24; k++) {
        const t = k / 24;
        const px = sx + Math.sin(t * Math.PI * 2 + i) * gap * 0.3;
        const py = y + t * h;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }
    // the vertical strands, crossing over and under
    for (let j = 0; j < 5; j++) {
      const py = y + (h / 5) * (j + 0.5);
      ctx.save();
      ctx.strokeStyle = "rgba(" + B[0] + "," + B[1] + "," + B[2] + ",1)";
      ctx.lineWidth = Math.max(1.2, w * 0.013);
      ctx.beginPath();
      ctx.moveTo(x, py + wave * (j % 2 === 0 ? 1 : -1));
      ctx.lineTo(x + w, py + wave * (j % 2 === 0 ? -1 : 1));
      ctx.stroke();
      ctx.restore();
    }
    // the shadows the strands drop on each other
    ctx.strokeStyle = "rgba(" + SHADE[0] + "," + SHADE[1] + "," + SHADE[2] + ",0.22)";
    ctx.lineWidth = Math.max(1, w * 0.004);
    for (let j = 0; j < 5; j++) {
      const py = y + (h / 5) * (j + 0.5);
      ctx.beginPath();
      ctx.moveTo(x, py + wave * (j % 2 === 0 ? 1 : -1) + w * 0.008);
      ctx.lineTo(x + w, py + wave * (j % 2 === 0 ? -1 : 1) + w * 0.008);
      ctx.stroke();
    }
  }

  window.MATERIAL = {
    id: "strand-weave",
    width: W, height: H,
    palette: { a: A, b: B },
    draw(ctx, phase) { render(ctx, W * 0.08, H * 0.1, W * 0.84, H * 0.8, phase); },
    substitute(ctx, spec, phase) { render(ctx, spec.x, spec.y, spec.w, spec.h, phase); },
  };
})();
