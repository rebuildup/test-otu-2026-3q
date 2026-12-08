// light-shaft-field — a row of area lights dropping bands onto a floor.
//
// Generative rule
//   A row of rectangular area sources hangs above a floor plane. Each
//   source has a position along the row, a height above the floor, a width,
//   and a depth in the room; all four come from a seeded sequence, so no
//   two lamps are alike.
//
//   A shaft is the projection of the source through the room's single
//   light direction onto the floor. Its width at the floor is the source
//   width scaled by the throw, so a lamp hung high throws a wide beam and
//   a low one a narrow beam. The beam is a quad from the source edge to
//   its landing point.
//
//   The landing point is where the beam meets the floor. Because the light
//   has one fixed direction in plan, a lamp off to one side throws its
//   beam sideways, so the band lands far from directly under the lamp, and
//   a lamp near the middle of the room throws a short band. The bands
//   therefore have DIFFERENT LENGTHS, and they sit at different depths on
//   the floor, so the row of lamps lays a scattered set of pools rather
//   than a stripe.
//
// Motion law
//   The lamps do not blink independently. Their intensity comes from one
//   travelling wave running along the row: source i is lit by a Gaussian
//   pulse whose centre moves from the first source to the last and back
//   over the loop. So a single bright lamp runs down the row and returns,
//   handing its light to the next one. The beam brightness, the hot core
//   and the floor band all follow that one phase, so the field breathes
//   as a whole rather than as seven separate flickering fixtures.
//
// Every value is a pure function of elapsed time.

const W = 1280;
const H = 720;
const PERIOD = 1926;

const CEIL_Y = 116; // the line the sources hang from
const FLOOR_Y = 596; // the back edge of the floor plane
const ROW_LEFT = 92;
const ROW_RIGHT = 1190;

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

function buildLayout(seed) {
  const rng = mulberry32(seed);
  const count = 7;

  // The light direction in plan: a fixed unit vector pointing in x and in
  // depth. Every beam is thrown along it.
  const lightDir = { x: 0.34 + rng() * 0.24, z: 0.5 + rng() * 0.5 };

  const sources = [];
  for (let i = 0; i < count; i++) {
    const u = i / (count - 1);
    // the lamps march to the right with a widening gap
    const x = ROW_LEFT + (ROW_RIGHT - ROW_LEFT) * Math.pow(u, 1.16);
    const width = 30 + rng() * 92;
    // height above the floor
    const drop = 96 + rng() * 190;
    // depth in the room: 0 is the back wall, 1 is the front
    const depth = 0.05 + rng() * 0.92;
    sources.push({
      x,
      width,
      top: CEIL_Y - 14 - rng() * 14,
      bottom: CEIL_Y + 14 + rng() * 14,
      drop,
      depth,
      phase: u,
      warmth: rng(),
      // each lamp's beam leans a little differently, so the row of beams
      // fans rather than combing
      lean: (rng() - 0.5) * 0.22,
    });
  }
  return { sources, lightDir };
}

// where a beam lands on the floor
function landing(s, dir) {
  // the beam travels along the light direction, scaled by the throw
  const travel = s.drop / 210;
  const dx = dir.x * travel * 300;
  const dz = dir.z * travel * 300;
  // the landing point in screen space
  const x = s.x + dx;
  // depth of the landing point, mapped onto the floor plane
  const depth = Math.min(0.97, Math.max(0.03, s.depth * 0.72 + dz * 0.0011));
  const y = FLOOR_Y + 22 + Math.pow(depth, 1.3) * (H - FLOOR_Y - 52);
  return { x, y, depth };
}

