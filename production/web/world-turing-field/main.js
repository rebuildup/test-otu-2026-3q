// world-turing-field — 反応拡散の面。数学が形を生长する世界。
//
// The world is not made of materials and not a physical space: it is a
// mathematical object that has grown. Two chemicals diffuse across a grid and
// react; the ratio of their rates decides whether the field settles into
// spots, stripes, worms or coral. Nothing is drawn — the pattern is what the
// equation does.
//
// The world layer is the LOOK of that field: a low horizon, the grid seen
// almost edge-on so that near cells are large and far cells small, and the
// concentration of the second chemical read as relief. Distance is carried by
// fog (far rows wash out toward the sky) rather than by perspective alone.
//
// Palette: bone-white mist, sage in the troughs, ochre on the ridges, a warm
// low band at the horizon. It is a landscape of a formula, and it reads as one
// whether or not a glyph material is dropped into it.
//
// The rule:
//   du/dt = Du * lap(u) - u*v^2 + F*(1-u)
//   dv/dt = Dv * lap(v) + u*v^2 - (F+k)*v
// with F and k slowly drifting, so the pattern reorganises across the loop
// rather than merely moving.

(function () {
  "use strict";

  const W = 1280;
  const H = 720;

  // The field's grid. Wide enough that the pattern reads, small enough that
  // the simulation keeps up with real time.
  const COLS = 112;
  const ROWS = 46;

  const DU = 0.16;
  const DV = 0.08;
  const DT = 1.0;

  // The horizon sits high: the field is a floor seen almost edge-on.
  const HORIZON = 206;

  let u = new Float32Array(COLS * ROWS);
  let v = new Float32Array(COLS * ROWS);
  let u2 = new Float32Array(COLS * ROWS);
  let v2 = new Float32Array(COLS * ROWS);

  // Deterministic seed so the world is the same every run.
  function seed() {
    let s = 0x2f6e2b1;
    const rnd = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = 0; i < u.length; i += 1) {
      u[i] = 1;
      v[i] = 0;
    }
    // a handful of seeds, scattered
    for (let k = 0; k < 26; k += 1) {
      const cx = Math.floor(rnd() * COLS);
      const cy = Math.floor(rnd() * ROWS);
      for (let dy = -3; dy <= 3; dy += 1) {
        for (let dx = -3; dx <= 3; dx += 1) {
          const x = (cx + dx + COLS) % COLS;
          const y = (cy + dy + ROWS) % ROWS;
          u[y * COLS + x] = 0.5;
          v[y * COLS + x] = 0.25 + rnd() * 0.2;
        }
      }
    }
  }

  function step(f, k) {
    for (let y = 0; y < ROWS; y += 1) {
      const yn = ((y - 1 + ROWS) % ROWS) * COLS;
      const ys = ((y + 1) % ROWS) * COLS;
      const yc = y * COLS;
      for (let x = 0; x < COLS; x += 1) {
        const xm = (x - 1 + COLS) % COLS;
        const xp = (x + 1) % COLS;
        const i = yc + x;
        const uu = u[i];
        const vv = v[i];
        const lapU =
          u[yc + xm] + u[yc + xp] + u[yn + x] + u[ys + x] - 4 * uu;
        const lapV =
          v[yc + xm] + v[yc + xp] + v[yn + x] + v[ys + x] - 4 * vv;
        const reaction = uu * vv * vv;
        u2[i] = uu + (DU * lapU - reaction + f * (1 - uu)) * DT;
        v2[i] = vv + (DV * lapV + reaction - (f + k) * vv) * DT;
      }
    }
    const tu = u;
    const tv = v;
    u = u2;
    v = v2;
    u2 = tu;
    v2 = tv;
  }

  /** Advance the field. The rates drift so the pattern reorganises. */
  function advance(steps, phase) {
    for (let s = 0; s < steps; s += 1) {
      // The drift is slow: the pattern changes character over the loop rather
      // than flickering between two states.
      const p = (phase + s / steps) % 1;
      const f = 0.037 + 0.0022 * Math.sin(p * Math.PI * 2);
      const k = 0.060 + 0.0013 * Math.sin(p * Math.PI * 2 + 1.1);
      step(f, k);
    }
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function mix(c1, c2, t) {
    return [
      Math.round(lerp(c1[0], c2[0], t)),
      Math.round(lerp(c1[1], c2[1], t)),
      Math.round(lerp(c1[2], c2[2], t)),
    ];
  }

  // bone mist -> sage trough -> ochre ridge
  const SKY = [232, 229, 219];
  const FAR = [206, 208, 196];
  const LOW = [122, 134, 118];
  const MID = [188, 176, 132];
  const HIGH = [226, 202, 146];
  const WARM = [238, 214, 170];

  /**
   * Draw the field as a floor seen almost edge-on.
   *
   * Each grid cell is a vertical bar: its height is the concentration of the
   * second chemical, its width and its baseline are given by the depth row.
   * Far rows wash out toward the sky, so distance is fog first and
   * perspective second.
   */
  function draw(ctx, phase) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "rgb(232,229,219)";
    ctx.fillRect(0, 0, W, H);

    // sky: a warm band just above the horizon, cooler above it
    const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
    sky.addColorStop(0, "rgb(228,228,224)");
    sky.addColorStop(0.72, "rgb(238,231,214)");
    sky.addColorStop(1, "rgb(243,225,196)");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, HORIZON + 2);

    // The rows run far (row 0) to near (row ROWS-1).
    for (let y = 0; y < ROWS; y += 1) {
      const depth = y / (ROWS - 1);
      // A ground plane seen almost edge-on: every row's cells are scaled by
      // the same factor and placed symmetrically about the vanishing point, so
      // the columns run as rays from the centre and the field reads as a floor
      // rather than as a fan of spikes.
      const p = 1 - depth; // 1 at the horizon, 0 at the front
      const persp = p * p;
      const spread = 0.14 + 0.86 * (1 - persp);
      const baseY = HORIZON + (H - HORIZON) * (1 - persp) * 1.06;
      const cellW = (W / COLS) * spread * 1.95;
      const barMax = 96 * (0.10 + 0.90 * (1 - persp));
      const fog = persp; // far rows wash out
      const groundY = baseY + (H - HORIZON) * 0.05 * (1 - persp) + 3;

      // the ground between the ridges: a darker band, so the rows read as
      // terrain rather than as floating bars
      const band = mix(LOW, FAR, fog * 0.9);
      ctx.fillStyle = `rgb(${Math.round(band[0] * 0.82)},${Math.round(band[1] * 0.84)},${Math.round(band[2] * 0.8)})`;
      ctx.fillRect(0, baseY, W, Math.max(2, groundY - baseY));

      const rowBase = y * COLS;
      for (let x = 0; x < COLS; x += 1) {
        const c = v[rowBase + x];
        const t = Math.max(0, Math.min(1, c * 3.4));
        const h = barMax * (0.05 + t * t * 0.95);
        const cx = W / 2 + (x + 0.5 - COLS / 2) * cellW;
        const shade = mix(LOW, HIGH, Math.min(1, t * 1.25));
        const col = mix(shade, FAR, fog * 0.86);
        ctx.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
        ctx.fillRect(cx - cellW * 0.5, baseY - h, cellW * 1.04, h + 3);
        if (h > 4 && t > 0.42) {
          const lit = mix(col, [246, 226, 182], Math.min(1, (t - 0.42) * 1.5) * (1 - fog));
          ctx.fillStyle = `rgb(${lit[0]},${lit[1]},${lit[2]})`;
          ctx.fillRect(cx - cellW * 0.5, baseY - h, cellW * 1.04, 1.6);
        }
      }
    }

    // A warm horizon glow over the far edge, so the field has a light source
    // and the distance reads.
    const glow = ctx.createLinearGradient(0, HORIZON - 90, 0, HORIZON + 26);
    glow.addColorStop(0, "rgba(243,214,160,0)");
    glow.addColorStop(0.72, "rgba(243,214,160,0.42)");
    glow.addColorStop(1, "rgba(248,226,182,0.72)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, HORIZON - 90, W, 116);

    // The near edge falls into shadow, which frames the field.
    const shade = ctx.createLinearGradient(0, H - 240, 0, H);
    shade.addColorStop(0, "rgba(40,44,38,0)");
    shade.addColorStop(1, "rgba(40,44,36,0.34)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, H - 240, W, 240);
  }

  seed();
  // Grow the pattern once so the world does not begin as bare substrate.
  advance(2600, 0);

  window.MATERIAL = {
    id: "world-turing-field",
    width: W,
    height: H,
    palette: { sky: SKY, far: FAR, low: LOW, high: HIGH, warm: WARM },
    draw(ctx, phase) {
      advance(120, phase);
      draw(ctx, phase);
    },
  };
})();
