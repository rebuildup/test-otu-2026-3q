// ribbon-sweep — 一筆の連続。位相が流れる一本の帯。
//
// The material's own generative rule, independent of any character:
//
//   A single luminous ribbon traverses one unbroken path. Along its length the
//   colour phase shifts, so the head is cyan and the tail magenta, and the
//   shift travels along the ribbon as it moves. Four dimmer echoes trail the
//   carrier at fixed phase offsets — the same path, the same rule, a
//   different phase. That is 制御工学B's 位相差 made visible.
//
// The ribbon is drawn with a bloom (three passes of decreasing width and
// increasing alpha) rather than a flat stroke, so it reads as light on a
// dark ground rather than as a line in a diagram.
//
// reconstruct() places the SAME ribbon into a character's strokes: the
// material draws it, with its own primitives, so the reconstruction is made
// OF the material rather than of the character.

(function () {
  "use strict";

  const W = 1280;
  const H = 720;

  const CYAN = [96, 226, 255];
  const MAGENTA = [255, 92, 186];
  const FIELD = [8, 11, 26];

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }
  function mix(c1, c2, t) {
    return [
      Math.round(lerp(c1[0], c2[0], t)),
      Math.round(lerp(c1[1], c2[1], t)),
      Math.round(lerp(c1[2], c2[2], t)),
    ];
  }
  function rgba(c, a) {
    return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  }

  // Sample a quadratic Bezier.
  function quad(p0, p1, p2, n) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      pts.push([
        u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
        u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1],
      ]);
    }
    return pts;
  }

  // Sample a cubic Bezier. A bottom sweep that dips low and then RISES to a
  // tip cannot be a single quadratic -- the control point that would put the
  // low point where a character puts it also flattens the rise. So the sweep
  // is a cubic.
  function cubic(p0, p1, p2, p3, n) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      const a = u * u * u;
      const b = 3 * u * u * t;
      const c = 3 * u * t * t;
      const d = t * t * t;
      pts.push([
        a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
        a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1],
      ]);
    }
    return pts;
  }

  // The ribbon is a polyline with a colour that shifts along its length.
  // `phase` moves the shift; `offset` shifts the whole path (the echoes).
  function ribbon(ctx, pts, { width = 9, phase = 0, offset = 0, alpha = 1, glow = 1 } = {}) {
    const n = pts.length;
    if (n < 2) return;
    // three passes: wide and faint, then narrow and bright
    const passes = [
      { w: width * 3.4, a: 0.1 * alpha * glow },
      { w: width * 1.7, a: 0.26 * alpha * glow },
      { w: width, a: 0.95 * alpha },
    ];
    for (const pass of passes) {
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (let i = 1; i < n; i++) {
        const t = (i - 1) / (n - 1);
        const col = mix(CYAN, MAGENTA, (t + phase + offset) % 1);
        ctx.strokeStyle = rgba(col, pass.a);
        ctx.lineWidth = pass.w;
        ctx.beginPath();
        ctx.moveTo(pts[i - 1][0], pts[i - 1][1]);
        ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();
      }
    }
  }

  // The carrier's own path: a single unbroken traversal across the frame —
  // down, then a long sweep to the right that rises as it goes.
  function carrierPath(reveal) {
    const full = quad(
      [196, 92],
      [212, 470],
      [640, 556],
      90,
    ).concat(
      quad([640, 556], [880, 606], [1132, 470], 70).slice(1),
    );
    const cut = Math.max(2, Math.round(full.length * reveal));
    return full.slice(0, cut);
  }

  // The path that reconstruct() draws for a set of stroke boxes.
  // `along: "y"` runs top to bottom, `along: "x"` runs left to right.
  // `curve: "sweep"` is a bottom sweep: it leaves the previous stroke low and
  // left, dips to the bottom about a third of the way across, and RISES to a
  // tip at the right. That shape was read off a measurement of the character
  // (the ink's lowest band spans the left third; the tip sits high on the
  // right), not assumed.
  function pathFromBoxes(boxes) {
    const pts = [];
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      const x0 = b.x;
      const y0 = b.y;
      const x1 = b.x + b.w;
      const y1 = b.y + b.h;
      let seg;
      if (b.along === "y") {
        // a slight lean to the left as it descends
        seg = quad([x0 + b.w * 0.7, y0], [x0 + b.w * 0.35, y0 + b.h * 0.55], [x0 + b.w * 0.28, y1], 40);
      } else if (b.curve === "sweep") {
        // a sweep that begins low on the left and climbs to a tip on the right
        seg = cubic(
          [x0 + b.w * 0.02, y0 + b.h * 0.92],
          [x0 + b.w * 0.26, y0 + b.h * 1.02],
          [x0 + b.w * 0.62, y0 + b.h * 0.82],
          [x0 + b.w * 0.97, y0 + b.h * 0.04],
          90,
        );
      } else {
        seg = [[x0, y0 + b.h * 0.5], [x1, y0 + b.h * 0.5]];
      }
      if (pts.length) seg = seg.slice(1);
      pts.push(...seg);
    }
    return pts;
  }

  function ground(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#0b1024");
    g.addColorStop(0.55, "#070a17");
    g.addColorStop(1, "#04050d");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // a soft light source upper-left, so the ground has a direction
    const src = ctx.createRadialGradient(230, 110, 20, 230, 110, 640);
    src.addColorStop(0, "rgba(120,190,255,0.13)");
    src.addColorStop(1, "rgba(120,190,255,0)");
    ctx.fillStyle = src;
    ctx.fillRect(0, 0, W, H);

    // a ground plane in the lower third: the space the ribbon travels over
    const plane = ctx.createLinearGradient(0, H * 0.58, 0, H);
    plane.addColorStop(0, "rgba(30,44,86,0)");
    plane.addColorStop(0.35, "rgba(26,38,78,0.5)");
    plane.addColorStop(1, "rgba(12,16,38,0.85)");
    ctx.fillStyle = plane;
    ctx.fillRect(0, H * 0.58, W, H * 0.42);

    // the plane's edge, catching the light
    const edge = ctx.createLinearGradient(0, 0, W, 0);
    edge.addColorStop(0, "rgba(150,200,255,0)");
    edge.addColorStop(0.28, "rgba(150,200,255,0.16)");
    edge.addColorStop(0.72, "rgba(200,120,255,0.10)");
    edge.addColorStop(1, "rgba(150,200,255,0)");
    ctx.fillStyle = edge;
    ctx.fillRect(0, H * 0.585, W, 2);

    // mist bands — density without objects
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const y = 190 + i * 92;
      const band = ctx.createLinearGradient(0, y - 30, 0, y + 30);
      band.addColorStop(0, "rgba(150,190,255,0)");
      band.addColorStop(0.5, `rgba(150,190,255,${0.05 - i * 0.006})`);
      band.addColorStop(1, "rgba(150,190,255,0)");
      ctx.fillStyle = band;
      ctx.fillRect(0, y - 30, W, 60);
    }
    ctx.restore();
  }

  // sparse motes: a fine particle field, slowly drifting
  function motes(ctx, phase) {
    ctx.save();
    for (let i = 0; i < 90; i++) {
      const seed = (i * 9301 + 49297) % 233280;
      const r = seed / 233280;
      const x = (r * W + phase * 18 * (0.4 + r)) % W;
      const y = ((((i * 7919) % 233280) / 233280) * H + Math.sin(phase * 6.28 + i) * 9 + H) % H;
      const a = 0.05 + r * 0.16;
      ctx.fillStyle = `rgba(190,220,255,${a})`;
      const s = r > 0.86 ? 2.2 : 1.3;
      ctx.fillRect(x, y, s, s);
    }
    ctx.restore();
  }

  function draw(ctx, phase) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ground(ctx);
    motes(ctx, phase);

    // The ribbon is always present: the composition must read at every phase.
    // What travels is the colour phase along it, and the echoes' lag.
    const path = carrierPath(1);
    if (path.length > 2) {
      // four echoes at fixed phase offsets: the same rule, a different phase
      for (let e = 4; e >= 1; e--) {
        ribbon(ctx, path, { width: 5, phase, offset: e * 0.085, alpha: 0.3, glow: 0.7 });
      }
      ribbon(ctx, path, { width: 9, phase, offset: 0, alpha: 1, glow: 1 });
    }

    // a travelling highlight: the head of the phase, running the ribbon
    const head = path[Math.floor(((phase * 1.0) % 1) * (path.length - 1))] ?? path[0];
    const halo = ctx.createRadialGradient(head[0], head[1], 0, head[0], head[1], 150);
    halo.addColorStop(0, "rgba(210,240,255,0.22)");
    halo.addColorStop(1, "rgba(210,240,255,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);
  }

  // Place the material into a character's strokes. The material draws it, with
  // its own primitives — the character is the stencil, never the artwork.
  function reconstruct(ctx, boxes, phase) {
    const pts = pathFromBoxes(boxes);
    if (pts.length < 2) return;
    for (let e = 2; e >= 1; e--) {
      ribbon(ctx, pts, { width: 4, phase, offset: e * 0.1, alpha: 0.34, glow: 0.7 });
    }
    ribbon(ctx, pts, { width: 8, phase, offset: 0, alpha: 1, glow: 1 });
  }

  /**
   * Substitute the ribbon for a curved region.
   *
   * The ribbon's own form IS a band that carries a phase along a path, so the
   * only unit it can answer honestly is a curve — and it answers it with ONE
   * continuous band through the curve, not with fragments laid along it.
   */
  function substitute(ctx, spec, phase) {
    var boxes = spec.boxes || [];
    var pts = [];
    if (boxes.length) {
      // the boxes are the character's own strokes, in the order they are
      // written; the band runs through them as one path
      for (var i = 0; i < boxes.length; i++) {
        var b = boxes[i];
        var x0 = b.x, y0 = b.y, x1 = b.x + b.w, y1 = b.y + b.h;
        var seg;
        if (b.along === "y") {
          seg = quad([x0 + b.w * 0.7, y0], [x0 + b.w * 0.35, y0 + b.h * 0.55], [x0 + b.w * 0.28, y1], 40);
        } else if (b.curve === "sweep") {
          seg = cubic([x0 + b.w * 0.02, y0 + b.h * 0.2], [x0 + b.w * 0.15, y0 + b.h * 1.0],
                      [x0 + b.w * 0.55, y0 + b.h * 1.0], [x0 + b.w * 0.97, y0], 90);
        } else {
          seg = [[x0, y0 + b.h * 0.5], [x1, y0 + b.h * 0.5]];
        }
        if (pts.length) seg = seg.slice(1);
        pts = pts.concat(seg);
      }
    }
    if (pts.length < 2) {
      // no path: the band stands in for the region as its own arc
      pts = quad([spec.x, spec.y + spec.h * 0.9], [spec.x + spec.w * 0.35, spec.y + spec.h * 0.1],
                 [spec.x + spec.w, spec.y + spec.h * 0.6], 60);
    }
    for (var e = 2; e >= 1; e--) {
      ribbon(ctx, pts, { width: 4, phase: phase, offset: e * 0.1, alpha: 0.34, glow: 0.7 });
    }
    ribbon(ctx, pts, { width: 8, phase: phase, offset: 0, alpha: 1, glow: 1 });
  }

  window.MATERIAL = {
    id: "ribbon-sweep",
    width: W,
    height: H,
    palette: { cyan: CYAN, magenta: MAGENTA, field: FIELD },
    draw,
    reconstruct,
    substitute,
  };
})();