function render(ctx, layout, t) {
  const u = (t / PERIOD) % 1;
  // the pulse travels along the row and back: a triangle on the source index
  const sweep = u < 0.5 ? u * 2 : (1 - u) * 2;
  const pulsePos = sweep * (layout.sources.length - 1);

  // --- the room ----------------------------------------------------------
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#0b1119");
  bg.addColorStop(0.5, "#080c12");
  bg.addColorStop(1, "#04060a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // the ceiling the sources hang from
  const ceil = ctx.createLinearGradient(0, 0, 0, CEIL_Y + 46);
  ceil.addColorStop(0, "rgba(34,46,62,0.9)");
  ceil.addColorStop(1, "rgba(34,46,62,0)");
  ctx.fillStyle = ceil;
  ctx.fillRect(0, 0, W, CEIL_Y + 46);

  // the floor plane
  const floor = ctx.createLinearGradient(0, FLOOR_Y, 0, H);
  floor.addColorStop(0, "rgba(52,66,84,0.6)");
  floor.addColorStop(0.3, "rgba(38,49,64,0.8)");
  floor.addColorStop(1, "rgba(17,23,31,0.96)");
  ctx.fillStyle = floor;
  ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
  ctx.fillStyle = "rgba(132,158,188,0.32)";
  ctx.fillRect(0, FLOOR_Y - 1, W, 2);

  // --- beams ---------------------------------------------------------------
  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  const order = layout.sources
    .map((s, i) => ({ s, i }))
    .sort((a, b) => b.s.depth - a.s.depth);

  for (const { s } of order) {
    const d = Math.abs(s.phase * (layout.sources.length - 1) - pulsePos);
    const lit = Math.exp(-Math.pow(d / 0.8, 2));
    const land = landing(s, layout.lightDir);

    const warm = 0.5 + s.warmth * 0.5;
    const r0 = Math.round(226 + warm * 26);
    const g0 = Math.round(186 + warm * 32);
    const b0 = Math.round(126 + warm * 52);

    // the beam widens with the throw
    const halfTop = s.width / 2;
    const halfBottom = halfTop * (1 + s.drop / 110);
    // the beam leans from the source to its landing point
    const leanTop = s.lean * 60;
    const leanBottom = land.x - s.x + s.lean * 130;

    const g = ctx.createLinearGradient(0, s.top, 0, land.y);
    const peak = 0.2 + lit * 0.66;
    g.addColorStop(0, `rgba(${r0},${g0},${b0},${peak.toFixed(3)})`);
    g.addColorStop(0.3, `rgba(${r0},${g0},${b0},${(peak * 0.62).toFixed(3)})`);
    g.addColorStop(0.76, `rgba(${r0},${g0},${b0},${(peak * 0.26).toFixed(3)})`);
    g.addColorStop(1, `rgba(${r0},${g0},${b0},0)`);

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(s.x - halfTop + leanTop, s.top);
    ctx.lineTo(s.x + halfTop + leanTop, s.top);
    ctx.lineTo(land.x + halfBottom + leanBottom, land.y);
    ctx.lineTo(land.x - halfBottom + leanBottom, land.y);
    ctx.closePath();
    ctx.fill();

    // the hot core of the beam
    const core = ctx.createLinearGradient(0, s.top, 0, land.y);
    const cPeak = 0.12 + lit * 0.62;
    core.addColorStop(0, `rgba(255,248,228,${cPeak.toFixed(3)})`);
    core.addColorStop(0.46, `rgba(255,242,216,${(cPeak * 0.44).toFixed(3)})`);
    core.addColorStop(1, "rgba(255,242,216,0)");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.moveTo(s.x - halfTop * 0.36, s.top);
    ctx.lineTo(s.x + halfTop * 0.36, s.top);
    ctx.lineTo(land.x + halfBottom * 0.3 + leanBottom, land.y);
    ctx.lineTo(land.x - halfBottom * 0.3 + leanBottom, land.y);
    ctx.closePath();
    ctx.fill();

    // --- the floor band ----------------------------------------------------
    // Its length is the projection of the lamp's offset from the room's
    // centre: a lamp in the middle throws a short band, a lamp at the end
    // throws a long one.
    const centreOffset = Math.abs(
      (s.x - (ROW_LEFT + ROW_RIGHT) / 2) / ((ROW_RIGHT - ROW_LEFT) / 2),
    );
    const bandLen = 52 + centreOffset * 330;
    // a band further forward on the floor is drawn longer, by perspective
    const bandScale = 0.72 + land.depth * 0.5;
    const len = bandLen * bandScale;
    const bandH = (9 + s.drop * 0.05) * bandScale;

    const bg2 = ctx.createLinearGradient(land.x - len / 2, 0, land.x + len / 2, 0);
    const bPeak = 0.18 + lit * 0.66;
    bg2.addColorStop(0, "rgba(255,206,150,0)");
    bg2.addColorStop(0.2, `rgba(${r0},${g0},${b0},${(bPeak * 0.62).toFixed(3)})`);
    bg2.addColorStop(0.5, `rgba(255,${Math.round(232 + warm * 20)},${Math.round(190 + warm * 34)},${bPeak.toFixed(3)})`);
    bg2.addColorStop(0.8, `rgba(${r0},${g0},${b0},${(bPeak * 0.62).toFixed(3)})`);
    bg2.addColorStop(1, "rgba(255,206,150,0)");
    ctx.fillStyle = bg2;
    ctx.fillRect(land.x - len / 2, land.y - bandH / 2, len, bandH);

    // the pool of light the band throws back onto the room
    const bounce = ctx.createRadialGradient(land.x, land.y, 0, land.x, land.y, len * 0.8);
    bounce.addColorStop(0, `rgba(255,196,132,${(bPeak * 0.34).toFixed(3)})`);
    bounce.addColorStop(1, "rgba(255,196,132,0)");
    ctx.fillStyle = bounce;
    ctx.fillRect(land.x - len, land.y - len * 0.6, len * 2, len * 1.2);
  }
  ctx.restore();

  // --- the sources themselves ---------------------------------------------
  for (const s of layout.sources) {
    const d = Math.abs(s.phase * (layout.sources.length - 1) - pulsePos);
    const lit = Math.exp(-Math.pow(d / 0.8, 2));
    const warm = 0.5 + s.warmth * 0.5;

    ctx.fillStyle = "rgba(13,19,27,0.96)";
    ctx.fillRect(s.x - s.width / 2 - 5, s.top - 10, s.width + 10, s.bottom - s.top + 20);
    const face = ctx.createLinearGradient(0, s.top, 0, s.bottom);
    const glow = 0.14 + lit * 0.86;
    face.addColorStop(0, `rgba(255,${Math.round(226 + warm * 24)},${Math.round(184 + warm * 36)},${glow.toFixed(3)})`);
    face.addColorStop(0.5, `rgba(255,${Math.round(248 + warm * 8)},${Math.round(216 + warm * 26)},${Math.min(1, glow * 1.15).toFixed(3)})`);
    face.addColorStop(1, `rgba(255,${Math.round(226 + warm * 24)},${Math.round(184 + warm * 36)},${glow.toFixed(3)})`);
    ctx.fillStyle = face;
    ctx.fillRect(s.x - s.width / 2, s.top, s.width, s.bottom - s.top);

    // the mount
    ctx.fillStyle = "rgba(9,13,19,0.96)";
    ctx.fillRect(s.x - 3, 0, 6, s.top - 10);
  }

  // --- haze ---------------------------------------------------------------
  const haze = ctx.createRadialGradient(W * 0.5, FLOOR_Y * 0.72, 40, W * 0.5, FLOOR_Y * 0.72, W * 0.75);
  haze.addColorStop(0, "rgba(150,180,210,0.06)");
  haze.addColorStop(1, "rgba(150,180,210,0)");
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, W, H);

  // --- floor grain --------------------------------------------------------
  const rng = mulberry32(4242);
  for (let i = 0; i < 2400; i++) {
    const x = rng() * W;
    const y = FLOOR_Y + rng() * (H - FLOOR_Y);
    ctx.fillStyle = rng() > 0.5 ? "rgba(190,210,235,0.045)" : "rgba(0,0,0,0.085)";
    ctx.fillRect(x, y, 1, 1);
  }
}

