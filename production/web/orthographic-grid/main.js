// orthographic-grid — two orthogonal line families, one of which consumes
// the other as it travels through.
//
// Generative rule
//   The field carries two orthogonal families of lines.
//   - Horizontal family: full-width lines whose vertical gaps shrink
//     geometrically from top to bottom. The field is open at the top and
//     dense at the bottom.
//   - Vertical family: full-height lines whose horizontal gaps shrink
//     geometrically from left to right. The field is open at the left and
//     dense at the right.
//   Together they make a density gradient that runs from the open top-left
//   corner to the dense bottom-right corner.
//
//   Every vertical line is a TRAVELLER. As it moves it consumes the
//   horizontal family: the horizontal lines are cut over a clearance band
//   centred on the traveller, and the band is wider than the traveller's own
//   stroke. The horizontal line therefore shows a real gap where the
//   vertical passed through it — the horizontal family disappears there, it
//   is not merely covered.
//
// Motion law
//   The whole vertical family shears: every traveller slides along x with
//   its own amplitude and phase, so the family stretches and compresses and
//   the cut bands sweep across the horizontals. Period is exactly one loop
//   of PERIOD ms, and every value is a pure function of elapsed time.

const W = 1280;
const H = 720;
const PERIOD = 1928; // 48 frames x 41 ms

const HORIZONTAL_INK = [176, 200, 212];
const VERTICAL_INK = [236, 168, 88];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// positions whose gaps shrink geometrically by `ratio`, filling `span`
function gradedAxis(start, span, ratio, count) {
  const weights = [];
  for (let i = 0; i < count; i++) weights.push(Math.pow(ratio, i));
  const total = weights.reduce((a, b) => a + b, 0);
  const positions = [];
  let at = start;
  for (let i = 0; i < count; i++) {
    positions.push(at);
    at += (weights[i] / total) * span;
  }
  return positions;
}

function buildLayout(seed) {
  const rng = mulberry32(seed);

  // horizontal family: gaps shrink downward -> dense at the bottom
  const hCount = 30;
  const horizontals = gradedAxis(30, H - 62, 0.966, hCount).map((y, i) => ({
    y,
    weight: 0.6 + (i / hCount) * 1.6,
    alpha: 0.26 + (i / hCount) * 0.34,
  }));

  // vertical family: gaps shrink to the right -> dense at the right
  const vCount = 34;
  const verticals = gradedAxis(26, W - 52, 0.983, vCount).map((x, i) => ({
    x0: x,
    stroke: 1.5 + (i / vCount) * 2.2,
    clearance: 9 + (i / vCount) * 7,
    amp: 12 + rng() * 26,
    phase: rng() * Math.PI * 2,
    rate: 1 + (rng() - 0.5) * 0.34,
  }));

  return { horizontals, verticals };
}

// ---------------------------------------------------------------- layers

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

// the ground: a vertical gradient, a vignette and a little grain
function buildGround() {
  const c = makeCanvas(W, H);
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, "#141a22");
  grad.addColorStop(0.55, "#0d1116");
  grad.addColorStop(1, "#06080a");
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  const vig = g.createRadialGradient(W * 0.45, H * 0.5, H * 0.3, W * 0.5, H * 0.5, H * 1.05);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.6)");
  g.fillStyle = vig;
  g.fillRect(0, 0, W, H);
  const rng = mulberry32(99);
  for (let i = 0; i < 4000; i++) {
    g.fillStyle = rng() > 0.5 ? "rgba(150,170,190,0.05)" : "rgba(0,0,0,0.08)";
    g.fillRect(rng() * W, rng() * H, 1, 1);
  }
  return c;
}

// ---------------------------------------------------------------- render

const ground = buildGround();
const hLayer = makeCanvas(W, H);
const hg = hLayer.getContext("2d");

function render(ctx, layout, t) {
  ctx.drawImage(ground, 0, 0);

  // --- traveller positions at this instant -------------------------------
  const theta = (t / PERIOD) * Math.PI * 2;
  const travellers = layout.verticals.map((v) => ({
    v,
    x: v.x0 + v.amp * Math.sin(theta * v.rate + v.phase),
  }));

  // --- horizontal family, with the consumed gaps -------------------------
  hg.clearRect(0, 0, W, H);
  hg.lineCap = "butt";
  for (const h of layout.horizontals) {
    hg.strokeStyle = `rgba(${HORIZONTAL_INK[0]},${HORIZONTAL_INK[1]},${HORIZONTAL_INK[2]},${h.alpha.toFixed(3)})`;
    hg.lineWidth = h.weight;
    hg.beginPath();
    hg.moveTo(0, h.y);
    hg.lineTo(W, h.y);
    hg.stroke();
  }
  // consumption: cut the horizontal lines over a band wider than the stroke
  hg.globalCompositeOperation = "destination-out";
  hg.fillStyle = "#000";
  for (const { v, x } of travellers) {
    hg.fillRect(x - v.clearance / 2, 0, v.clearance, H);
  }
  hg.globalCompositeOperation = "source-over";
  ctx.drawImage(hLayer, 0, 0);

  // --- the vertical family, drawn over the cut horizontals ---------------
  for (const { v, x } of travellers) {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, `rgba(${VERTICAL_INK[0]},${VERTICAL_INK[1]},${VERTICAL_INK[2]},0.95)`);
    grad.addColorStop(1, `rgba(${VERTICAL_INK[0]},${VERTICAL_INK[1]},${VERTICAL_INK[2]},0.55)`);
    ctx.fillStyle = grad;
    ctx.fillRect(x - v.stroke / 2, 0, v.stroke, H);
  }

  // --- the open corner and the dense corner are marked -------------------
  ctx.strokeStyle = "rgba(150,168,178,0.22)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.lineTo(W, 14);
  ctx.moveTo(14, 0);
  ctx.lineTo(14, H);
  ctx.stroke();
}

