// grain-lock
// A population of grains drifts through a field, is caught by a set of
// traps, and hardens into knots. Later the knots let go and the field
// scatters again.
//
// GENERATIVE RULE
//   Every grain has a path. The path is a deterministic flow field (two
//   crossing sine systems) plus an attraction that GROWS along the path, so
//   the grain wanders at first and is drawn into a trap at the end. Each
//   trap is a site; the grains assigned to a site converge on nearby
//   positions around it, and the aggregate of those positions IS the knot.
//
// MOTION LAW
//   Each grain carries a lock time. Before it, the grain travels along its
//   path. At the lock time it stops, and the knot hardens around it. From
//   p = 0.74 the field releases: the grains leave their locked places along
//   the direction they arrived from and the knots come apart. One cycle,
//   one gathering and one letting go.
//
// The vocabulary is the grain and the knot. No panel, no dial, no readout.

(function () {
  const W = 1280;
  const H = 720;
  const TAU = Math.PI * 2;

  const GROUND = "#2b2724";
  const GRAIN = "#8b8075";
  const GRAIN_LOCKED = "#a2957f";
  const GRAIN_COLD = "#9b3a30";
  const GRAIN_SEED = "#c08a33";
  const LIGHT = "#f0d9a8";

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

  // --------------------------------------------------------------- traps
  // The sites the field is drawn toward. They sit off-centre and unevenly,
  // so the knots do not read as a centred object.
  const TRAPS = [
    { x: 168, y: 150, r: 62 },
    { x: 452, y: 96, r: 44 },
    { x: 902, y: 186, r: 70 },
    { x: 1156, y: 372, r: 46 },
    { x: 296, y: 452, r: 54 },
    { x: 690, y: 388, r: 78 },
    { x: 1004, y: 606, r: 50 },
    { x: 148, y: 618, r: 58 },
    { x: 548, y: 648, r: 40 },
  ];

  const COUNT = 2000;
  const STEPS = 56;

  // --------------------------------------------------------------- grains
  let grainsCache = null;
  function buildGrains() {
    const rng = mulberry32(440217);
    const grains = [];

    for (let i = 0; i < COUNT; i++) {
      const trap = TRAPS[i % TRAPS.length];
      // the site inside the knot this grain will harden at
      const a = rng() * TAU;
      const rr = Math.pow(rng(), 0.62) * trap.r * 0.18;
      const site = { x: trap.x + Math.cos(a) * rr, y: trap.y + Math.sin(a) * rr * 0.86 };

      // start: anywhere in the field
      let px = rng() * W;
      let py = rng() * H;
      if (Math.hypot(px - trap.x, py - trap.y) < trap.r * 0.9) {
        px = (trap.x + W / 2) % W;
        py = (trap.y + H / 2) % H;
      }

      const path = [];
      for (let k = 0; k < STEPS; k++) {
        const t = k / (STEPS - 1);
        const fx = Math.sin(py * 0.0062 + t * 3.1) + Math.cos(px * 0.0041 - t * 2.3);
        const fy = Math.cos(px * 0.0055 - t * 2.7) - Math.sin(py * 0.0046 + t * 1.9);
        const dx = site.x - px;
        const dy = site.y - py;
        const kk = 0.34 + 1.85 * t * t;
        px += (fx * 1.05 + dx * kk) * 0.02;
        py += (fy * 1.05 + dy * kk) * 0.02;
        path.push({ x: px, y: py });
      }

      const lock = 0.2 + 0.58 * rng();
      // which way it leaves the knot when the field releases
      const last = path[path.length - 1];
      const prev = path[path.length - 8] || path[0];
      let dx = last.x - prev.x;
      let dy = last.y - prev.y;
      const dl = Math.hypot(dx, dy) || 1;
      const ra = rng() * TAU;
      dx = (dx / dl) * 0.6 + Math.cos(ra) * 0.8;
      dy = (dy / dl) * 0.6 + Math.sin(ra) * 0.8;
      const rl = Math.hypot(dx, dy) || 1;

      const tone = rng();
      grains.push({
        path,
        lock,
        site: last,
        release: { x: dx / rl, y: dy / rl },
        r: 1.5 + rng() * 2.4,
        tone: tone < 0.035 ? "cold" : tone < 0.065 ? "seed" : "plain",
        bias: rng(),
      });
    }
    return grains;
  }
  const grains = () => (grainsCache ||= buildGrains());

  function samplePath(g, u) {
    const p = g.path;
    const f = clamp(u, 0, 1) * (p.length - 1);
    const i = Math.floor(f);
    const j = Math.min(i + 1, p.length - 1);
    const t = f - i;
    return { x: p[i].x + (p[j].x - p[i].x) * t, y: p[i].y + (p[j].y - p[i].y) * t };
  }

  function grainPos(g, p) {
    if (p < g.lock) return samplePath(g, p / g.lock);
    if (p <= 0.74) return g.site;
    const t = (p - 0.74) / 0.26;
    return { x: g.site.x + g.release.x * t * 120, y: g.site.y + g.release.y * t * 120 };
  }

  // --------------------------------------------------------------- the grain
  // THE primitive. A grain is a disc with a soft rim; a locked grain is a
  // bigger disc with a bright rim. The knots and the character are both
  // made of these.
  function drawGrain(ctx, x, y, r, tone, locked) {
    const col = tone === "cold" ? GRAIN_COLD : tone === "seed" ? GRAIN_SEED : locked ? GRAIN_LOCKED : GRAIN;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = col;
    ctx.fill();
    if (locked) {
      ctx.beginPath();
      ctx.arc(x, y, r + 0.9, 0, TAU);
      ctx.strokeStyle = "rgba(240,217,168,0.55)";
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }

  // --------------------------------------------------------------- the ground
  let groundCache = null;
  function buildGround() {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");
    const rng = mulberry32(90311);

    g.fillStyle = GROUND;
    g.fillRect(0, 0, W, H);

    // a warm pool of light, off-centre
    const grd = g.createRadialGradient(430, 250, 40, 520, 320, 760);
    grd.addColorStop(0, "rgba(214,168,96,0.20)");
    grd.addColorStop(0.45, "rgba(160,120,70,0.08)");
    grd.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);

    // dust
    g.globalAlpha = 0.16;
    for (let i = 0; i < 2600; i++) {
      const x = rng() * W;
      const y = rng() * H;
      g.fillStyle = rng() < 0.72 ? "#8b8074" : "#c9b48c";
      g.fillRect(x, y, 1.4, 1.4);
    }
    g.globalAlpha = 1;

    const vg = g.createRadialGradient(W * 0.45, H * 0.4, H * 0.3, W * 0.5, H * 0.5, H * 1.05);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(0,0,0,0.42)");
    g.fillStyle = vg;
    g.fillRect(0, 0, W, H);
    return c;
  }
  const ground = () => (groundCache ||= buildGround());

  // --------------------------------------------------------------- draw
  function draw(ctx, phase) {
    const p = ((phase % 1) + 1) % 1;
    const G = grains();

    ctx.save();
    ctx.drawImage(ground(), 0, 0);

    // the medium the grains travel through: a soft warm haze over each site,
    // swelling as the field gathers there and fading as it lets go
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const t of TRAPS) {
      const swell = smooth(0.1, 0.62, p) * (1 - smooth(0.74, 1.0, p));
      const rr = t.r * (0.7 + 0.5 * swell);
      const grd = ctx.createRadialGradient(t.x, t.y, 0, t.x, t.y, rr);
      grd.addColorStop(0, `rgba(210,158,88,${0.10 + 0.13 * swell})`);
      grd.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(t.x, t.y, rr, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    for (const g of G) {
      const pos = grainPos(g, p);
      const locked = p >= g.lock && p <= 0.74;
      drawGrain(ctx, pos.x, pos.y, g.r * (locked ? 1.25 : 1), g.tone, locked);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // --------------------------------------------------------------- placement
  function stations(box) {
    const path = box.path;
    if (!path || path.length < 2) return null;
    const segs = [];
    let total = 0;
    for (let i = 0; i < path.length - 1; i++) {
      const d = Math.hypot(path[i + 1].x - path[i].x, path[i + 1].y - path[i].y);
      segs.push({ a: path[i].a, d, x0: path[i].x, y0: path[i].y, x1: path[i + 1].x, y1: path[i + 1].y, s0: total });
      total += d;
    }
    if (total <= 0) return null;
    const n = Math.max(1, box.count || Math.max(2, Math.round(total / 22)));
    const out = [];
    for (let k = 0; k < n; k++) {
      const s = (total * (k + 0.5)) / n;
      let seg = segs[segs.length - 1];
      for (const sg of segs) {
        if (s >= sg.s0 && s <= sg.s0 + sg.d) { seg = sg; break; }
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

  // A knot is a handful of grains caught at one place. The character's
  // strokes are knots: each station holds a small cluster of grains.
  function drawKnot(ctx, x, y, a, pitch, weight, seed, phase) {
    const n = 9;
    const rad = Math.max(1.6, weight * 0.26);
    for (let i = 0; i < n; i++) {
      const h = (i * 2.399 + seed) % TAU;
      const t = ((i / n) - 0.5) * pitch * 1.5;
      const ox = Math.cos(a) * t + Math.cos(h) * rad * 1.25;
      const oy = Math.sin(a) * t + Math.sin(h) * rad * 0.9;
      const tone = i === 3 ? "cold" : i === 6 ? "seed" : "plain";
      const locked = ((i + seed) | 0) % 3 === 0;
      drawGrain(ctx, x + ox, y + oy, rad * (0.72 + 0.4 * ((i * 7 + seed) % 5) / 5), tone, locked);
    }
  }

  window.MATERIAL = {
    id: "grain-lock",
    width: W,
    height: H,
    palette: { ground: GROUND, grain: GRAIN, locked: GRAIN_LOCKED, cold: GRAIN_COLD, seed: GRAIN_SEED },
    draw,

    // Rebuild the character out of this material: every stroke of the
    // character is a run of knots, made of the same grains the field is made
    // of.
    reconstruct(ctx, boxes, phase) {
      const p = ((phase % 1) + 1) % 1;
      boxes.forEach((b, bi) => {
        const st = stations(b);
        if (st) {
          st.forEach((s, k) => {
            drawKnot(ctx, s.x, s.y, s.a, s.pitch, b.weight || 12, bi * 3.1 + k * 1.7, p);
          });
          return;
        }
        const n = b.count || 3;
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) / n;
          const cx = b.along === "y" ? b.x + b.w / 2 : b.x + b.w * t;
          const cy = b.along === "y" ? b.y + b.h * t : b.y + b.h / 2;
          const ang = b.along === "y" ? Math.PI / 2 : 0;
          drawKnot(ctx, cx, cy, ang, (b.along === "y" ? b.h : b.w) / n, b.weight || 12, bi * 3.1 + i * 1.7, p);
        }
      });
      ctx.globalAlpha = 1;
    },
  };
})();
