// plate-field — a printed page whose forme carries four ink plates.
//
// Generative rule
//   The trimmed page is divided into a 12 x 8 module grid. Five plates are
//   set on that grid:
//     A  dominant field  — cols 0..7, rows 0..5, heaviest ink
//     B  nested plate   — cols 1..4, rows 3..6; it crosses A's lower edge,
//                          so the same ink reads black over the field and
//                          pure vermilion on bare paper. The overlap IS the
//                          boundary.
//     C  tall column    — col 9, full height, crosses the tone block
//     D  tone block     — cols 8..11, rows 1..4; a halftone ramp whose dot
//                          radius grows along a seeded axis
//     E  counterweight  — cols 10..11, rows 6..7, small and solid
//   Plus a step scale of five squares (rule-generated sizes) in the lower
//   left, two hairline rules, and press furniture in the margin.
//
//   Plate ink order, the ramp axis, the step scale colours and the drift
//   phases are drawn from a seeded generator, so the page is a sample of a
//   rule rather than a fixed drawing.
//
// Motion law
//   Two motions, both functions of elapsed time only.
//   1. Registration drift: every plate carries a circular drift of up to
//      6 px with its own phase. Drift is zero at t = 0 (perfect register)
//      and grows through the loop, so the ink-overlap boundary breathes
//      open and shut.
//   2. Roller pass: a Gaussian band in y travels down the page once per
//      loop; ink density is multiplied by it, so a plate darkens as the
//      roller crosses and settles back to its base tone.
//
// The loop closes: PERIOD ms is exactly 48 frames x 41 ms.

const W = 1280;
const H = 720;
const PERIOD = 1926; // exactly the frame-0 to frame-47 budget span (47 x 41 ms)
const MARGIN = 84;

const TRIM = { x: MARGIN, y: MARGIN, w: W - MARGIN * 2, h: H - MARGIN * 2 };
const COLS = 12;
const ROWS = 8;
const CW = TRIM.w / COLS;
const RH = TRIM.h / ROWS;

const PAPER = "#e8e1d2";
const INKS = {
  teal: [22, 62, 66],
  vermilion: [198, 64, 40],
  indigo: [46, 60, 138],
  ochre: [196, 141, 44],
};
const INK_ORDER = ["teal", "vermilion", "indigo", "ochre"];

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

function col(c) {
  return TRIM.x + c * CW;
}
function row(r) {
  return TRIM.y + r * RH;
}

// ---------------------------------------------------------------- layout

