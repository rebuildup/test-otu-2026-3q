// bit-counter — 4段のフリップフロップを直列に繋いだ非同期式のカウンタ。
//
// Four modules, each a lit lamp and a square wave of its own. The clocks are
// NOT the same: stage k inverts on every 2^k of the fastest clock, so the
// four lamps ripple through the row rather than switching together.
//
// substitute() answers a set of four points with four modules: the module is
// the whole unit, one module per point, at module scale.

(function () {
  "use strict";
  const W = 1280, H = 720;

  function rgba(c, a) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; }

  const BODY = [20, 24, 28];
  const BODY_LIT = [34, 41, 46];
  const EDGE = [64, 74, 82];
  const LAMP_OFF = [58, 40, 30];
  const LAMP_ON = [255, 168, 72];
  const WAVE = [122, 226, 178];
  const AMBER = [232, 106, 92];

  // stage k: the inversion interval is 2^k clocks; the OUTPUT waveform's
  // period is twice that.
  function stageState(k, phase) {
    const clocks = phase * 64;
    const interval = Math.pow(2, k);
    const inv = Math.floor(clocks / interval);
    const bit = inv % 2;
    const since = clocks % interval;
    const half = interval / 2;
    const level = (clocks % (interval * 2)) < half ? 0 : 1;
    const flash = since < 0.35 ? 1 - since / 0.35 : 0;
    return { bit, level, flash, angle: Math.PI + Math.PI * inv };
  }

  function module(ctx, x, y, w, h, k, phase) {
    const st = stageState(k, phase);
    ctx.save();
    // housing
    ctx.fillStyle = rgba(BODY, 1);
    ctx.beginPath();
    const r = Math.min(w, h) * 0.08;
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba(EDGE, 0.85);
    ctx.lineWidth = Math.max(0.8, w * 0.012);
    ctx.stroke();
    // the state plate: a lit rectangle reading 0 or 1
    const pw = w * 0.34, ph = h * 0.3;
    const px = x + w * 0.08, py = y + h * 0.16;
    ctx.fillStyle = rgba([6, 10, 9], 1);
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = st.bit ? rgba(LAMP_ON, 0.85) : rgba([124, 226, 178], 0.35);
    ctx.lineWidth = Math.max(0.6, w * 0.008);
    ctx.strokeRect(px, py, pw, ph);
    ctx.fillStyle = st.bit ? rgba(LAMP_ON, 0.95) : rgba([124, 226, 178], 0.5);
    ctx.font = "600 " + Math.round(ph * 0.7) + "px ui-monospace, Menlo, Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(st.bit ? "1" : "0", px + pw / 2, py + ph / 2);
    // the lamp
    const lr = Math.max(1.5, Math.min(w, h) * 0.06);
    ctx.beginPath();
    ctx.arc(x + w * 0.62, y + h * 0.31, lr, 0, Math.PI * 2);
    ctx.fillStyle = st.bit ? rgba(LAMP_ON, 0.95) : rgba(LAMP_OFF, 0.95);
    ctx.fill();
    if (st.flash > 0) {
      ctx.beginPath();
      ctx.arc(x + w * 0.62, y + h * 0.31, lr + st.flash * lr * 1.8, 0, Math.PI * 2);
      ctx.fillStyle = rgba(LAMP_ON, 0.28 * st.flash);
      ctx.fill();
    }
    // the output waveform
    ctx.strokeStyle = rgba(WAVE, 0.9);
    ctx.lineWidth = Math.max(0.7, w * 0.009);
    ctx.beginPath();
    const wy = y + h * 0.72, wx = x + w * 0.08, ww = w * 0.84, wh = h * 0.16;
    const period = Math.pow(2, k) * 2;
    const steps = 64;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const c = t * (phase * 64);
      const lvl = Math.floor(c) % (period * 2) < period ? 0 : 1;
      const px2 = wx + t * ww;
      const py2 = wy + (lvl ? 0 : wh);
      if (i === 0) ctx.moveTo(px2, py2); else ctx.lineTo(px2, py2);
    }
    ctx.stroke();
    ctx.restore();
  }

  function render(ctx, x, y, w, h, phase) {
    module(ctx, x, y, w, h, 0, phase);
  }

  window.MATERIAL = {
    id: "bit-counter",
    width: W, height: H,
    palette: { body: BODY, wave: WAVE, lamp: LAMP_ON },
    draw(ctx, phase) {
      ctx.fillStyle = "#070a09";
      ctx.fillRect(0, 0, W, H);
      const n = 4;
      const gap = W * 0.018;
      const cw = (W * 0.72 - gap * (n - 1)) / n;
      const ox = W * 0.14, oy = H * 0.3;
      for (let i = 0; i < n; i++) {
        module(ctx, ox + i * (cw + gap), oy, cw, H * 0.4, i, phase + i * 0.11);
      }
    },
    substitute(ctx, spec, phase) {
      const n = spec.mode === "group" ? Math.max(1, spec.count || 1) : 1;
      if (n === 1) { module(ctx, spec.x, spec.y, spec.w, spec.h, 0, phase); return; }
      const gap = spec.w * 0.07;
      const cw = (spec.w - gap * (n - 1)) / n;
      for (let i = 0; i < n; i++) {
        module(ctx, spec.x + i * (cw + gap), spec.y, cw, spec.h, i, phase + i * 0.11);
      }
    },
  };
})();
