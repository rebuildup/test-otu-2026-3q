// waveguide-bundle — branching waveguides carrying standing waves.
//
// Generative rule
//   A bundle of waveguides enters from the left edge at different heights.
//   Each guide is a smooth curve that wanders downward (gravity-like drift)
//   and BRANCHES once or twice: at a junction the guide splits into two
//   children that diverge at a seeded angle and continue independently.
//   The result is a tree of roughly 14 paths.
//
//   Every path carries a STANDING WAVE: the field along the guide is
//   |sin(2*pi*s/lambda)| modulated in time by |cos(omega*t + phi)|.
//   The spatial nodes (where sin = 0) stay dark forever; the antinodes
//   pulse. Because all paths share omega and lambda, the bundle breathes
//   coherently — the nodes and antinodes are the "節と腹" of the material.
//
//   Where two guides run close together their bright bands visually
//   interfere, producing moire-like beats without any explicit coupling.
//
// Motion law
//   Everything is a pure function of elapsed time t. Path geometry is
//   fixed (seeded); only the temporal carrier moves.
//
// Visual language: deep indigo-black ground, guides drawn as thin luminous
// strokes whose width and alpha follow the local wave intensity. Antinodes
// flare cyan-white; nodes all but disappear. A faint guide "skeleton" is
// always visible so the branching structure reads even at nodes.

const W = 1280;
const H = 720;

const GROUND = "#070a12";
const SKELETON = "rgba(110,130,170,0.10)";
const WAVE = [140, 210, 240];
const WAVE_HOT = [215, 245, 255];

const LAMBDA = 150;   // spatial wavelength along a guide, px
const OMEGA = (Math.PI * 2) / 2400; // temporal pulsation, rad/ms

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------- paths
// A path is a polyline of points with cumulative arclength.
// Guides are generated as seeded walks: mostly +x drift, gentle y wander,
// occasional split.

function buildGuides() {
  const rng = mulberry32(20261211);
  const paths = [];

  function walk(x, y, angle, len, depth, phase) {
    // returns array of {x,y,s}
    const pts = [{ x, y, s: 0 }];
    let cx = x, cy = y, a = angle, s = 0;
    const step = 14;
    const n = Math.floor(len / step);
    for (let i = 0; i < n; i++) {
      // curvature: gentle wander + downward bias
      a += (rng() - 0.5) * 0.34;
      a += Math.sin(s * 0.004 + phase) * 0.05;
      const dx = Math.cos(a) * step;
      const dy = Math.sin(a) * step;
      cx += dx; cy += dy; s += step;
      if (cy > H - 40 || cy < 40 || cx > W - 30) break;
      pts.push({ x: cx, y: cy, s });
    }
    return pts;
  }

  // trunks enter from the left
  const trunks = 4;
  for (let i = 0; i < trunks; i++) {
    const y0 = 110 + i * ((H - 220) / (trunks - 1)) + (rng() - 0.5) * 40;
    const len = 620 + rng() * 380;
    const pts = walk(-20, y0, 0.12 + (rng() - 0.5) * 0.3, len, 0, i * 1.7);
    paths.push({ pts, phase: rng() * Math.PI * 2, children: [] });
  }

  // each trunk may split once near its middle
  const all = [];
  for (const p of paths) {
    all.push(p);
    const mid = Math.floor(p.pts.length * (0.45 + rng() * 0.2));
    if (mid > 8 && p.pts[mid].x < W - 200) {
      const bp = p.pts[mid];
      for (const side of [-1, 1]) {
        const child = walk(bp.x, bp.y, 0.15 + side * (0.35 + rng() * 0.3),
                           300 + rng() * 320, 1, bp.s * 0.004);
        // child arclength continues from branch point
        let acc = bp.s;
        for (let i = 1; i < child.length; i++) { acc += 14; child[i].s = acc; }
        const cp = { pts: [bp, ...child.slice(1)], phase: p.phase + side * 0.7, children: [] };
        all.push(cp);
      }
    }
  }
  return all;
}

