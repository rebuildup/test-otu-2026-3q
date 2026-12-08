// woven-cloth-field
// A handwoven panel, seen close up, filling the whole frame.
//
// Generative rule
//   - The cloth is a plain weave: vertical warps on a 16 px pitch, horizontal
//     weft picks on the same pitch, over-and-under in a strict checker.
//   - A wind crosses the cloth as a travelling swell. The swell is a single
//     plane wave (one wavelength diagonally across the frame); the surface
//     height at a point is that wave, the cloth's local slope follows it, and
//     the lighting of every thread is read off the slope. So the light on the
//     cloth does not move on its own: it moves because the cloth moved.
//   - The weave is not even. Density falls off towards the lower right, so
//     the cloth opens up and the warp shows through more there.
//   - One weft end has come loose and lies curled on the surface.
//
// Motion law: everything is a pure function of the phase. One swell crosses
// the cloth per period, travelling along the diagonal, so the sequence closes
// on itself.
//
// Visual language: unbleached wool warp, indigo weft, one vermilion weft end.
// Thread roundness is drawn with a highlight band and a shadow band rather
// than an outline, so the cloth reads as cloth and not as a grid of rules.

(function () {
  const W = 1280;
  const H = 720;
  const PERIOD = 1968;

  const GROUND = "#2b2117"; // what shows between the threads
  const WARP_HEX = "#b09868";
  const WEFT_HEX = "#2c4668";
  const ACC_HEX = "#b3402f";

  // The tone palette the reconstruction draws from: 0 weft, 1 warp, 2 accent.
  const THREADS = [WEFT_HEX, WARP_HEX, ACC_HEX];

  const PITCH = 16;
  const WARP_W = 8;
  const WEFT_H = 11;

  // The swell: one wavelength across the diagonal, amplitude in px.
  const LX = 560;
  const LY = 860;
  const AMP = 22;

  // ---------------------------------------------------------------- colour
  function rgb(hex) {
    const v = parseInt(hex.slice(1), 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }
  const CACHE = {};
  function mixHex(a, b, t) {
    const A = rgb(a);
    const B = rgb(b);
    const m = (i) => Math.round(A[i] + (B[i] - A[i]) * t);
    return "#" + [m(0), m(1), m(2)].map((v) => v.toString(16).padStart(2, "0")).join("");
  }
  function tone(hex, k, a) {
    const key = hex + "|" + k.toFixed(3);
    let c = CACHE[key];
    if (!c) {
      const b = rgb(hex);
      c = [
        Math.max(0, Math.min(255, b[0] * k)),
        Math.max(0, Math.min(255, b[1] * k)),
        Math.max(0, Math.min(255, b[2] * k)),
      ];
      CACHE[key] = c;
    }
    return "rgba(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + "," + (a === undefined ? 1 : a) + ")";
  }

  // ---------------------------------------------------------------- wave
  function wavePhase(x, y, phase) {
    return 2 * Math.PI * (x / LX + y / LY) - 2 * Math.PI * phase;
  }
  function waveH(x, y, phase) {
    return AMP * Math.sin(wavePhase(x, y, phase));
  }
  // Light factor read from the local slope of the swell.
  function lit(x, y, phase) {
    return 0.74 + 0.52 * Math.cos(wavePhase(x, y, phase));
  }

  // ---------------------------------------------------------------- primitives
  // A warp thread: a vertical band with a rounded cross-section, drawn as a
  // body plus a highlight band and a shadow band.
  function drawWarp(ctx, x, y, w, h, hex, k) {
    ctx.fillStyle = tone(hex, k * 0.86);
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = tone(hex, k * 1.16, 0.85);
    ctx.fillRect(x + w * 0.2, y, w * 0.34, h);
    ctx.fillStyle = tone(hex, k * 0.6, 0.55);
    ctx.fillRect(x + w * 0.74, y, w * 0.26, h);
  }

  // A weft pick: a horizontal band with a rounded cross-section.
  function drawPick(ctx, x, y, w, h, hex, k) {
    ctx.fillStyle = tone(hex, k * 0.88);
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = tone(hex, k * 1.18, 0.85);
    ctx.fillRect(x, y + h * 0.16, w, h * 0.3);
    ctx.fillStyle = tone(hex, k * 0.62, 0.5);
    ctx.fillRect(x, y + h * 0.68, w, h * 0.32);
  }

  // A loose weft end lying on the cloth: a tapered strand that runs down and
  // curls back on itself. The shape is fixed in normalised coordinates so the
  // same curve can be laid into any box.
  const SLIP_PATH = [
    [0.04, 0.0], [0.1, 0.14], [0.14, 0.3], [0.17, 0.46], [0.2, 0.6],
    [0.3, 0.73], [0.45, 0.83], [0.62, 0.9], [0.79, 0.93], [0.92, 0.88],
    [0.97, 0.78], [0.95, 0.68], [0.9, 0.66],
  ];
  function drawSlip(ctx, x, y, w, h, hex, k, shadow) {
    const n = SLIP_PATH.length;
    const pts = SLIP_PATH.map((p) => ({ x: x + p[0] * w, y: y + p[1] * h }));
    const off = shadow ? Math.max(2, h * 0.012) : 0;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (shadow) {
      ctx.strokeStyle = "rgba(12,8,5,0.34)";
      ctx.lineWidth = Math.max(2, h * 0.05);
      ctx.beginPath();
      ctx.moveTo(pts[0].x + off, pts[0].y + off);
      for (let i = 1; i < n; i++) ctx.lineTo(pts[i].x + off, pts[i].y + off);
      ctx.stroke();
      return;
    }
    // body
    ctx.strokeStyle = tone(hex, k * 0.9);
    ctx.lineWidth = Math.max(1.8, h * 0.045);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < n; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
    // the lit side of the strand
    ctx.strokeStyle = tone(hex, k * 1.25, 0.75);
    ctx.lineWidth = Math.max(0.8, h * 0.014);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y - h * 0.01);
    for (let i = 1; i < n; i++) ctx.lineTo(pts[i].x, pts[i].y - h * 0.01);
    ctx.stroke();
    // the loose end flicks up
    ctx.strokeStyle = tone(hex, k * 0.78);
    ctx.lineWidth = Math.max(1.1, h * 0.024);
    ctx.beginPath();
    ctx.moveTo(pts[n - 1].x, pts[n - 1].y);
    ctx.lineTo(pts[n - 1].x + w * 0.015, pts[n - 1].y - h * 0.055);
    ctx.stroke();
  }

  // A small knot: a pellet of thread wound a few times.
  function drawKnot(ctx, x, y, w, h, hex, k) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const r = Math.min(w, h) * 0.5;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.5);
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = tone(hex, k * (i === 1 ? 1.22 : 0.9));
      ctx.lineWidth = Math.max(1.2, r * 0.34);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * (0.95 - i * 0.16), r * (0.6 - i * 0.08), 0.25 * i, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- the cloth
  // Small seeded jitter so the threads are not machine-perfect.
  function jitter(c, salt) {
    const v = Math.sin(c * 12.9898 + salt * 78.233) * 43758.5453;
    return v - Math.floor(v);
  }

  function drawCloth(ctx, phase) {
    ctx.fillStyle = GROUND;
    ctx.fillRect(0, 0, W, H);

    const cols = Math.ceil(W / PITCH);
    const rows = Math.ceil(H / PITCH);
    const SEG = 24; // vertical segments per warp, so the swell shows

    // The weave opens towards the lower right: there the weft loses its dye
    // and the weft thread itself thins, so the cloth's density falls off.
    const openness = (x, y) => Math.min(1, Math.max(0, (x / W) * 0.5 + (y / H) * 0.5));

    // 1. the warps, in segments, so the swell's slope lights them
    for (let c = 0; c <= cols; c++) {
      const x = c * PITCH + (jitter(c, 1) - 0.5) * 2.4;
      if (x > W + PITCH) break;
      const j = jitter(c, 2);
      const hex = WARP_HEX;
      for (let s = 0; s < SEG; s++) {
        const y0 = (s / SEG) * H;
        const y1 = ((s + 1) / SEG) * H;
        const k = lit(x, (y0 + y1) / 2, phase) * (0.9 + j * 0.2);
        const dx = waveH(x, (y0 + y1) / 2, phase) * 0.42;
        drawWarp(ctx, x + dx - WARP_W / 2, y0, WARP_W, y1 - y0 + 0.6, hex, k);
      }
    }

    // 2. the picks, over the warps
    for (let r = 0; r <= rows; r++) {
      const y = r * PITCH + PITCH * 0.5 + (jitter(r, 3) - 0.5) * 1.8;
      if (y > H + PITCH) break;
      const j = jitter(r, 4);
      const x0 = -PITCH;
      const x1 = W + PITCH;
      for (let s = 0; s < 24; s++) {
        const xa = x0 + ((x1 - x0) * s) / 24;
        const xb = x0 + ((x1 - x0) * (s + 1)) / 24;
        const cx = (xa + xb) / 2;
        const o = openness(cx, y);
        const hex = mixHex(WEFT_HEX, WARP_HEX, o * 0.62);
        const k = lit(cx, y, phase) * (0.9 + j * 0.18);
        const dy = waveH(cx, y, phase);
        const th = WEFT_H * (1 - 0.42 * o);
        drawPick(ctx, xa, y - th / 2 + dy * 0.3, xb - xa + 0.6, th, hex, k);
      }
    }

    // 3. where the warp comes over the weft, the warp is drawn again on top
    for (let c = 0; c <= cols; c++) {
      const x = c * PITCH + (jitter(c, 1) - 0.5) * 2.4;
      if (x > W + PITCH) break;
      const j = jitter(c, 2);
      const hex = WARP_HEX;
      for (let r = 0; r <= rows; r++) {
        if ((c + r) % 2 !== 0) continue;
        const y = r * PITCH + PITCH * 0.5 + (jitter(r, 3) - 0.5) * 1.8;
        if (y > H + PITCH) break;
        const k = lit(x, y, phase) * (0.9 + j * 0.2);
        const dx = waveH(x, y, phase) * 0.42;
        drawWarp(ctx, x + dx - WARP_W / 2, y - PITCH * 0.5, WARP_W, PITCH, hex, k);
      }
    }

    // 4. a loose weft end lies curled on the surface, in the lower right
    drawSlip(ctx, W * 0.70, H * 0.16, W * 0.24, H * 0.66, ACC_HEX, 0.95, true);
    drawSlip(ctx, W * 0.70, H * 0.16, W * 0.24, H * 0.66, ACC_HEX, 0.95, false);
  }

  // ---------------------------------------------------------------- frame
  function draw(ctx, phase) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawCloth(ctx, phase);
  }

  // ---------------------------------------------------------------- rebuild
  // The character is rebuilt by laying this cloth's own threads on the
  // character's strokes: a horizontal stroke takes a weft pick, a vertical
  // stroke takes a warp, the long descending curve takes the loose weft end,
  // and the small diagonal tick takes a knot.
  function reconstruct(ctx, boxes, phase) {
    for (const b of boxes || []) {
      const hex = THREADS[(b.tone | 0) % THREADS.length];
      const kind = b.kind || "pick";
      if (kind === "warp") {
        drawWarp(ctx, b.x, b.y, b.w, b.h, hex, 1);
      } else if (kind === "slip") {
        drawSlip(ctx, b.x, b.y, b.w, b.h, hex, 1);
      } else if (kind === "knot") {
        drawKnot(ctx, b.x, b.y, b.w, b.h, hex, 1);
      } else if (kind === "diag") {
        // a diagonal stroke: the pick is laid along the box's diagonal
        const s = b.slope || 0;
        const x0 = s >= 0 ? b.x : b.x + b.w;
        const y0 = s >= 0 ? b.y : b.y + b.h;
        const x1 = s >= 0 ? b.x + b.w : b.x;
        const y1 = s >= 0 ? b.y + b.h : b.y;
        ctx.save();
        ctx.translate(x0, y0);
        ctx.rotate(Math.atan2(y1 - y0, x1 - x0));
        drawPick(ctx, 0, -b.h / 2, Math.hypot(x1 - x0, y1 - y0), b.h, hex, 1);
        ctx.restore();
      } else {
        drawPick(ctx, b.x, b.y, b.w, b.h, hex, 1);
      }
    }
  }

  window.MATERIAL = {
    id: "woven-cloth-field",
    width: W,
    height: H,
    palette: { ground: GROUND, weft: WEFT_HEX, warp: WARP_HEX, accent: ACC_HEX },
    draw,
    reconstruct,
  };
})();
