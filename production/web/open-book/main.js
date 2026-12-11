// open-book — 一冊の開いた本。頁が捩れ、紙の重なりが呼吸する。
//
// The material is a whole book: two leaves, a spine, a curl of paper lifting
// at the fore-edge, and the shadow the near leaf throws on the far one. Its
// own expression is a book being read by no one, turning by itself.
//
// substitute() stands the whole book in a rectangular region. It is not a
// picture of a book inside a box: the book is the region, at book scale.

(function () {
  "use strict";
  const W = 1280, H = 720;

  function rgba(c, a) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  const PAPER = [242, 236, 222];
  const PAPER_SHADE = [206, 196, 176];
  const EDGE = [150, 132, 108];
  const BIND = [122, 54, 46];
  const LEAF = [214, 206, 188];

  // A page turning: one parameter, 0 = flat open, 1 = the fore-edge lifted.
  function leaf(ctx, cx, cy, w, h, dir, curl, phase) {
    const sway = Math.sin(phase * Math.PI * 2 + dir) * 0.5 + 0.5;
    const lift = curl * (0.35 + 0.65 * sway);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(dir, 1);
    // the leaf as a curved sheet: the top edge lifts toward the fore-edge
    const steps = 16;
    ctx.beginPath();
    ctx.moveTo(0, -h / 2);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = t * w;
      const y = -h / 2 - Math.sin(t * Math.PI) * h * 0.06 * lift;
      ctx.lineTo(x, y);
    }
    for (let i = steps; i >= 0; i--) {
      const t = i / steps;
      const x = t * w;
      const y = h / 2 - Math.sin(t * Math.PI) * h * 0.04 * lift - t * h * 0.02 * lift;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, rgba(PAPER, 1));
    g.addColorStop(0.55, rgba(lerp(0, 1, 0) ? PAPER : PAPER, 1));
    g.addColorStop(1, rgba(PAPER_SHADE, 1));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = rgba(EDGE, 0.5);
    ctx.lineWidth = Math.max(0.6, w * 0.004);
    ctx.stroke();
    // the ruled lines of the page, following the curl
    ctx.strokeStyle = rgba(EDGE, 0.16);
    ctx.lineWidth = Math.max(0.5, w * 0.0022);
    const lines = 9;
    for (let l = 1; l <= lines; l++) {
      const t = l / (lines + 1);
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = u * w;
        const y = -h / 2 + t * h - Math.sin(u * Math.PI) * h * 0.05 * lift;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // the block of pages under the leaf: the fore-edge, seen edge-on
    const blockH = h * 0.07;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = u * w;
      const y = h / 2 - Math.sin(u * Math.PI) * h * 0.04 * lift;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    for (let i = steps; i >= 0; i--) {
      const u = i / steps;
      const x = u * w;
      const y = h / 2 + blockH - Math.sin(u * Math.PI) * h * 0.04 * lift;
      if (i === steps) ctx.lineTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    const bg = ctx.createLinearGradient(0, h / 2, 0, h / 2 + blockH);
    bg.addColorStop(0, rgba(LEAF, 1));
    bg.addColorStop(1, rgba([168, 156, 136], 1));
    ctx.fillStyle = bg;
    ctx.fill();
    // the individual leaves in the block
    ctx.strokeStyle = rgba(EDGE, 0.3);
    ctx.lineWidth = Math.max(0.4, w * 0.0016);
    for (let l = 1; l < 5; l++) {
      const o = (blockH * l) / 5;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = u * w;
        const y = h / 2 + o - Math.sin(u * Math.PI) * h * 0.04 * lift;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function render(ctx, x, y, w, h, phase) {
    const curl = 0.35 + 0.3 * (0.5 + 0.5 * Math.sin(phase * Math.PI * 2));
    // the shadow the book casts
    ctx.save();
    const sh = ctx.createRadialGradient(x + w / 2, y + h * 0.86, h * 0.05, x + w / 2, y + h * 0.86, w * 0.55);
    sh.addColorStop(0, "rgba(30,24,16,0.34)");
    sh.addColorStop(1, "rgba(30,24,16,0)");
    ctx.fillStyle = sh;
    ctx.fillRect(x, y, w, h);
    ctx.restore();

    // the spine, seen edge-on at the centre
    ctx.fillStyle = rgba(BIND, 0.9);
    ctx.fillRect(x + w / 2 - Math.max(1.4, w * 0.008), y + h * 0.06, Math.max(2.8, w * 0.016), h * 0.86);

    leaf(ctx, x + w / 2, y + h * 0.48, w * 0.48, h * 0.84, -1, curl, phase);
    leaf(ctx, x + w / 2, y + h * 0.48, w * 0.48, h * 0.84, 1, curl * 0.75, phase + 0.35);

    // the fore-edge of the turning leaf catching the light
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = rgba([255, 250, 236], 0.8);
    ctx.lineWidth = Math.max(1, w * 0.006);
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + h * 0.08);
    ctx.quadraticCurveTo(x + w * 0.72, y + h * 0.12, x + w * 0.93, y + h * 0.3);
    ctx.stroke();
    ctx.restore();
  }

  window.MATERIAL = {
    id: "open-book",
    width: W, height: H,
    palette: { paper: PAPER, shade: PAPER_SHADE, bind: BIND },
    draw(ctx, phase) { render(ctx, 0, 0, W, H, phase); },
    substitute(ctx, spec, phase) {
      // Each piece of the unit is one OPEN BOOK, standing on that piece's own
      // ink. The book is the material's whole form, so it is not shrunk to fit
      // a strip of the character: it keeps its own proportions and its own
      // binding, and the character's part is where it stands.
      const groups = spec.groups || [];
      if (spec.mode === "group") {
        for (let i = 0; i < groups.length; i++) {
          const g = groups[i];
          render(ctx, g.x, g.y, g.w, g.h, phase + i * 0.17);
        }
        return;
      }
      render(ctx, spec.x, spec.y, spec.w, spec.h, phase);
    },
  };
})();
