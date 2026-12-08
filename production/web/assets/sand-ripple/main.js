// sand-ripple-field
// A bed of wind-made sand, seen from above with the light raking in from the
// left.
//
// Generative rule
//   - The bed carries a set of ripple crests, all parallel, running across
//     the frame at a shallow angle. Each crest is not a straight line: its
//     edge is a wave, because two trains of ripples with slightly different
//     angles beat against each other.
//   - A gust crosses the bed. Where the gust is strong the crests stand up:
//     they get taller, their lee side goes into a deeper shadow, and the
//     sand between them is scoured down. Where the gust has passed they lie
//     back down. So the crests are a read-out of the gust, not a decoration
//     on top of it.
//   - The sand itself is granular: a warm lit face, a mid tone, a shadow
//     side, and a scatter of mica that catches the light.
//
// Motion law: the bed is still; the gust travels across it and comes back.
// One gust crosses the bed per period, so the sequence closes on itself.
//
// Visual language: warm ochre sand, granular, wavy, a banded diagonal
// composition. No hard edges anywhere.

(function () {
  const W = 1280;
  const H = 720;
  const PERIOD = 1968;

  const SAND_HI = "#e2bd85";
  const SAND_MID = "#c79a62";
  const SAND_LO = "#9a7047";
  const SAND_DEEP = "#6d4c30";
  const MICA = "#fff2d0";

  // Tone palette the reconstruction draws from: 0 lit sand, 1 shadowed sand,
  // 2 the deep shadow under a scarp.
  const TONES = [SAND_HI, SAND_LO, SAND_DEEP];

  const ANG = 0.30;        // the direction the crests run
  const PITCH = 44;        // the distance between crests
  const GUST_LEN = 1100;   // the gust's wavelength; the bed repeats under it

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
  function hash(n) {
    const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  }

  // ---------------------------------------------------------------- the gust
  function across(x, y) {
    return -Math.sin(ANG) * x + Math.cos(ANG) * y;
  }
  function gust(x, y, phase) {
    return 0.5 + 0.5 * Math.cos((2 * Math.PI * across(x, y)) / GUST_LEN - 2 * Math.PI * phase);
  }

  // ---------------------------------------------------------------- primitives
  // A ripple crest: a band with a windward ramp and a lee wall. The top edge
  // is a wave, so the crest line is never straight. The whole crest is drawn
  // in one pass -- its outline is continuous -- while the depth of the lee
  // shadow is read off the gust at each point along it.
  function crestPoints(cx, cy, len, thick, ang, seed, t0, tSpan, N) {
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const amp = thick * 0.34;
    const top = [];
    const bot = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const g = t0 + t * tSpan;
      const u = -len / 2 + len * t;
      const w = Math.sin(g * 78 + seed) * amp + Math.sin(g * 33 + seed * 2.3) * amp * 0.7;
      const ly = -thick / 2 + w;
      const ly2 = thick / 2 + w * 0.25;
      top.push([cx + u * ca - ly * sa, cy + u * sa + ly * ca]);
      bot.push([cx + u * ca - ly2 * sa, cy + u * sa + ly2 * ca]);
    }
    return { top, bot };
  }

  function drawCrest(ctx, cx, cy, len, thick, ang, k, seed, t0, tSpan, kAt) {
    const N = Math.max(24, Math.round(len / 12));
    const { top, bot } = crestPoints(cx, cy, len, thick, ang, seed, t0, tSpan, N);

    // the windward ramp
    ctx.beginPath();
    ctx.moveTo(top[0][0], top[0][1]);
    for (const p of top) ctx.lineTo(p[0], p[1]);
    for (let i = bot.length - 1; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
    ctx.closePath();
    ctx.fillStyle = tone(SAND_MID, 0.86);
    ctx.fill();

    // the lit crest line along the top edge
    ctx.strokeStyle = tone(SAND_HI, 1, 0.92);
    ctx.lineWidth = Math.max(1, thick * 0.15);
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(top[0][0], top[0][1]);
    for (const p of top) ctx.lineTo(p[0], p[1]);
    ctx.stroke();

    // the lee wall in shadow; its depth is read off the gust, point by point
    const SUB = 10;
    for (let s = 0; s < SUB; s++) {
      const i0 = Math.round((s * (bot.length - 1)) / SUB);
      const i1 = Math.round(((s + 1) * (bot.length - 1)) / SUB);
      const g = kAt ? kAt((s + 0.5) / SUB) : k;
      ctx.strokeStyle = tone(SAND_DEEP, 1, 0.14 + 0.5 * g);
      ctx.lineWidth = Math.max(1, thick * (0.1 + 0.09 * g));
      ctx.beginPath();
      ctx.moveTo(bot[i0][0], bot[i0][1]);
      for (let i = i0 + 1; i <= i1; i++) ctx.lineTo(bot[i][0], bot[i][1]);
      ctx.stroke();
    }
  }

  // A scarp: a steep step in the sand, lit on one side and dark on the other.
  function drawScarp(ctx, cx, cy, len, thick, ang, k) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = tone(SAND_MID, 0.8 + 0.35 * k);
    ctx.fillRect(-len / 2, -thick / 2, len, thick);
    ctx.fillStyle = tone(SAND_HI, 0.9 + 0.3 * k, 0.9);
    ctx.fillRect(-len / 2, -thick / 2, len, thick * 0.24);
    ctx.fillStyle = tone(SAND_DEEP, 0.9, 0.55 + 0.35 * k);
    ctx.fillRect(-len / 2, thick / 2 - thick * 0.34, len, thick * 0.34);
    ctx.restore();
  }

  // A dune's slip face: the curved lee wall of a dune, shadowed.
  const CURVE_PATH = [
    [0.05, 0.0], [0.12, 0.16], [0.17, 0.34], [0.22, 0.5], [0.28, 0.64],
    [0.4, 0.76], [0.55, 0.85], [0.72, 0.91], [0.86, 0.92], [0.94, 0.86],
    [0.96, 0.76], [0.93, 0.68], [0.87, 0.67],
  ];
  function drawDune(ctx, x, y, w, h, k) {
    const pts = CURVE_PATH.map((p) => ({ x: x + p[0] * w, y: y + p[1] * h }));
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    // the shadowed lee wall
    ctx.strokeStyle = tone(SAND_DEEP, 1, 0.62);
    ctx.lineWidth = Math.max(2, h * 0.06);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
    // the lit crest above it
    ctx.strokeStyle = tone(SAND_HI, 1, 0.95);
    ctx.lineWidth = Math.max(1, h * 0.022);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y - h * 0.022);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y - h * 0.022);
    ctx.stroke();
    ctx.restore();
  }

  // A mound of grains: a small heap with a lit flank and a shadow.
  function drawMound(ctx, cx, cy, r, k) {
    ctx.save();
    ctx.translate(cx, cy);
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, tone(SAND_HI, 1, 0.98));
    g.addColorStop(0.5, tone(SAND_MID, 1, 0.98));
    g.addColorStop(1, tone(SAND_DEEP, 1, 0.9));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ---------------------------------------------------------------- the bed
  function drawBed(ctx, phase) {
    // the sand
    const bg = ctx.createLinearGradient(0, 0, W * 0.9, H);
    bg.addColorStop(0, "#d8b07a");
    bg.addColorStop(0.55, "#bf9560");
    bg.addColorStop(1, "#8f6a44");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // grain: a scatter of specks, deterministic
    ctx.save();
    for (let i = 0; i < 2600; i++) {
      const x = hash(i * 1.7) * W;
      const y = hash(i * 3.1 + 9) * H;
      const s = 0.6 + hash(i * 5.3) * 1.5;
      const dark = hash(i * 7.7) > 0.55;
      ctx.fillStyle = dark ? "rgba(90,64,40,0.35)" : "rgba(255,230,190,0.30)";
      ctx.fillRect(x, y, s, s);
    }
    ctx.restore();

    // the crests
    const reach = Math.hypot(W, H) * 1.6;
    const dx = Math.cos(ANG);
    const dy = Math.sin(ANG);
    const nx = -Math.sin(ANG);
    const ny = Math.cos(ANG);
    for (let i = -16; i <= 26; i++) {
      const d = i * PITCH;
      const px = nx * d;
      const py = ny * d;
      const t = ((W / 2 - px) * dx + (H / 2 - py) * dy);
      const cx = px + dx * t;
      const cy = py + dy * t;
      const thick = PITCH * 0.5;
      drawCrest(ctx, cx, cy, reach, thick, ANG, 0.5, i * 1.7, 0, 1, (t) => {
        const f = t - 0.5;
        const sx = cx + dx * f * reach;
        const sy = cy + dy * f * reach;
        return gust(sx, sy, phase);
      });
    }

    // mica, catching the light as the gust passes
    ctx.save();
    for (let i = 0; i < 90; i++) {
      const x = hash(i * 11.3) * W;
      const y = hash(i * 13.9 + 4) * H;
      const tw = 0.5 + 0.5 * Math.sin(2 * Math.PI * (hash(i * 17.1) - phase));
      const r = 1.1 + hash(i * 19.3) * 1.5;
      ctx.fillStyle = "rgba(255,244,214," + (0.16 + 0.7 * tw).toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // the gust band darkens the sand it scours
    const off = phase * GUST_LEN;
    const bx = W / 2 + nx * off;
    const by = H / 2 + ny * off;
    const band = ctx.createLinearGradient(bx - nx * 520, by - ny * 520, bx + nx * 520, by + ny * 520);
    band.addColorStop(0, "rgba(90,62,36,0)");
    band.addColorStop(0.5, "rgba(90,62,36,0.30)");
    band.addColorStop(1, "rgba(90,62,36,0)");
    ctx.fillStyle = band;
    ctx.fillRect(0, 0, W, H);
  }

  // ---------------------------------------------------------------- frame
  function draw(ctx, phase) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBed(ctx, phase);
  }

  // ---------------------------------------------------------------- rebuild
  // The character is rebuilt from the bed: a horizontal stroke takes a ripple
  // crest, a vertical stroke takes a scarp, the long descending curve takes a
  // dune's slip face, and the small diagonal tick takes a mound of grains.
  function reconstruct(ctx, boxes, phase) {
    for (const b of boxes || []) {
      const hex = TONES[(b.tone | 0) % TONES.length];
      const kind = b.kind || "crest";
      if (kind === "dune") {
        drawDune(ctx, b.x, b.y, b.w, b.h, 1);
      } else if (kind === "mound") {
        drawMound(ctx, b.x + b.w / 2, b.y + b.h / 2, Math.min(b.w, b.h) / 2, 1);
      } else if (kind === "scarp") {
        drawScarp(ctx, b.x + b.w / 2, b.y + b.h / 2, b.h, b.w, Math.PI / 2, 1);
      } else if (kind === "diag") {
        const s = b.slope || 0;
        const len = Math.hypot(b.w, b.h);
        drawCrest(ctx, b.x + b.w / 2, b.y + b.h / 2, len, b.h, Math.atan(s), 1, 0, 0, 1, null);
      } else {
        drawCrest(ctx, b.x + b.w / 2, b.y + b.h / 2, b.w, b.h, 0, 1, 0, 0, 1, null);
      }
    }
  }

  window.MATERIAL = {
    id: "sand-ripple-field",
    width: W,
    height: H,
    palette: { lit: SAND_HI, mid: SAND_MID, shadow: SAND_LO, deep: SAND_DEEP },
    draw,
    reconstruct,
  };
})();
