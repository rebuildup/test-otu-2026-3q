// gyre-ellipse — 楕円の数理造形。扁平な環が三つ、互いを軸に据えてゆっくり回る。
//
// The material is one mass and three flattened rings on different axes, each
// turning at its own rate. It is a mathematical object that behaves like a
// gyroscope: the rings precess, the mass stays.
//
// substitute() answers a curved region with the whole gyroscope, scaled to the
// region, the rings still elliptical and still turning.

(function () {
  "use strict";
  const W = 1280, H = 720;

  const RING = [[168, 214, 208], [206, 178, 126], [148, 168, 198]];
  const MASS = [232, 214, 168];
  const AXIS = [96, 118, 128];

  function render(ctx, x, y, w, h, phase, weight) {
    const cx = x + w / 2, cy = y + h / 2;
    // The rings are as thick as the stroke they answer, and they reach the
    // edge of the ink they stand on. A hairline in place of a stroke does not
    // carry the character's weight, and the figure stops reading.
    const t = Math.max(2, weight || 0);
    const rx = Math.max(w * 0.44, t * 1.6);
    const ry = Math.max(h * 0.30, t * 1.6);
    ctx.save();
    ctx.strokeStyle = "rgba(" + AXIS[0] + "," + AXIS[1] + "," + AXIS[2] + ",0.55)";
    ctx.lineWidth = Math.max(0.8, w * 0.004);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + rx * 1.05, cy);
    ctx.stroke();
    for (let k = 0; k < 3; k++) {
      const spin = phase * Math.PI * 2 * (0.5 + k * 0.28) + k * 1.1;
      const tilt = -0.45 + k * 0.45;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tilt);
      ctx.scale(1, 0.32 + k * 0.16);
      ctx.rotate(spin);
      ctx.strokeStyle = "rgba(" + RING[k][0] + "," + RING[k][1] + "," + RING[k][2] + ",0.92)";
      ctx.lineWidth = t;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      // a bead riding the ring, so the turn is visible
      const a = spin;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rx, Math.sin(a) * ry, Math.max(1.6, w * 0.008), 0, Math.PI * 2);
      ctx.fillStyle = "rgba(" + RING[k][0] + "," + RING[k][1] + "," + RING[k][2] + ",1)";
      ctx.fill();
      ctx.restore();
    }
    // the mass at the centre
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(2, w * 0.018), 0, Math.PI * 2);
    ctx.fillStyle = "rgba(" + MASS[0] + "," + MASS[1] + "," + MASS[2] + ",1)";
    ctx.fill();
    ctx.restore();
  }

  window.MATERIAL = {
    id: "gyre-ellipse",
    width: W, height: H,
    palette: { rings: RING, mass: MASS },
    draw(ctx, phase) {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "#10161c");
      g.addColorStop(1, "#070a0d");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      render(ctx, W * 0.12, H * 0.12, W * 0.76, H * 0.76, phase);
    },
    substitute(ctx, spec, phase) {
      render(ctx, spec.x, spec.y, spec.w, spec.h, phase, spec.unitWeight);
    },
  };
})();
