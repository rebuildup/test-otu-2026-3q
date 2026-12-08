// two-value-transition
// A field of cells, each holding one of two values. The values do not flip
// instantly: every cell morphs through a shared intermediate, and the morph
// is staggered so a phase boundary sweeps across the field. The sweep IS the
// transition — the field is never half-old half-new by accident, it is
// half-old half-new by design, travelling.
//
// Generative rule
//   - COLS x ROWS cells on a strict grid.
//   - Each cell holds value 0 or 1. The pattern is fixed (a seeded binary
//     field), so the same cells always carry the same value.
//   - A global transition phase p in [0,1) sweeps left to right. A cell whose
//     column is behind the sweep shows its new value; ahead of it, the old.
//   - Inside the sweep band each cell interpolates between the two forms:
//     value 0 is a ring, value 1 is a filled disc. The interpolation passes
//     through a "coin edge" moment where ring and disc cross — the two values
//     are literally the same shape seen from two sides.
//   - After a full sweep the field holds the inverted pattern for a beat,
//     then the sweep returns and restores it. The cycle is seamless.
//
// Motion law: everything is a pure function of phase. The sweep position is
// linear in phase with smoothstep edges; each cell's morph is a local
// smoothstep centred on the sweep front passing its column.
//
// Visual language: dark instrument panel — near-black ground, fine cell
// rules, two inks (pale bone and signal amber) so the two values read as
// states, not decoration.

(function () {
  const W = 1280;
  const H = 720;

  const GROUND = "#0b0d10";
  const RULE = "rgba(120,132,146,0.14)";
  const INK_A = "#e8e2d4"; // value 0 — the ring, bone
  const INK_B = "#e8a13c"; // value 1 — the disc, amber

  const COLS = 16;
  const ROWS = 9;
  const MARGIN_X = 96;
  const MARGIN_Y = 84;
  const CELL_W = (W - MARGIN_X * 2) / COLS;
  const CELL_H = (H - MARGIN_Y * 2) / ROWS;

  // The sweep: 55% of the period travels left->right inverting the field,
  // 15% holds the inverted field, 30% travels right->left restoring it.
  // `front` is the sweep position in column coordinates (cell centres run
  // 0.5 .. COLS-0.5). BAND is the transition band half-width in columns.
  const SWEEP_TRAVEL = 0.55;
  const HOLD = 0.15;
  const BAND = 1.35;

  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  // Fixed binary field: value[c][r] in {0,1}. Seeded so it never changes.
  const rng = mulberry32(20261209);
  const FIELD = [];
  for (let c = 0; c < COLS; c++) {
    FIELD.push([]);
    for (let r = 0; r < ROWS; r++) FIELD[c].push(rng() < 0.5 ? 0 : 1);
  }

  // Sweep front position in column coordinates. dir=+1 sweeps right
  // (inverting), dir=-1 sweeps left (restoring), dir=0 parks off-field.
  function sweep(phase) {
    if (phase < SWEEP_TRAVEL) {
      const u = phase / SWEEP_TRAVEL;
      return { front: -BAND + u * (COLS + BAND * 2), dir: 1 };
    }
    if (phase < SWEEP_TRAVEL + HOLD) {
      return { front: COLS + BAND, dir: 0 }; // parked off-field right
    }
    const u = (phase - SWEEP_TRAVEL - HOLD) / (1 - SWEEP_TRAVEL - HOLD);
    return { front: COLS + BAND - u * (COLS + BAND * 2), dir: -1 };
  }

  // Cell morph amount m in [0,1]: 0 = original value, 1 = inverted value.
  // Cells the front has passed show the new value; cells ahead keep the old.
  // The band around the front interpolates. Works identically for both sweep
  // directions because `front` always marks the boundary between done and
  // pending cells.
  function morphAt(col, phase) {
    const { front, dir } = sweep(phase);
    if (dir === 0) return 1; // hold: fully inverted
    const cx = col + 0.5;
    return smooth(front + BAND / 2, front - BAND / 2, cx);
  }

  function drawCell(ctx, col, row, m) {
    const cx = MARGIN_X + (col + 0.5) * CELL_W;
    const cy = MARGIN_Y + (row + 0.5) * CELL_H;
    const base = FIELD[col][row];
    // new value is the inverse once the sweep has passed
    const target = base ^ 1;
    // effective value blends base->target by m; the *form* interpolates
    // ring(0) <-> disc(1) through the shared "coin edge" at m=0.5.
    const v = base + (target - base) * m; // in [0,1] along ring->disc

    const R = Math.min(CELL_W, CELL_H) * 0.30;
    const t = clamp(v, 0, 1);

    // ring -> disc interpolation: radius of the drawn disc grows, the ring
    // hole closes. At t=0.5 the disc edge crosses the ring edge.
    const discR = R * (0.35 + 0.65 * t);
    const holeR = R * (1 - t); // ring inner radius closes as t->1

    const ink = t < 0.5 ? INK_A : INK_B;
    const alpha = 0.55 + 0.45 * Math.sin(Math.PI * clamp(t, 0, 1));

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = ink;
    ctx.fillStyle = ink;
    ctx.lineWidth = 3;

    if (t < 0.999) {
      // outer circle always present (the cell's boundary mark)
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();
      // inner hole while the value is still ring-like
      if (holeR > 0.5) {
        ctx.beginPath();
        ctx.arc(cx, cy, holeR, 0, Math.PI * 2);
        ctx.fillStyle = GROUND;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.beginPath();
        ctx.arc(cx, cy, holeR, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    if (t > 0.001) {
      // filled disc grows inside the ring boundary
      ctx.beginPath();
      ctx.arc(cx, cy, discR, 0, Math.PI * 2);
      ctx.globalAlpha = alpha * (0.35 + 0.65 * t);
      ctx.fill();
    }
    ctx.restore();
  }

  function draw(ctx, phase) {
    ctx.fillStyle = GROUND;
    ctx.fillRect(0, 0, W, H);

    // cell rules
    ctx.strokeStyle = RULE;
    ctx.lineWidth = 1;
    for (let c = 0; c <= COLS; c++) {
      const x = MARGIN_X + c * CELL_W;
      ctx.beginPath();
      ctx.moveTo(x, MARGIN_Y);
      ctx.lineTo(x, H - MARGIN_Y);
      ctx.stroke();
    }
    for (let r = 0; r <= ROWS; r++) {
      const y = MARGIN_Y + r * CELL_H;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, y);
      ctx.lineTo(W - MARGIN_X, y);
      ctx.stroke();
    }

    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS; r++) {
        drawCell(ctx, c, r, morphAt(c, phase));
      }
    }
  }

  window.MATERIAL = {
    id: "two-value-transition",
    width: W,
    height: H,
    palette: { ground: GROUND, inkA: INK_A, inkB: INK_B },
    draw,
  };
})();