const GUIDES = buildGuides();

// ------------------------------------------------------------- render

function intensity(s, t, phase) {
  // standing wave: fixed nodes, pulsing antinodes
  const space = Math.abs(Math.sin((Math.PI * 2 * s) / LAMBDA));
  const time = Math.abs(Math.cos(OMEGA * t + phase));
  return Math.pow(space * (0.35 + 0.65 * time), 1.6);
}

function drawGuide(ctx, g, t) {
  const pts = g.pts;
  // skeleton: faint full path
  ctx.strokeStyle = SKELETON;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();

  // wave: draw in small segments so intensity can vary along s
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const sm = (a.s + b.s) / 2;
    const I = intensity(sm, t, g.phase);
    if (I < 0.02) continue;
    const hot = I > 0.72;
    const ink = hot ? WAVE_HOT : WAVE;
    ctx.strokeStyle = `rgba(${ink[0]},${ink[1]},${ink[2]},${(0.12 + I * 0.85).toFixed(3)})`;
    ctx.lineWidth = 0.8 + I * 3.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

function draw(ctx, t) {
  ctx.fillStyle = GROUND;
  ctx.fillRect(0, 0, W, H);
  for (const g of GUIDES) drawGuide(ctx, g, t);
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
// from this material's own vocabulary. Each stroke box is filled with
// waveguide segments -- faint skeleton plus a standing wave whose width
// and alpha follow the same |sin| * |cos| law -- repeated along the
// stroke. The wave inks are the guide's cyans, deepened for the light
// reconstruction panel.
window.MATERIAL = window.MATERIAL || {};
window.MATERIAL.reconstruct = function (ctx, boxes, phase) {
  if (!ctx || !Array.isArray(boxes) || !boxes.length) return;
  const ph = (typeof phase === "number" && isFinite(phase)) ? phase : 0;
  // OMEGA * t = 2*pi*ph, so the temporal carrier closes on the loop
  const t = ph * 2400;
  const INK = [52, 110, 160];
  const INK_HOT = [30, 130, 190];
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
      for (let i = 0; i < n; i++) {
        const f = n === 1 ? 0.5 : (i + 0.5) / n;
        const L = pitch * 0.80;
        const amp = Math.min(th * 0.24, L * 0.10);
        const cx = horiz ? bx.x + bx.w * f : bx.x + bx.w / 2;
        const cy = horiz ? bx.y + bx.h / 2 : bx.y + bx.h * f;
        const gphase = i * 0.9 + b * 0.4;
        // sample the wandering guide in local stroke coordinates
        const M = 10;
        const pts = [];
        for (let s = 0; s <= M; s++) {
          const u = -L / 2 + (L * s) / M;
          const v = Math.sin((u / L) * Math.PI * 2 * 1.2 + i * 1.7 + b) * amp;
          pts.push([u, v]);
        }
        ctx.save();
        ctx.translate(cx, cy);
        if (!horiz) ctx.rotate(Math.PI / 2);
        // the faint guide skeleton
        ctx.strokeStyle = "rgba(96,116,152,0.20)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let q = 1; q < pts.length; q++) ctx.lineTo(pts[q][0], pts[q][1]);
        ctx.stroke();
        // the standing wave riding the guide
        for (let q2 = 1; q2 < pts.length; q2++) {
          const a2 = pts[q2 - 1], c2 = pts[q2];
          const sm = ((q2 - 0.5) / M) * L;
          const I = intensity(sm, t, gphase);
          if (I < 0.03) continue;
          const ink = I > 0.72 ? INK_HOT : INK;
          ctx.strokeStyle = rgba(ink, 0.15 + I * 0.8);
          ctx.lineWidth = 0.7 + I * Math.min(3.0, th * 0.10);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(a2[0], a2[1]);
          ctx.lineTo(c2[0], c2[1]);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  } catch {
    // reconstruction is best-effort: never break the host frame
  }
};
