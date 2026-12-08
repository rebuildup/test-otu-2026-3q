// complex-map — generative rule
//
// A web is drawn on the complex plane and then PUSHED THROUGH A MAP. The
// map is the power map w = z^n, and the degree n is the parameter.
//
// The web is polar: twelve spokes from the origin and seven concentric
// circles. Under the map, a spoke at angle theta becomes a ray at angle
// n*theta, and a circle of radius r becomes a circle of radius r^n. Both
// consequences are visible at once:
//
//   * the twelve spokes fold onto n*12 directions, so the mesh acquires the
//     rotational order of the map;
//   * the circles bunch inward (r^n), because the map compresses the disc
//     toward its zero at the origin;
//   * the probe, which walks once around the SOURCE circle per period,
//     appears in the image running n times as fast.
//
// So the degree of the map is legible without a single label: you can count
// the spokes, see the radial compression, and watch the probe wind.
//
// The map's zero is marked at the origin by a small solid dot, and the
// source plane is shown as a small inset disc in the corner, with the
// probe's source position on it — so the correspondence between the two
// planes is visible rather than asserted.
//
// Nothing is labelled. The folding web, the winding probe and the changing
// order of the mesh are "complex mapping / degree transformation".
//
// Motion law: everything is a pure function of elapsed time t (ms) within a
// 2200 ms period, t = (performance.now() - t0) % PERIOD. The degree steps
// 1 -> 2 -> 3 -> 1 across the period, easing between values, and the mesh
// breathes with it. CSS carries no animation at all.

