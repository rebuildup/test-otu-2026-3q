// experimental-type-field
// A field of abstracted letterform units set on a strict baseline. One unit
// at a time breaks out: its top block swells far past the cap line and into
// the margin, while the pitch of every other unit stays exactly constant.
//
// The units are not readable letters. Each is reduced to three things — a
// stem, a bowl, and a shoulder block — so only outline and connection
// relationship survive.
//
// Motion law: a scan walks the field. The unit under the scan inflates,
// holds, then releases. The pitch never changes, so the swell reads as an
// intrusion into the grid rather than as a reflow of the line.
//
// Visual language: Swiss-modernist print — warm off-white stock, black
// outline strokes, one saturated signal red for the inflating unit, visible
// registration marks. Flat, typographic, no gradients.

(function () {
  const W = 1280;
  const H = 720;

  const STOCK = "#f2efe6";
  const INK = "#161513";
  const RED = "#d1372a";
  const GREY = "#b4ae9f";

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const outBack = (x) => {
    const c = 2.0;
    const t = clamp(x, 0, 1) - 1;
    return 1 + (c + 1) * t * t * t + c * t * t;
  };
  const outCubic = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);

  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ------------------------------------------------------------- stock
  let stockCache = null;
  function buildStock() {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");
    g.fillStyle = STOCK;
    g.fillRect(0, 0, W, H);

    const rng = mulberry32(31415);
    for (let i = 0; i < 14; i++) {
      const x = rng() * W;
      const y = rng() * H;
      const r = 180 + rng() * 300;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      const a = 0.02 + rng() * 0.022;
      grd.addColorStop(0, rng() < 0.5 ? `rgba(150,140,120,${a})` : `rgba(255,255,250,${a * 1.4})`);
      grd.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grd;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 0.05;
    for (let i = 0; i < 5200; i++) {
      const x = rng() * W;
      const y = rng() * H;
      g.fillStyle = rng() < 0.5 ? "#8d8578" : "#ffffff";
      g.fillRect(x, y, 1.6, 1.6);
    }
    g.globalAlpha = 1;
    return c;
  }
  const stock = () => (stockCache ||= buildStock());

  // ------------------------------------------------------------- units
  // Three parts per unit, so the connection relationship is legible:
  //   stem   — a vertical, always the same width
  //   bowl   — a closed counter attached to the stem
  //   shoulder — a block on top; this is the part that can break out
  let unitsCache = null;
  function buildUnits() {
    const rng = mulberry32(90210);
    const units = [];
    const N = 11;
    const PITCH = 96;
    const startX = 116;
    const BASE = 556;
    for (let i = 0; i < N; i++) {
      units.push({
        i, x: startX + i * PITCH,
        base: BASE,
        w: 44 + rng() * 12,
        h: 128 + rng() * 34,
        // how the bowl attaches: right, left, or a double-storey spur
        side: rng() < 0.62 ? 1 : -1,
        bowlTop: 0.42 + rng() * 0.34,
        bowlBot: 0.06 + rng() * 0.16,
        spur: rng() < 0.4,
        seed: rng() * 100,
      });
    }
    return { units, PITCH, startX, BASE };
  }
  const units = () => (unitsCache ||= buildUnits());

  // --- the three parts, drawn in the unit's own local space (origin at the
  // baseline, y negative upward). The shoulder block sits above the stem.
  function partPaths(ctx, u) {
    const w = u.w;
    const h = u.h;
    const s = u.side;
    const stemX = -w / 2;
    const stemW = 7;
    const capY = -h;
    const bowlTopY = -h * u.bowlTop;
    const bowlBotY = -h * u.bowlBot;
    const bx = s > 0 ? stemX + stemW : stemX - w * 0.62;
    const bw = w * 0.62;

    // stem
    const stem = () => {
      ctx.beginPath();
      ctx.rect(stemX, capY, stemW, -capY);
    };
    // bowl: a rounded counter hanging off the stem
    const bowl = () => {
      ctx.beginPath();
      ctx.moveTo(s > 0 ? stemX + stemW : stemX, bowlTopY);
      ctx.lineTo(s > 0 ? bx + bw : bx, bowlTopY);
      ctx.bezierCurveTo(
        s > 0 ? bx + bw + 6 : bx - 6, bowlTopY + 16,
        s > 0 ? bx + bw + 6 : bx - 6, bowlBotY - 12,
        s > 0 ? bx + bw : bx, bowlBotY
      );
      ctx.lineTo(s > 0 ? stemX + stemW : stemX, bowlBotY);
      ctx.closePath();
    };
    // shoulder: the block that can break out of the field
    const shoulder = () => {
      const sw = w * 0.78;
      ctx.beginPath();
      ctx.rect(stemX - (s > 0 ? 0 : 0), capY, sw, h * 0.26);
    };
    return { stem, bowl, shoulder, bx, bw, stemX, stemW, capY };
  }

  function drawUnit(ctx, u, color, lw, alpha) {
    const P = partPaths(ctx, u);
    ctx.save();
    ctx.translate(u.x, u.base);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.lineJoin = "miter";
    ctx.lineCap = "butt";

    P.stem();
    ctx.stroke();
    P.bowl();
    ctx.stroke();
    if (u.spur) {
      ctx.beginPath();
      ctx.moveTo(P.bx + (u.side > 0 ? 0 : P.bw), P.capY + u.h * 0.42);
      ctx.lineTo(P.bx + (u.side > 0 ? 0 : P.bw), P.capY + u.h * 0.62);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // The shoulder, blown up: it rises out of the cap line and grows in width.
  function drawShoulder(ctx, u, k, color, lw, alpha) {
    ctx.save();
    ctx.translate(u.x, u.base);
    const P = partPaths(ctx, u);
    const sw = u.w * 0.78;
    const sh = u.h * 0.26;
    const grow = Math.max(0, k - 1);
    const lift = u.h * 0.62 * grow;
    const extraW = u.w * 0.7 * grow;

    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    // the enlarged shoulder, attached to the stem top
    ctx.beginPath();
    ctx.rect(P.stemX, P.capY - lift, sw + extraW, sh + lift);
    ctx.stroke();

    // a second contour so the block reads as an outline, like the rest
    ctx.globalAlpha = alpha * 0.75;
    ctx.beginPath();
    ctx.rect(P.stemX + 7, P.capY - lift + 7, sw + extraW - 14, sh + lift - 14);
    ctx.stroke();

    // the ghost of the shoulder in its resting size: the growth is visible
    ctx.globalAlpha = alpha * 0.32;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.rect(P.stemX, P.capY, sw, sh);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------- frame
  function draw(ctx, phase) {
    const U = units();
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(stock(), 0, 0);

    const baseline = U.BASE;
    const capLine = baseline - 140;

    // ---- field rules
    ctx.globalAlpha = 0.6;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(56, baseline + 0.5);
    ctx.lineTo(W - 56, baseline + 0.5);
    ctx.stroke();
    ctx.globalAlpha = 0.25;
    ctx.setLineDash([3, 5]);
    ctx.beginPath();
    ctx.moveTo(56, capLine + 0.5);
    ctx.lineTo(W - 56, capLine + 0.5);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    // ---- the scan position
    const t = phase % 1;
    const idx = Math.floor(t * U.units.length) % U.units.length;
    const local = (t * U.units.length) % 1;

    let inflate = 0;
    if (local < 0.3) inflate = outBack(local / 0.3);
    else if (local < 0.6) inflate = 1;
    else if (local < 0.9) inflate = 1 - outCubic((local - 0.6) / 0.3);
    else inflate = 0;

    for (const u of U.units) {
      if (u.i === idx && inflate > 0.001) {
        drawUnit(ctx, u, RED, 2.6, 0.92);
        drawShoulder(ctx, u, inflate, RED, 2.6, 0.95);
      } else {
        drawUnit(ctx, u, INK, 2.4, 0.9);
        // the resting shoulder, drawn as part of the unit
        const P = partPaths(ctx, u);
        ctx.save();
        ctx.translate(u.x, u.base);
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.rect(P.stemX, P.capY, u.w * 0.78, u.h * 0.26);
        ctx.stroke();
        ctx.restore();
        ctx.globalAlpha = 1;
      }
    }

    // ---- the scan rule
    const scanX = U.startX + (idx + local) * U.PITCH;
    ctx.globalAlpha = 0.42;
    ctx.strokeStyle = RED;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(scanX + 0.5, 74);
    ctx.lineTo(scanX + 0.5, baseline + 44);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // ---- the pitch register: a row of equal cells proving the spacing is
    // constant, plus a filled cell under the unit currently inflating
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = GREY;
    ctx.lineWidth = 1;
    for (let i = 0; i < U.units.length; i++) {
      const cx = U.startX + i * U.PITCH;
      ctx.strokeRect(cx - 30.5, baseline + 26.5, 61, 16);
    }
    ctx.globalAlpha = 1;
    if (inflate > 0.001) {
      const cx = U.startX + idx * U.PITCH;
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = RED;
      ctx.fillRect(cx - 30, baseline + 27, 60 * clamp(inflate, 0, 1), 15);
      ctx.globalAlpha = 1;
    }

    // ---- registration marks
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = GREY;
    ctx.lineWidth = 1;
    for (const [mx, my] of [[42, 42], [W - 42, 42], [42, H - 42], [W - 42, H - 42]]) {
      ctx.beginPath();
      ctx.arc(mx, my, 8, 0, Math.PI * 2);
      ctx.moveTo(mx - 14, my); ctx.lineTo(mx + 14, my);
      ctx.moveTo(mx, my - 14); ctx.lineTo(mx, my + 14);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  window.MATERIAL = {
    id: "experimental-type-field",
    width: W,
    height: H,
    palette: { stock: STOCK, ink: INK, accent: RED },
    draw,
  };
})();
