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

  /**
   * Substitute the weave for the character's crossings.
   *
   * The weave's own form is strands crossing with a definite over-under order.
   * Filling a region with that weave says nothing about the character, so the
   * strands are laid along the character's own strokes instead: the vertical
   * strands run down the vertical strokes, the horizontal ones across the
   * horizontal strokes, and the crossing IS the character's crossing.
   */
  function substitute(ctx, spec, phase) {
    const boxes = spec.boxes || [];
    if (!boxes.length) {
      render(ctx, spec.x, spec.y, spec.w, spec.h, phase);
      return;
    }
    ctx.save();
    // The ground the weave is woven on.
    //
    // It is drawn only over the UNIT'S OWN INK, never over the box that
    // bounds it. A box would bury the strokes the unit does not contain: the
    // weave has to replace the crossing, not erase the character around it.
    //
    // The ground is the panel's own cream, so the unit's area reads as
    // cleared rather than as a differently-coloured patch. The cells are
    // rectangles, and a coloured ground would show their staircase against
    // the ink's curve as a ghost of the stroke that was replaced.
    const ink = spec.unitInk || [];
    if (!spec.overlay && ink.length) {
      ctx.fillStyle = "#fbf9f5";
      ctx.beginPath();
      for (let g = 0; g < ink.length; g++) {
        const c = ink[g];
        ctx.rect(c.x, c.y, c.w, c.h);
      }
      ctx.fill();
    }

    const verticals = [];
    const horizontals = [];
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (b.h >= b.w) verticals.push(b); else horizontals.push(b);
    }

    // The strands are as wide as the strokes they replace. A strand thinner
    // than the stroke it stands for leaves the character's weight behind, and
    // the figure stops reading.
    const weight = Math.max(2, spec.unitWeight || 0);

    // the vertical strands, one per vertical stroke, running its length
    ctx.strokeStyle = "rgba(" + A[0] + "," + A[1] + "," + A[2] + ",1)";
    ctx.lineWidth = Math.max(weight, spec.w * 0.012);
    for (let v = 0; v < verticals.length; v++) {
      const vb = verticals[v];
      ctx.beginPath();
      for (let k = 0; k <= 12; k++) {
        const t = k / 12;
        const px = vb.x + vb.w * 0.5 + Math.sin(t * 3.1 + v) * vb.w * 0.22;
        const py = vb.y + t * vb.h;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    // the horizontal strands, over and under, one per horizontal stroke
    for (let j = 0; j < horizontals.length; j++) {
      const hb = horizontals[j];
      const tilt = (j % 2 === 0 ? 1 : -1) * hb.h * 0.22;
      ctx.save();
      ctx.strokeStyle = "rgba(" + B[0] + "," + B[1] + "," + B[2] + ",1)";
      ctx.lineWidth = Math.max(weight, spec.w * 0.011);
      ctx.beginPath();
      ctx.moveTo(hb.x, hb.y + hb.h * 0.5 + tilt);
      ctx.lineTo(hb.x + hb.w, hb.y + hb.h * 0.5 - tilt);
      ctx.stroke();
      // the shadow it drops on what it crosses
      ctx.strokeStyle = "rgba(" + SHADE[0] + "," + SHADE[1] + "," + SHADE[2] + ",0.24)";
      ctx.lineWidth = Math.max(0.9, spec.w * 0.004);
      ctx.beginPath();
      ctx.moveTo(hb.x, hb.y + hb.h * 0.5 + tilt + spec.w * 0.008);
      ctx.lineTo(hb.x + hb.w, hb.y + hb.h * 0.5 - tilt + spec.w * 0.008);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  window.MATERIAL = {
    id: "strand-weave",
    width: W, height: H,
    palette: { a: A, b: B },
    draw(ctx, phase) { render(ctx, W * 0.08, H * 0.1, W * 0.84, H * 0.8, phase); },
    substitute: substitute,
  };
})();
