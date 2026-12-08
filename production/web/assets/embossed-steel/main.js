// embossed-steel
// A sheet of steel, filling the frame, embossed with parallel ribs and
// punched through in one diagonal line.
//
// Generative rule
//   - The sheet is one continuous plate. Its surface carries a set of
//     parallel ribs, all at the same angle, running off both edges.
//   - A slow swell travels across the sheet, perpendicular to the ribs. Where
//     the swell passes, the ribs stand up: they brighten, their shadow edge
//     sharpens, and the whole band reads as raised. Where the swell has
//     passed, they sink back. The ribs are therefore a height map of the
//     swell, not decoration on it.
//   - One diagonal line is punched through the plate with a row of round
//     holes. A brass plate lies under the steel, so each hole shows a warm
//     disc of brass in a bevelled rim.
//   - The steel is brushed: fine horizontal grain, and a broad specular
//     sheen that follows the swell.
//
// Motion law: the swell is a pure function of the phase and crosses the
// sheet once per period, so the sequence closes on itself.
//
// Visual language: achromatic steel, one warm brass accent. Hard specular
// edges, angular forms, a diagonal composition.

(function () {
  const W = 1280;
  const H = 720;
  const PERIOD = 1968;

  const STEEL = "#9aa1a9";
  const STEEL_HI = "#eef2f6";
  const STEEL_LO = "#4c5259";
  const BRASS = "#b5893f";
  const BRASS_HI = "#e6c583";
  const BRASS_LO = "#6b4f1f";

  // Tone palette the reconstruction draws from: 0 steel, 1 dark steel, 2 brass.
  const TONES = [STEEL, STEEL_LO, BRASS];

  const ANG = -0.185;          // the rib direction
  const RIB_PITCH = 63;        // distance between ribs
  const RIB_THICK = 12;        // the rib's own width
  const SWELL_LEN = 430;       // the swell's wavelength

  function rgb(hex) {
    const v = parseInt(hex.slice(1), 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }
  const CACHE = {};
  function tone(hex, k, a) {
    const key = hex + "|" + k.toFixed(3);
    let c = CACHE[key];
    if (!c) {
      const b = rgb(hex);
      c = [
        Math.max(0, Math.min(255, b[0] * k)),
        Math.max(0, Math.min(255, b[1] * k)),
        Math.max(0, Math.min(255, b[2] * k)),
      ];
      CACHE[key] = c;
    }
    return "rgba(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + "," + (a === undefined ? 1 : a) + ")";
  }

  // ---------------------------------------------------------------- swell
  // Position along the axis perpendicular to the ribs.
  function across(x, y) {
    return x * -Math.sin(ANG) + y * Math.cos(ANG);
  }
  function swell(x, y, phase) {
    return 0.5 + 0.5 * Math.sin((2 * Math.PI * across(x, y)) / SWELL_LEN - 2 * Math.PI * phase);
  }

  // ---------------------------------------------------------------- primitives
  // A raised rib: a band with a bright top edge and a shadow under the
  // bottom edge. The shadow's offset grows with the rib's height, so a rib
  // that stands up casts more.
  function drawRib(ctx, cx, cy, len, thick, ang, k, hex, hi, lo) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    const off = thick * 0.34 * k;
    ctx.fillStyle = tone(lo, 0.95, 0.55);
    ctx.fillRect(-len / 2, -thick / 2 + off, len, thick);
    ctx.fillStyle = tone(hex, k);
    ctx.fillRect(-len / 2, -thick / 2, len, thick);
    ctx.fillStyle = tone(hi, 1, 0.9);
    ctx.fillRect(-len / 2, -thick / 2, len, thick * 0.26);
    ctx.fillStyle = tone(lo, 0.9, 0.5);
    ctx.fillRect(-len / 2, thick / 2 - thick * 0.18, len, thick * 0.18);
    ctx.restore();
  }

  // A scored crease: a groove cut into the sheet, with a bright lip on the
  // light side and a dark shadow inside it.
  const CREASE_PATH = [
    [0.05, 0.0], [0.11, 0.15], [0.15, 0.32], [0.19, 0.48], [0.24, 0.62],
    [0.34, 0.75], [0.48, 0.85], [0.65, 0.92], [0.8, 0.94], [0.92, 0.89],
    [0.97, 0.79], [0.95, 0.69], [0.89, 0.67],
  ];
  function drawCrease(ctx, x, y, w, h, k, hex) {
    const pts = CREASE_PATH.map((p) => ({ x: x + p[0] * w, y: y + p[1] * h }));
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    // the bright lip
    ctx.strokeStyle = tone(STEEL_HI, 1, 0.75);
    ctx.lineWidth = Math.max(1.2, h * 0.03);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y - h * 0.008);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y - h * 0.008);
    ctx.stroke();
    // the groove
    ctx.strokeStyle = tone(STEEL_LO, 1, 0.92);
    ctx.lineWidth = Math.max(1.6, h * 0.032);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
    ctx.restore();
  }

  // A punched hole: a bevelled rim with a brass disc at the bottom of it.
  function drawHole(ctx, cx, cy, r, k) {
    ctx.save();
    ctx.translate(cx, cy);
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, tone(BRASS_HI, 1, 0.95));
    g.addColorStop(0.45, tone(BRASS, 1, 0.95));
    g.addColorStop(1, tone(BRASS_LO, 1, 0.95));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    // the bore
    ctx.fillStyle = "rgba(14,16,18,0.85)";
    ctx.beginPath();
    ctx.arc(r * 0.14, r * 0.14, r * 0.46, 0, Math.PI * 2);
    ctx.fill();
    // the lit rim
    ctx.strokeStyle = tone(STEEL_HI, 1, 0.8);
    ctx.lineWidth = Math.max(1, r * 0.16);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.9, Math.PI * 0.75, Math.PI * 1.85);
    ctx.stroke();
    ctx.restore();
  }

  // ---------------------------------------------------------------- the sheet
  function drawSheet(ctx, phase) {
    // the plate
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#c3c9cf");
    bg.addColorStop(0.45, "#8f959d");
    bg.addColorStop(1, "#5d636a");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // the specular sheen that follows the swell
    // The swell darkens the plate where it has sunk and lets it burn bright
    // where it rises. This is a broad band, perpendicular to the ribs.
    const nx = -Math.sin(ANG);
    const ny = Math.cos(ANG);
    const off = phase * SWELL_LEN;
    const bx = W / 2 + nx * off;
    const by = H / 2 + ny * off;
    const band = ctx.createLinearGradient(bx - nx * 460, by - ny * 460, bx + nx * 460, by + ny * 460);
    band.addColorStop(0, "rgba(18,24,30,0.40)");
    band.addColorStop(0.5, "rgba(255,255,255,0.20)");
    band.addColorStop(1, "rgba(18,24,30,0.40)");
    ctx.fillStyle = band;
    ctx.fillRect(0, 0, W, H);

    // the ribs
    const reach = Math.hypot(W, H) * 1.6;
    const dx = Math.cos(ANG);
    const dy = Math.sin(ANG);
    for (let i = -18; i <= 30; i++) {
      const d = i * RIB_PITCH;
      // the point on the rib line closest to the centre of the frame
      const px = nx * d;
      const py = ny * d;
      const t = ((W / 2 - px) * dx + (H / 2 - py) * dy);
      const cx = px + dx * t;
      const cy = py + dy * t;
      const s = swell(cx, cy, phase);
      const k = 0.52 + 0.92 * s;
      drawRib(ctx, cx, cy, reach, RIB_THICK, ANG, k, STEEL, STEEL_HI, STEEL_LO);
    }

    // the punched line of holes
    for (let i = 0; i < 15; i++) {
      const t = i / 14;
      const hx = -60 + t * (W + 120);
      const hy = H + 60 - t * (H * 0.92);
      drawHole(ctx, hx, hy, 15, 1);
    }

    // a warm rim light along the lower right, so the plate has an edge
    const rim = ctx.createLinearGradient(W, H, W * 0.45, H * 0.55);
    rim.addColorStop(0, "rgba(196,150,88,0.22)");
    rim.addColorStop(1, "rgba(196,150,88,0)");
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, W, H);

    // brushed grain
    ctx.save();
    ctx.globalAlpha = 0.06;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1;
    for (let y = 0; y < H; y += 3) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(W, y + 0.5);
      ctx.stroke();
    }
    ctx.restore();

    // the fall-off at the edges of the plate
    const vg = ctx.createRadialGradient(W * 0.46, H * 0.42, H * 0.22, W * 0.5, H * 0.5, H * 1.15);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(8,10,13,0.46)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }

  // ---------------------------------------------------------------- frame
  function draw(ctx, phase) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawSheet(ctx, phase);
  }

  // ---------------------------------------------------------------- rebuild
  // The character is rebuilt from the sheet: a horizontal stroke takes a rib,
  // a vertical stroke takes a rib stood on end, the long descending curve
  // takes a scored crease, and the small diagonal tick takes a punched hole.
  function reconstruct(ctx, boxes, phase) {
    for (const b of boxes || []) {
      const tone0 = (b.tone | 0) % TONES.length;
      const hex = TONES[tone0];
      const hi = tone0 === 2 ? BRASS_HI : STEEL_HI;
      const lo = tone0 === 2 ? BRASS_LO : STEEL_LO;
      const kind = b.kind || "rib";
      if (kind === "crease") {
        drawCrease(ctx, b.x, b.y, b.w, b.h, 1, hex);
      } else if (kind === "hole") {
        drawHole(ctx, b.x + b.w / 2, b.y + b.h / 2, Math.min(b.w, b.h) / 2, 1);
      } else {
        let ang = 0;
        let len = b.w;
        let thick = b.h;
        if (kind === "rib-v") {
          ang = Math.PI / 2;
          len = b.h;
          thick = b.w;
        } else if (kind === "diag") {
          const s = b.slope || 0;
          ang = Math.atan(s);
          len = Math.hypot(b.w, b.h);
        }
        drawRib(ctx, b.x + b.w / 2, b.y + b.h / 2, len, thick, ang, 1, hex, hi, lo);
      }
    }
  }

  window.MATERIAL = {
    id: "embossed-steel",
    width: W,
    height: H,
    palette: { steel: STEEL, highlight: STEEL_HI, shadow: STEEL_LO, brass: BRASS },
    draw,
    reconstruct,
  };
})();
