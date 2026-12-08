// taxonomy-levels
// Nested boxes. Depth is the classification level; inside a parent, the
// height of each child box IS that category's frequency. Every child lies
// inside its parent's rectangle, so the classification is drawn as literal
// containment rather than as a diagram of one.
//
// Motion law: the hierarchy builds from the root outward — the root frame
// draws, then each level's boxes extend upward from a shared baseline to
// their frequency height with a staggered wave. A measurement sweep then
// projects each leaf's height onto a scale at the right, and the levels
// retract in reverse so the cycle closes.
//
// Visual language: cold architectural plate — dark slate ground, survey grid,
// thin luminous cyan rules, one warm accent for what is being measured.
// Flat, orthogonal, no brushwork.

(function () {
  const W = 1280;
  const H = 720;

  const GROUND = "#0d1417";
  const GRID = "#18272c";
  const RULE = "#3d7d8a";
  const CYAN = "#7ad6e5";
  const ACCENT = "#e8a13c";
  const PALE = "#d6edf1";

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const outCubic = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);

  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ------------------------------------------------------------- ground
  let groundCache = null;
  function buildGround() {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");
    g.fillStyle = GROUND;
    g.fillRect(0, 0, W, H);

    g.strokeStyle = GRID;
    g.lineWidth = 1;
    for (let x = 0; x <= W; x += 40) {
      g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, H); g.stroke();
    }
    for (let y = 0; y <= H; y += 40) {
      g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); g.stroke();
    }
    g.strokeStyle = "#223c44";
    for (let x = 0; x <= W; x += 200) {
      g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, H); g.stroke();
    }
    for (let y = 0; y <= H; y += 200) {
      g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); g.stroke();
    }

    const grd = g.createRadialGradient(360, 340, 40, 380, 360, 620);
    grd.addColorStop(0, "rgba(52,132,152,0.15)");
    grd.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
    return c;
  }
  const ground = () => (groundCache ||= buildGround());

  // ------------------------------------------------------------- taxonomy
  // Boxes stack upward from a shared baseline inside their parent, so the
  // height of a box is directly comparable to the height of its siblings.
  const INSET = 34;
  const VGAP = 12;

  let treeCache = null;
  function buildTree() {
    const rng = mulberry32(66123);
    const root = {
      id: "root", depth: 0, freq: 1, sib: 0,
      x: 78, y: 62, w: 792, h: 596,
      children: [],
    };

    function children(node, count) {
      const raw = [];
      for (let i = 0; i < count; i++) raw.push(0.22 + rng() * 0.78);
      const sum = raw.reduce((a, b) => a + b, 0);
      const freqs = raw.map((r) => r / sum).sort((a, b) => b - a);

      const inner = {
        x: node.x + INSET,
        w: node.w - INSET * 2,
        base: node.y + node.h - INSET,
        h: node.h - INSET * 2,
      };
      const total = inner.h - VGAP * (count - 1);
      let cy = inner.base;
      for (let i = 0; i < count; i++) {
        const h = freqs[i] * total;
        cy -= h;
        const child = {
          id: `${node.id}.${i}`, depth: node.depth + 1,
          freq: freqs[i], sib: i,
          x: inner.x, y: cy, w: inner.w, h,
          children: [],
        };
        node.children.push(child);
        cy -= VGAP;
      }
    }

    children(root, 3);
    for (const c1 of root.children) children(c1, 2 + Math.floor(rng() * 2));
    // remember each parent's largest child frequency, for the redundant read
    (function mark(node) {
      const maxF = node.children.length ? Math.max(...node.children.map((c) => c.freq)) : 1;
      for (const c of node.children) {
        c.parentMaxFreq = maxF;
        mark(c);
      }
    })(root);
    return root;
  }
  const tree = () => (treeCache ||= buildTree());

  function flatten(node, out = []) {
    out.push(node);
    for (const c of node.children) flatten(c, out);
    return out;
  }

  // ------------------------------------------------------------- drawing
  const SCALE_X = 1006;
  const SCALE_TOP = 84;
  const SCALE_BOT = 636;

  function draw(ctx, phase) {
    const T = tree();
    const all = flatten(T);
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(ground(), 0, 0);

    // fill progress: root first, then each level, staggered among siblings
    function prog(n) {
      const start = 0.02 + n.depth * 0.15 + n.sib * 0.055;
      return outCubic((phase - start) / 0.22);
    }
    // retract at the end of the cycle
    const drain = smooth(0.84, 1.0, phase);

    for (const n of all) {
      if (n.depth === 0) continue;
      const p = prog(n);
      if (p <= 0.002) continue;
      // the box grows upward from its own base
      const h = n.h * p;
      const top = n.y + n.h - h;
      const alpha = p * (1 - drain * 0.9);

      if (n.depth === 1) {
        ctx.globalAlpha = 0.09 * alpha;
        ctx.fillStyle = CYAN;
        ctx.fillRect(n.x, top, n.w, h);
        ctx.globalAlpha = 0.9 * alpha;
        ctx.strokeStyle = CYAN;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(n.x + 0.5, top + 0.5, n.w - 1, h - 1);
        // redundant encoding: a header bar whose width is this category's
        // share of the level above, so the split reads without arithmetic
        const shareW = n.w * clamp(n.freq * 2.6, 0.06, 1);
        ctx.globalAlpha = 0.85 * alpha;
        ctx.fillStyle = CYAN;
        ctx.fillRect(n.x + 14, top + 12, shareW, 9);
        ctx.globalAlpha = 1;
      } else {
        ctx.globalAlpha = 0.30 * alpha;
        ctx.fillStyle = CYAN;
        ctx.fillRect(n.x, top, n.w, h);
        ctx.globalAlpha = 0.85 * alpha;
        ctx.strokeStyle = RULE;
        ctx.lineWidth = 1.3;
        ctx.strokeRect(n.x + 0.5, top + 0.5, n.w - 1, h - 1);
        // the leaf's own fill is the frequency measured against its biggest
        // sibling: the brighter the block, the more often it occurs
        const share = n.freq / (n.parentMaxFreq || 1);
        ctx.globalAlpha = (0.18 + 0.55 * share) * alpha;
        ctx.fillStyle = CYAN;
        ctx.fillRect(n.x + 3, top + 3, n.w - 6, h - 6);
        ctx.globalAlpha = 1;
      }
      ctx.globalAlpha = 1;
    }

    // root frame
    const rp = clamp(prog(T) + 0.3, 0, 1);
    ctx.globalAlpha = rp * (1 - drain * 0.9);
    ctx.strokeStyle = PALE;
    ctx.lineWidth = 2;
    ctx.strokeRect(T.x + 0.5, T.y + 0.5, T.w - 1, T.h - 1);
    ctx.globalAlpha = 1;

    // corner ticks
    ctx.globalAlpha = rp * (1 - drain * 0.9);
    ctx.strokeStyle = PALE;
    ctx.lineWidth = 2;
    const L = 30;
    for (const [cx, cy, sx, sy] of [
      [T.x, T.y, 1, 1], [T.x + T.w, T.y, -1, 1],
      [T.x, T.y + T.h, 1, -1], [T.x + T.w, T.y + T.h, -1, -1],
    ]) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * L, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + sy * L);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // ---- the scale: a rule the leaf heights are projected onto
    const sweepOn = phase > 0.52 && phase < 0.9;
    ctx.globalAlpha = 0.55 * (1 - drain);
    ctx.strokeStyle = RULE;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(SCALE_X + 0.5, SCALE_TOP);
    ctx.lineTo(SCALE_X + 0.5, SCALE_BOT);
    ctx.stroke();
    // ticks every 40 px, longer every 160
    for (let y = SCALE_BOT; y >= SCALE_TOP; y -= 40) {
      const major = (SCALE_BOT - y) % 160 === 0;
      ctx.beginPath();
      ctx.moveTo(SCALE_X, y + 0.5);
      ctx.lineTo(SCALE_X + (major ? 22 : 11), y + 0.5);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    if (sweepOn) {
      const leaves = all.filter((n) => n.depth === 2);
      const t = (phase - 0.52) / 0.38;
      // the sweep walks the leaves top to bottom
      const idx = Math.min(leaves.length - 1, Math.floor(t * leaves.length));
      const lf = leaves[idx];
      const local = clamp(t * leaves.length - idx, 0, 1);

      const accentA = 0.9 * (1 - drain);
      ctx.globalAlpha = accentA;
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 2;
      ctx.strokeRect(lf.x - 5.5, lf.y - 5.5, lf.w + 11, lf.h + 11);
      ctx.globalAlpha = accentA * 0.13;
      ctx.fillStyle = ACCENT;
      ctx.fillRect(lf.x - 5, lf.y - 5, lf.w + 10, lf.h + 10);
      ctx.globalAlpha = 1;

      // project the measured height onto the scale
      const py = lf.y;
      ctx.globalAlpha = accentA * 0.8;
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(lf.x + lf.w, py + 0.5);
      ctx.lineTo(SCALE_X, py + 0.5);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = accentA;
      ctx.beginPath();
      ctx.arc(SCALE_X, py, 4, 0, Math.PI * 2);
      ctx.fillStyle = ACCENT;
      ctx.fill();
      ctx.globalAlpha = 1;

      // a bright dot riding the leaf's own top edge
      ctx.globalAlpha = accentA;
      ctx.fillStyle = ACCENT;
      ctx.beginPath();
      ctx.arc(lf.x + lf.w + 14, py, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // the sweep head descends the tree
      const headY = mix(lf.y, lf.y + lf.h, local);
      ctx.globalAlpha = accentA * 0.28;
      ctx.fillStyle = ACCENT;
      ctx.fillRect(SCALE_X + 26, headY - 1, 150, 2);
      ctx.globalAlpha = 1;
    }
  }

  // ------------------------------------------------------------- reconstruct
  // Rebuilds a character stroke as a run of the material's own level
  // boxes: each element is a nested-frame box whose extent is its
  // frequency share, built from the stroke's baseline with the same
  // staggered wave, measured by the same late-cycle sweep, and drained by
  // the same retract.
  function hash01(a, b) {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  function reconstruct(ctx, boxes, phase) {
    if (!boxes || !boxes.length) return;
    const p = clamp(phase, 0, 1);
    const drain = smooth(0.84, 1.0, p);
    const sweepT = p > 0.52 && p < 0.9 ? (p - 0.52) / 0.38 : -1;

    for (let bi = 0; bi < boxes.length; bi++) {
      const b = boxes[bi];
      if (!b || !isFinite(b.x) || !isFinite(b.y) || !(b.w > 0) || !(b.h > 0)) continue;
      const n = Math.max(1, Math.min(48, Math.floor(b.count) || 1));
      // vertical bars on a horizontal stroke, horizontal bars on a
      // vertical one; ambiguous boxes pick by aspect
      const alongX = b.along === "x" || (b.along !== "y" && b.w >= b.h);

      for (let i = 0; i < n; i++) {
        const freq = 0.3 + 0.7 * hash01(bi + 4, i + 9);
        // the build wave: each box starts a beat after the previous one
        const start = 0.02 + (n > 1 ? (i / (n - 1)) * 0.34 : 0);
        const prog = outCubic((p - start) / 0.2);
        if (prog <= 0.002) continue;
        const a = prog * (1 - drain * 0.9);
        const shareW = clamp(freq * 1.5, 0.15, 1);

        // the element's box, grown from the stroke's baseline edge
        let gx, gy, drawnW, drawnH;
        if (alongX) {
          const slot = b.w / n;
          const ew = slot * 0.6;
          const eh = b.h * (0.3 + 0.65 * freq);
          gx = b.x + i * slot + (slot - ew) * 0.5;
          drawnW = ew;
          drawnH = eh * prog;                 // grows upward from the base
          gy = b.y + b.h - drawnH;
        } else {
          const slot = b.h / n;
          const eh = slot * 0.6;
          const ew = b.w * (0.3 + 0.65 * freq);
          gx = b.x;                            // grows rightward from the edge
          drawnW = ew * prog;
          drawnH = eh;
          gy = b.y + i * slot + (slot - eh) * 0.5;
        }

        // faint level fill + luminous rule, exactly the material's pair
        ctx.globalAlpha = 0.10 * a;
        ctx.fillStyle = CYAN;
        ctx.fillRect(gx, gy, drawnW, drawnH);
        ctx.globalAlpha = 0.9 * a;
        ctx.strokeStyle = CYAN;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(gx + 0.5, gy + 0.5, drawnW - 1, drawnH - 1);

        // redundant header mark: its extent is this element's share
        const headLen = (alongX ? drawnW : drawnH) * shareW;
        ctx.globalAlpha = 0.85 * a;
        ctx.fillStyle = CYAN;
        if (alongX) {
          const hh = clamp(drawnH * 0.14, 2, 6);
          ctx.fillRect(gx + 2, gy + 2, Math.max(1, headLen - 4), hh);
        } else {
          const hw = clamp(drawnW * 0.14, 2, 6);
          ctx.fillRect(gx + 2, gy + 2, hw, Math.max(1, headLen - 4));
        }
        ctx.globalAlpha = 1;

        // the measurement sweep accent-washes one element at a time
        if (sweepT >= 0) {
          const idx = Math.min(n - 1, Math.floor(sweepT * n));
          if (idx === i) {
            ctx.globalAlpha = 0.9 * (1 - drain);
            ctx.strokeStyle = ACCENT;
            ctx.lineWidth = 1.6;
            ctx.strokeRect(gx - 3.5, gy - 3.5, drawnW + 7, drawnH + 7);
            ctx.globalAlpha = 0.13 * (1 - drain);
            ctx.fillStyle = ACCENT;
            ctx.fillRect(gx - 3, gy - 3, drawnW + 6, drawnH + 6);
            ctx.globalAlpha = 1;
          }
        }
      }
    }
  }

  window.MATERIAL = {
    id: "taxonomy-levels",
    width: W,
    height: H,
    palette: { ground: GROUND, rule: RULE, accent: ACCENT, cyan: CYAN },
    draw,
    reconstruct,
  };
})();
