// press-ribbon
// A press lays long ribbons of ink onto a sheet of paper.
//
// GENERATIVE RULE
//   The sheet carries a set of long PLATES. A plate is not a rectangle: its
//   two edges wander, and the wander travels ALONG the plate at a constant
//   speed. On top of that, every plate carries the fine TOOTH of the printing
//   surface, and the tooth travels along the plate as well, so the sheet
//   reads as running under a fixed press rather than as a static pattern.
//
// MOTION LAW
//   Two motions, both pure functions of the phase:
//   (1) TRAVEL -- the tooth of every plate slides along the plate's length.
//       One tooth pitch per plate per cycle; the pattern is exactly
//       periodic, so the loop closes without a seam.
//   (2) PRESSURE -- the roller comes down, holds, and lifts. Pressure opens
//       the plate's edges (the ink spreads), deepens the ink, and sharpens
//       the tooth. This is the only thing that changes the density.
//
// The ink is printed: overlapping plates multiply into each other, which is
// what makes the crossings darker. There is no object in the frame -- the
// sheet and the plates fill it.

(function () {
  const W = 1280;
  const H = 720;
  const TAU = Math.PI * 2;

  const PAPER = "#efe7d7";
  const INDIGO = "#6f7cc0";
  const VERMILION = "#dd8460";
  const OCHRE = "#d9b569";

  const PERIOD = 1968;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // --------------------------------------------------------------- the press
  // Each plate: a centre, a direction, a width, an ink and a seed for the
  // wander. The plate nearest the horizontal is printed with the accent ink.
  // The plates sit at fixed PERPENDICULAR offsets from the origin, so the
  // parallel family never overlaps itself: the paper between the bands is
  // what makes it a print rather than a wash.
  const PLATES = [
    { cx: 640, cy: -23, ang: -0.13, wid: 40, ink: VERMILION, seed: 0.4, teeth: 1 },
    { cx: 640, cy: 71, ang: -0.13, wid: 86, ink: INDIGO, seed: 0.4, teeth: 2 },
    { cx: 640, cy: 176, ang: -0.13, wid: 62, ink: INDIGO, seed: 0.4, teeth: 1 },
    { cx: 640, cy: 299, ang: -0.13, wid: 118, ink: INDIGO, seed: 0.4, teeth: 2 },
    { cx: 640, cy: 414, ang: -0.13, wid: 50, ink: INDIGO, seed: 0.4, teeth: 1 },
    { cx: 640, cy: 484, ang: -0.13, wid: 34, ink: VERMILION, seed: 0.4, teeth: 1 },
    { cx: 640, cy: 580, ang: -0.13, wid: 92, ink: INDIGO, seed: 0.4, teeth: 2 },
    { cx: 180, cy: 40, ang: 0.44, wid: 16, ink: OCHRE, seed: 2.4, teeth: 1 },
    { cx: 1020, cy: 680, ang: 0.44, wid: 16, ink: OCHRE, seed: 2.4, teeth: 1 },
  ];


  // The pressure curve: down, hold, up.
  function pressure(p) {
    return smooth(0.0, 0.46, p) * (1 - smooth(0.6, 0.99, p));
  }

  // --------------------------------------------------------------- the sheet
  let sheetCache = null;
  function buildSheet() {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");
    const rng = mulberry32(881201);

    g.fillStyle = PAPER;
    g.fillRect(0, 0, W, H);

    // uneven pulp: soft blotches of tone
    for (let i = 0; i < 26; i++) {
      const x = rng() * W;
      const y = rng() * H;
      const r = 120 + rng() * 300;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      const a = 0.02 + rng() * 0.03;
      grd.addColorStop(0, rng() < 0.5 ? `rgba(120,102,72,${a})` : `rgba(255,252,240,${a * 1.4})`);
      grd.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grd;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }

    // fibres
    g.globalAlpha = 0.07;
    for (let i = 0; i < 5200; i++) {
      const x = rng() * W;
      const y = rng() * H;
      const len = 2 + rng() * 7;
      const a = rng() * TAU;
      g.strokeStyle = rng() < 0.5 ? "#6d5c3d" : "#fffbee";
      g.lineWidth = 0.9;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      g.stroke();
    }
    g.globalAlpha = 1;

    return c;
  }
  const sheet = () => (sheetCache ||= buildSheet());

  // --------------------------------------------------------------- the ribbon
  // THE primitive. Everything the press prints is a ribbon: the long plates
  // in the sheet and the short segments that rebuild a character.
  //
  //   cx, cy   centre of the segment
  //   len      length along the segment
  //   wid      thickness across the segment
  //   ang      direction of travel
  //   ink      colour
  //   alpha    opacity of the ink
  //   p        phase
  //   seed     phase of this plate's wander
  //   s0       world coordinate of the segment along the plate, so that the
  //           tooth of the plate stays continuous between segments
  function drawRibbon(ctx, cx, cy, len, wid, ang, ink, alpha, p, seed, s0, teeth) {
    const press = pressure(p);
    const amp = wid * (0.022 + 0.05 * press);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);

    ctx.globalAlpha = alpha;
    ctx.fillStyle = ink;
    ctx.beginPath();
    const n = 240;
    for (let i = 0; i <= n; i++) {
      const t = -len / 2 + (len * i) / n;
      const y = -wid / 2 + Math.sin((s0 + t) / 46 + seed + p * TAU) * amp;
      if (i === 0) ctx.moveTo(t, y);
      else ctx.lineTo(t, y);
    }
    for (let i = n; i >= 0; i--) {
      const t = -len / 2 + (len * i) / n;
      const y = wid / 2 + Math.sin((s0 + t) / 46 + seed + p * TAU) * amp;
      ctx.lineTo(t, y);
    }
    ctx.closePath();
    ctx.fill();

    // ink builds up along the edges of the band
    ctx.globalAlpha = alpha * 0.28;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // the tooth of the printing surface: fine paper-coloured ticks that
    // travel along the plate and break the ink up
    const pitch = 9;
    const travel = ((p * (teeth || 1)) % 1) * pitch;
    ctx.globalAlpha = alpha * (0.16 + 0.24 * press);
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let t = -len / 2 - pitch; t <= len / 2 + pitch; t += pitch) {
      const h = Math.sin(t * 0.37 + seed * 5.1);
      const tt = s0 + t + travel;
      const half = wid * (0.13 + 0.09 * h);
      const off = h * wid * 0.1;
      ctx.moveTo(tt, off - half);
      ctx.lineTo(tt, off + half);
    }
    ctx.stroke();

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // --------------------------------------------------------------- the sheet run
  function draw(ctx, phase) {
    const p = ((phase % 1) + 1) % 1;
    const press = pressure(p);

    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(sheet(), 0, 0);

    // the ink multiplies where two plates cross
    ctx.globalCompositeOperation = "multiply";
    const alpha = 0.78 + 0.18 * press;
    for (const pl of PLATES) {
      const dx = Math.cos(pl.ang);
      const dy = Math.sin(pl.ang);
      // world coordinate of the plate's centre along its own axis
      const s0 = pl.cx * dx + pl.cy * dy;
      drawRibbon(ctx, pl.cx, pl.cy, 2300, pl.wid, pl.ang, pl.ink, alpha, p, pl.seed, s0, pl.teeth);
    }
    ctx.globalCompositeOperation = "source-over";

    // the sheet moves under the press: a very faint travelling shade that
    // crosses the frame once a cycle
    const rx = ((p * 1.0) % 1) * (W + 1100) - 550;
    const grd = ctx.createLinearGradient(rx - 340, 0, rx + 340, 0);
    grd.addColorStop(0, "rgba(90,74,48,0)");
    grd.addColorStop(0.5, `rgba(90,74,48,${0.028 + 0.02 * press})`);
    grd.addColorStop(1, "rgba(90,74,48,0)");
    ctx.fillStyle = grd;
    ctx.fillRect(rx - 340, 0, 680, H);

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // --------------------------------------------------------------- placement
  // Stations along a stroke's centre-line, spread evenly by arc length.
  function stations(box) {
    const path = box.path;
    if (!path || path.length < 2) return null;
    const segs = [];
    let total = 0;
    for (let i = 0; i < path.length - 1; i++) {
      const d = Math.hypot(path[i + 1].x - path[i].x, path[i + 1].y - path[i].y);
      segs.push({
        a: path[i].a,
        d,
        x0: path[i].x,
        y0: path[i].y,
        x1: path[i + 1].x,
        y1: path[i + 1].y,
        s0: total,
      });
      total += d;
    }
    if (total <= 0) return null;
    const n = Math.max(1, box.count || Math.max(2, Math.round(total / 22)));
    const out = [];
    for (let k = 0; k < n; k++) {
      const s = (total * (k + 0.5)) / n;
      let seg = segs[segs.length - 1];
      for (const sg of segs) {
        if (s >= sg.s0 && s <= sg.s0 + sg.d) {
          seg = sg;
          break;
        }
      }
      const u = seg.d > 0 ? (s - seg.s0) / seg.d : 0;
      out.push({
        x: seg.x0 + (seg.x1 - seg.x0) * u,
        y: seg.y0 + (seg.y1 - seg.y0) * u,
        a: seg.a,
        pitch: total / n,
      });
    }
    return out;
  }

  // Which plate prints which stroke: the sheet passes under two plates, and
  // the upper plate carries the accent ink. A stroke belongs to the upper
  // plate when its middle sits above the middle of the whole sheet of
  // strokes. (This is the press's own rule, not a rule borrowed from the
  // character.)
  function accentBoxes(boxes) {
    const mid = boxes.map((b) => {
      if (b.path && b.path.length) {
        let sy = 0;
        for (const p of b.path) sy += p.y;
        return sy / b.path.length;
      }
      return b.y + b.h / 2;
    });
    const mean = mid.reduce((a, v) => a + v, 0) / (mid.length || 1);
    return boxes.map((_, i) => mid[i] < mean);
  }

  window.MATERIAL = {
    id: "press-ribbon",
    width: W,
    height: H,
    palette: { paper: PAPER, ink: INDIGO, accent: VERMILION },
    draw,

    // Rebuild the character out of this material: the character's own strokes
    // are printed with ribbons of ink, using the ribbon primitive above.
    reconstruct(ctx, boxes, phase) {
      const p = ((phase % 1) + 1) % 1;
      const press = pressure(p);
      const alpha = 0.78 + 0.18 * press;
      const accent = accentBoxes(boxes);

      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      boxes.forEach((b, bi) => {
        const ink = accent[bi] ? VERMILION : INDIGO;
        const st = stations(b);
        if (st) {
          for (const s of st) {
            const len = s.pitch * 1.4;
            const wid = (b.weight || 12) * 1.06;
            const s0 = s.x * Math.cos(s.a) + s.y * Math.sin(s.a);
            drawRibbon(ctx, s.x, s.y, len, wid, s.a, ink, alpha, p, bi * 1.37, s0, 1);
          }
          return;
        }
        // fallback: a straight stroke, laid out along the box
        const n = b.count || 3;
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) / n;
          const cx = b.along === "y" ? b.x + b.w / 2 : b.x + b.w * t;
          const cy = b.along === "y" ? b.y + b.h * t : b.y + b.h / 2;
          const ang = b.along === "y" ? Math.PI / 2 : 0;
          const len = (b.along === "y" ? b.h : b.w) / n;
          const s0 = cx * Math.cos(ang) + cy * Math.sin(ang);
          drawRibbon(ctx, cx, cy, len * 1.4, (b.weight || 12) * 1.06, ang, ink, alpha, p, bi * 1.37, s0, 1);
        }
      });
      ctx.globalCompositeOperation = "source-over";
      ctx.restore();
      ctx.globalAlpha = 1;
    },
  };
})();
