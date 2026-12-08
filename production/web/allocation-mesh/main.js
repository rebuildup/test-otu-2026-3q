// allocation-mesh — an address space as a partitioned cell grid.
//
// Generative rule
//   The field is a rectangular grid of cells, like physical memory seen from
//   above. The grid is partitioned into contiguous rectangular REGIONS —
//   each region is one owner's allocation. Every region runs its own
//   alloc/hold/free cycle on its own period and phase, so the mesh never
//   synchronises: some regions are dense while neighbours are holes.
//
//   Inside an allocated region the cells fill in scan order (left-to-right,
//   top-to-bottom), so allocation reads as a wavefront crossing the region.
//   Freed cells do not vanish — they sink to a faint "hole" grey and keep
//   their grid position, so fragmentation is visible as dark patches inside
//   otherwise lit areas.
//
// Motion law
//   Each region's state is a pure function of elapsed time:
//     cycle = (t / period + phase) mod 1
//     alloc  : cycle in [0, 0.45)   — fill fraction ramps 0 -> 1
//     hold   : cycle in [0.45, 0.7) — full
//     free   : cycle in [0.7, 1.0)  — fill fraction ramps 1 -> 0 (cells sink)
//   The fill order inside a region is fixed (scan index), so the same cells
//   always light in the same order.
//
// Visual language: dark instrument panel — near-black ground, fine cell
// rules, allocated cells in cold cyan with a brighter leading edge, holes
// in dim slate. No text.

const W = 1280;
const H = 720;
const PERIOD = 4800; // ms per region cycle base; per-region period varies

const GROUND = "#0b0e12";
const RULE = "rgba(110,126,142,0.10)";
const CYAN = [126, 214, 229];
const CYAN_HOT = [190, 240, 250];

const COLS = 26;
const ROWS = 15;
const MARGIN_X = 70;
const MARGIN_Y = 60;
const CELL_W = (W - MARGIN_X * 2) / COLS;
const CELL_H = (H - MARGIN_Y * 2) / ROWS;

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

// ---------------------------------------------------------------- layout
// Partition the grid into rectangular regions by recursive splitting.
// Each region: {x0,y0,x1,y1 (cell coords, exclusive), period, phase, seed}
function partition() {
  const rng = mulberry32(20261210);
  const regions = [{ x0: 0, y0: 0, x1: COLS, y1: ROWS, depth: 0 }];
  let guard = 0;
  while (regions.length < 7 && guard++ < 60) {
    // pick the largest splittable region
    let best = -1, bestArea = 0;
    for (let i = 0; i < regions.length; i++) {
      const r = regions[i];
      const w = r.x1 - r.x0, h = r.y1 - r.y0;
      const area = w * h;
      if (r.depth < 3 && w >= 4 && h >= 3 && area > bestArea) {
        best = i; bestArea = area;
      }
    }
    if (best < 0) break;
    const r = regions.splice(best, 1)[0];
    const vertical = (r.x1 - r.x0) >= (r.y1 - r.y0);
    if (vertical) {
      const cut = r.x0 + 2 + Math.floor(rng() * (r.x1 - r.x0 - 4));
      regions.push({ ...r, x1: cut, depth: r.depth + 1 });
      regions.push({ ...r, x0: cut, depth: r.depth + 1 });
    } else {
      const cut = r.y0 + 2 + Math.floor(rng() * (r.y1 - r.y0 - 4));
      regions.push({ ...r, y1: cut, depth: r.depth + 1 });
      regions.push({ ...r, y0: cut, depth: r.depth + 1 });
    }
  }
  // assign each region its own rhythm
  return regions.map((r, i) => ({
    ...r,
    period: PERIOD * (0.7 + ((i * 37) % 10) / 14), // 0.7x .. 1.36x
    phase: ((i * 0.6180339887) % 1 + 1) % 1,         // golden-ratio spread
  }));
}

const REGIONS = partition();