// ---------------------------------------------------------------- boot

const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");
const layout = buildLayout(20261208);

const t0 = performance.now();
function frame() {
  // performance.now() read inside the callback, not the rAF timestamp
  // argument: under Chrome's virtual clock the timestamp argument lags the
  // real elapsed time badly.
  render(ctx, layout, performance.now() - t0);
  requestAnimationFrame(frame);
}
render(ctx, layout, 0);
requestAnimationFrame(frame);

// ------------------------------------------------------------- reconstruct
// window.MATERIAL hook for the correspondence diagram: rebuild a character
// from this material's own vocabulary. Each stroke box is filled with
// light shafts -- source, widening beam, hot core and the floor pool --
// repeated along the stroke, their brightness running on the same
// travelling pulse that sweeps the row of lamps. Colours are the beam's
// warm ambers, deepened a step so they still read on the light panel.
window.MATERIAL = window.MATERIAL || {};
window.MATERIAL.reconstruct = function (ctx, boxes, phase) {
  if (!ctx || !Array.isArray(boxes) || !boxes.length) return;
  const ph = (typeof phase === "number" && isFinite(phase)) ? phase : 0;
  // the same triangle sweep the lamp row uses
  const sweep = ph < 0.5 ? ph * 2 : (1 - ph) * 2;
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
        const lit = 0.22 + 0.78 * Math.exp(-Math.pow((f - sweep) / 0.16, 2));
        const warm = 0.5 + (((i * 37 + b * 11) % 10) / 18);
        const r0 = Math.round(150 + warm * 40);
        const g0 = Math.round(92 + warm * 34);
        const b0 = Math.round(38 + warm * 26);
        const L = pitch * 0.78;
        const w0 = Math.min(th * 0.10, L * 0.08);
        const w1 = Math.min(th * 0.30, L * 0.26);
        const cx = horiz ? bx.x + bx.w * f : bx.x + bx.w / 2;
        const cy = horiz ? bx.y + bx.h / 2 : bx.y + bx.h * f;
        ctx.save();
        ctx.translate(cx, cy);
        if (!horiz) ctx.rotate(Math.PI / 2); // local +u runs along the stroke

        // the beam: widens toward the landing end, fades downstream
        const g = ctx.createLinearGradient(-L / 2, 0, L / 2, 0);
        g.addColorStop(0, rgba([r0, g0, b0], (0.30 * lit).toFixed(3)));
        g.addColorStop(0.55, rgba([r0, g0, b0], (0.16 * lit).toFixed(3)));
        g.addColorStop(1, rgba([r0, g0, b0], (0.05 * lit).toFixed(3)));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(-L / 2, -w0);
        ctx.lineTo(-L / 2, w0);
        ctx.lineTo(L / 2, w1);
        ctx.lineTo(L / 2, -w1);
        ctx.closePath();
        ctx.fill();

        // the hot core of the beam
        const core = ctx.createLinearGradient(-L / 2, 0, L / 2, 0);
        core.addColorStop(0, "rgba(255,236,200," + (0.50 * lit).toFixed(3) + ")");
        core.addColorStop(0.6, "rgba(255,226,180," + (0.22 * lit).toFixed(3) + ")");
        core.addColorStop(1, "rgba(255,226,180,0)");
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.moveTo(-L / 2, -w0 * 0.4);
        ctx.lineTo(-L / 2, w0 * 0.4);
        ctx.lineTo(L / 2, w1 * 0.4);
        ctx.lineTo(L / 2, -w1 * 0.4);
        ctx.closePath();
        ctx.fill();

        // the area source at the upstream end
        ctx.fillStyle = "rgba(70,50,32,0.9)";
        ctx.fillRect(-L / 2 - 1.5, -th * 0.20, 3, th * 0.40);

        // the pool of light the beam throws at its landing point
        const pr = Math.max(2, Math.min(w1 * 2.2, th * 0.40));
        const pool = ctx.createLinearGradient(L / 2 - pr, 0, L / 2 + pr, 0);
        pool.addColorStop(0, "rgba(255,214,150,0)");
        pool.addColorStop(0.5, "rgba(255,214,150," + (0.50 * lit).toFixed(3) + ")");
        pool.addColorStop(1, "rgba(255,214,150,0)");
        ctx.fillStyle = pool;
        ctx.fillRect(L / 2 - pr, -pr * 0.5, pr * 2, pr);

        ctx.restore();
      }
    }
  } catch {
    // reconstruction is best-effort: never break the host frame
  }
};
