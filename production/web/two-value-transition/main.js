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

  // Paints one value cell at an arbitrary centre: the ring->disc morph
  // through the shared "coin edge". Used by both the field and the
  // reconstruction, so the two cannot drift apart.
  function paintCell(ctx, cx, cy, R, t) {
    t = clamp(t, 0, 1);
    const discR = R * (0.35 + 0.65 * t);
    const holeR = R * (1 - t);

    const ink = t < 0.5 ? INK_A : INK_B;
    const alpha = 0.55 + 0.45 * Math.sin(Math.PI * t);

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
    paintCell(ctx, cx, cy, R, v);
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

  // ------------------------------------------------------------- reconstruct
  // Rebuilds a character stroke as a strip of value cells. The field's own
  // sweep law travels along the stroke: cells behind the front show the
  // inverted value, cells inside the band morph ring->disc through the
  // coin edge, and the hold parks the whole strip inverted.
  const SPAN_N = COLS + BAND * 2; // front travel in cell units
  const BAND_N = BAND / SPAN_N;   // band half-width as a fraction of travel

  function sweepFront(phase) {
    const p = ((phase % 1) + 1) % 1;
    if (p < SWEEP_TRAVEL) {
      const u = p / SWEEP_TRAVEL;
      return -BAND_N + u * (1 + BAND_N * 2);
    }
    if (p < SWEEP_TRAVEL + HOLD) return 1 + BAND_N;
    const u = (p - SWEEP_TRAVEL - HOLD) / (1 - SWEEP_TRAVEL - HOLD);
    return 1 + BAND_N - u * (1 + BAND_N * 2);
  }

  function reconstruct(ctx, boxes, phase) {
    if (!boxes || !boxes.length) return;
    const front = sweepFront(phase);
    for (let bi = 0; bi < boxes.length; bi++) {
      const b = boxes[bi];
      if (!b || !isFinite(b.x) || !isFinite(b.y) || !(b.w > 0) || !(b.h > 0)) continue;
      const n = Math.max(1, Math.min(64, Math.floor(b.count) || 1));
      const alongY = b.along === "y";

      // cells fill the box: a row along x, a column along y, a grid when
      // the proposal did not say
      let cols, rows;
      if (alongY) { cols = 1; rows = n; }
      else if (b.along === "x") { cols = n; rows = 1; }
      else {
        const aspect = b.w / Math.max(b.h, 1e-3);
        cols = Math.min(n, Math.max(1, Math.round(Math.sqrt(n * aspect))));
        rows = Math.max(1, Math.ceil(n / cols));
      }
      const cw = b.w / cols;
      const ch = b.h / rows;
      const R = Math.max(1.2, Math.min(cw, ch) * 0.30);

      // fine cell rules, same as the field's grid
      ctx.save();
      ctx.strokeStyle = RULE;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.5;
      for (let c = 0; c <= cols; c++) {
        const x = b.x + c * cw;
        ctx.beginPath(); ctx.moveTo(x, b.y); ctx.lineTo(x, b.y + b.h); ctx.stroke();
      }
      for (let r = 0; r <= rows; r++) {
        const y = b.y + r * ch;
        ctx.beginPath(); ctx.moveTo(b.x, y); ctx.lineTo(b.x + b.w, y); ctx.stroke();
      }
      ctx.restore();
      ctx.globalAlpha = 1;

      let i = 0;
      for (let r = 0; r < rows && i < n; r++) {
        for (let c = 0; c < cols && i < n; c++, i++) {
          const cx = b.x + (c + 0.5) * cw;
          const cy = b.y + (r + 0.5) * ch;
          // the sweep coordinate runs along the stroke's own axis
          const u = alongY ? (cy - b.y) / b.h : (cx - b.x) / b.w;
          const m = smooth(front + BAND_N / 2, front - BAND_N / 2, u);
          const base = hashCell(bi, i);
          const target = base ^ 1;
          const v = base + (target - base) * m;
          paintCell(ctx, cx, cy, R, v);
        }
      }
    }
  }

  // deterministic 0/1 field for the reconstruction cells
  function hashCell(bi, i) {
    const s = Math.sin((i + 1) * 12.9898 + (bi + 1) * 78.233) * 43758.5453;
    return (s - Math.floor(s)) < 0.5 ? 0 : 1;
  }

  window.MATERIAL = {
    id: "two-value-transition",
    width: W,
    height: H,
    palette: { ground: GROUND, inkA: INK_A, inkB: INK_B },
    draw,
    reconstruct,
  };
})();