// cell -> region lookup
const CELL_REGION = new Int16Array(COLS * ROWS).fill(-1);
REGIONS.forEach((r, i) => {
  for (let y = r.y0; y < r.y1; y++)
    for (let x = r.x0; x < r.x1; x++)
      CELL_REGION[y * COLS + x] = i;
});

// Precompute each region's cells in scan order.
const REGION_CELLS = REGIONS.map((r) => {
  const cells = [];
  for (let y = r.y0; y < r.y1; y++)
    for (let x = r.x0; x < r.x1; x++) cells.push([x, y]);
  return cells;
});

// ---------------------------------------------------------------- render

function regionCycle(region, t) {
  return (((t / region.period) + region.phase) % 1 + 1) % 1;
}

function regionFill(region, t) {
  const cyc = regionCycle(region, t);
  if (cyc < 0.45) return smooth(0, 0.45, cyc);          // allocating
  if (cyc < 0.7) return 1;                              // holding
  return 1 - smooth(0.7, 1.0, cyc);                     // freeing
}

function draw(ctx, t) {
  ctx.fillStyle = GROUND;
  ctx.fillRect(0, 0, W, H);

  // region fills
  const fills = REGIONS.map((r) => regionFill(r, t));

  // cells
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const ri = CELL_REGION[y * COLS + x];
      const region = REGIONS[ri];
      const cells = REGION_CELLS[ri];
      // scan index of this cell inside its region
      // (cells are stored row-major; compute directly)
      const scan = (y - region.y0) * (region.x1 - region.x0) + (x - region.x0);
      const fill = fills[ri];
      const litCount = fill * cells.length;
      const lit = scan < litCount;
      const isEdge = lit && scan >= litCount - 1.5; // leading edge of wavefront
      const freeing = regionCycle(region, t) >= 0.7;

      const px = MARGIN_X + x * CELL_W;
      const py = MARGIN_Y + y * CELL_H;
      const pad = 1.6;

      if (lit) {
        const hot = isEdge ? CYAN_HOT : CYAN;
        const a = isEdge ? 0.95 : 0.62;
        ctx.fillStyle = `rgba(${hot[0]},${hot[1]},${hot[2]},${a})`;
        ctx.fillRect(px + pad, py + pad, CELL_W - pad * 2, CELL_H - pad * 2);
      } else if (freeing && fill > 0.001) {
        // recently freed: sinking hole, slightly darker than untouched
        const depth = clamp((litCount - scan) / cells.length, 0, 1);
        ctx.fillStyle = `rgba(96,108,122,${0.05 + depth * 0.10})`;
        ctx.fillRect(px + pad, py + pad, CELL_W - pad * 2, CELL_H - pad * 2);
      }
    }
  }

  // grid rules over everything
  ctx.strokeStyle = RULE;
  ctx.lineWidth = 1;
  for (let x = 0; x <= COLS; x++) {
    const px = MARGIN_X + x * CELL_W;
    ctx.beginPath();
    ctx.moveTo(px, MARGIN_Y);
    ctx.lineTo(px, H - MARGIN_Y);
    ctx.stroke();
  }
  for (let y = 0; y <= ROWS; y++) {
    const py = MARGIN_Y + y * CELL_H;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, py);
    ctx.lineTo(W - MARGIN_X, py);
    ctx.stroke();
  }

  // region boundaries: slightly stronger where two regions meet
  ctx.strokeStyle = "rgba(126,214,229,0.20)";
  ctx.lineWidth = 1.4;
  for (const r of REGIONS) {
    const x0 = MARGIN_X + r.x0 * CELL_W;
    const x1 = MARGIN_X + r.x1 * CELL_W;
    const y0 = MARGIN_Y + r.y0 * CELL_H;
    const y1 = MARGIN_Y + r.y1 * CELL_H;
    ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  }
}

// ---------------------------------------------------------------- boot

const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");
const t0 = performance.now();
function frame(now) {
  draw(ctx, now - t0);
  requestAnimationFrame(frame);
}
draw(ctx, 0);
requestAnimationFrame(frame);

