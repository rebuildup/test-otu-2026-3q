// light-shaft-field — a row of area lights dropping bands onto a floor.
//
// Generative rule
//   A row of rectangular area sources hangs above a floor plane. Each
//   source has a distance from the floor and a width, both taken from a
//   seeded sequence, so the shafts it throws are of different widths.
//   A shaft is the projection of the source onto the floor: its width at
//   the floor is the source width scaled by the throw distance, so a high
//   source throws a wide band and a low source a narrow one. The shaft is
//   drawn as a quad from the source edge to its floor band, with a linear
//   falloff in both brightness and width.
//   The floor bands all run in one direction (a single light direction)
//   and are of DIFFERENT LENGTHS: the length of a band is the projection
//   of the source's horizontal offset from the room centre, so the bands
//   are staggered like the shadows of a row of lamps.
//
// Motion law
//   The sources do not blink independently. Their intensity is driven by
//   one travelling wave that runs along the row of sources: source i is
//   lit by a Gaussian pulse whose centre moves from the first source to
//   the last and back over the loop. So a single bright source runs down
//   the row and returns — one lamp at a time hands its light to the next.
//   The shaft brightness, the floor band brightness and the band length
//   all follow that one phase, so the whole field breathes coherently.
//
// Everything is a pure function of elapsed time.

const W = 1280;
const H = 720;
const PERIOD = 1926;

const CEIL_Y = 118; // the line the sources hang from
const FLOOR_Y = 604; // the horizon of the floor plane
const ROW_LEFT = 96;
const ROW_RIGHT = 1184;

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
  const sources = [];
  for (let i = 0; i < count; i++) {
    // the sources march to the right with a growing gap, so the row is
    // not evenly spaced and the left of the frame is quieter
    const u = i / (count - 1);
    const x = ROW_LEFT + (ROW_RIGHT - ROW_LEFT) * Math.pow(u, 1.18);
    const width = 34 + rng() * 96;
    const drop = 74 + rng() * 178; // distance from the source to the floor
    sources.push({
      x,
      width,
      top: CEIL_Y - 12 - rng() * 16,
      bottom: CEIL_Y + 12 + rng() * 16,
      drop,
      // how far along the row the travelling wave reaches this source
      phase: i / (count - 1),
      // the light direction is fixed for the whole room
      cast: (rng() - 0.5) * 2.6,
      warmth: rng(),
    });
  }
  return { sources };
}

// ---------------------------------------------------------------- render

