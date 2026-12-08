// question-refine — generative rule
//
// A drill descends a column of six levels. Each level holds ONE question,
// drawn at a different level of generality — and the deeper the level, the
// more abstract the form that represents it:
//
//   L0  a heavily rippled spiral, two and a quarter turns   (raw, concrete)
//   L1  the same spiral, one and a half turns, ripples thinning
//   L2  a clean single-turn spiral
//   L3  half a turn, still smooth
//   L4  a single quarter-arc
//   L5  a single short mark
//
// All six are the SAME spiral, thinned as the question is refined, so the
// column reads top-to-bottom as one question losing detail: abstraction
// rising with depth.
//
// A level the drill has not reached yet is drawn as a restless scribble: the
// same path, but each control point is thrown around by a smooth noise
// field, so the question is visibly unresolved. When the drill passes, the
// figure converges onto its exact form, warms from cold grey to ember, and
// holds.
//
// REFERENCE DEPTH is the second half of the rule. Level i is bound back to
// every level j < i by a routed arc that bows out to the left and mirrors
// on the right. A deeper level therefore sits behind more context: the
// reference structure itself is stratified, and it thickens as the drill
// descends.
//
// Nothing is labelled. The drill, the resolving figures and the thickening
// reference arcs are "questioning, re-questioning, contextual reference".
//
// Motion law: everything is a pure function of elapsed time t (ms) within an
// 1840 ms period, t = (performance.now() - t0) % PERIOD. The drill descends
// over the first 60% of the period, holds at the bottom, then withdraws —
// and as it withdraws the levels release back to scribble, which closes the
// loop with no cut. CSS carries no animation at all.

