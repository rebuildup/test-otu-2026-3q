// heap-fragment — generative rule
//
// A heap seen from directly above, as a physical slab of address space.
//
// The slab is a grid of pages. A page is either OCCUPIED (a raised tile of
// memory) or FREE (a hole, a recess in the slab). The piece is one
// allocation cycle, in four beats:
//
//   ALLOCATE  the tiles rise out of the slab into place, page by page.
//   RELEASE   tiles are released and sink back, leaving scattered holes.
//             This is fragmentation: the free space is plentiful, but it is
//             broken into pieces too small to be usable.
//   COALESCE  in one chosen row, the tiles BETWEEN the holes are released
//             too, and the separate holes join into a single long hole.
//             The run of free pages grows step by step, visibly.
//   REFIT     the request — a long bar that needs one CONTIGUOUS run of
//             pages — has been hunting along the rows and failing. Once the
//             holes have coalesced it fits at last.
//
// The measured quantity is therefore the LARGEST CONTIGUOUS FREE RUN, and
// the piece is about that number growing while the total free space barely
// changes. A scale along the bottom carries the numbers without a single
// label: the dim band is the total free space, the bright band is the
// largest single run, and the tick is what the request needs.
//
// Nothing is labelled. The rising and sinking tiles, the scattered holes,
// the merging hole and the request that finally fits are "allocation /
// release / fragmentation / paging".
//
// Motion law: everything is a pure function of elapsed time t (ms) within a
// 2000 ms period, t = (performance.now() - t0) % PERIOD. The last beat
// re-allocates every tile, so the period closes on exactly the state it
// opened with. CSS carries no animation at all.