function render(ctx, layout, t) {
  const u = (t / PERIOD) % 1;
  // the pulse travels along the row and back: a triangle on the source index
  const sweep = u < 0.5 ? u * 2 : (1 - u) * 2;

  // --- the room ----------------------------------------------------------
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#0a0f16");
  bg.addColorStop(0.55, "#070b11");
  bg.addColorStop(1, "#04060a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // the ceiling the sources hang from
  const ceil = ctx.createLinearGradient(0, 0, 0, CEIL_Y + 40);
  ceil.addColorStop(0, "rgba(28,38,52,0.85)");
  ceil.addColorStop(1, "rgba(28,38,52,0)");
  ctx.fillStyle = ceil;
  ctx.fillRect(0, 0, W, CEIL_Y + 40);

  // the floor plane: lighter than the room, receding to the horizon
  const floor = ctx.createLinearGradient(0, FLOOR_Y, 0, H);
  floor.addColorStop(0, "rgba(46,58,74,0.55)");
  floor.addColorStop(0.35, "rgba(34,44,58,0.75)");
  floor.addColorStop(1, "rgba(16,21,29,0.95)");
  ctx.fillStyle = floor;
  ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);

  // the floor edge itself
  ctx.fillStyle = "rgba(120,146,176,0.3)";
  ctx.fillRect(0, FLOOR_Y - 1, W, 2);

  // --- the travelling pulse ----------------------------------------------
  // One pulse runs along the row. Its position is the source index it is
  // currently crossing, so at any instant exactly one lamp is at full
  // strength and its neighbours fall off.
  const pulsePos = sweep * (layout.sources.length - 1);

  // --- shafts -------------------------------------------------------------
  // Draw from the far source to the near one so the nearer shafts overlap
  // correctly, and additively so overlapping light accumulates.
  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  const order = layout.sources
    .map((s, i) => ({ s, i }))
    .sort((a, b) => b.i - a.i);

  for (const { s } of order) {
    const d = Math.abs(s.phase * (layout.sources.length - 1) - pulsePos);
    const lit = Math.exp(-Math.pow(d / 0.85, 2));

    // the shaft: a quad from the source down to the floor band
    const halfTop = s.width / 2;
    // the band width at the floor grows with the throw distance
    const halfBottom = halfTop * (1 + s.drop / 190);
    // the band runs in the room's light direction
    const runTop = s.cast * s.drop * 0.16;
    const runBottom = s.cast * s.drop * 0.86;

    const g = ctx.createLinearGradient(0, s.top, 0, FLOOR_Y + 60);
    const warm = 0.5 + s.warmth * 0.5;
    const peak = 0.1 + lit * 0.5;
    g.addColorStop(0, `rgba(255,${Math.round(226 + warm * 20)},${Math.round(170 + warm * 40)},${peak.toFixed(3)})`);
    g.addColorStop(0.45, `rgba(255,${Math.round(214 + warm * 22)},${Math.round(160 + warm * 40)},${(peak * 0.42).toFixed(3)})`);
    g.addColorStop(1, "rgba(255,206,150,0)");

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(s.x - halfTop + runTop, s.top);
    ctx.lineTo(s.x + halfTop + runTop, s.top);
    ctx.lineTo(s.x + halfBottom + runBottom, FLOOR_Y + 40);
    ctx.lineTo(s.x - halfBottom + runBottom, FLOOR_Y + 40);
    ctx.closePath();
    ctx.fill();

    // --- the floor band ----------------------------------------------------
    // Its length is the projection of the source offset from the room
    // centre, so the bands are of visibly different lengths.
    const centreOffset = (s.x - (ROW_LEFT + ROW_RIGHT) / 2) / ((ROW_RIGHT - ROW_LEFT) / 2);
    const bandLen = 42 + Math.abs(centreOffset) * 210 + (1 - lit) * 26;
    const bandX = s.x + runBottom;
    const bandH = 9 + s.drop * 0.055;
    const bg2 = ctx.createLinearGradient(bandX - bandLen / 2, 0, bandX + bandLen / 2, 0);
    const bPeak = 0.12 + lit * 0.62;
    bg2.addColorStop(0, "rgba(255,206,150,0)");
    bg2.addColorStop(0.25, `rgba(255,${Math.round(212 + warm * 22)},${Math.round(158 + warm * 40)},${(bPeak * 0.7).toFixed(3)})`);
    bg2.addColorStop(0.5, `rgba(255,${Math.round(224 + warm * 18)},${Math.round(176 + warm * 36)},${bPeak.toFixed(3)})`);
    bg2.addColorStop(0.75, `rgba(255,${Math.round(212 + warm * 22)},${Math.round(158 + warm * 40)},${(bPeak * 0.7).toFixed(3)})`);
    bg2.addColorStop(1, "rgba(255,206,150,0)");
    ctx.fillStyle = bg2;
    ctx.fillRect(bandX - bandLen / 2, FLOOR_Y + 26, bandLen, bandH);

    // the glow the band throws back onto the room
    const bounce = ctx.createRadialGradient(bandX, FLOOR_Y + 30, 0, bandX, FLOOR_Y + 30, bandLen * 0.85);
    bounce.addColorStop(0, `rgba(255,200,140,${(bPeak * 0.3).toFixed(3)})`);
    bounce.addColorStop(1, "rgba(255,200,140,0)");
    ctx.fillStyle = bounce;
    ctx.fillRect(bandX - bandLen, FLOOR_Y - 90, bandLen * 2, 220);
  }
  ctx.restore();

  // --- the sources themselves --------------------------------------------
  for (const { s, i } of layout.sources.map((s, i) => ({ s, i }))) {
    const d = Math.abs(s.phase * (layout.sources.length - 1) - pulsePos);
    const lit = Math.exp(-Math.pow(d / 0.85, 2));

    // the housing
    ctx.fillStyle = "rgba(16,22,30,0.95)";
    ctx.fillRect(s.x - s.width / 2 - 5, s.top - 9, s.width + 10, s.bottom - s.top + 18);
    // the emissive face
    const face = ctx.createLinearGradient(0, s.top, 0, s.bottom);
    const warm = 0.5 + s.warmth * 0.5;
    const glow = 0.16 + lit * 0.84;
    face.addColorStop(0, `rgba(255,${Math.round(230 + warm * 18)},${Math.round(190 + warm * 30)},${glow.toFixed(3)})`);
    face.addColorStop(0.5, `rgba(255,${Math.round(246 + warm * 10)},${Math.round(214 + warm * 24)},${Math.min(1, glow * 1.12).toFixed(3)})`);
    face.addColorStop(1, `rgba(255,${Math.round(230 + warm * 18)},${Math.round(190 + warm * 30)},${glow.toFixed(3)})`);
    ctx.fillStyle = face;
    ctx.fillRect(s.x - s.width / 2, s.top, s.width, s.bottom - s.top);

    // the mount
    ctx.fillStyle = "rgba(10,14,20,0.95)";
    ctx.fillRect(s.x - 3, 0, 6, s.top - 9);
  }

  // --- haze ---------------------------------------------------------------
  // A soft veil over the whole frame: air in the room, so the shafts have
  // something to be visible in.
  const haze = ctx.createRadialGradient(W * 0.5, FLOOR_Y * 0.75, 40, W * 0.5, FLOOR_Y * 0.75, W * 0.72);
  haze.addColorStop(0, "rgba(150,180,210,0.055)");
  haze.addColorStop(1, "rgba(150,180,210,0)");
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, W, H);

  // --- the floor is grained ----------------------------------------------
  const rng = mulberry32(4242);
  for (let i = 0; i < 2600; i++) {
    const x = rng() * W;
    const y = FLOOR_Y + rng() * (H - FLOOR_Y);
    ctx.fillStyle = rng() > 0.5 ? "rgba(190,210,235,0.05)" : "rgba(0,0,0,0.09)";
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
  // argument: under Chrome's virtual clock the timestamp argument lags
  // the real elapsed time badly.
  render(ctx, layout, performance.now() - t0);
  requestAnimationFrame(frame);
}
render(ctx, layout, 0);
requestAnimationFrame(frame);