// ---------------------------------------------------------------- boot

const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");
const layout = buildLayout(20261208);

const t0 = performance.now();
function frame(now) {
  render(ctx, layout, now - t0);
  requestAnimationFrame(frame);
}
render(ctx, layout, 0);
requestAnimationFrame(frame);

// ------------------------------------------------------------------
// window.MATERIAL.reconstruct(ctx, boxes, phase)
//
// The material's own two orthogonal families placed on glyph stroke
// boxes. The family running along the stroke gets `count` lines; the
// orthogonal family is laid across the box at the material's pitch.
// Vertical travellers shear with the same sinusoidal law, and where
// they cross they consume the horizontals — the lines are drawn as
// segments with real gaps around each traveller, not covered over.
function inkOf(c, a) {
  return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")";
}

function reconstruct(ctx2, boxes, phase) {
  try {
    if (!boxes || !boxes.length) return;
    const theta = ((phase || 0) % 1) * Math.PI * 2;
    for (let b = 0; b < boxes.length; b++) {
      const box = boxes[b];
      if (!box) continue;
      const n = Math.floor(box.count || 0);
      const bw = box.w || 0;
      const bh = box.h || 0;
      if (n <= 0 || bw <= 0 || bh <= 0) continue;
      const alongY = box.along === "y";

      // ---- the travellers ------------------------------------------------
      // along:"x" -> `count` vertical travellers spaced along the stroke;
      // along:"y" -> a few vertical travellers, `count` horizontal lines.
      const travellers = [];
      if (!alongY) {
        for (let i = 0; i < n; i++) {
          const f = n === 1 ? 0.5 : i / (n - 1);
          travellers.push({
            x0: box.x + f * bw,
            rate: 1 + (((i * 37) % 13) - 6) * 0.03,
            ph: (i * 2.399) % (Math.PI * 2),
            amp: Math.min(9, Math.max(2, (bw / n) * 0.3)),
            stroke: 1.4 + ((i * 17) % 5) * 0.4,
          });
        }
      } else {
        const vn = Math.max(1, Math.min(5, Math.round(bw / 34)));
        for (let j = 0; j < vn; j++) {
          const fj = vn === 1 ? 0.5 : j / (vn - 1);
          travellers.push({
            x0: box.x + fj * bw,
            rate: 1 + (((j * 53) % 11) - 5) * 0.04,
            ph: (j * 1.7) % (Math.PI * 2),
            amp: Math.min(8, Math.max(2, (bw / vn) * 0.25)),
            stroke: 1.5 + ((j * 29) % 4) * 0.5,
          });
        }
      }
      const xs = travellers
        .map(function (tv) {
          return tv.x0 + tv.amp * Math.sin(theta * tv.rate + tv.ph);
        })
        .sort(function (a, c) {
          return a - c;
        });

      // ---- the horizontal family, with the consumed gaps -----------------
      const hcount = alongY ? n : Math.max(1, Math.round(bh / 22));
      for (let hi = 0; hi < hcount; hi++) {
        const hf = hcount === 1 ? 0.5 : hi / (hcount - 1);
        const hy = box.y + hf * bh;
        const alpha = 0.28 + hf * 0.32;
        const weight = 0.7 + hf * 1.5;
        const clear = 7;
        ctx2.strokeStyle = inkOf(HORIZONTAL_INK, alpha);
        ctx2.lineWidth = weight;
        ctx2.beginPath();
        let cursor = box.x;
        const right = box.x + bw;
        for (let xi = 0; xi < xs.length; xi++) {
          const g0 = xs[xi] - clear, g1 = xs[xi] + clear;
          if (g0 > cursor) {
            ctx2.moveTo(cursor, hy);
            ctx2.lineTo(Math.min(g0, right), hy);
          }
          cursor = Math.max(cursor, g1);
        }
        if (cursor < right) {
          ctx2.moveTo(cursor, hy);
          ctx2.lineTo(right, hy);
        }
        ctx2.stroke();
      }

      // ---- the vertical travellers, drawn over the cut horizontals --------
      for (let ti = 0; ti < travellers.length; ti++) {
        const tv = travellers[ti];
        const tx = tv.x0 + tv.amp * Math.sin(theta * tv.rate + tv.ph);
        const grad = ctx2.createLinearGradient(0, box.y, 0, box.y + bh);
        grad.addColorStop(0, inkOf(VERTICAL_INK, 0.95));
        grad.addColorStop(1, inkOf(VERTICAL_INK, 0.55));
        ctx2.fillStyle = grad;
        ctx2.fillRect(tx - tv.stroke / 2, box.y, tv.stroke, bh);
      }
    }
  } catch {
    /* reconstruct must never throw */
  }
}

window.MATERIAL = window.MATERIAL || {};
window.MATERIAL.id = "orthographic-grid";
window.MATERIAL.reconstruct = reconstruct;
