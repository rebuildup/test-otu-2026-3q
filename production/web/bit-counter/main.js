// bit-counter — 直列に繋いだ非同期式（リップル）の4段カウンタ。
//
// The chain is the material. Stage 0 is clocked by the fastest clock; stage
// k is clocked by STAGE k-1's OUTPUT EDGES, not by the clock. So the four
// stages do not invert together: stage 0 inverts every clock, stage 1 every
// two, stage 2 every four, stage 3 every eight.
//
//   inversion interval of stage k : 2^k clocks
//   period of stage k's OUTPUT    : 2^(k+1) clocks
//
// The two are different quantities and the drawing keeps them apart: a stage's
// waveform is high for 2^k clocks and low for 2^k, so its period is 2^(k+1).
//
// The signal is drawn as ONE line running through the row -- clock into stage
// 0, stage 0's output into stage 1, and so on -- so what moves is the
// mechanism, not four independent counters that happen to be lined up.
//
// Each stage also carries a propagation delay: stage k's input edges are
// counted at (clock - k*delay), which is what makes the carry visibly travel
// down the chain instead of appearing everywhere at once.

(function () {
  "use strict";
  const W = 1280, H = 720;

  function rgba(c, a) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; }

  const BODY = [20, 24, 28];
  const EDGE = [64, 74, 82];
  const LAMP_OFF = [58, 40, 30];
  const LAMP_ON = [255, 168, 72];
  const WAVE = [122, 226, 178];
  const AMBER = [232, 106, 92];
  const CARRY = [255, 214, 128];

  const STAGES = 4;
  const CLOCKS = 64;      // the fastest clock's edges per loop
  const DELAY = 0.35;     // clocks each stage loses to its predecessor

  /**
   * The state of the chain at a given clock count.
   *
   * Stage k is clocked by the output edges of stage k-1, so it has seen
   * floor((clock - k*delay) / 2^k) edges, and its output is that count's
   * parity. The first stage is clocked by the clock itself.
   */
  function chainState(clock) {
    const bits = [];
    const edges = [];
    for (let k = 0; k < STAGES; k++) {
      const t = Math.max(0, clock - k * DELAY);
      const n = k === 0 ? Math.floor(t) : Math.floor(t / Math.pow(2, k));
      edges.push(n);
      bits.push(n % 2);
    }
    // the carry: the transition out of all-ones
    const allOn = bits.every((b) => b === 1);
    const before = bits.map((b, k) => {
      const t = Math.max(0, clock - 0.001 - k * DELAY);
      const n = k === 0 ? Math.floor(t) : Math.floor(t / Math.pow(2, k));
      return n % 2;
    });
    const wasAllOn = before.every((b) => b === 1);
    return { bits, edges, carry: wasAllOn && !allOn };
  }

  /** The signal level that enters a stage: stage 0 takes the clock. */
  function inputLevel(stage, clock) {
    if (stage === 0) return Math.floor(clock) % 2;
    const t = Math.max(0, clock - (stage - 1) * DELAY);
    const n = stage === 1 ? Math.floor(t) : Math.floor(t / Math.pow(2, stage - 1));
    return n % 2;
  }

  function module(ctx, x, y, w, h, k, clock) {
    const st = chainState(clock);
    const bit = st.bits[k];
    const lampOn = bit === 1;

    ctx.save();
    // housing
    ctx.fillStyle = rgba(BODY, 1);
    ctx.beginPath();
    const r = Math.min(w, h) * 0.08;
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba(EDGE, 0.85);
    ctx.lineWidth = Math.max(0.8, w * 0.012);
    ctx.stroke();

    // the state plate: the bit, read as light or dark.
    //
    // The bit is a BAR, not a digit. This material's own rule is that no label,
    // letter or numeral is drawn anywhere, and a digit drawn with fillText
    // breaks it; the plate says the same thing with a lit segment.
    const pw = w * 0.30, ph = h * 0.26;
    const px = x + w * 0.08, py = y + h * 0.13;
    ctx.fillStyle = rgba([6, 10, 9], 1);
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = bit ? rgba(LAMP_ON, 0.9) : rgba(WAVE, 0.35);
    ctx.lineWidth = Math.max(0.6, w * 0.008);
    ctx.strokeRect(px, py, pw, ph);
    // the lit segment: a bar across the plate when the bit is high
    ctx.fillStyle = bit ? rgba(LAMP_ON, 0.95) : rgba(WAVE, 0.55);
    const segH = ph * (bit ? 0.34 : 0.14);
    const segY = py + ph * (bit ? 0.33 : 0.43);
    ctx.fillRect(px + pw * 0.18, segY, pw * 0.64, segH);

    // the lamp, which flashes on the stage's own inversion
    const lr = Math.max(1.6, Math.min(w, h) * 0.06);
    const lx = x + w * 0.58, ly = y + h * 0.26;
    const since = clock - st.edges[k] * Math.pow(2, k);
    const flash = since < 0.5 ? 1 - since / 0.5 : 0;
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    ctx.fillStyle = lampOn ? rgba(LAMP_ON, 0.95) : rgba(LAMP_OFF, 0.95);
    ctx.fill();
    if (flash > 0) {
      ctx.beginPath();
      ctx.arc(lx, ly, lr + flash * lr * 2.0, 0, Math.PI * 2);
      ctx.fillStyle = rgba(LAMP_ON, 0.3 * flash);
      ctx.fill();
    }
    ctx.restore();
    return { px, py, pw, ph, lx, ly, lr };
  }

  /** The stage's own output waveform: high for 2^k clocks, low for 2^k. */
  function stageWave(ctx, x, y, w, h, k) {
    const half = Math.pow(2, k);          // the half period: high for 2^k clocks, low for 2^k
    ctx.save();
    ctx.strokeStyle = rgba(WAVE, 0.92);
    ctx.lineWidth = Math.max(0.8, w * 0.012);
    ctx.beginPath();
    const steps = 96;
    const span = CLOCKS;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * span;
      const lvl = Math.floor(t / half) % 2;
      const px = x + (i / steps) * w;
      const py = y + h * (lvl ? 0 : 1);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }

  function draw(ctx, phase) {
    const clock = phase * CLOCKS;
    const st = chainState(clock);
    ctx.fillStyle = "#070a09";
    ctx.fillRect(0, 0, W, H);

    const gap = W * 0.016;
    const cw = (W * 0.78 - gap * (STAGES - 1)) / STAGES;
    const ox = W * 0.11;
    const oy = H * 0.26;
    const ch = H * 0.34;

    // the clock line that drives the chain, drawn along the top
    const clockY = oy - H * 0.09;
    ctx.save();
    ctx.strokeStyle = rgba(AMBER, 0.55);
    ctx.lineWidth = Math.max(0.8, W * 0.002);
    ctx.beginPath();
    for (let i = 0; i <= 64; i++) {
      const px = ox + (i / 64) * (cw * STAGES + gap * (STAGES - 1));
      const py = clockY - (i % 2 ? H * 0.022 : 0);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();

    // the modules
    for (let k = 0; k < STAGES; k++) {
      module(ctx, ox + k * (cw + gap), oy, cw, ch, k, clock);
    }

    // the chain: one line from the clock through every stage's output into
    // the next stage's input. This is the ripple, drawn as a connection.
    ctx.save();
    ctx.strokeStyle = rgba(WAVE, 0.75);
    ctx.lineWidth = Math.max(1, W * 0.003);
    ctx.beginPath();
    let sy = oy + ch * 0.62;
    ctx.moveTo(ox, clockY);
    for (let k = 0; k < STAGES; k++) {
      const x = ox + k * (cw + gap);
      const lvl = inputLevel(k + 1 < STAGES ? k + 1 : k, clock);
      const mid = x + cw * 0.5;
      ctx.lineTo(mid, sy);
      ctx.lineTo(mid, sy + (lvl ? -ch * 0.1 : ch * 0.1));
      ctx.lineTo(x + cw, sy + (lvl ? -ch * 0.1 : ch * 0.1));
      sy = sy + (lvl ? -ch * 0.1 : ch * 0.1);
    }
    ctx.stroke();
    ctx.restore();

    // each stage's own output waveform
    for (let k = 0; k < STAGES; k++) {
      const x = ox + k * (cw + gap);
      stageWave(ctx, x + cw * 0.06, oy + ch * 0.76, cw * 0.88, ch * 0.2, k);
    }

    // the carry: it lights when the chain leaves all-ones
    if (st.carry) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(W * 0.94, H * 0.20, 9, 0, Math.PI * 2);
      ctx.fillStyle = rgba(CARRY, 0.95);
      ctx.fill();
      ctx.restore();
    }
  }

  /**
   * Substitute the counter for the character's part.
   *
   * One module per part, sized to that part, so the counter's own structure --
   * the plate, the lamp, the output waveform -- is what stands in the place of
   * the character's stroke.
   */
  function substitute(ctx, spec, phase) {
    // Each piece of the unit is one MODULE of the counter, standing on that
    // piece's own ink. The four dots of 「馬」の下部 are four stages of the
    // chain, and the chain runs through them in the order they were written.
    const groups = spec.groups || [];
    const clock = phase * CLOCKS;
    if (spec.mode === "group") {
      for (let i = 0; i < groups.length; i++) {
        const g = groups[i];
        module(ctx, g.x, g.y, g.w, Math.max(g.h, 2), i % STAGES, clock);
      }
      return;
    }
    const boxes = spec.boxes || [];
    if (!boxes.length) {
      const cw0 = spec.w / STAGES;
      const gap = spec.w * 0.04;
      for (let k = 0; k < STAGES; k++) {
        module(ctx, spec.x + k * (cw0 + gap), spec.y, cw0, spec.h, k, clock);
      }
      return;
    }
    for (let j = 0; j < boxes.length; j++) {
      const b = boxes[j];
      module(ctx, b.x, b.y, b.w, b.h, j % STAGES, clock);
    }
  }

  window.MATERIAL = {
    id: "bit-counter",
    width: W, height: H,
    palette: { body: BODY, wave: WAVE, lamp: LAMP_ON, carry: CARRY },
    draw(ctx, phase) { draw(ctx, phase); },
    substitute: substitute,
  };
})();
