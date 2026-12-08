// rooted-hierarchy
// A branching structure that grows out of a root mass. Every branch divides
// its parent's cross-section among its children, so the width of a branch IS
// the share it carries: a wide limb means a large allocation, a thin twig
// means a small one. The junction dots mark where the division happened.
//
// Visual language: sepia ink on aged paper, tapered brush strokes, small
// ochre terminals, one vermilion seal. Growth is the motion law.

(function () {
  const W = 1280;
  const H = 720;

  const PAPER = "#e9dcc3";
  const INK = "#241a12";
  const OCHRE = "#b3802f";
  const SEAL = "#b4342a";
  const RULE = "#8d7a5c";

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
  const outCubic = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
  const mix = (a, b, t) => a + (b - a) * t;

  // ------------------------------------------------------------- paper
  let paperCache = null;
  function buildPaper() {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");
    const rng = mulberry32(20261208);

    g.fillStyle = PAPER;
    g.fillRect(0, 0, W, H);

    for (let i = 0; i < 22; i++) {
      const x = rng() * W;
      const y = rng() * H;
      const r = 150 + rng() * 320;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      const a = 0.03 + rng() * 0.028;
      grd.addColorStop(0, rng() < 0.5 ? `rgba(122,97,60,${a})` : `rgba(255,250,235,${a * 1.3})`);
      grd.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grd;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }

    g.globalAlpha = 0.05;
    for (let i = 0; i < 4600; i++) {
      const x = rng() * W;
      const y = rng() * H;
      g.fillStyle = rng() < 0.5 ? "#6b563a" : "#fff8e8";
      g.fillRect(x, y, 1.6, 1.6);
    }
    g.globalAlpha = 1;

    // ruled ledger: the register this allocation is written in
    g.globalAlpha = 0.5;
    g.strokeStyle = "rgba(141,122,92,0.16)";
    g.lineWidth = 1;
    for (let y = 74; y < H; y += 30) {
      g.beginPath();
      g.moveTo(64, y + 0.5);
      g.lineTo(W - 64, y + 0.5);
      g.stroke();
    }
    // the margin rule of the register
    g.globalAlpha = 0.7;
    g.strokeStyle = "rgba(180,52,42,0.20)";
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(108.5, 0);
    g.lineTo(108.5, H);
    g.stroke();
    g.globalAlpha = 1;

    const vg = g.createRadialGradient(W * 0.46, H * 0.4, H * 0.28, W * 0.5, H * 0.5, H * 1.0);
    vg.addColorStop(0, "rgba(60,42,24,0)");
    vg.addColorStop(1, "rgba(48,33,18,0.26)");
    g.fillStyle = vg;
    g.fillRect(0, 0, W, H);

    return c;
  }
  const paper = () => (paperCache ||= buildPaper());

  // ------------------------------------------------------------- tree
  // A node owns an angular sector. It splits that sector among its children
  // in proportion to the shares, and each child branch starts at the parent's
  // width times sqrt(share) — area is conserved down the tree.
  let treeCache = null;
  function buildTree() {
    const rng = mulberry32(510273);
    const branches = [];
    const joints = [];
    let order = 0;

    const ROOT = { x: 512, y: 692 };

    function split(x, y, ang, sector, width, depth, _share) {
      const n = depth === 0 ? 3 : rng() < 0.45 ? 3 : 2;
      // Skewed shares: one limb takes most of the parent's area, the others
      // take what is left. Squaring the raw draw makes the contrast strong
      // enough that the width of a limb can be read as its share.
      const raw = [];
      for (let i = 0; i < n; i++) raw.push(0.16 + rng() * 0.84);
      const rawSum = raw.reduce((a, b) => a + b, 0);
      const shares = raw.map((r) => (r * r) / rawSum);
      const shareSum = shares.reduce((a, b) => a + b, 0);
      for (let i = 0; i < n; i++) shares[i] /= shareSum;
      // largest first, so the dominant limb leads the silhouette
      shares.sort((a, b) => b - a);

      let a = ang - sector / 2;
      for (let i = 0; i < n; i++) {
        const s = shares[i];
        const span = sector * s;
        const mid = a + span / 2;

        const len =
          (depth === 0 ? 166 : depth === 1 ? 146 : 128) *
          (0.72 + 0.36 * s) *
          (0.92 + rng() * 0.18);
        // width carries the share, exaggerated past strict area conservation
        // so the rule is readable at picture scale
        const w = Math.max(5.6, width * Math.pow(s, 0.62));
        const ex = x + Math.cos(mid) * len;
        const ey = y + Math.sin(mid) * len;
        const bow = (rng() - 0.5) * 0.4;
        const cx = x + Math.cos(mid) * len * 0.5 - Math.sin(mid) * len * bow * 0.5;
        const cy = y + Math.sin(mid) * len * 0.5 + Math.cos(mid) * len * bow * 0.5;

        const b = {
          x0: x, y0: y, cx, cy, x2: ex, y2: ey,
          w, wEnd: w * (0.78 + rng() * 0.14),
          depth, share: s, order: order++,
          leaf: null,
        };
        branches.push(b);
        joints.push({ x, y, w, depth, share: s });

        if (depth >= 2) {
          // The terminal disc carries the share of everything below it, and
          // its AREA is proportional to that share: radius ~ sqrt(share).
          b.leaf = { x: ex, y: ey, r: 14 * Math.sqrt(clamp(s, 0.03, 1)), seed: rng() * 100 };
        } else {
          // the sub-sector opens out again, so the tips do not bunch
          split(ex, ey, mid, span * (1.0 + rng() * 0.3), w, depth + 1, s);
        }
        a += span;
      }
    }

    // trunk
    const trunkLen = 172;
    const trunk = {
      x0: ROOT.x, y0: ROOT.y,
      cx: ROOT.x + 16, cy: ROOT.y - trunkLen * 0.54,
      x2: ROOT.x + 30, y2: ROOT.y - trunkLen,
      w: 34, wEnd: 30,
      depth: 0, share: 1, order: order++,
      leaf: null,
    };
    branches.push(trunk);
    joints.push({ x: ROOT.x, y: ROOT.y, w: 34, depth: 0, share: 1 });
    split(trunk.x2, trunk.y2, -Math.PI / 2 + 0.05, 3.55, 30, 0, 1);

    // root hairs
    const hairs = [];
    for (let i = 0; i < 13; i++) {
      const a = -Math.PI / 2 + (rng() - 0.5) * 2.9;
      const l = 20 + rng() * 56;
      hairs.push({
        x0: ROOT.x, y0: ROOT.y, a, l,
        x1: ROOT.x + Math.cos(a) * l,
        y1: ROOT.y + Math.sin(a) * l,
        w: 1.6 + rng() * 2.6,
      });
    }

    return { branches, joints, hairs, total: branches.length, root: ROOT, rootMass: { x: ROOT.x, y: ROOT.y, r: 25 } };
  }
  const tree = () => (treeCache ||= buildTree());

  // ------------------------------------------------------------- strokes
  function strokeBranch(ctx, b, u, alpha) {
    if (u <= 0.002) return;
    const N = 30;
    const L = [];
    const R = [];
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * u;
      const mt = 1 - t;
      const px = mt * mt * b.x0 + 2 * mt * t * b.cx + t * t * b.x2;
      const py = mt * mt * b.y0 + 2 * mt * t * b.cy + t * t * b.y2;
      const t2 = Math.min(1, t + 0.012);
      const m2 = 1 - t2;
      const qx = m2 * m2 * b.x0 + 2 * m2 * t2 * b.cx + t2 * t2 * b.x2;
      const qy = m2 * m2 * b.y0 + 2 * m2 * t2 * b.cy + t2 * t2 * b.y2;
      let dx = qx - px;
      let dy = qy - py;
      const m = Math.hypot(dx, dy) || 1;
      dx /= m;
      dy /= m;
      const w = mix(b.w, b.wEnd, t) * 0.5;
      L.push({ x: px - dy * w, y: py + dx * w });
      R.push({ x: px + dy * w, y: py - dx * w });
    }
    ctx.globalAlpha = alpha;
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(L[0].x, L[0].y);
    for (let i = 1; i < L.length; i++) ctx.lineTo(L[i].x, L[i].y);
    for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i].x, R[i].y);
    ctx.closePath();
    ctx.fill();

    // dry-brush ridge along the upper flank
    ctx.globalAlpha = alpha * 0.26;
    ctx.strokeStyle = "#0f0a06";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(L[0].x, L[0].y);
    for (let i = 1; i < L.length; i++) ctx.lineTo(L[i].x, L[i].y);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawLeaf(ctx, leaf, scale, alpha) {
    const r = leaf.r * scale;
    if (r <= 0.3) return;
    ctx.globalAlpha = alpha;
    const grd = ctx.createRadialGradient(leaf.x, leaf.y, 0, leaf.x, leaf.y, r * 2.6);
    grd.addColorStop(0, "rgba(179,128,47,0.34)");
    grd.addColorStop(1, "rgba(179,128,47,0)");
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(leaf.x, leaf.y, r * 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = OCHRE;
    ctx.beginPath();
    const N = 20;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const wob = 1 + 0.1 * Math.sin(a * 3 + leaf.seed) + 0.05 * Math.sin(a * 5 + leaf.seed * 2);
      const px = leaf.x + Math.cos(a) * r * wob;
      const py = leaf.y + Math.sin(a) * r * wob;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = alpha * 0.45;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawSeal(ctx, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha * 0.88;
    ctx.translate(1152, 570);
    ctx.rotate(-0.035);
    ctx.fillStyle = SEAL;
    ctx.fillRect(-23, -23, 46, 46);
    ctx.globalCompositeOperation = "destination-out";
    ctx.lineWidth = 4.5;
    ctx.lineCap = "square";
    ctx.beginPath();
    ctx.moveTo(-12, -11); ctx.lineTo(12, -11);
    ctx.moveTo(-12, 0); ctx.lineTo(4, 0);
    ctx.moveTo(-12, 11); ctx.lineTo(12, 11);
    ctx.moveTo(0, -16); ctx.lineTo(0, 16);
    ctx.stroke();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = alpha * 0.2;
    ctx.fillStyle = "#f3e9d5";
    const rng = mulberry32(55);
    for (let i = 0; i < 70; i++) ctx.fillRect(-23 + rng() * 46, -23 + rng() * 46, 2, 2);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------- frame
  function draw(ctx, phase) {
    const T = tree();
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(paper(), 0, 0);

    ctx.globalAlpha = 0.3;
    ctx.strokeStyle = RULE;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(90, 700);
    ctx.bezierCurveTo(430, 694, 790, 702, 1190, 696);
    ctx.stroke();
    ctx.globalAlpha = 1;

    let g = 0;
    let dissolve = 0;
    if (phase < 0.58) g = outCubic(phase / 0.58);
    else if (phase < 0.8) g = 1;
    else {
      g = 1;
      dissolve = smooth(0.8, 1.0, phase);
    }
    const head = g * T.total;

    // root mass
    const rootAlpha = 1 - smooth(0.88, 1.0, phase);
    if (rootAlpha > 0.01) {
      const rm = T.rootMass;
      ctx.globalAlpha = rootAlpha;
      const grd = ctx.createRadialGradient(rm.x, rm.y, 0, rm.x, rm.y, rm.r * 2.8);
      grd.addColorStop(0, "rgba(36,26,18,0.85)");
      grd.addColorStop(1, "rgba(36,26,18,0)");
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(rm.x, rm.y, rm.r * 2.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = INK;
      ctx.lineCap = "round";
      for (const h of T.hairs) {
        ctx.globalAlpha = rootAlpha * 0.8;
        ctx.lineWidth = h.w;
        ctx.beginPath();
        ctx.moveTo(h.x0, h.y0);
        ctx.quadraticCurveTo(
          h.x0 + Math.cos(h.a) * h.l * 0.5 - Math.sin(h.a) * h.l * 0.2,
          h.y0 + Math.sin(h.a) * h.l * 0.5 + Math.cos(h.a) * h.l * 0.2,
          h.x1, h.y1
        );
        ctx.stroke();
      }

      ctx.globalAlpha = rootAlpha;
      ctx.fillStyle = INK;
      ctx.beginPath();
      const N = 20;
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2;
        const wob = 1 + 0.15 * Math.sin(a * 4 + 1.2) + 0.07 * Math.sin(a * 7);
        const px = rm.x + Math.cos(a) * rm.r * wob;
        const py = rm.y + Math.sin(a) * rm.r * wob * 0.7;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    for (const b of T.branches) {
      const u = clamp(head - b.order, 0, 1);
      if (u <= 0.002) continue;
      const d = clamp((dissolve * (T.total + 3) - (T.total - b.order)) * 1.1, 0, 1);
      const alpha = 1 - d;
      if (alpha <= 0.01) continue;
      strokeBranch(ctx, b, u, alpha);
    }

    // junction marks: a small notch where a division happened
    for (const j of T.joints) {
      const alpha = 1 - clamp((dissolve * (T.total + 3) - (T.total - j.depth * 4)) * 1.1, 0, 1);
      if (alpha <= 0.02) continue;
      ctx.globalAlpha = alpha * 0.3;
      ctx.strokeStyle = "#f2e6cd";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(j.x, j.y, Math.max(1.6, j.w * 0.16), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    for (const b of T.branches) {
      if (!b.leaf) continue;
      const local = clamp(head - b.order - 0.55, 0, 1);
      if (local <= 0) continue;
      const d = clamp((dissolve * (T.total + 3) - (T.total - b.order)) * 1.1, 0, 1);
      const alpha = 1 - d;
      if (alpha <= 0.01) continue;
      const s = 1 + 0.24 * Math.sin(Math.PI * clamp(local, 0, 1));
      drawLeaf(ctx, b.leaf, s, alpha);
    }

    drawSeal(ctx, clamp(1 - dissolve * 1.8, 0, 1));
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------- reconstruct
  // Rebuilds a character stroke as a chain of the material's own tapered
  // branches. A growth head advances along the stroke exactly as it
  // advances through the tree: each segment extends to a width carried by
  // its share, leaf discs mark the joints, and the whole chain dissolves
  // at the end of the cycle.
  function reconstruct(ctx, boxes, phase) {
    if (!boxes || !boxes.length) return;
    const p = clamp(phase, 0, 1);
    const dissolve = smooth(0.84, 1.0, p);
    const fade = 1 - dissolve;

    for (let bi = 0; bi < boxes.length; bi++) {
      const b = boxes[bi];
      if (!b || !isFinite(b.x) || !isFinite(b.y) || !(b.w > 0) || !(b.h > 0)) continue;
      const n = Math.max(1, Math.min(40, Math.floor(b.count) || 1));
      const alongY = b.along === "y";
      const ux = alongY ? 0 : 1;
      const uy = alongY ? 1 : 0;
      const px = -uy; // perpendicular unit
      const py = ux;
      const len = alongY ? b.h : b.w;
      const thick = alongY ? b.w : b.h;
      const seg = len / n;
      // the chain's root sits on the stroke's centreline at its start
      const cx0 = alongY ? b.x + b.w / 2 : b.x;
      const cy0 = alongY ? b.y : b.y + b.h / 2;
      const head = p * (n + 1.0);
      const baseW = clamp(thick * 0.42, 1.6, 7.5);

      for (let i = 0; i < n; i++) {
        const share = 0.35 + 0.65 * hash01(bi + 2, i + 5);
        const w0 = baseW * (0.7 + 0.6 * share);
        const u = clamp(head - i * 0.85, 0, 1);
        if (u <= 0.002) continue;
        const grow = outCubic(u);

        const s0 = i * seg;
        const s1 = s0 + seg * grow;
        const bow = (i % 2 ? 1 : -1) * seg * 0.16 + Math.sin(i * 2.3 + bi * 1.7) * seg * 0.06;
        const ax = cx0 + ux * s0, ay = cy0 + uy * s0;
        const bx = cx0 + ux * s1, by = cy0 + uy * s1;
        const qx = cx0 + ux * (s0 + s1) * 0.5 + px * bow;
        const qy = cy0 + uy * (s0 + s1) * 0.5 + py * bow;
        const w1 = w0 * (0.72 + 0.2 * share) * (0.4 + 0.6 * grow);
        const alpha = fade * 0.92;

        // tapered filled outline — the same construction as strokeBranch
        const N = 10;
        const L = [];
        const R = [];
        for (let k = 0; k <= N; k++) {
          const tt = k / N;
          const mt = 1 - tt;
          const gx = mt * mt * ax + 2 * mt * tt * qx + tt * tt * bx;
          const gy = mt * mt * ay + 2 * mt * tt * qy + tt * tt * by;
          const t2 = Math.min(1, tt + 0.05);
          const m2 = 1 - t2;
          const hx = m2 * m2 * ax + 2 * m2 * t2 * qx + t2 * t2 * bx;
          const hy = m2 * m2 * ay + 2 * m2 * t2 * qy + t2 * t2 * by;
          let dx = hx - gx;
          let dy = hy - gy;
          const m = Math.hypot(dx, dy) || 1;
          dx /= m;
          dy /= m;
          const w = w0 + (w1 - w0) * tt;
          L.push({ x: gx - dy * w * 0.5, y: gy + dx * w * 0.5 });
          R.push({ x: gx + dy * w * 0.5, y: gy - dx * w * 0.5 });
        }
        ctx.globalAlpha = alpha;
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.moveTo(L[0].x, L[0].y);
        for (let k = 1; k < L.length; k++) ctx.lineTo(L[k].x, L[k].y);
        for (let k = R.length - 1; k >= 0; k--) ctx.lineTo(R[k].x, R[k].y);
        ctx.closePath();
        ctx.fill();

        // dry-brush ridge along the upper flank
        ctx.globalAlpha = alpha * 0.26;
        ctx.strokeStyle = "#0f0a06";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(L[0].x, L[0].y);
        for (let k = 1; k < L.length; k++) ctx.lineTo(L[k].x, L[k].y);
        ctx.stroke();
        ctx.globalAlpha = 1;

        // junction node where the division happened
        if (i > 0) {
          ctx.globalAlpha = alpha * 0.35;
          ctx.fillStyle = INK;
          ctx.beginPath();
          ctx.arc(ax, ay, Math.max(1, w0 * 0.16), 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }

        // ochre leaf disc at the chain's joints, like the tree's terminals
        if (i % 3 === 2 || i === n - 1) {
          const pop = 1 + 0.24 * Math.sin(Math.PI * clamp(u, 0, 1));
          drawLeaf(ctx, { x: bx, y: by, r: baseW * 0.8, seed: i * 17.3 + bi * 5.1 }, pop, alpha);
        }
      }

      // the root mass the chain grows out of
      const rmA = clamp(head, 0, 1);
      if (rmA > 0.01) {
        const rm = baseW * 1.5;
        ctx.globalAlpha = fade * 0.9 * outCubic(rmA);
        ctx.fillStyle = INK;
        ctx.beginPath();
        const NN = 16;
        for (let k = 0; k <= NN; k++) {
          const a = (k / NN) * Math.PI * 2;
          const wob = 1 + 0.15 * Math.sin(a * 4 + 1.2) + 0.07 * Math.sin(a * 7);
          const gx = cx0 + Math.cos(a) * rm * wob;
          const gy = cy0 + Math.sin(a) * rm * wob * 0.7;
          if (k === 0) ctx.moveTo(gx, gy);
          else ctx.lineTo(gx, gy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  function hash01(a, b) {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  window.MATERIAL = {
    id: "rooted-hierarchy",
    width: W,
    height: H,
    palette: { paper: PAPER, ink: INK, accent: OCHRE, seal: SEAL },
    draw,
    reconstruct,
  };
})();