(function () {
  const W = 1280;
  const H = 720;
  const PERIOD = 2200;
  const TAU = Math.PI * 2;

  // the image plane (the main disc)
  const CX = 668;
  const CY = 336;
  const R = 286;

  // the source plane (the inset disc)
  const SX = 190;
  const SY = 566;
  const SR = 104;

  const SPOKES = 12;
  const CIRCLES = [0.14, 0.28, 0.42, 0.56, 0.7, 0.84, 1.0];

  const cv = document.getElementById("stage");
  const ctx = cv.getContext("2d");

  function smoothstep(a, b, x) {
    if (b === a) return x < a ? 0 : 1;
    const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return u * u * (3 - 2 * u);
  }
  const lerp = (a, b, u) => a + (b - a) * u;

  // -------------------------------------------------------------- the map
  // The degree, as a continuous function of the period.
  const SCHEDULE = [
    { t0: 0.0, t1: 0.2, a: 1, b: 1 },
    { t0: 0.2, t1: 0.33, a: 1, b: 2 },
    { t0: 0.33, t1: 0.52, a: 2, b: 2 },
    { t0: 0.52, t1: 0.64, a: 2, b: 3 },
    { t0: 0.64, t1: 0.83, a: 3, b: 3 },
    { t0: 0.83, t1: 0.93, a: 3, b: 1 },
    { t0: 0.93, t1: 1.0, a: 1, b: 1 },
  ];
  function degreeAt(p) {
    for (let i = 0; i < SCHEDULE.length; i++) {
      const s = SCHEDULE[i];
      if (p >= s.t0 && p < s.t1) {
        const u = s.t1 === s.t0 ? 0 : (p - s.t0) / (s.t1 - s.t0);
        return lerp(s.a, s.b, smoothstep(0, 1, u));
      }
    }
    return 1;
  }

  // How fast the degree is changing right now — used to fire a pulse.
  function rateAt(p) {
    const e = 0.004;
    return Math.abs(degreeAt(p + e) - degreeAt(p - e)) / (2 * e);
  }

  // -------------------------------------------------------------- drawing
  // The image of the polar web under w = z^n, drawn at (cx, cy) with the
  // given radius.
  function drawWeb(c, cx, cy, radius, n, opts) {
    const alpha = opts.alpha;
    const width = opts.width;
    const ink = opts.ink;

    // concentric circles: r -> r^n
    for (let i = 0; i < CIRCLES.length; i++) {
      const f = CIRCLES[i];
      const rr = radius * Math.pow(f, n);
      const strong = f === 1.0;
      c.save();
      c.strokeStyle = ink(alpha * (strong ? 1 : 0.55));
      c.lineWidth = strong ? width * 1.7 : width;
      c.beginPath();
      c.arc(cx, cy, rr, 0, TAU);
      c.stroke();
      c.restore();
    }

    // spokes: theta -> n*theta
    for (let k = 0; k < SPOKES; k++) {
      const th = (k / SPOKES) * TAU;
      const ang = th * n;
      // the spoke profile is r -> r^n, so the ray still reaches the rim
      const steps = 26;
      c.save();
      c.strokeStyle = ink(alpha * 0.72);
      c.lineWidth = width;
      c.beginPath();
      for (let s = 0; s <= steps; s++) {
        const f = s / steps;
        const rr = radius * Math.pow(f, n);
        const px = cx + Math.cos(ang) * rr;
        const py = cy + Math.sin(ang) * rr;
        if (s === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.stroke();
      c.restore();
    }
  }

  function render(t) {
    const p = t / PERIOD;
    const n = degreeAt(p);
    const rate = rateAt(p);

    ctx.clearRect(0, 0, W, H);

    // --- paper
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#f6f1e6");
    bg.addColorStop(0.55, "#f0eade");
    bg.addColorStop(1, "#e6ddcd");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // a soft vignette, so the sheet has a centre of interest
    const vig = ctx.createRadialGradient(CX, CY, 120, CX, CY, 780);
    vig.addColorStop(0, "rgba(255,255,255,0)");
    vig.addColorStop(1, "rgba(120,104,80,0.16)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    const INK = function (a) {
      return "rgba(38,44,72," + a + ")";
    };

    // --- the image plane: the web pushed through the map
    // A slow rigid rotation of the whole sheet keeps the picture alive.
    const spin = (t / PERIOD) * 0.09;
    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(spin);
    ctx.translate(-CX, -CY);

    // the disc's ground: a faint tint so the mapped region reads as a field
    const field = ctx.createRadialGradient(CX, CY, 10, CX, CY, R);
    field.addColorStop(0, "rgba(74,88,140,0.1)");
    field.addColorStop(0.7, "rgba(74,88,140,0.05)");
    field.addColorStop(1, "rgba(74,88,140,0.02)");
    ctx.fillStyle = field;
    ctx.beginPath();
    ctx.arc(CX, CY, R, 0, TAU);
    ctx.fill();

    drawWeb(ctx, CX, CY, R, n, { alpha: 0.5, width: 1.1, ink: INK });

    // the rim of the image plane
    ctx.strokeStyle = INK(0.75);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(CX, CY, R, 0, TAU);
    ctx.stroke();

    // the map's zero, at the origin
    ctx.fillStyle = INK(0.85);
    ctx.beginPath();
    ctx.arc(CX, CY, 3.4, 0, TAU);
    ctx.fill();

    // --- the probe: it walks once around the source circle per period, and
    // the image of it runs n times as fast
    const theta = (t / PERIOD) * TAU;
    const trail = [];
    const TRAIL = 26;
    for (let s = TRAIL; s >= 0; s--) {
      const tt = t - s * 26;
      const th = (tt / PERIOD) * TAU;
      const nn = degreeAt(((tt / PERIOD) % 1 + 1) % 1);
      const ang = th * nn;
      trail.push({
        x: CX + Math.cos(ang) * R,
        y: CY + Math.sin(ang) * R,
        a: 1 - s / TRAIL,
      });
    }

    ctx.lineCap = "round";
    for (let s = 1; s < trail.length; s++) {
      const f = s / trail.length;
      ctx.strokeStyle = "rgba(198,58,38," + (0.55 * f * f) + ")";
      ctx.lineWidth = 1.2 + 3.4 * f * f;
      ctx.beginPath();
      ctx.moveTo(trail[s - 1].x, trail[s - 1].y);
      ctx.lineTo(trail[s].x, trail[s].y);
      ctx.stroke();
    }

    const pAng = theta * n;
    const ppx = CX + Math.cos(pAng) * R;
    const ppy = CY + Math.sin(pAng) * R;
    ctx.save();
    ctx.shadowColor = "rgba(198,58,38,0.6)";
    ctx.shadowBlur = 16;
    ctx.fillStyle = "#c63a26";
    ctx.beginPath();
    ctx.arc(ppx, ppy, 6, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(ppx, ppy, 6, 0, TAU);
    ctx.stroke();

    ctx.restore();

    // --- a pulse ring, fired when the degree is changing
    if (rate > 0.5) {
      const pr = Math.min(1, rate / 6) * R;
      ctx.strokeStyle = "rgba(198,58,38," + (0.34 * Math.min(1, rate / 6)) + ")";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(CX, CY, pr, 0, TAU);
      ctx.stroke();
    }

    // --- the source plane: the inset disc
    ctx.save();
    ctx.fillStyle = "rgba(255,253,246,0.72)";
    ctx.beginPath();
    ctx.arc(SX, SY, SR, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = INK(0.55);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(SX, SY, SR, 0, TAU);
    ctx.stroke();

    // the source web: twelve spokes, a couple of circles
    ctx.strokeStyle = INK(0.34);
    ctx.lineWidth = 1;
    for (let k = 0; k < SPOKES; k++) {
      const ang = (k / SPOKES) * TAU;
      ctx.beginPath();
      ctx.moveTo(SX, SY);
      ctx.lineTo(SX + Math.cos(ang) * SR, SY + Math.sin(ang) * SR);
      ctx.stroke();
    }
    [0.5, 1.0].forEach(function (f) {
      ctx.strokeStyle = INK(f === 1 ? 0.45 : 0.22);
      ctx.beginPath();
      ctx.arc(SX, SY, SR * f, 0, TAU);
      ctx.stroke();
    });

    // the probe's source position
    const spx = SX + Math.cos(theta) * SR;
    const spy = SY + Math.sin(theta) * SR;
    ctx.fillStyle = "#c63a26";
    ctx.beginPath();
    ctx.arc(spx, spy, 4.6, 0, TAU);
    ctx.fill();
    ctx.restore();

    // --- the tie between the two planes: the probe's source and its image
    // are the same point in the map, drawn as one faint correspondence line
    ctx.save();
    ctx.setLineDash([3, 5]);
    ctx.strokeStyle = "rgba(198,58,38,0.32)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(spx, spy);
    ctx.quadraticCurveTo((spx + ppx) / 2, (spy + ppy) / 2 - 60, ppx, ppy);
    ctx.stroke();
    ctx.restore();
  }

  // ---- reconstruct ----------------------------------------------------
  // window.MATERIAL.reconstruct(ctx, boxes, phase): mini mapped webs
  // placed on glyph stroke boxes. Each element is a small polar web
  // pushed through w = z^n — the degree follows the material's own
  // schedule from the loop phase, spokes fold n-fold, circles bunch by
  // r^n, and a probe winds n times as fast around the rim.
  function reconstruct(ctx2, boxes, phase) {
    try {
      if (!boxes || !boxes.length) return;
      const nDeg = degreeAt(phase);
      const theta = phase * TAU;
      const ink = function (a) {
        return "rgba(38,44,72," + a + ")";
      };
      for (let b = 0; b < boxes.length; b++) {
        const box = boxes[b];
        if (!box) continue;
        const n = Math.floor(box.count || 0);
        const bw = box.w || 0;
        const bh = box.h || 0;
        if (n <= 0 || bw <= 0 || bh <= 0) continue;
        const alongY = box.along === "y";
        const step = (alongY ? bh : bw) / n;
        const rad = Math.min(step * 0.44, Math.min(bw, bh) * 0.44, 26);
        if (!(rad > 3)) continue;
        for (let i = 0; i < n; i++) {
          const f = n === 1 ? 0.5 : i / (n - 1);
          const ex = alongY ? box.x + bw * 0.5 : box.x + f * bw;
          const ey = alongY ? box.y + f * bh : box.y + bh * 0.5;

          // concentric contours: r -> r^n
          [0.55, 1.0].forEach(function (cf) {
            const rr = rad * Math.pow(cf, nDeg);
            ctx2.strokeStyle = ink(cf === 1.0 ? 0.6 : 0.32);
            ctx2.lineWidth = cf === 1.0 ? 1.5 : 1;
            ctx2.beginPath();
            ctx2.arc(ex, ey, rr, 0, TAU);
            ctx2.stroke();
          });

          // spokes: theta -> n*theta, profile r -> r^n
          for (let k = 0; k < 6; k++) {
            const ang = (k / 6) * TAU * nDeg;
            const ca = Math.cos(ang), sa = Math.sin(ang);
            ctx2.strokeStyle = ink(0.38);
            ctx2.lineWidth = 1;
            ctx2.beginPath();
            for (let s = 0; s <= 12; s++) {
              const ff = s / 12;
              const rr2 = rad * Math.pow(ff, nDeg);
              const px = ex + ca * rr2, py = ey + sa * rr2;
              if (s === 0) ctx2.moveTo(px, py);
              else ctx2.lineTo(px, py);
            }
            ctx2.stroke();
          }

          // the probe: source angle theta, image angle n*theta, with a
          // short winding trail like the material's
          const pa = theta * nDeg + i * 1.7;
          ctx2.strokeStyle = "rgba(198,58,38,0.45)";
          ctx2.lineWidth = 1.6;
          ctx2.lineCap = "round";
          ctx2.beginPath();
          for (let tr = 5; tr >= 0; tr--) {
            const ta = (theta - tr * 0.06) * nDeg + i * 1.7;
            const tx = ex + Math.cos(ta) * rad, ty = ey + Math.sin(ta) * rad;
            if (tr === 5) ctx2.moveTo(tx, ty);
            else ctx2.lineTo(tx, ty);
          }
          ctx2.stroke();
          const ppx = ex + Math.cos(pa) * rad, ppy = ey + Math.sin(pa) * rad;
          ctx2.fillStyle = "#c63a26";
          ctx2.beginPath();
          ctx2.arc(ppx, ppy, 2.6, 0, TAU);
          ctx2.fill();
          ctx2.strokeStyle = "rgba(255,255,255,0.85)";
          ctx2.lineWidth = 1;
          ctx2.beginPath();
          ctx2.arc(ppx, ppy, 2.6, 0, TAU);
          ctx2.stroke();
        }
      }
    } catch {
      /* reconstruct must never throw */
    }
  }

  window.MATERIAL = window.MATERIAL || {};
  window.MATERIAL.id = "complex-map";
  window.MATERIAL.reconstruct = reconstruct;

  const t0 = performance.now();
  function frame() {
    render((performance.now() - t0) % PERIOD);
    requestAnimationFrame(frame);
  }
  render(0);
  requestAnimationFrame(frame);
})();