(function () {
  const W = 1280;
  const H = 720;
  const PERIOD = 1840;
  const TAU = Math.PI * 2;

  const TOP = 92; // y of level 0
  const STEP = 100; // vertical distance between levels
  const BAND = 76; // height of one level's band
  const FIG_X = 640; // column centre
  const LEVELS = 6;
  const ARC_L = 470; // centre of the left arc family

  const cv = document.getElementById("stage");
  const ctx = cv.getContext("2d");

  function smoothstep(a, b, x) {
    if (b === a) return x < a ? 0 : 1;
    const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return u * u * (3 - 2 * u);
  }
  const lerp = (a, b, u) => a + (b - a) * u;

  // ---------------------------------------------------------------- forms
  // One spiral, drawn with progressively less of itself.
  function spiral(turns, r0, r1, rippleAmp, rippleFreq, phase, n) {
    const pts = [];
    for (let k = 0; k < n; k++) {
      const u = n === 1 ? 0 : k / (n - 1);
      const ang = phase + u * TAU * turns;
      const r = r0 + r1 * u + rippleAmp * Math.sin(u * rippleFreq * TAU);
      pts.push({ x: Math.cos(ang) * r, y: Math.sin(ang) * r * 0.95 });
    }
    return pts;
  }

  const FORMS = [
    spiral(2.25, 5, 42, 2.6, 13, 2.1, 190), // L0  dense, rippled
    spiral(1.5, 6, 39, 1.4, 8, 2.3, 170), // L1  coarser
    spiral(1.0, 8, 36, 0, 0, 2.5, 150), // L2  clean spiral
    spiral(0.52, 12, 33, 0, 0, 2.7, 130), // L3  half a turn
    spiral(0.24, 20, 28, 0, 0, 2.9, 90), // L4  a quarter arc
    spiral(0.11, 30, 16, 0, 0, 3.1, 40), // L5  a single mark
  ];

  // ---------------------------------------------------------------- drill
  const MAX_DEPTH = LEVELS + 0.35;
  function drillDepth(t) {
    const p = t / PERIOD;
    if (p < 0.6) {
      const u = p / 0.6;
      return MAX_DEPTH * Math.pow(u, 1.12);
    }
    if (p < 0.74) return MAX_DEPTH;
    const u = (p - 0.74) / 0.26;
    return MAX_DEPTH * (1 - smoothstep(0, 1, u));
  }

  // Lock amount of a level: 0 while the drill is above it, 1 once the drill
  // has passed it. Because the drill withdraws, the lock releases again.
  function lockOf(i, d) {
    return smoothstep(i + 0.05, i + 0.55, d);
  }

  // -------------------------------------------------------------- drawing
  function levelY(i) {
    return TOP + i * STEP;
  }

  // A smooth two-octave wobble: restless, but never jittery.
  function wobble(i, k, t) {
    return (
      Math.sin(t * 0.0112 + k * 1.9 + i * 3.3) * 0.62 +
      Math.sin(t * 0.0237 + k * 0.71 + i * 5.1) * 0.38
    );
  }

  function render(t) {
    const d = drillDepth(t);

    ctx.clearRect(0, 0, W, H);

    // --- ground: warm charcoal, with a soft pool of light down the column
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#18130e");
    bg.addColorStop(0.55, "#120e0b");
    bg.addColorStop(1, "#0a0807");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const pool = ctx.createRadialGradient(FIG_X, H / 2, 40, FIG_X, H / 2, 580);
    pool.addColorStop(0, "rgba(104,70,38,0.3)");
    pool.addColorStop(1, "rgba(104,70,38,0)");
    ctx.fillStyle = pool;
    ctx.fillRect(0, 0, W, H);

    // --- strata rules: the faint horizontal banding of the column
    for (let i = 0; i <= LEVELS; i++) {
      const y = levelY(i) - BAND / 2;
      ctx.strokeStyle = "rgba(128,100,72,0.12)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(180, y);
      ctx.lineTo(W - 180, y);
      ctx.stroke();
    }

    // --- the reference arcs: level i is bound back to every level j < i.
    // The arcs bow outward, so the deeper a level sits, the wider the bow
    // and the more arcs it carries: the reference depth is stratified.
    for (let i = 0; i < LEVELS; i++) {
      const li = lockOf(i, d);
      if (li <= 0.001) continue;
      for (let j = 0; j < i; j++) {
        const lj = lockOf(j, d);
        const lit = Math.min(li, lj);
        const yi = levelY(i);
        const yj = levelY(j);
        const reach = (i - j) / LEVELS;

        [-1, 1].forEach(function (sgn) {
          const edge = FIG_X + sgn * 58;
          const bow = (sgn < 0 ? -1 : 1) * (ARC_L - FIG_X) * (0.34 + 0.66 * reach);
          const cx = edge + bow;
          ctx.save();
          if (lit > 0.03) {
            ctx.shadowColor = "rgba(230,144,66,0.8)";
            ctx.shadowBlur = 11 * lit;
          }
          ctx.strokeStyle =
            lit > 0.03
              ? "rgba(222,136,62," + (0.28 + 0.6 * lit) + ")"
              : "rgba(80,64,48," + 0.4 + ")";
          ctx.lineWidth = 1.4 + 1.3 * lit;
          ctx.beginPath();
          ctx.moveTo(edge, yi);
          ctx.quadraticCurveTo(cx, (yi + yj) / 2, edge, yj);
          ctx.stroke();
          ctx.restore();

          // a small terminal dot where the arc meets the figure it returns to
          ctx.fillStyle =
            lit > 0.03 ? "rgba(244,180,104," + (0.9 * lit) + ")" : "rgba(88,70,52,0.7)";
          ctx.beginPath();
          ctx.arc(edge, yj, 2.2 + 1.3 * lit, 0, TAU);
          ctx.fill();
        });
      }
    }

    // --- the figures
    for (let i = 0; i < LEVELS; i++) {
      const lk = lockOf(i, d);
      const y = levelY(i);
      const base = FORMS[i];

      // while unresolved, the path is thrown around by a noise field
      const draw = [];
      for (let k = 0; k < base.length; k++) {
        const w = wobble(i, k, t);
        const mag = 9 * (1 - lk);
        draw.push({
          x: base[k].x + w * mag,
          y: base[k].y + Math.sin(t * 0.017 + k * 2.7 + i) * mag * 0.7,
        });
      }

      // the band under a level that is being worked glows a little
      const bandGlow = Math.max(0, 1 - Math.abs(d - i - 0.5) / 1.15) * (1 - lk * 0.5);
      if (bandGlow > 0.01) {
        const g = ctx.createLinearGradient(0, y - BAND / 2, 0, y + BAND / 2);
        g.addColorStop(0, "rgba(158,100,44,0)");
        g.addColorStop(0.5, "rgba(158,100,44," + (0.16 * bandGlow) + ")");
        g.addColorStop(1, "rgba(158,100,44,0)");
        ctx.fillStyle = g;
        ctx.fillRect(300, y - BAND / 2, 680, BAND);
      }

      // the scratchy ghost layer, while the level is unresolved
      if (lk < 0.92) {
        ctx.save();
        ctx.globalAlpha = 0.32 * (1 - lk);
        ctx.strokeStyle = "#78838e";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let k = 0; k < draw.length; k++) {
          const w2 = wobble(i, k + 91, t * 1.6);
          const px = FIG_X + draw[k].x + w2 * 10;
          const py = y + draw[k].y + w2 * 7;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      }

      // the figure itself
      ctx.save();
      const warm = lk;
      if (warm > 0.03) {
        ctx.shadowColor = "rgba(244,166,76,0.85)";
        ctx.shadowBlur = 18 * warm;
      }
      ctx.strokeStyle =
        warm > 0.03
          ? "rgba(" +
            Math.round(lerp(126, 252, warm)) +
            "," +
            Math.round(lerp(140, 186, warm)) +
            "," +
            Math.round(lerp(154, 108, warm)) +
            "," +
            (0.4 + 0.6 * warm) +
            ")"
          : "rgba(126,140,154,0.6)";
      ctx.lineWidth = 1.7 + 1.6 * warm;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let k = 0; k < draw.length; k++) {
        const px = FIG_X + draw[k].x;
        const py = y + draw[k].y;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();

      // the deepest level is a settled answer: a filled mark, not an outline
      if (i === LEVELS - 1 && lk > 0.03) {
        ctx.save();
        ctx.globalAlpha = lk;
        ctx.strokeStyle = "rgba(250,190,120,0.95)";
        ctx.lineWidth = 4.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        for (let k = 0; k < draw.length; k++) {
          const px = FIG_X + draw[k].x;
          const py = y + draw[k].y;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // --- the drill: a bright horizontal blade that descends the column
    const dy = TOP + d * STEP;
    const glow = ctx.createLinearGradient(0, dy - 40, 0, dy + 40);
    glow.addColorStop(0, "rgba(255,214,150,0)");
    glow.addColorStop(0.5, "rgba(255,206,132,0.32)");
    glow.addColorStop(1, "rgba(255,214,150,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(220, dy - 40, 840, 80);

    ctx.save();
    ctx.shadowColor = "rgba(255,220,160,0.95)";
    ctx.shadowBlur = 24;
    ctx.strokeStyle = "rgba(255,238,204,0.96)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(330, dy);
    ctx.lineTo(950, dy);
    ctx.stroke();
    ctx.restore();

    // the blade's two tips, marking the width of the drill
    ctx.fillStyle = "rgba(255,234,190,0.94)";
    [330, 950].forEach(function (x) {
      ctx.beginPath();
      ctx.moveTo(x, dy - 6.5);
      ctx.lineTo(x + 10, dy);
      ctx.lineTo(x, dy + 6.5);
      ctx.closePath();
      ctx.fill();
    });
  }

  // ---- reconstruct ----------------------------------------------------
  // window.MATERIAL.reconstruct(ctx, boxes, phase): the material's own
  // primitives placed on glyph stroke boxes. Each box receives `count`
  // spiral marks — the same thinned spiral the levels carry — and each
  // mark resolves from scribble to warm figure on a wave that travels
  // along the stroke, on the drill's own cycle.
  function reconstruct(ctx2, boxes, phase) {
    try {
      if (!boxes || !boxes.length) return;
      const t = phase * PERIOD;
      for (let b = 0; b < boxes.length; b++) {
        const box = boxes[b];
        if (!box) continue;
        const n = Math.floor(box.count || 0);
        const bw = box.w || 0;
        const bh = box.h || 0;
        if (n <= 0 || bw <= 0 || bh <= 0) continue;
        const alongY = box.along === "y";
        const step = (alongY ? bh : bw) / n;
        const rad = Math.min(step * 0.44, Math.min(bw, bh) * 0.44, 30);
        if (!(rad > 3)) continue;
        for (let i = 0; i < n; i++) {
          const f = n === 1 ? 0.5 : i / (n - 1);
          const ex = alongY ? box.x + bw * 0.5 : box.x + f * bw;
          const ey = alongY ? box.y + f * bh : box.y + bh * 0.5;
          // the mark resolves on a wave travelling along the stroke
          const u = (((phase - i * 0.085) % 1) + 1) % 1;
          const lk = smoothstep(0.08, 0.55, u);
          const mag = 6 * (1 - lk);
          const base = spiral(0.95, rad * 0.12, rad * 0.85, 1.1, 6, 2.0 + i * 0.9, 64);
          const stroke =
            lk > 0.03
              ? "rgba(" +
                Math.round(lerp(126, 252, lk)) +
                "," +
                Math.round(lerp(140, 186, lk)) +
                "," +
                Math.round(lerp(154, 108, lk)) +
                "," +
                (0.4 + 0.6 * lk) +
                ")"
              : "rgba(126,140,154,0.6)";

          // the scratchy ghost layer while unresolved
          if (lk < 0.92) {
            ctx2.save();
            ctx2.globalAlpha = 0.3 * (1 - lk);
            ctx2.strokeStyle = "#78838e";
            ctx2.lineWidth = 1;
            ctx2.beginPath();
            for (let k = 0; k < base.length; k++) {
              const w2 = wobble(i, k + 91, t * 1.6);
              const px = ex + base[k].x + w2 * 8;
              const py = ey + base[k].y + w2 * 6;
              if (k === 0) ctx2.moveTo(px, py);
              else ctx2.lineTo(px, py);
            }
            ctx2.stroke();
            ctx2.restore();
          }

          // the figure itself
          ctx2.save();
          if (lk > 0.03) {
            ctx2.shadowColor = "rgba(244,166,76,0.85)";
            ctx2.shadowBlur = 12 * lk;
          }
          ctx2.strokeStyle = stroke;
          ctx2.lineWidth = 1.5 + 1.4 * lk;
          ctx2.lineJoin = "round";
          ctx2.lineCap = "round";
          ctx2.beginPath();
          for (let k2 = 0; k2 < base.length; k2++) {
            const ww = wobble(i, k2, t);
            const qx = ex + base[k2].x + ww * mag;
            const qy = ey + base[k2].y + Math.sin(t * 0.017 + k2 * 2.7 + i) * mag * 0.7;
            if (k2 === 0) ctx2.moveTo(qx, qy);
            else ctx2.lineTo(qx, qy);
          }
          ctx2.stroke();
          ctx2.restore();

          // a small terminal dot where the spiral ends
          const last = base[base.length - 1];
          ctx2.fillStyle =
            lk > 0.03 ? "rgba(244,180,104," + 0.9 * lk + ")" : "rgba(88,70,52,0.7)";
          ctx2.beginPath();
          ctx2.arc(ex + last.x, ey + last.y, 1.8 + 1.2 * lk, 0, TAU);
          ctx2.fill();
        }
      }
    } catch {
      /* reconstruct must never throw */
    }
  }

  window.MATERIAL = window.MATERIAL || {};
  window.MATERIAL.id = "question-refine";
  window.MATERIAL.reconstruct = reconstruct;

  const t0 = performance.now();
  function frame() {
    render((performance.now() - t0) % PERIOD);
    requestAnimationFrame(frame);
  }
  render(0);
  requestAnimationFrame(frame);
})();