(function () {
  const W = 1280;
  const H = 720;
  const PERIOD = 2000;

  // The slab: a grid of pages.
  const GX = 196;
  const GY = 168;
  const GW = 888;
  const GH = 384;
  const COLS = 24;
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
  const clamp01 = (x) => Math.min(1, Math.max(0, x));

  // ------------------------------------------------------------- the heap
  // Each block is a run of consecutive pages in one row.
  const blocks = [];
  const MERGE_ROW = 5; // the row whose holes will be joined
  let bid = 0;

  for (let r = 0; r < ROWS; r++) {
    if (r === MERGE_ROW) continue; // built below, to a fixed plan
    let c = 0;
    while (c < COLS) {
      const len = Math.min(1 + Math.floor(rand() * 4), COLS - c);
      blocks.push({
        id: bid++,
        row: r,
        col: c,
        len: len,
        allocAt: 0.03 + rand() * 0.13,
        freeAt: 0.24 + rand() * 0.36,
        resetAt: 0,
      });
      c += len;
    }
  }

  // The merge row is built to a fixed plan so the coalescing is legible:
  // the odd tiles are released early (separate holes), the even tiles
  // between them are released later (the holes join).
  {
    const plan = [3, 2, 3, 2, 4, 2, 4];
    let c = 0;
    plan.forEach(function (len, k) {
      blocks.push({
        id: bid++,
        row: MERGE_ROW,
        col: c,
        len: len,
        allocAt: 0.03 + k * 0.016,
        freeAt: k % 2 === 0 ? 0.26 + k * 0.012 : 0.62 + (k / 2) * 0.075,
        resetAt: 0,
      });
      c += len;
    });
  }

  // How free is a block at time t? 0 = fully allocated, 1 = fully free.
  function freedom(b, t) {
    const p = t / PERIOD;
    const a = smoothstep(b.allocAt, b.allocAt + 0.045, p);
    const f = smoothstep(b.freeAt, b.freeAt + 0.05, p);
    // the closing beat: every tile is re-allocated, in a wave that runs
    // from the left of the slab to the right
    const reset = smoothstep(0.9 + (b.col / COLS) * 0.07, 0.94 + (b.col / COLS) * 0.07, p);
    return clamp01(Math.max(f * (1 - reset), 0) * a);
  }

  // The request: a long bar that needs one contiguous run of pages.
  const REQ = 10;

  // The free runs, per row, at time t.
  function freeRuns(t) {
    const runs = [];
    for (let r = 0; r < ROWS; r++) {
      const rowBlocks = blocks.filter((b) => b.row === r);
      rowBlocks.sort((a, b) => a.col - b.col);
      let start = -1;
      for (let k = 0; k < rowBlocks.length; k++) {
        const b = rowBlocks[k];
        const free = freedom(b, t);
        if (free > 0.5) {
          if (start < 0) start = b.col;
        } else if (start >= 0) {
          runs.push({ row: r, col: start, len: b.col - start });
          start = -1;
        }
      }
      if (start >= 0) runs.push({ row: r, col: start, len: COLS - start });
    }
    return runs;
  }

  function heapState(t) {
    const p = t / PERIOD;
    const runs = freeRuns(t);
    let best = null;
    let total = 0;
    runs.forEach(function (r) {
      total += r.len;
      if (!best || r.len > best.len) best = r;
    });
    const canFit = !!best && best.len >= REQ;
    // the request walks the rows while it hunts
    const probeRow = Math.min(ROWS - 1, Math.floor(clamp01((p - 0.3) / 0.56) * ROWS));
    return { runs: runs, best: best, total: total, canFit: canFit, probeRow: probeRow };
  }

  // -------------------------------------------------------------- drawing
  function render(t) {
    const p = t / PERIOD;
    const st = heapState(t);

    ctx.clearRect(0, 0, W, H);

    // --- ground: a cool concrete field
    const bg = ctx.createRadialGradient(W / 2, H / 2 - 40, 60, W / 2, H / 2, 780);
    bg.addColorStop(0, "#1a1e22");
    bg.addColorStop(0.5, "#12161a");
    bg.addColorStop(1, "#090b0d");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // --- the slab body: the solid plate the tiles sit in
    const slab = ctx.createLinearGradient(0, GY, 0, GY + GH);
    slab.addColorStop(0, "#1b2126");
    slab.addColorStop(1, "#12171b");
    ctx.fillStyle = slab;
    ctx.fillRect(GX, GY, GW, GH);

    // --- holes: the recessed free pages
    st.runs.forEach(function (r) {
      const x = GX + r.col * CW;
      const y = GY + r.row * CH;
      const w = r.len * CW;
      const h = CH;
      const inset = 1.5;
      // the pit floor
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, "#05080a");
      g.addColorStop(0.6, "#0a1014");
      g.addColorStop(1, "#101a20");
      ctx.fillStyle = g;
      ctx.fillRect(x + inset, y + inset, w - inset * 2, h - inset * 2);

      // the far wall of the pit catches a little light on the lower edge
      ctx.fillStyle = "rgba(90,150,168,0.1)";
      ctx.fillRect(x + inset, y + h - inset - 1.5, w - inset * 2, 1.5);
      // the near lip is in shadow
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(x + inset, y + inset, w - inset * 2, 2.5);

      // hatching marks the free space
      ctx.save();
      ctx.strokeStyle = "rgba(120,190,205,0.14)";
      ctx.lineWidth = 1;
      for (let k = 0; k < r.len * 2; k++) {
        const hx = x + 5 + k * ((w - 10) / (r.len * 2));
        ctx.beginPath();
        ctx.moveTo(hx, y + h - 6);
        ctx.lineTo(hx + 8, y + 7);
        ctx.stroke();
      }
      ctx.restore();
    });

    // --- the page grid, faint
    ctx.strokeStyle = "rgba(150,170,180,0.05)";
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

    // --- the tiles: raised, with a bevelled top face
    blocks.forEach(function (b) {
      const f = freedom(b, t);
      if (f > 0.99) return;
      const x = GX + b.col * CW;
      const y = GY + b.row * CH;
      const w = b.len * CW;
      const h = CH;
      const inset = 1.5;
      const lift = (1 - f) * 5;

      ctx.save();
      // the cast shadow of the tile, falling into the pit beside it
      ctx.shadowColor = "rgba(0,0,0,0.6)";
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 3;
      const g = ctx.createLinearGradient(0, y - lift, 0, y + h - lift);
      g.addColorStop(0, "#7d8a92");
      g.addColorStop(0.28, "#5f6b73");
      g.addColorStop(1, "#454f56");
      ctx.fillStyle = g;
      ctx.fillRect(x + inset, y - lift + inset, w - inset * 2, h - inset * 2);
      ctx.restore();

      // the top face catches the light
      ctx.fillStyle = "rgba(228,236,240,0.42)";
      ctx.fillRect(x + inset, y - lift + inset, w - inset * 2, 2);
      // the side wall, in shadow
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fillRect(x + inset, y + h - lift - inset - 2, w - inset * 2, 2);

      // page divisions inside the tile, very faint
      if (b.len > 1) {
        ctx.strokeStyle = "rgba(25,32,38,0.42)";
        ctx.lineWidth = 1;
        for (let k = 1; k < b.len; k++) {
          const px = x + k * CW;
          ctx.beginPath();
          ctx.moveTo(px, y - lift + 4);
          ctx.lineTo(px, y + h - lift - 4);
          ctx.stroke();
        }
      }

      // while the tile is sinking it goes cold and dark
      if (f > 0.02) {
        ctx.fillStyle = "rgba(8,14,18," + (f * 0.7) + ")";
        ctx.fillRect(x + inset, y - lift + inset, w - inset * 2, h - inset * 2);
      }
    });

    // --- the slab's frame
    ctx.strokeStyle = "rgba(160,180,190,0.2)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(GX - 7, GY - 7, GW + 14, GH + 14);

    // --- the request
    if (p > 0.28) {
      const bw = REQ * CW;
      let bx;
      let by;
      if (st.canFit) {
        // it slots into the coalesced hole
        bx = GX + st.best.col * CW;
        by = GY + st.best.row * CH;
      } else {
        // it hunts: it slides along the row it is probing
        const slide = ((p - 0.28) / 0.6) % 1;
        bx = GX + slide * (GW - bw);
        by = GY + st.probeRow * CH;
      }
      const fit = st.canFit;
      const col = fit ? "rgba(110,232,170," : "rgba(236,150,96,";

      // the request's shadow, so it hovers above the slab
      ctx.fillStyle = "rgba(0,0,0,0.34)";
      ctx.fillRect(bx + 3, by + 7, bw - 6, CH - 6);

      ctx.save();
      ctx.shadowColor = fit ? "rgba(90,240,160,0.8)" : "rgba(240,140,80,0.55)";
      ctx.shadowBlur = fit ? 24 : 14;
      ctx.strokeStyle = col + "0.95)";
      ctx.lineWidth = 2.6;
      ctx.strokeRect(bx + 2, by + 2, bw - 4, CH - 4);
      // corner ticks: the bar's shape
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(bx + 2, by + CH - 2);
      ctx.lineTo(bx + 2, by + 2);
      ctx.lineTo(bx + 11, by + 2);
      ctx.moveTo(bx + bw - 11, by + 2);
      ctx.lineTo(bx + bw - 2, by + 2);
      ctx.lineTo(bx + bw - 2, by + CH - 2);
      ctx.stroke();
      ctx.restore();
    }

    // --- the scale: total free space, largest single run, and what the
    // request needs. Three bars, no labels.
    const mx = 196;
    const my = 606;
    const mw = GW;
    ctx.save();
    // the scale's own rule
    ctx.strokeStyle = "rgba(170,190,200,0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(mx + mw, my);
    ctx.stroke();

    // the total free space
    ctx.fillStyle = "rgba(120,180,200,0.28)";
    ctx.fillRect(mx, my - 3, (st.total / COLS) * mw, 6);
    // the largest contiguous run
    const best = st.best ? st.best.len : 0;
    ctx.fillStyle = st.canFit ? "rgba(110,232,170,0.95)" : "rgba(236,150,96,0.9)";
    ctx.fillRect(mx, my - 5, (best / COLS) * mw, 10);

    // the length the request needs
    ctx.strokeStyle = "rgba(240,244,248,0.72)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mx + (REQ / COLS) * mw, my - 15);
    ctx.lineTo(mx + (REQ / COLS) * mw, my + 15);
    ctx.stroke();
    ctx.restore();
  }

  // ---- reconstruct ----------------------------------------------------
  // window.MATERIAL.reconstruct(ctx, boxes, phase): page tiles placed on
  // glyph stroke boxes. Each element is one page of the slab — raised
  // while allocated, sunk into a hatched pit once released — on the same
  // allocate/release/coalesce/reset cycle, with per-tile timing hashed
  // from its index so holes scatter deterministically.
  function hash01(i, salt) {
    const s = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
    return s - Math.floor(s);
  }

  function drawReconTile(c2, x, y, w, h, freedom) {
    const ins = Math.min(2, Math.min(w, h) * 0.12);
    const iw = Math.max(0.5, w - ins * 2), ih = Math.max(0.5, h - ins * 2);
    const lift = (1 - freedom) * 4;
    if (freedom > 0.99) {
      // the pit: recessed free pages
      const g = c2.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, "#05080a");
      g.addColorStop(0.6, "#0a1014");
      g.addColorStop(1, "#101a20");
      c2.fillStyle = g;
      c2.fillRect(x + ins, y + ins, iw, ih);
      // the far wall catches a little light on the lower edge
      c2.fillStyle = "rgba(90,150,168,0.1)";
      c2.fillRect(x + ins, y + h - ins - 1.5, iw, 1.5);
      // the near lip is in shadow
      c2.fillStyle = "rgba(0,0,0,0.55)";
      c2.fillRect(x + ins, y + ins, iw, 2.5);
      // hatching marks the free space
      c2.save();
      c2.strokeStyle = "rgba(120,190,205,0.14)";
      c2.lineWidth = 1;
      const hn = Math.max(2, Math.floor(w / 10));
      for (let k = 0; k < hn; k++) {
        const hx = x + ins + 4 + (k * (iw - 8)) / Math.max(1, hn - 1);
        c2.beginPath();
        c2.moveTo(hx, y + h - ins - 5);
        c2.lineTo(hx + 7, y + ins + 5);
        c2.stroke();
      }
      c2.restore();
      return;
    }
    // the raised tile, with a bevelled top face
    const ty = y - lift;
    const g2 = c2.createLinearGradient(0, ty, 0, ty + h);
    g2.addColorStop(0, "#7d8a92");
    g2.addColorStop(0.28, "#5f6b73");
    g2.addColorStop(1, "#454f56");
    c2.fillStyle = g2;
    c2.fillRect(x + ins, ty + ins, iw, ih);
    c2.fillStyle = "rgba(228,236,240,0.42)";
    c2.fillRect(x + ins, ty + ins, iw, 2);
    c2.fillStyle = "rgba(0,0,0,0.35)";
    c2.fillRect(x + ins, ty + h - ins - 2, iw, 2);
    // while sinking the tile goes cold and dark
    if (freedom > 0.02) {
      c2.fillStyle = "rgba(8,14,18," + freedom * 0.7 + ")";
      c2.fillRect(x + ins, ty + ins, iw, ih);
    }
  }

  function reconstruct(ctx2, boxes, phase) {
    try {
      if (!boxes || !boxes.length) return;
      const p = (((phase || 0) % 1) + 1) % 1;
      for (let b = 0; b < boxes.length; b++) {
        const box = boxes[b];
        if (!box) continue;
        const n = Math.floor(box.count || 0);
        const bw = box.w || 0;
        const bh = box.h || 0;
        if (n <= 0 || bw <= 0 || bh <= 0) continue;
        const alongY = box.along === "y";
        const span = alongY ? bh : bw;
        const thick = alongY ? bw : bh;
        const step = span / n;
        const tileLen = Math.max(2, step * 0.8);
        const tileTh = thick * 0.72;
        for (let i = 0; i < n; i++) {
          const f = n === 1 ? 0.5 : i / (n - 1);
          const tw = alongY ? tileTh : tileLen;
          const th = alongY ? tileLen : tileTh;
          const cx = alongY ? box.x + bw * 0.5 : box.x + f * bw;
          const cy = alongY ? box.y + f * bh : box.y + bh * 0.5;
          // per-tile timing, hashed so the holes scatter like the heap's
          const allocAt = 0.03 + hash01(i, 1) * 0.13;
          const freeAt = 0.24 + hash01(i, 2) * 0.36;
          const a = smoothstep(allocAt, allocAt + 0.045, p);
          const fr = smoothstep(freeAt, freeAt + 0.05, p);
          const reset = smoothstep(0.9 + f * 0.07, 0.94 + f * 0.07, p);
          const freedom = clamp01(Math.max(fr * (1 - reset), 0) * a);
          drawReconTile(ctx2, cx - tw / 2, cy - th / 2, tw, th, freedom);
        }
      }
    } catch {
      /* reconstruct must never throw */
    }
  }

  window.MATERIAL = window.MATERIAL || {};
  window.MATERIAL.id = "heap-fragment";
  window.MATERIAL.reconstruct = reconstruct;

  const t0 = performance.now();
  function frame() {
    render((performance.now() - t0) % PERIOD);
    requestAnimationFrame(frame);
  }
  render(0);
  requestAnimationFrame(frame);
})();
