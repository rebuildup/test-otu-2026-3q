// heap-fragment — generative rule
//
// A heap seen from directly above, as a physical slab of address space.
//
// The slab is a grid of pages. Every page is either OCCUPIED (a solid block
// of memory, drawn as a raised tile) or FREE (a hole, drawn as a recessed
// pit). The rule of the piece is an allocation cycle:
//
//   ALLOCATE   blocks rise out of the slab into place, one page at a time.
//   FREE       blocks are released and sink back, leaving holes.
//   FRAGMENT   the holes are scattered, so the total free space is large
//              but no single run of pages is large enough to satisfy a
//              request for one contiguous block.
//   COALESCE   in the last phase, adjacent free pages are merged: a hole
//              next to a hole becomes one wider hole, and the request that
//              could not be satisfied now fits.
//
// The measurable quantity is therefore the LARGEST CONTIGUOUS FREE RUN, and
// the piece is about that number growing while the total free space does
// not. A request bar (a long thin slab) tries to fit into a row and fails
// repeatedly until the holes coalesce.
//
// Nothing is labelled. The rising and sinking blocks, the scattered pits and
// the final merging are "allocation / release / fragmentation / paging".
//
// Motion law: everything is a pure function of elapsed time t (ms) within a
// 2000 ms period, t = (performance.now() - t0) % PERIOD. CSS carries no
// animation at all.

