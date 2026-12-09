// fold-plane — 折り畳まれた三角の色面。紙のような一枚が折り畳まれて origami になる。
//
// A single sheet, folded along two creases into three triangular facets, each
// a different plane of colour. The folds open and close; the light changes
// across the creases because the facets face different ways.
//
// substitute() answers a bent region with the whole folded sheet, at sheet
// scale, so the creases and the facets survive.

(function () {
  "use strict";
  const W = 1280, H = 720;

  const FACET = [[196, 118, 88], [214, 168, 96], [168, 142, 116], [226, 202, 156]];
  const CREASE = [92, 62, 48];

  function render(ctx, x, y, w, h, phase) {
    const open = 0.5 + 0.5 * Math.sin(phase * Math.PI * 2);
    const cx = x + w * 0.5, cy = y + h * 0.52;
    // the facets are the material's whole form: they have to reach the
    // region's corners, or the character is cut open where the material does
    // not reach
    const s = Math.max(w, h);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(w / s, h / s);
    // three facets meeting at a point, opening and closing
    const spread = 0.35 + open * 0.85;
    const pts = [
      [-s * 0.42 * spread, -s * 0.30],
      [s * 0.40 * spread, -s * 0.36],
      [s * 0.05 * spread, s * 0.40],
      [0, 0],
    ];
    for (let i = 0; i < 3; i++) {
      const a = pts[i], b = pts[(i + 1) % 3];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.closePath();
      const c = FACET[i % FACET.length];
      ctx.fillStyle = "rgba(" + c[0] + "," + c[1] + "," + c[2] + ",0.94)";
      ctx.fill();
      ctx.strokeStyle = "rgba(" + CREASE[0] + "," + CREASE[1] + "," + CREASE[2] + ",0.8)";
      ctx.lineWidth = Math.max(1, s * 0.006);
      ctx.stroke();
    }
    // the sheet's outer edge, catching the light
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.lineTo(pts[1][0], pts[1][1]);
    ctx.lineTo(pts[2][0], pts[2][1]);
    ctx.closePath();
    ctx.strokeStyle = "rgba(250,238,214,0.5)";
    ctx.lineWidth = Math.max(1, s * 0.005);
    ctx.stroke();
    ctx.restore();
  }

  window.MATERIAL = {
    id: "fold-plane",
    width: W, height: H,
    palette: { facet: FACET, crease: CREASE },
    draw(ctx, phase) {
      ctx.fillStyle = "#efe7d8";
      ctx.fillRect(0, 0, W, H);
      render(ctx, W * 0.2, H * 0.1, W * 0.6, H * 0.8, phase);
    },
    substitute(ctx, spec, phase) { render(ctx, spec.x, spec.y, spec.w, spec.h, phase); },
  };
})();