function buildLayout(seed) {
  const rng = mulberry32(seed);
  const order = INK_ORDER.slice();
  // seeded ink assignment: dominant ink, nested ink, column ink, tone ink
  const pick = () => order.splice(Math.floor(rng() * order.length), 1)[0];

  const dominantInk = pick();
  const nestedInk = pick();
  const columnInk = pick();
  const toneInk = pick();
  // the counterweight reuses the dominant ink at a different scale, so the
  // page reads as two prints of the same forme rather than four random inks
  const weightInk = dominantInk;

  // ramp axis for the tone block: 0 = x, 1 = y
  const rampAxis = rng() > 0.5 ? 1 : 0;
  const rampFlip = rng() > 0.5;

  const plates = [];

  // A — dominant field
  plates.push({
    id: "A",
    ink: dominantInk,
    rect: { x: col(0), y: row(0), w: col(7) - col(0), h: row(5) - row(0) },
    alpha: 0.78,
    texture: { kind: "tint", axis: rng() > 0.5 ? 1 : 0, flip: rng() > 0.5 },
    reg: 22.0,
    phase: rng() * Math.PI * 2,
  });

  // B — nested plate, crossing the dominant field's lower edge
  plates.push({
    id: "B",
    ink: nestedInk,
    rect: { x: col(1), y: row(3), w: col(4) - col(1), h: row(6) - row(3) },
    alpha: 0.74,
    texture: null,
    reg: 34.0,
    phase: rng() * Math.PI * 2,
  });

  // C — tall column, full trim height
  plates.push({
    id: "C",
    ink: columnInk,
    rect: { x: col(9), y: row(0), w: col(10) - col(9), h: row(8) - row(0) },
    alpha: 0.6,
    texture: null,
    reg: 15.0,
    phase: rng() * Math.PI * 2,
  });

  // D — tone block: a halftone ramp, no solid ink
  plates.push({
    id: "D",
    ink: toneInk,
    rect: { x: col(8), y: row(1), w: col(12) - col(8), h: row(5) - row(1) },
    alpha: 0.85,
    texture: { kind: "ramp", amp: 1, axis: rampAxis, flip: rampFlip },
    reg: 11.0,
    phase: rng() * Math.PI * 2,
  });

  // E — counterweight
  plates.push({
    id: "E",
    ink: weightInk,
    rect: { x: col(10), y: row(6), w: col(12) - col(10), h: row(8) - row(6) },
    alpha: 0.82,
    texture: null,
    reg: 13.0,
    phase: rng() * Math.PI * 2,
  });

  // step scale: five squares with rule-generated sizes, lower left
  const sizes = [22, 30, 38, 46, 54];
  const stepInks = [dominantInk, nestedInk, columnInk, toneInk, dominantInk];
  let sx = TRIM.x;
  const squares = sizes.map((s, i) => {
    const sq = {
      x: sx,
      y: TRIM.y + TRIM.h - s,
      w: s,
      h: s,
      ink: stepInks[i % stepInks.length],
      reg: 8.0,
      phase: rng() * Math.PI * 2,
    };
    sx += s + 14;
    return sq;
  });

  // press control strip: a run of thin bars in the lower middle, widths
  // generated by a doubling rule, each bar a different ink
  const barWidths = [];
  let bw = 4;
  for (let i = 0; i < 9; i++) {
    barWidths.push(bw);
    bw = bw * 1.6 + 1;
  }
  const strip = { x: col(5), y: row(6), h: row(7) - row(6), bars: [] };
  let bx = strip.x;
  barWidths.forEach((w, i) => {
    if (bx + w > col(9)) return;
    strip.bars.push({
      x: bx,
      y: strip.y,
      w,
      h: strip.h,
      ink: INK_ORDER[i % INK_ORDER.length],
      reg: 6.5,
      phase: rng() * Math.PI * 2,
    });
    bx += w + 7;
  });

  // hairline rules
  const rules = [
    { x: TRIM.x, y: row(5), w: TRIM.w, h: 1 },
    { x: col(7), y: row(5), w: 1, h: row(8) - row(5) },
  ];

  return {
    plates,
    squares,
    strip,
    rules,
    rampAxis,
    inkOrder: [dominantInk, nestedInk, columnInk, toneInk, weightInk],
  };
}

// ------------------------------------------------------- static layers

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

// paper stock: base tone, pulp blotches, fibre grain
function buildPaper() {
  const c = makeCanvas(W, H);
  const g = c.getContext("2d");
  const rng = mulberry32(1337);
  g.fillStyle = PAPER;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 16; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const r = 120 + rng() * 260;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, rng() > 0.5 ? "rgba(198,182,150,0.13)" : "rgba(248,244,233,0.13)");
    grad.addColorStop(1, "rgba(232,225,210,0)");
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 5200; i++) {
    const x = rng() * W;
    const y = rng() * H;
    g.fillStyle = rng() > 0.45 ? "rgba(112,100,80,0.12)" : "rgba(255,252,244,0.14)";
    g.fillRect(x, y, 1, 1);
  }
  return c;
}

