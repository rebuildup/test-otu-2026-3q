// flow-lines
// A luminous flow field: streamlines of a time-varying vortex lattice drawn
// fresh every frame. Four vortices wander slow Lissajous orbits; wherever
// their streams cross, the line work knots into dense information. Speed
// along each segment drives colour — slow drift reads deep blue, fast
// swirl near a core warms toward amber. No glyphs, no labels, no text.
//
// Motion law: everything is a pure function of elapsed time t (ms) inside a
// 2000 ms period, t = (performance.now() - t0) % PERIOD. Streamlines are
// recomputed from fixed seeds each frame, so the piece is deterministic and
// the loop closes exactly at the period boundary.

(function () {
  const W = 1280;
  const H = 720;
  const PERIOD = 2000;

  const BG = "#0b1020";
  const INK_SLOW = [110, 170, 255];   // deep blue
  const INK_FAST = [255, 205, 110];   // warm amber

  // vortex seeds: anchor, orbit radii, phases, circulation sign
  const VORTICES = [
    { ax: 0.30, ay: 0.34, rx: 0.16, ry: 0.13, px: 0.0, py: 1.3, g: 1.0 },
    { ax: 0.68, ay: 0.30, rx: 0.12, ry: 0.17, px: 2.1, py: 0.4, g: -0.85 },
    { ax: 0.55, ay: 0.68, rx: 0.19, ry: 0.10, px: 4.0, py: 2.8, g: 0.7 },
    { ax: 0.22, ay: 0.74, rx: 0.10, ry: 0.15, px: 5.2, py: 1.1, g: -0.6 },
  ];
  const SOFT = 14000;      // core softening (px^2)
  const BASE_VX = 30;      // uniform drift, px/s
  const BASE_VY = -18;

  const canvas = document.getElementById("stage");
  const ctx = canvas.getContext("2d");

  function vortexPos(v, t) {
    const a = (t / PERIOD) * Math.PI * 2;
    return {
      x: (v.ax + v.rx * Math.sin(a + v.px)) * W,
      y: (v.ay + v.ry * Math.sin(2 * a + v.py)) * H,
    };
  }

  function velocity(x, y, cores) {
    let vx = BASE_VX, vy = BASE_VY;
    for (const c of cores) {
      const dx = x - c.x, dy = y - c.y;
      const r2 = dx * dx + dy * dy + SOFT;
      const k = c.g * 26000 / r2;   // px^2/s circulation scale
      vx += (-dy / Math.sqrt(r2)) * k * 40;
      vy += ( dx / Math.sqrt(r2)) * k * 40;
    }
    return { x: vx, y: vy };
  }

  function strokeFor(speed) {
    // speed ~ px/s; map 0..220 to ink ramp
    const u = Math.min(1, Math.max(0, (speed - 12) / 200));
    const r = Math.round(INK_SLOW[0] + (INK_FAST[0] - INK_SLOW[0]) * u);
    const g = Math.round(INK_SLOW[1] + (INK_FAST[1] - INK_SLOW[1]) * u);
    const b = Math.round(INK_SLOW[2] + (INK_FAST[2] - INK_SLOW[2]) * u);
    return { r, g, b, a: 0.4 + 0.6 * u };
  }

  function render(t) {
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);

    const cores = VORTICES.map((v) => ({ ...vortexPos(v, t), g: v.g }));

    // soft cores
    for (const c of cores) {
      const grd = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, 110);
      const warm = c.g > 0;
      grd.addColorStop(0, warm ? "rgba(255,205,120,0.4)" : "rgba(120,175,255,0.35)");
      grd.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 110, 0, Math.PI * 2);
      ctx.fill();
    }

    // streamlines from a jittered seed lattice
    const COLS = 17, ROWS = 10;
    const dt = 0.05; // s per integration step
    for (let i = 0; i < COLS; i++) {
      for (let j = 0; j < ROWS; j++) {
        let x = ((i + 0.5) / COLS) * W + Math.sin(i * 7.3 + j * 3.1) * 26;
        let y = ((j + 0.5) / ROWS) * H + Math.cos(i * 5.1 - j * 9.7) * 22;
        ctx.beginPath();
        ctx.moveTo(x, y);
        let speed = 0;
        const STEPS = 44;
        for (let s = 0; s < STEPS; s++) {
          const v = velocity(x, y, cores);
          speed = Math.hypot(v.x, v.y);
          // midpoint (RK2-lite) for smoother curves
          const mx = x + v.x * dt * 0.5, my = y + v.y * dt * 0.5;
          const vm = velocity(mx, my, cores);
          x += vm.x * dt;
          y += vm.y * dt;
          if (x < -30 || x > W + 30 || y < -30 || y > H + 30) break;
          const c = strokeFor(speed);
          ctx.strokeStyle = `rgba(${c.r},${c.g},${c.b},${c.a})`;
          ctx.lineWidth = 2.2;
          ctx.lineTo(x, y);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(x, y);
        }
      }
    }
  }

  const t0 = performance.now();
  function frame() {
    render((performance.now() - t0) % PERIOD);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