// ------------------------------------------------------------- reconstruct
// window.MATERIAL hook for the correspondence diagram: rebuild a character
// from this material's own vocabulary. Each stroke box becomes a strip of
// mesh cells running the same alloc/hold/free cycle -- cells lit in scan
// order behind a hot leading edge, freed cells sinking to hole grey --
// repeated along the stroke. The cyans are deepened for the light panel.
window.MATERIAL = window.MATERIAL || {};
window.MATERIAL.reconstruct = function (ctx, boxes, phase) {
  if (!ctx || !Array.isArray(boxes) || !boxes.length) return;
  const ph = (typeof phase === "number" && isFinite(phase)) ? phase : 0;
  const CELL_INK = [64, 158, 188];
  const CELL_HOT = [38, 118, 158];
  const HOLE_INK = [112, 122, 138];
  const RULE_INK = [96, 112, 128];
  const rgba = (c, a) => "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")";
  try {
    for (let b = 0; b < boxes.length; b++) {
      const bx = boxes[b];
      if (!bx || !(bx.w > 0) || !(bx.h > 0)) continue;
      const n = Math.max(1, Math.floor(bx.count || 1));
      const horiz = bx.along !== "y" && (bx.along === "x" || bx.w >= bx.h);
      const len = horiz ? bx.w : bx.h;
      const th = horiz ? bx.h : bx.w;
      const pitch = len / n;
      const cs = Math.min(pitch * 0.82, th * 0.82); // cell edge
      for (let i = 0; i < n; i++) {
        const f = n === 1 ? 0.5 : (i + 0.5) / n;
        const u = -len / 2 + len * f;
        const cx = horiz ? bx.x + bx.w / 2 + u : bx.x + bx.w / 2;
        const cy = horiz ? bx.y + bx.h / 2 : bx.y + bx.h / 2 + u;
        // the region's own cycle, golden-ratio spread like the real grid
        const cyc = (((ph + i * 0.6180339887 + b * 0.31) % 1) + 1) % 1;
        let fill;
        if (cyc < 0.45) fill = smooth(0, 0.45, cyc);
        else if (cyc < 0.7) fill = 1;
        else fill = 1 - smooth(0.7, 1.0, cyc);
        const litCount = fill * n;
        const lit = i < litCount;
        const isEdge = lit && i >= litCount - 1.5;
        const freeing = cyc >= 0.7;
        ctx.save();
        ctx.translate(cx, cy);
        const pad = Math.max(1, cs * 0.12);
        const x0 = -cs / 2 + pad, y0 = -cs / 2 + pad;
        const cw = cs - pad * 2, chh = cs - pad * 2;
        if (lit) {
          const ink = isEdge ? CELL_HOT : CELL_INK;
          ctx.fillStyle = rgba(ink, isEdge ? 0.9 : 0.6);
          ctx.fillRect(x0, y0, cw, chh);
        } else if (freeing && fill > 0.001) {
          const depth = clamp((litCount - i) / n, 0, 1);
          ctx.fillStyle = rgba(HOLE_INK, 0.10 + depth * 0.16);
          ctx.fillRect(x0, y0, cw, chh);
        } else {
          ctx.fillStyle = rgba(RULE_INK, 0.10);
          ctx.fillRect(x0, y0, cw, chh);
        }
        ctx.strokeStyle = rgba(RULE_INK, 0.30);
        ctx.lineWidth = 0.8;
        ctx.strokeRect(-cs / 2 + 0.5, -cs / 2 + 0.5, cs - 1, cs - 1);
        ctx.restore();
      }
      // region boundary around the strip, like the partition outlines
      ctx.strokeStyle = rgba(CELL_INK, 0.35);
      ctx.lineWidth = 1.2;
      ctx.strokeRect(bx.x + 1, bx.y + 1, bx.w - 2, bx.h - 2);
    }
  } catch {
    // reconstruction is best-effort: never break the host frame
  }
};