(function () {
  const W = 1280;
  const H = 720;
  const PERIOD = 2000;
  const TAU = Math.PI * 2;

  // The slab: a grid of pages.
  const GX = 200;
  const GY = 176;
  const GW = 880;
  const GH = 400;
  const COLS = 22;
  const ROWS = 10;
  const CW = GW / COLS;
  const CH = GH / ROWS;

  const cv = document.getElementById("stage");
  const ctx = cv.getContext("2d");

  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rand = mulberry32(0xb1e0c7);

  function smoothstep(a, b, x) {
    if (b === a) return x < a ? 0 : 1;
    const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return u * u * (3 - 2 * u);
  }
  const lerp = (a, b, u) => a + (b - a) * u;
  const clamp01 = (x) => Math.min(1, Math.max(0, x));

  // ------------------------------------------------------------- the heap
  // Each page belongs to a block. A block is a run of pages; blocks are
  // allocated and released over the period.
  const blocks = [];
  let bid = 0;
  for (let r = 0; r < ROWS; r++) {
    let c = 0;
    while (c < COLS) {
      const w = 1 + Math.floor(rand() * 4);
      const len = Math.min(w, COLS - c);
      blocks.push({
        id: bid++,
        row: r,
        col: c,
        len: len,
        // allocation and release times, in period units
        alloc: 0.04 + rand() * 0.1,
        free: 0.24 + rand() * 0.34,
        // the coalescing phase: some blocks are released late, so that
        // holes in the same row join up
        late: rand() < 0.55,
      });
      c += len;
    }
  }

  // How free is a block at time t? 0 = fully allocated, 1 = fully free.
  function freedom(b, t) {
    const p = t / PERIOD;
    // rise: allocated blocks lift out of the slab
    const a = smoothstep(b.alloc, b.alloc + 0.05, p);
    // early release
    const early = smoothstep(b.free, b.free + 0.05, p);
    // late release during the coalescing phase
    const late = b.late ? smoothstep(0.76, 0.86, p) : 0;
    return clamp01(Math.max(early, late));
  }

  // The request: a long block that wants one contiguous run of pages.
  const REQ = 9;

  // Largest contiguous free run in each row at time t.
  function freeRuns(t) {
    const runs = [];
    for (let r = 0; r < ROWS; r++) {
      let start = -1;
      for (let c = 0; c <= COLS; c++) {
        let free = 0;
        if (c < COLS) {
          const b = blocks.find(
            (x) => x.row === r && x.col <= c && x.col + x.len > c,
          );
          free = b ? freedom(b, t) : 0;
        }
        if (free > 0.5 && start < 0) start = c;
        else if (free <= 0.5 && start >= 0) {
          runs.push({ row: r, col: start, len: c - start });
          start = -1;
        }
      }
    }
    return runs;
  }

  // The request bar walks the rows looking for a run it can occupy.
  function requestState(t) {
    const p = t / PERIOD;
    const runs = freeRuns(t);
    let best = null;
    runs.forEach(function (r) {
      if (!best || r.len > best.len) best = r;
    });
    // before the coalescing phase the request is refused
    const scanning = p > 0.3 && p < 0.97;
    const canFit = best && best.len >= REQ;
    // the row the request currently probes
    const probeRow = Math.min(ROWS - 1, Math.max(0, Math.floor((p - 0.3) / 0.67 * ROWS)));
    return { runs: runs, best: best, scanning: scanning, canFit: canFit, probeRow: probeRow };
  }

  // -------------------------------------------------------------- drawing
  function drawSlab() {
    // the frame of the slab
    ctx.save();
    ctx.strokeStyle = "rgba(150,140,120,0.22)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(GX - 8, GY - 8, GW + 16, GH + 16);
    ctx.restore();

    // the page grid, very faint
    ctx.strokeStyle = "rgba(150,140,120,0.07)";
    ctx.lineWidth = 1;
    for (let c = 1; c < COLS; c++) {
      ctx.beginPath();
      ctx.moveTo(GX + c * CW, GY);
      ctx.lineTo(GX + c * CW, GY + GH);
      ctx.stroke();
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.beginPath();
      ctx.moveTo(GX, GY + r * CH);
      ctx.lineTo(GX + GW, GY + r * CH);
      ctx.stroke();
    }
  }

  function render(t) {
    const p = t / PERIOD;
    const req = requestState(t);

    ctx.clearRect(0, 0, W, H);

    // --- ground: a cool concrete field, darker at the edges
    const bg = ctx.createRadialGradient(W / 2, H / 2 - 40, 60, W / 2, H / 2, 760);
    bg.addColorStop(0, "#1b1d1f");
    bg.addColorStop(0.5, "#131517");
    bg.addColorStop(1, "#0a0b0c");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // --- the slab body: a solid plate the blocks sit in
    const slab = ctx.createLinearGradient(0, GY, 0, GY + GH);
    slab.addColorStop(0, "#22252a");
    slab.addColorStop(1, "#171a1e");
    ctx.fillStyle = slab;
    ctx.fillRect(GX, GY, GW, GH);

    // --- holes first: the recessed free pages
    req.runs.forEach(function (r) {
      const x = GX + r.col * CW;
      const y = GY + r.row * CH;
      const w = r.len * CW;
      const h = CH;
      // the pit: dark, with a shadowed top lip
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, "#08090a");
      g.addColorStop(1, "#101215");
      ctx.fillStyle = g;
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      // the lip: light catches the upper edge of the hole
      ctx.strokeStyle = "rgba(190,180,160,0.16)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 1, y + 1.5);
      ctx.lineTo(x + w - 1, y + 1.5);
      ctx.stroke();
      // hatching marks the free space
      ctx.save();
      ctx.strokeStyle = "rgba(180,170,150,0.09)";
      ctx.lineWidth = 1;
      for (let k = 0; k < r.len * 2; k++) {
        const hx = x + 4 + k * (w / (r.len * 2));
        ctx.beginPath();
        ctx.moveTo(hx, y + h - 4);
        ctx.lineTo(hx + 7, y + 4);
        ctx.stroke();
      }
      ctx.restore();
    });

    drawSlab();

    // --- the blocks: solid tiles raised above the slab
    blocks.forEach(function (b) {
      const f = freedom(b, t);
      const x = GX + b.col * CW;
      const y = GY + b.row * CH;
      const w = b.len * CW;
      const h = CH;
      // an allocated block is raised; a free one has sunk
      const lift = (1 - f) * 9;

      if (f < 0.995) {
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.55)";
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3 + lift;
        const g = ctx.createLinearGradient(0, y - lift, 0, y + h - lift);
        g.addColorStop(0, "#8f9aa3");
        g.addColorStop(0.35, "#6d7880");
        g.addColorStop(1, "#4d565d");
        ctx.fillStyle = g;
        const inset = 1.5;
        ctx.fillRect(x + inset, y - lift + inset, w - inset * 2, h - inset * 2);
        ctx.restore();

        // the top face catches the light
        ctx.fillStyle = "rgba(232,236,238,0.5)";
        ctx.fillRect(x + inset, y - lift + inset, w - inset * 2, 2.5);
        // a hairline seam marks the block's page boundary
        if (b.len > 1) {
          ctx.strokeStyle = "rgba(30,36,42,0.5)";
          ctx.lineWidth = 1;
          for (let k = 1; k < b.len; k++) {
            const px = x + k * CW;
            ctx.beginPath();
            ctx.moveTo(px, y - lift + 2);
            ctx.lineTo(px, y + h - lift - 2);
            ctx.stroke();
          }
        }
        // while the block is sinking, it turns cold
        if (f > 0.02) {
          ctx.fillStyle = "rgba(12,14,17," + (f * 0.62) + ")";
          ctx.fillRect(x + inset, y - lift + inset, w - inset * 2, h - inset * 2);
        }
      }
    });

    // --- the request: a long bar that needs one contiguous run
    if (req.scanning) {
      const canFit = req.canFit;
      // the bar's length is what it needs
      const bw = REQ * CW;
      // it settles into the best run once one is long enough
      let bx;
      let by;
      let shown = bw;
      if (canFit) {
        bx = GX + req.best.col * CW;
        by = GY + req.best.row * CH;
        shown = bw;
      } else {
        // it slides along the row it is probing, hunting
        bx = GX + ((p * 3.1) % 1) * (GW - bw);
        by = GY + req.probeRow * CH;
      }
      ctx.save();
      const col = canFit ? "rgba(120,220,170," : "rgba(224,150,110,";
      ctx.shadowColor = canFit ? "rgba(90,230,160,0.75)" : "rgba(230,140,90,0.6)";
      ctx.shadowBlur = canFit ? 22 : 12;
      ctx.strokeStyle = col + "0.95)";
      ctx.lineWidth = 2.5;
      const bob = canFit ? 0 : Math.sin(t * 0.012) * 2;
      ctx.strokeRect(bx + 1.5, by + 1.5 + bob, shown - 3, CH - 3);
      // corner ticks: the bar's shape
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(bx + 1.5, by + CH - 1.5 + bob);
      ctx.lineTo(bx + 1.5, by + 1.5 + bob);
      ctx.lineTo(bx + 9, by + 1.5 + bob);
      ctx.moveTo(bx + shown - 9, by + 1.5 + bob);
      ctx.lineTo(bx + shown - 1.5, by + 1.5 + bob);
      ctx.lineTo(bx + shown - 1.5, by + CH - 1.5 + bob);
      ctx.stroke();
      ctx.restore();

      // the request's shadow on the slab, so it reads as hovering above
      if (!canFit) {
        ctx.fillStyle = "rgba(0,0,0,0.3)";
        ctx.fillRect(bx + 2, by + 6, shown - 4, CH - 4);
      }
    }

    // --- the measure: the largest free run, as a bar along the bottom
    const best = req.best ? req.best.len : 0;
    const mx = 220;
    const my = 618;
    const mw = 840;
    ctx.save();
    ctx.strokeStyle = "rgba(170,160,140,0.2)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(mx + mw, my);
    ctx.stroke();
    // the whole width is the total free space
    let total = 0;
    req.runs.forEach(function (r) {
      total += r.len;
    });
    ctx.fillStyle = "rgba(150,140,120,0.2)";
    ctx.fillRect(mx, my - 3, (total / COLS) * mw, 6);
    // the bright segment is the largest single run
    const fits = best >= REQ;
    ctx.fillStyle = fits ? "rgba(110,225,165,0.9)" : "rgba(225,150,110,0.85)";
    ctx.fillRect(mx, my - 5, (best / COLS) * mw, 10);
    // the request's required length, marked on the scale
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mx + (REQ / COLS) * mw, my - 12);
    ctx.lineTo(mx + (REQ / COLS) * mw, my + 12);
    ctx.stroke();
    ctx.restore();
  }

  const t0 = performance.now();
  function frame() {
    render((performance.now() - t0) % PERIOD);
    requestAnimationFrame(frame);
  }
  render(0);
  requestAnimationFrame(frame);
})();