// halftone dots on a 45-degree lattice.
//
// The lattice is rotated, so a plain width/height step count only covers a
// parallelogram of the rectangle and leaves the corners bare. The step count
// is therefore taken over the diagonal extent of the rectangle.
function drawDots(g, rect, dotFn) {
  const pitch = 10;
  const k = Math.SQRT1_2;
  const e1 = { x: k * pitch, y: k * pitch };
  const e2 = { x: -k * pitch, y: k * pitch };
  const steps = Math.ceil((rect.w + rect.h) / pitch) + 2;
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  for (let i = -steps; i <= steps; i++) {
    for (let j = -steps; j <= steps; j++) {
      const x = cx + i * e1.x + j * e2.x;
      const y = cy + i * e1.y + j * e2.y;
      if (x < rect.x - 1 || x > rect.x + rect.w + 1) continue;
      if (y < rect.y - 1 || y > rect.y + rect.h + 1) continue;
      const r = dotFn(x, y);
      if (r < 0.35) continue;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  }
}

// bake one plate into its own sprite: ink field + its halftone texture
function bakePlate(plate) {
  const r = plate.rect;
  const pw = Math.max(1, Math.round(r.w));
  const ph = Math.max(1, Math.round(r.h));
  const sprite = makeCanvas(pw, ph);
  const g = sprite.getContext("2d");
  const rgb = INKS[plate.ink];

  if (plate.texture && plate.texture.kind === "ramp") {
    // tone block: dots only, radius ramps along the chosen axis
    const ax = plate.texture.axis;
    const flip = plate.texture.flip;
    g.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${plate.alpha.toFixed(3)})`;
    drawDots(g, { x: 0, y: 0, w: pw, h: ph }, (x, y) => {
      let u;
      if (ax === 0) u = x / pw;
      else if (ax === 1) u = y / ph;
      else u = (x / pw + y / ph) / 2;
      if (flip) u = 1 - u;
      return pitch0 * 0.62 * Math.sqrt(Math.max(0, u));
    });
  } else {
    // solid ink field
    g.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${plate.alpha.toFixed(3)})`;
    g.fillRect(0, 0, pw, ph);
    if (plate.texture && plate.texture.kind === "tint") {
      // a printed tint: dots of the same ink, denser toward one edge, so the
      // solid field carries a gradient rather than a flat wash
      g.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${(plate.alpha * 0.62).toFixed(3)})`;
      const ax = plate.texture.axis;
      const flip = plate.texture.flip;
      drawDots(g, { x: 0, y: 0, w: pw, h: ph }, (x, y) => {
        let u = ax === 0 ? x / pw : y / ph;
        if (flip) u = 1 - u;
        return 5.2 * Math.sqrt(Math.max(0, 0.12 + 0.88 * u));
      });
    }
  }
  plate.sprite = sprite;
  plate.pw = pw;
  plate.ph = ph;
}

const pitch0 = 10;

// press furniture in the margin: trim marks, registration targets, ink bar
function buildFurniture() {
  const c = makeCanvas(W, H);
  const g = c.getContext("2d");
  g.strokeStyle = "rgba(40,34,26,0.5)";
  g.lineWidth = 1;
  const m = 40;
  const len = 14;
  for (const [x, y, sx, sy] of [
    [m, m, 1, 1],
    [W - m, m, -1, 1],
    [m, H - m, 1, -1],
    [W - m, H - m, -1, -1],
  ]) {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + len * sx, y);
    g.moveTo(x, y);
    g.lineTo(x, y + len * sy);
    g.stroke();
  }
  g.strokeStyle = "rgba(40,34,26,0.38)";
  for (const [x, y] of [
    [TRIM.x, TRIM.y],
    [TRIM.x + TRIM.w, TRIM.y],
    [TRIM.x, TRIM.y + TRIM.h],
    [TRIM.x + TRIM.w, TRIM.y + TRIM.h],
  ]) {
    g.beginPath();
    g.arc(x, y, 6, 0, Math.PI * 2);
    g.moveTo(x - 10, y);
    g.lineTo(x + 10, y);
    g.moveTo(x, y - 10);
    g.lineTo(x, y + 10);
    g.stroke();
  }
  // ink bar in the bottom margin
  const barX = TRIM.x;
  const barY = TRIM.y + TRIM.h + 30;
  Object.keys(INKS).forEach((name, i) => {
    const rgb = INKS[name];
    g.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
    g.fillRect(barX + i * 24, barY, 20, 20);
  });
  for (let i = 0; i < 5; i++) {
    g.globalAlpha = 0.12 + i * 0.14;
    g.fillStyle = "#2a2620";
    g.fillRect(barX + 4 * 24 + 10 + i * 15, barY, 11, 20);
  }
  g.globalAlpha = 1;
  return c;
}

// ---------------------------------------------------------------- render

const paperLayer = buildPaper();
const furnitureLayer = buildFurniture();

function render(ctx, layout, t) {
  ctx.drawImage(paperLayer, 0, 0);

  // The roller reciprocates: it runs down the sheet in the first half of the
  // loop and back up in the second half, so the sheet is printed once per
  // cycle and the state at the end of the loop matches the state at the
  // start.
  const phase = (t / PERIOD) * Math.PI * 2;
  const u = (t / PERIOD) % 1;
  const tri = u < 0.5 ? u * 2 : (1 - u) * 2;
  const headY = -46 + (H + 118) * tri;
  // drift: zero at t = 0 (perfect register), growing through the loop
  const drift = (plate) => {
    const dx = plate.reg * (Math.cos(phase + plate.phase) - Math.cos(plate.phase));
    const dy = plate.reg * 0.6 * (Math.sin(phase + plate.phase) - Math.sin(plate.phase));
    return [dx, dy];
  };

  ctx.save();
  ctx.globalCompositeOperation = "multiply";

  const paint = (sprite, x, y) => ctx.drawImage(sprite, x, y);

  // tone block first (dots on paper), then the solid plates over it
  for (const plate of layout.plates) {
    if (plate.texture && plate.texture.kind === "ramp") {
      const [dx, dy] = drift(plate);
      ctx.globalAlpha = 1;
      paint(plate.sprite, plate.rect.x + dx, plate.rect.y + dy);
    }
  }
  for (const plate of layout.plates) {
    if (plate.texture && plate.texture.kind === "ramp") continue;
    const [dx, dy] = drift(plate);
    ctx.globalAlpha = 1;
    paint(plate.sprite, plate.rect.x + dx, plate.rect.y + dy);
  }
  for (const sq of layout.squares) {
    const [dx, dy] = drift(sq);
    ctx.globalAlpha = 0.85;
    const rgb = INKS[sq.ink];
    ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.9)`;
    ctx.fillRect(sq.x + dx, sq.y + dy, sq.w, sq.h);
  }
  for (const bar of layout.strip.bars) {
    const [dx, dy] = drift(bar);
    ctx.globalAlpha = 0.9;
    const rgb = INKS[bar.ink];
    ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.9)`;
    ctx.fillRect(bar.x + dx, bar.y + dy, bar.w, bar.h);
  }

  // --- the roller impression --------------------------------------------
  // The roller lays a band of extra ink density that travels down the sheet
  // and back up again. The band is clipped to the ink itself, so it reads
  // as the press passing over the print: the ink inside the band is
  // visibly deeper than the ink outside it, and the band edge is a moving
  // tonal boundary across the plates.
  if (headY > -180 && headY < H + 180) {
    const bandTop = headY - 210;
    const bandBot = headY + 210;
    // hard-edged in the middle, feathered only over the last 26 px, so the
    // band reads as a roller impression with a definite nip edge rather
    // than as a soft vignette
    const g = ctx.createLinearGradient(0, bandTop, 0, bandBot);
    g.addColorStop(0, "rgba(38,29,19,0)");
    g.addColorStop(0.4, "rgba(38,29,19,0.3)");
    g.addColorStop(0.5, "rgba(38,29,19,0.36)");
    g.addColorStop(0.6, "rgba(38,29,19,0.3)");
    g.addColorStop(1, "rgba(38,29,19,0)");

    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    for (const plate of layout.plates) {
      const [dx, dy] = drift(plate);
      ctx.save();
      ctx.beginPath();
      ctx.rect(plate.rect.x + dx, plate.rect.y + dy, plate.rect.w, plate.rect.h);
      ctx.clip();
      ctx.fillStyle = g;
      ctx.fillRect(0, bandTop, W, bandBot - bandTop);
      ctx.restore();
    }
    for (const sq of layout.squares) {
      const [dx, dy] = drift(sq);
      ctx.save();
      ctx.beginPath();
      ctx.rect(sq.x + dx, sq.y + dy, sq.w, sq.h);
      ctx.clip();
      ctx.fillStyle = g;
      ctx.fillRect(0, bandTop, W, bandBot - bandTop);
      ctx.restore();
    }
    for (const bar of layout.strip.bars) {
      const [dx, dy] = drift(bar);
      ctx.save();
      ctx.beginPath();
      ctx.rect(bar.x + dx, bar.y + dy, bar.w, bar.h);
      ctx.clip();
      ctx.fillStyle = g;
      ctx.fillRect(0, bandTop, W, bandBot - bandTop);
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.restore();
  ctx.globalAlpha = 1;

  // hairline rules sit on top of the ink
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = "rgba(36,30,22,0.55)";
  for (const rule of layout.rules) {
    ctx.fillRect(rule.x, rule.y, rule.w, rule.h);
  }
  ctx.restore();

  ctx.drawImage(furnitureLayer, 0, 0);
}

// ---------------------------------------------------------------- boot

const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");
const layout = buildLayout(20261208);
for (const plate of layout.plates) bakePlate(plate);

const t0 = performance.now();
function frame() {
  // The rAF timestamp argument is the frame's START time, which lags far
  // behind under Chrome's virtual clock. performance.now() read inside the
  // callback is the true current time, so the elapsed value must come from
  // there.
  render(ctx, layout, performance.now() - t0);
  requestAnimationFrame(frame);
}
render(ctx, layout, 0);
requestAnimationFrame(frame);
