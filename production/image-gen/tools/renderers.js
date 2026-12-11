// Shared bespoke renderers for the 39 new materials and 3 world layers.
// Supports both standalone draw(ctx, phase, opts) and stroke-level
// substitute(ctx, spec, phase) using preloaded image-gen cutouts + procedural Canvas2D.
(function () {
  "use strict";

  function lerp(a, b, t) { return a + (b - a) * t; }

  function loadImg(src) {
    return new Promise((resolve) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      im.src = src;
    });
  }

  function drawContain(ctx, img, x, y, w, h, padFrac = 0.04) {
    if (!img) return;
    const pw = w * (1 - padFrac * 2);
    const ph = h * (1 - padFrac * 2);
    const s = Math.min(pw / img.width, ph / img.height);
    const dw = img.width * s;
    const dh = img.height * s;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }

  function drawCover(ctx, img, x, y, w, h) {
    if (!img) return;
    const s = Math.max(w / img.width, h / img.height);
    const dw = img.width * s;
    const dh = img.height * s;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    ctx.restore();
  }

  function studioBg(ctx, x, y, w, h, c0, c1, transparent) {
    if (transparent) return;
    const g = ctx.createRadialGradient(x + w * 0.5, y + h * 0.45, w * 0.05, x + w * 0.5, y + h * 0.5, Math.max(w, h) * 0.72);
    g.addColorStop(0, c0);
    g.addColorStop(1, c1);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  }

  // ---- IMAGE-GENERATOR BACKED RENDERERS ----
  const IMG_RENDERERS = {
    "img-phase-prism": {
      assets: { cut: "./cutout.png" },
      draw(ctx, x, y, w, h, phase, imgs, opts) {
        studioBg(ctx, x, y, w, h, "#141a24", "#06080c", opts.transparent);
        const bob = Math.sin(phase * Math.PI * 2) * h * 0.012;
        ctx.save();
        drawContain(ctx, imgs.cut, x, y + bob, w, h, 0.06);
        // Animated phase light rays refracting through the 3 prism stages
        ctx.globalCompositeOperation = "screen";
        for (let k = 0; k < 3; k++) {
          const p = (phase + k * 0.33) % 1;
          const alpha = 0.25 + 0.45 * Math.pow(Math.sin(p * Math.PI), 2);
          const py = y + h * (0.28 + k * 0.22) + bob;
          const grad = ctx.createLinearGradient(x + w * 0.3, py, x + w * 0.72, py);
          grad.addColorStop(0, "rgba(74,214,232,0)");
          grad.addColorStop(0.45, `rgba(74,214,232,${alpha})`);
          grad.addColorStop(0.75, `rgba(232,175,88,${alpha * 0.85})`);
          grad.addColorStop(1, "rgba(232,175,88,0)");
          ctx.fillStyle = grad;
          ctx.fillRect(x + w * 0.28, py - h * 0.015, w * 0.44, h * 0.03);
        }
        ctx.restore();
      },
      sub(ctx, spec, phase, imgs) {
        drawContain(ctx, imgs.cut, spec.x - spec.w * 0.14, spec.y - spec.h * 0.04, spec.w * 1.28, spec.h * 1.08, 0.0);
      },
    },
    "img-brass-ledger": {
      assets: { cut: "./cutout.png" },
      draw(ctx, x, y, w, h, phase, imgs, opts) {
        studioBg(ctx, x, y, w, h, "#f6f4ef", "#e9e5dc", opts.transparent);
        const tilt = Math.sin(phase * Math.PI * 2) * 0.055;
        ctx.save();
        ctx.translate(x + w * 0.5, y + h * 0.5);
        ctx.rotate(tilt);
        drawContain(ctx, imgs.cut, -w * 0.48, -h * 0.48, w * 0.96, h * 0.96, 0.02);
        ctx.restore();
      },
      sub(ctx, spec, phase, imgs) {
        const tilt = Math.sin(phase * Math.PI * 2) * 0.04;
        ctx.save();
        ctx.translate(spec.x + spec.w * 0.5, spec.y + spec.h * 0.48);
        ctx.rotate(tilt);
        drawContain(ctx, imgs.cut, -spec.w * 0.62, -spec.h * 0.7, spec.w * 1.24, spec.h * 1.4, 0.0);
        ctx.restore();
      },
    },
    "img-riso-grid": {
      assets: { raw: "./generated.jpg" },
      draw(ctx, x, y, w, h, phase, imgs, opts) {
        if (!opts.transparent) {
          ctx.fillStyle = "#f2ece0";
          ctx.fillRect(x, y, w, h);
        }
        const dx = Math.sin(phase * Math.PI * 2) * 2.2;
        const dy = Math.cos(phase * Math.PI * 2) * 1.4;
        drawCover(ctx, imgs.raw, x, y, w, h);
        ctx.save();
        ctx.globalAlpha = 0.22;
        ctx.globalCompositeOperation = "multiply";
        drawCover(ctx, imgs.raw, x + dx, y + dy, w, h);
        ctx.restore();
      },
      sub(ctx, spec, phase, imgs) {
        if (!imgs.raw) return;
        ctx.save();
        ctx.beginPath();
        for (const c of (spec.unitInk || [])) {
          ctx.rect(c.x - 1, c.y - 1, c.w + 2, c.h + 2);
        }
        ctx.clip();
        const dx = Math.sin(phase * Math.PI * 2) * 1.5;
        drawCover(ctx, imgs.raw, spec.x - spec.w * 0.1 + dx, spec.y - spec.h * 0.1, spec.w * 1.25, spec.h * 1.25);
        ctx.restore();
        // Crisp architectural cell frame around the replaced lattice
        ctx.save();
        ctx.strokeStyle = "rgba(37,63,110,0.55)";
        ctx.lineWidth = 1.2;
        ctx.strokeRect(spec.x, spec.y, spec.w, spec.h);
        ctx.restore();
      },
    },
    "img-pole-zero": {
      assets: { cut: "./cutout.png", upper: "./beam_upper.png", lower: "./beam_lower.png" },
      draw(ctx, x, y, w, h, phase, imgs, opts) {
        studioBg(ctx, x, y, w, h, "#0b111c", "#030509", opts.transparent);
        const s = Math.sin(phase * Math.PI * 2);
        ctx.save();
        ctx.translate(x + w * 0.5, y + h * 0.34);
        ctx.rotate(s * 0.025);
        drawContain(ctx, imgs.upper || imgs.cut, -w * 0.45, -h * 0.18, w * 0.9, h * 0.36, 0.0);
        ctx.restore();
        ctx.save();
        ctx.translate(x + w * 0.5, y + h * 0.68);
        ctx.rotate(-s * 0.035);
        drawContain(ctx, imgs.lower || imgs.cut, -w * 0.45, -h * 0.18, w * 0.9, h * 0.36, 0.0);
        ctx.restore();
      },
      sub(ctx, spec, phase, imgs) {
        const cleanBeam = (img) => {
          if (!img || !img.width) return img;
          if (img.__lightCleaned) return img.__lightCleaned;
          const cv = document.createElement("canvas");
          cv.width = img.width;
          cv.height = img.height;
          const c = cv.getContext("2d");
          c.drawImage(img, 0, 0);
          const id = c.getImageData(0, 0, cv.width, cv.height);
          const d = id.data;
          // On light paper backgrounds, suppress dark halo matte around glowing cyan/magenta reticles.
          for (let i = 0; i < d.length; i += 4) {
            const a = d[i + 3];
            if (!a) continue;
            const r = d[i], g = d[i + 1], b = d[i + 2];
            const mx = Math.max(r, g, b);
            const mn = Math.min(r, g, b);
            const sat = mx - mn;
            if (mx < 92 && sat < 65) {
              d[i + 3] = 0;
            } else if (mx < 115 && sat < 80) {
              const t = Math.max(0, (mx - 92) / 23);
              d[i + 3] = Math.round(a * t);
            }
          }
          c.putImageData(id, 0, 0);
          img.__lightCleaned = cv;
          return cv;
        };
        const gs = spec.groups || [];
        const s = Math.sin(phase * Math.PI * 2);
        if (gs.length >= 2 && imgs.upper && imgs.lower) {
          const g0 = gs[0];
          ctx.save();
          ctx.translate(g0.x + g0.w * 0.5, g0.y + g0.h * 0.5);
          ctx.rotate(s * 0.02);
          drawContain(ctx, cleanBeam(imgs.upper), -g0.w * 0.56, -Math.max(g0.h * 2.2, 20), g0.w * 1.12, Math.max(g0.h * 4.4, 40), 0.0);
          ctx.restore();
          const g1 = gs[1];
          ctx.save();
          ctx.translate(g1.x + g1.w * 0.5, g1.y + g1.h * 0.5);
          ctx.rotate(-s * 0.03);
          drawContain(ctx, cleanBeam(imgs.lower), -g1.w * 0.62, -Math.max(g1.h * 2.2, 18), g1.w * 1.24, Math.max(g1.h * 4.4, 36), 0.0);
          ctx.restore();
        } else {
          drawContain(ctx, cleanBeam(imgs.cut), spec.x, spec.y, spec.w, spec.h, 0.02);
        }
      },
    },
    "img-ceramic-spine": {
      assets: { cut: "./cutout.png" },
      draw(ctx, x, y, w, h, phase, imgs, opts) {
        studioBg(ctx, x, y, w, h, "#12141a", "#040507", opts.transparent);
        drawContain(ctx, imgs.cut, x, y, w, h, 0.06);
        // Synchronous gold pulse along the slip-rings
        const pulse = Math.pow(Math.max(0, Math.sin(phase * Math.PI * 2)), 4);
        if (pulse > 0.05) {
          ctx.save();
          ctx.globalCompositeOperation = "screen";
          ctx.fillStyle = `rgba(216,171,76,${pulse * 0.35})`;
          for (let i = 0; i < 8; i++) {
            const py = y + h * (0.2 + i * 0.088);
            ctx.beginPath();
            ctx.ellipse(x + w * 0.49, py, w * 0.075, h * 0.012, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      },
      sub(ctx, spec, phase, imgs) {
        const pulse = Math.sin(phase * Math.PI * 2) * 1.5;
        drawContain(ctx, imgs.cut, spec.x - spec.w * 1.15 + pulse, spec.y - spec.h * 0.03, spec.w * 3.3, spec.h * 1.06, 0.0);
      },
    },
    "img-woodcut-fan": {
      assets: { cut: "./cutout.png" },
      draw(ctx, x, y, w, h, phase, imgs, opts) {
        studioBg(ctx, x, y, w, h, "#f6f2e8", "#ebe4d4", opts.transparent);
        const s = 1 + Math.sin(phase * Math.PI * 2) * 0.018;
        ctx.save();
        ctx.translate(x + w * 0.5, y + h * 0.48);
        ctx.scale(s, s);
        drawContain(ctx, imgs.cut, -w * 0.46, -h * 0.46, w * 0.92, h * 0.92, 0.02);
        ctx.restore();
      },
      sub(ctx, spec, phase, imgs) {
        const s = 1 + Math.sin(phase * Math.PI * 2) * 0.015;
        ctx.save();
        ctx.translate(spec.x + spec.w * 0.5, spec.y + spec.h * 0.46);
        ctx.scale(s, s);
        drawContain(ctx, imgs.cut, -spec.w * 0.54, -spec.h * 0.54, spec.w * 1.08, spec.h * 1.12, 0.0);
        ctx.restore();
      },
    },
    "img-echo-cards": {
      assets: { cut: "./cutout.png" },
      draw(ctx, x, y, w, h, phase, imgs, opts) {
        studioBg(ctx, x, y, w, h, "#161920", "#07080b", opts.transparent);
        const dx = Math.sin(phase * Math.PI * 2) * w * 0.015;
        drawContain(ctx, imgs.cut, x + dx, y, w, h, 0.06);
      },
      sub(ctx, spec, phase, imgs) {
        const gs = spec.groups || [];
        if (gs.length && imgs.cut) {
          for (let i = 0; i < gs.length; i++) {
            const g = gs[i];
            const drift = Math.sin(phase * Math.PI * 2 + i * 0.9) * 3;
            const sx = imgs.cut.width * (0.14 + i * 0.16);
            const sw = imgs.cut.width * 0.24;
            const sy = imgs.cut.height * 0.24;
            const sh = imgs.cut.height * 0.48;
            ctx.drawImage(imgs.cut, sx, sy, sw, sh, g.x + drift, g.y - g.h * 0.55, g.w, Math.max(g.h * 2.1, 14));
          }
          return;
        }
        drawContain(ctx, imgs.cut, spec.x, spec.y, spec.w, spec.h, 0.02);
      },
    },
    "img-hook-pendulum": {
      assets: { cut: "./cutout.png" },
      draw(ctx, x, y, w, h, phase, imgs, opts) {
        studioBg(ctx, x, y, w, h, "#11151d", "#050609", opts.transparent);
        const env = Math.exp(-phase * 1.8) * Math.sin(phase * Math.PI * 4) * 0.14;
        const px = x + w * 0.50;
        const py = y + h * 0.16;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(env);
        drawContain(ctx, imgs.cut, -w * 0.50, -h * 0.16, w, h, 0.04);
        ctx.restore();
      },
      sub(ctx, spec, phase, imgs) {
        const swing = Math.sin(phase * Math.PI * 2) * 0.06;
        ctx.save();
        ctx.translate(spec.x + spec.w * 0.18, spec.y + spec.h * 0.08);
        ctx.rotate(swing);
        drawContain(ctx, imgs.cut, -spec.w * 0.56, -spec.h * 0.12, spec.w * 1.55, spec.h * 1.12, 0.0);
        ctx.restore();
      },
    },
    "img-aperture-box": {
      assets: { cut: "./cutout.png" },
      draw(ctx, x, y, w, h, phase, imgs, opts) {
        studioBg(ctx, x, y, w, h, "#13171e", "#06080b", opts.transparent);
        drawContain(ctx, imgs.cut, x, y, w, h, 0.06);
        // Inner optical iris glow pulse
        const r = Math.min(w, h) * (0.09 + 0.025 * Math.sin(phase * Math.PI * 2));
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        const g = ctx.createRadialGradient(x + w * 0.5, y + h * 0.5, r * 0.2, x + w * 0.5, y + h * 0.5, r * 2.1);
        g.addColorStop(0, "rgba(116,181,219,0.35)");
        g.addColorStop(0.55, "rgba(217,146,76,0.22)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x + w * 0.5, y + h * 0.5, r * 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
      sub(ctx, spec, phase, imgs) {
        const s = 1 + Math.sin(phase * Math.PI * 2) * 0.02;
        ctx.save();
        ctx.translate(spec.x + spec.w * 0.5, spec.y + spec.h * 0.5);
        ctx.scale(s, s);
        drawContain(ctx, imgs.cut, -spec.w * 0.72, -spec.h * 0.72, spec.w * 1.44, spec.h * 1.44, 0.0);
        ctx.restore();
      },
    },
    "img-solenoid-bank": {
      assets: { cut: "./cutout.png", r1: "./sprites/unit_1.png", r2: "./sprites/unit_2.png", r3: "./sprites/unit_3.png", r4: "./sprites/unit_4.png" },
      draw(ctx, x, y, w, h, phase, imgs, opts) {
        studioBg(ctx, x, y, w, h, "#12161f", "#05070a", opts.transparent);
        const relays = [imgs.r1, imgs.r2, imgs.r3, imgs.r4];
        if (relays.every(Boolean)) {
          const rw = w * 0.19;
          const rh = h * 0.72;
          for (let i = 0; i < 4; i++) {
            const fire = Math.max(0, Math.sin((phase - i * 0.16) * Math.PI * 2));
            const ry = y + h * 0.16 - fire * h * 0.05;
            drawContain(ctx, relays[i], x + w * (0.12 + i * 0.195), ry, rw, rh, 0.02);
          }
        } else {
          drawContain(ctx, imgs.cut, x, y, w, h, 0.06);
        }
      },
      sub(ctx, spec, phase, imgs) {
        const relays = [imgs.r1, imgs.r2, imgs.r3, imgs.r4];
        const gs = spec.groups || [];
        if (gs.length && relays.every(Boolean)) {
          for (let i = 0; i < gs.length; i++) {
            const g = gs[i];
            const fire = Math.max(0, Math.sin((phase - i * 0.18) * Math.PI * 2)) * g.h * 0.22;
            const sz = Math.max(g.w * 1.45, g.h * 1.45, 16);
            drawContain(ctx, relays[i % 4], g.x + g.w * 0.5 - sz * 0.5, g.y + g.h * 0.5 - sz * 0.5 - fire, sz, sz, 0.0);
          }
          return;
        }
        drawContain(ctx, imgs.cut, spec.x, spec.y, spec.w, spec.h, 0.02);
      },
    },
    "img-mobius-grid": {
      assets: { cut: "./cutout.png", raw: "./generated.jpg" },
      draw(ctx, x, y, w, h, phase, imgs, opts) {
        studioBg(ctx, x, y, w, h, "#080f1c", "#020408", opts.transparent);
        const s = 1 + Math.sin(phase * Math.PI * 2) * 0.03;
        ctx.save();
        ctx.translate(x + w * 0.5, y + h * 0.5);
        ctx.scale(s, s);
        drawContain(ctx, imgs.cut || imgs.raw, -w * 0.5, -h * 0.5, w, h, 0.02);
        ctx.restore();
      },
      sub(ctx, spec, phase, imgs) {
        ctx.save();
        ctx.beginPath();
        for (const c of (spec.unitInk || [])) {
          ctx.rect(c.x - 1, c.y - 1, c.w + 2, c.h + 2);
        }
        ctx.clip();
        ctx.fillStyle = "rgba(8,14,26,0.92)";
        ctx.fillRect(spec.x - 4, spec.y - 4, spec.w + 8, spec.h + 8);
        drawContain(ctx, imgs.cut || imgs.raw, spec.x - spec.w * 0.08, spec.y - spec.h * 0.08, spec.w * 1.16, spec.h * 1.16, 0.0);
        ctx.restore();
      },
    },
    "img-woodcut-tree": {
      assets: { cut: "./cutout.png" },
      draw(ctx, x, y, w, h, phase, imgs, opts) {
        studioBg(ctx, x, y, w, h, "#f6f1e6", "#eae2d0", opts.transparent);
        const s = 1 + Math.sin(phase * Math.PI * 2) * 0.015;
        ctx.save();
        ctx.translate(x + w * 0.5, y + h * 0.5);
        ctx.scale(s, s);
        drawContain(ctx, imgs.cut, -w * 0.46, -h * 0.46, w * 0.92, h * 0.92, 0.02);
        ctx.restore();
      },
      sub(ctx, spec, phase, imgs) {
        drawContain(ctx, imgs.cut, spec.x, spec.y, spec.w, spec.h, 0.02);
      },
    },
  };

  // ---- PROCEDURAL & HYBRID RENDERERS ----
  const PROC = {
    "proc-chevron-fold": {
      draw(ctx, x, y, w, h, phase) {
        const cx = x + w * 0.5;
        const topY = y + h * 0.14;
        const botY = y + h * 0.84;
        const spread = w * (0.38 + Math.sin(phase * Math.PI * 2) * 0.02);
        const pleats = 8;
        ctx.save();
        for (let i = 0; i < pleats; i++) {
          const t0 = i / pleats;
          const t1 = (i + 1) / pleats;
          const xL0 = lerp(cx, cx - spread, t0);
          const xL1 = lerp(cx, cx - spread, t1);
          const yL0 = lerp(topY, botY, t0) + (i % 2 === 0 ? 0 : h * 0.04);
          const yL1 = lerp(topY, botY, t1) + ((i + 1) % 2 === 0 ? 0 : h * 0.04);
          const lit = 0.55 + 0.35 * Math.sin(phase * Math.PI * 2 + i * 0.7);
          ctx.fillStyle = i % 2 === 0 ? `rgba(218,216,210,${lit})` : `rgba(122,129,138,${lit})`;
          ctx.beginPath();
          ctx.moveTo(xL0, yL0);
          ctx.lineTo(xL1, yL1);
          ctx.lineTo(xL1 + w * 0.025, yL1 + h * 0.09);
          ctx.lineTo(xL0 + w * 0.025, yL0 + h * 0.09);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = "#e6c47a";
          ctx.lineWidth = Math.max(1, w * 0.004);
          ctx.stroke();

          const xR0 = lerp(cx, cx + spread, t0);
          const xR1 = lerp(cx, cx + spread, t1);
          ctx.fillStyle = i % 2 === 0 ? `rgba(176,180,186,${lit})` : `rgba(92,98,108,${lit})`;
          ctx.beginPath();
          ctx.moveTo(xR0, yL0);
          ctx.lineTo(xR1, yL1);
          ctx.lineTo(xR1 - w * 0.025, yL1 + h * 0.09);
          ctx.lineTo(xR0 - w * 0.025, yL0 + h * 0.09);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      },
    },
    "proc-paper-spiral": {
      draw(ctx, x, y, w, h, phase) {
        const colors = ["#d45b42", "#e8c476", "#375c7d", "#f0e8d8", "#9c3b2c"];
        const cx = x + w * 0.5;
        const cy = y + h * 0.5;
        const maxR = Math.min(w, h) * 0.44;
        ctx.save();
        for (let layer = 0; layer < 5; layer++) {
          const r = maxR * (1 - layer * 0.16);
          const rot = phase * Math.PI * 2 * (layer % 2 === 0 ? 0.2 : -0.15) + layer * 0.45;
          ctx.save();
          ctx.shadowColor = "rgba(0,0,0,0.45)";
          ctx.shadowBlur = Math.max(4, maxR * 0.08);
          ctx.shadowOffsetX = 3;
          ctx.shadowOffsetY = 5;
          ctx.fillStyle = colors[layer];
          ctx.beginPath();
          ctx.arc(cx, cy, r, rot, rot + Math.PI * 1.62);
          ctx.arc(cx, cy, Math.max(2, r - maxR * 0.15), rot + Math.PI * 1.62, rot, true);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      },
    },
    "proc-cross-valve": {
      draw(ctx, x, y, w, h, phase) {
        const cx = x + w * 0.5;
        const cy = y + h * 0.5;
        const bw = Math.min(w, h) * 0.14;
        ctx.save();
        const gH = ctx.createLinearGradient(x, cy - bw, x, cy + bw);
        gH.addColorStop(0, "#aab4bf"); gH.addColorStop(0.5, "#6b7682"); gH.addColorStop(1, "#3d444d");
        ctx.fillStyle = gH;
        ctx.beginPath();
        ctx.roundRect(x + w * 0.12, cy - bw * 0.5, w * 0.76, bw, bw * 0.25);
        ctx.fill();
        const gV = ctx.createLinearGradient(cx - bw, y, cx + bw, y);
        gV.addColorStop(0, "#c2ccd6"); gV.addColorStop(0.5, "#74808c"); gV.addColorStop(1, "#353c45");
        ctx.fillStyle = gV;
        ctx.beginPath();
        ctx.roundRect(cx - bw * 0.5, y + h * 0.1, bw, h * 0.8, bw * 0.25);
        ctx.fill();
        // Brass collar + glowing lock pin
        const shift = Math.sin(phase * Math.PI * 2) * bw * 0.55;
        ctx.fillStyle = "#d8a852";
        ctx.beginPath();
        ctx.roundRect(cx - bw * 0.9, cy - bw * 0.9, bw * 1.8, bw * 1.8, bw * 0.25);
        ctx.fill();
        ctx.fillStyle = "#ff6d4a";
        ctx.beginPath();
        ctx.arc(cx + shift, cy, bw * 0.36, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
    },
    "proc-inkstamp-halo": {
      draw(ctx, x, y, w, h, phase) {
        const cx = x + w * 0.5;
        const cy = y + h * 0.5;
        const r = Math.min(w, h) * 0.16;
        ctx.save();
        // Impulse rings
        for (let i = 0; i < 4; i++) {
          const t = (phase + i * 0.25) % 1;
          const rr = r * (1.1 + t * 1.9);
          ctx.strokeStyle = `rgba(207,63,46,${(1 - t) * 0.75})`;
          ctx.lineWidth = Math.max(1.2, r * 0.12 * (1 - t));
          ctx.beginPath();
          ctx.arc(cx, cy, rr, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Letterpress ink stamp core
        const rg = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
        rg.addColorStop(0, "#8c2318");
        rg.addColorStop(0.75, "#cf3f2e");
        rg.addColorStop(1, "rgba(207,63,46,0.2)");
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
    },
    "proc-cantilever-eave": {
      draw(ctx, x, y, w, h, phase) {
        const shift = Math.sin(phase * Math.PI * 2) * w * 0.025;
        ctx.save();
        // Oak vertical timber post on left
        const gWood = ctx.createLinearGradient(x + w * 0.16, y, x + w * 0.26, y);
        gWood.addColorStop(0, "#d4a46f"); gWood.addColorStop(1, "#8f6237");
        ctx.fillStyle = gWood;
        ctx.fillRect(x + w * 0.16, y + h * 0.22, w * 0.1, h * 0.68);
        // Cantilever dark steel beam across top
        const gBeam = ctx.createLinearGradient(x, y + h * 0.16, x, y + h * 0.27);
        gBeam.addColorStop(0, "#46505e"); gBeam.addColorStop(1, "#1e242c");
        ctx.fillStyle = gBeam;
        ctx.beginPath();
        ctx.moveTo(x + w * 0.12, y + h * 0.18);
        ctx.lineTo(x + w * 0.9, y + h * 0.18);
        ctx.lineTo(x + w * 0.85, y + h * 0.27);
        ctx.lineTo(x + w * 0.12, y + h * 0.27);
        ctx.closePath();
        ctx.fill();
        // Skylight cast shadow wedge
        ctx.fillStyle = "rgba(229,223,210,0.14)";
        ctx.beginPath();
        ctx.moveTo(x + w * 0.26, y + h * 0.27);
        ctx.lineTo(x + w * 0.85, y + h * 0.27);
        ctx.lineTo(x + w * 0.72 + shift, y + h * 0.88);
        ctx.lineTo(x + w * 0.26, y + h * 0.88);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      },
    },
    "proc-moire-screen": {
      draw(ctx, x, y, w, h, phase) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.clip();
        const step = Math.max(4, Math.min(w, h) * 0.032);
        const angle = 0.09 + Math.sin(phase * Math.PI * 2) * 0.05;
        ctx.strokeStyle = "rgba(94,230,208,0.65)";
        ctx.lineWidth = Math.max(1, step * 0.28);
        for (let gx = x - h; gx < x + w + h; gx += step) {
          ctx.beginPath();
          ctx.moveTo(gx, y);
          ctx.lineTo(gx + h * 0.35, y + h);
          ctx.stroke();
        }
        ctx.translate(x + w * 0.5, y + h * 0.5);
        ctx.rotate(angle);
        ctx.strokeStyle = "rgba(56,114,224,0.65)";
        for (let gx = -w; gx < w; gx += step * 1.04) {
          ctx.beginPath();
          ctx.moveTo(gx, -h);
          ctx.lineTo(gx - h * 0.3, h);
          ctx.stroke();
        }
        ctx.restore();
      },
    },
    "proc-torn-vellum": {
      draw(ctx, x, y, w, h, phase) {
        const drift = Math.sin(phase * Math.PI * 2) * 0.04;
        function vellumStrip(cx, cy, len, thick, rot, col) {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(rot);
          ctx.fillStyle = col;
          ctx.beginPath();
          const steps = 14;
          for (let i = 0; i <= steps; i++) {
            const px = lerp(-len / 2, len / 2, i / steps);
            const py = -thick / 2 + Math.sin(i * 2.3) * thick * 0.09;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          for (let i = steps; i >= 0; i--) {
            const px = lerp(-len / 2, len / 2, i / steps);
            const py = thick / 2 + Math.cos(i * 1.9) * thick * 0.09;
            ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = "rgba(45,50,56,0.35)";
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.restore();
        }
        vellumStrip(x + w * 0.48, y + h * 0.5, Math.min(w, h) * 0.78, Math.min(w, h) * 0.16, -0.68 + drift, "rgba(243,237,224,0.78)");
        vellumStrip(x + w * 0.52, y + h * 0.5, Math.min(w, h) * 0.78, Math.min(w, h) * 0.16, 0.68 - drift, "rgba(217,205,184,0.75)");
        ctx.save();
        ctx.strokeStyle = "#d15a3e";
        ctx.lineWidth = Math.max(1.5, Math.min(w, h) * 0.015);
        ctx.beginPath();
        ctx.moveTo(x + w * 0.44, y + h * 0.44);
        ctx.lineTo(x + w * 0.56, y + h * 0.56);
        ctx.stroke();
        ctx.restore();
      },
    },
    "proc-brass-scale": {
      draw(ctx, x, y, w, h, phase) {
        const pw = Math.min(w * 0.28, h * 0.16);
        const cx = x + w * 0.5;
        ctx.save();
        const g = ctx.createLinearGradient(cx - pw, y, cx + pw, y);
        g.addColorStop(0, "#8f6f32"); g.addColorStop(0.5, "#ebd089"); g.addColorStop(1, "#6b5526");
        ctx.fillStyle = g;
        ctx.fillRect(cx - pw * 0.5, y + h * 0.08, pw, h * 0.84);
        ctx.strokeStyle = "#3a2e14";
        ctx.lineWidth = 1;
        for (let i = 0; i <= 20; i++) {
          const yy = y + h * (0.1 + i * 0.04);
          const len = i % 5 === 0 ? pw * 0.55 : pw * 0.28;
          ctx.beginPath();
          ctx.moveTo(cx - pw * 0.5, yy);
          ctx.lineTo(cx - pw * 0.5 + len, yy);
          ctx.stroke();
        }
        const cy = y + h * (0.5 + Math.sin(phase * Math.PI * 2) * 0.28);
        ctx.fillStyle = "#58e8ff";
        ctx.fillRect(cx - pw * 0.72, cy - 2, pw * 1.44, 4);
        ctx.restore();
      },
    },
    "proc-cyanotype-zig": {
      draw(ctx, x, y, w, h, phase, isSub) {
        ctx.save();
        if (!isSub) {
          ctx.fillStyle = "#153b6e";
          ctx.fillRect(x, y, w, h);
        }
        ctx.strokeStyle = isSub ? "#153b6e" : "#f2f6fa";
        ctx.lineWidth = Math.max(3, Math.min(w, h) * 0.065);
        ctx.lineCap = "square";
        ctx.beginPath();
        const pts = [[0.12, 0.28], [0.68, 0.28], [0.18, 0.68], [0.88, 0.68]];
        pts.forEach(([px, py], i) => {
          const sx = x + w * px;
          const sy = y + h * py;
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.stroke();
        // Traveling pulse highlight
        const hx = x + w * lerp(0.12, 0.88, phase);
        ctx.strokeStyle = "#5da3e0";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(hx, y + h * 0.16);
        ctx.lineTo(hx, y + h * 0.84);
        ctx.stroke();
        ctx.restore();
      },
    },
    "proc-bezier-tension": {
      draw(ctx, x, y, w, h, phase) {
        const lift = Math.sin(phase * Math.PI * 2) * h * 0.14;
        const p0 = { x: x + w * 0.15, y: y + h * 0.72 };
        const p1 = { x: x + w * 0.35, y: y + h * 0.18 + lift };
        const p2 = { x: x + w * 0.68, y: y + h * 0.82 - lift };
        const p3 = { x: x + w * 0.86, y: y + h * 0.25 };
        ctx.save();
        // Candidate ghosts
        for (let g = -2; g <= 2; g++) {
          if (g === 0) continue;
          ctx.strokeStyle = "rgba(78,168,222,0.28)";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.bezierCurveTo(p1.x, p1.y + g * h * 0.06, p2.x, p2.y - g * h * 0.06, p3.x, p3.y);
          ctx.stroke();
        }
        // Main tension spline
        ctx.strokeStyle = "#eef2f7";
        ctx.lineWidth = Math.max(2.2, Math.min(w, h) * 0.03);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
        ctx.stroke();
        // Handles
        ctx.strokeStyle = "#ff5b45";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y);
        ctx.moveTo(p3.x, p3.y); ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        for (const p of [p0, p1, p2, p3]) {
          ctx.fillStyle = p === p1 || p === p2 ? "#ff5b45" : "#eef2f7";
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(3, Math.min(w, h) * 0.03), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      },
    },
    "proc-glass-graft": {
      draw(ctx, x, y, w, h, phase) {
        const cx = x + w * 0.5;
        ctx.save();
        const limbs = [
          [cx, y + h * 0.88, cx, y + h * 0.14],
          [cx, y + h * 0.56, x + w * 0.2, y + h * 0.34],
          [cx, y + h * 0.44, x + w * 0.8, y + h * 0.24],
          [cx, y + h * 0.68, x + w * 0.24, y + h * 0.82],
        ];
        // Outer borosilicate glass walls
        ctx.strokeStyle = "rgba(155,226,245,0.55)";
        ctx.lineWidth = Math.max(5, Math.min(w, h) * 0.06);
        ctx.lineCap = "round";
        for (const [x0, y0, x1, y1] of limbs) {
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        }
        // Amber capillary inheritance flow
        ctx.strokeStyle = "#f5a638";
        ctx.lineWidth = Math.max(2, Math.min(w, h) * 0.025);
        for (let i = 0; i < limbs.length; i++) {
          const [x0, y0, x1, y1] = limbs[i];
          const t = (phase + i * 0.18) % 1;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(lerp(x0, x1, t), lerp(y0, y1, t)); ctx.stroke();
        }
        ctx.restore();
      },
    },
    "proc-hurwitz-blocks": {
      draw(ctx, x, y, w, h, phase) {
        ctx.save();
        for (let i = 0; i < 3; i++) {
          const bw = w * (0.78 - i * 0.12);
          const bh = h * 0.16;
          const bx = x + (w - bw) * 0.5 + Math.sin(phase * Math.PI * 2 + i * 1.1) * w * 0.03;
          const by = y + h * (0.2 + i * 0.25);
          ctx.fillStyle = "#4a525e";
          ctx.fillRect(bx, by, bw, bh);
          ctx.fillStyle = "#dfb564";
          ctx.fillRect(bx, by + bh * 0.72, bw, bh * 0.2);
          ctx.fillStyle = "#70d6b8";
          ctx.beginPath();
          ctx.arc(bx + bw * (0.3 + 0.4 * ((phase + i * 0.25) % 1)), by + bh * 0.4, bh * 0.18, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      },
    },
    "proc-mosaic-splinter": {
      draw(ctx, x, y, w, h, phase) {
        const cols = ["#ff6f59", "#4ecdc4", "#3b6fd8", "#f0b849"];
        const cx = x + w * 0.5;
        const cy = y + h * 0.5;
        const spread = 0.22 + 0.18 * Math.sin(phase * Math.PI * 2);
        ctx.save();
        for (let i = 0; i < 16; i++) {
          const ang = (i / 16) * Math.PI * 2 + i * 0.1;
          const dist = Math.min(w, h) * spread * (0.5 + (i % 3) * 0.35);
          const px = cx + Math.cos(ang) * dist;
          const py = cy + Math.sin(ang) * dist;
          const sz = Math.max(5, Math.min(w, h) * (0.06 + (i % 3) * 0.025));
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(ang + phase * 1.5);
          ctx.globalAlpha = 0.82;
          ctx.fillStyle = cols[i % cols.length];
          ctx.fillRect(-sz * 0.5, -sz * 0.35, sz, sz * 0.7);
          ctx.restore();
        }
        ctx.restore();
      },
    },
    "proc-twin-beacons": {
      draw(ctx, x, y, w, h, phase) {
        const flip = Math.sin(phase * Math.PI * 2) >= 0;
        ctx.save();
        for (let i = 0; i < 2; i++) {
          const tx = x + w * (0.32 + i * 0.36);
          const tw = Math.min(w * 0.14, h * 0.14);
          const th = h * 0.62;
          const ty = y + h * 0.18;
          const active = i === 0 ? flip : !flip;
          const col = i === 0 ? "#ff9f38" : "#3de2ff";
          ctx.fillStyle = "rgba(180,210,235,0.12)";
          ctx.beginPath();
          ctx.roundRect(tx - tw * 0.5, ty, tw, th, tw * 0.5);
          ctx.fill();
          ctx.strokeStyle = "rgba(210,230,245,0.45)";
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = active ? col : "rgba(120,140,160,0.22)";
          ctx.fillRect(tx - tw * 0.16, ty + th * 0.12, tw * 0.32, th * 0.72);
          ctx.fillStyle = "#bfa365";
          ctx.fillRect(tx - tw * 0.6, ty + th, tw * 1.2, h * 0.08);
        }
        ctx.restore();
      },
    },
    "proc-conformal-arc": {
      draw(ctx, x, y, w, h, phase) {
        ctx.save();
        const cols = 10, rows = 6;
        const cx = x + w * 0.65, cy = y + h * 0.52;
        const rIn = Math.min(w, h) * 0.18, rOut = Math.min(w, h) * 0.44;
        for (let j = 0; j <= rows; j++) {
          const r = lerp(rIn, rOut, j / rows);
          ctx.strokeStyle = j % 2 === 0 ? "#59c9ff" : "#ffcb6b";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(cx, cy, r, Math.PI * 0.65, Math.PI * 1.55);
          ctx.stroke();
        }
        for (let i = 0; i <= cols; i++) {
          const a = lerp(Math.PI * 0.65, Math.PI * 1.55, (i + (phase % 1)) / (cols + 1));
          ctx.strokeStyle = "rgba(157,123,255,0.72)";
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
          ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
          ctx.stroke();
        }
        ctx.restore();
      },
    },
    "proc-letterpress-bridge": {
      draw(ctx, x, y, w, h, phase) {
        const sheen = lerp(x, x + w, phase);
        ctx.save();
        for (let i = 0; i < 6; i++) {
          const bw = w * 0.11;
          const bx = x + w * 0.12 + i * w * 0.13;
          const bh = h * (i % 2 === 0 ? 0.36 : 0.28);
          const by = y + h * 0.34;
          const g = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
          g.addColorStop(0, "#8f969e"); g.addColorStop(0.5, "#595e66"); g.addColorStop(1, "#33373d");
          ctx.fillStyle = g;
          ctx.fillRect(bx, by, bw, bh);
        }
        ctx.fillStyle = "#c8a452";
        ctx.fillRect(x + w * 0.1, y + h * 0.48, w * 0.8, Math.max(2, h * 0.04));
        ctx.fillStyle = "rgba(255,255,255,0.18)";
        ctx.fillRect(sheen - w * 0.04, y + h * 0.32, w * 0.08, h * 0.38);
        ctx.restore();
      },
    },
    "proc-nyquist-curve": {
      draw(ctx, x, y, w, h, phase) {
        ctx.save();
        const cx = x + w * 0.35, cy = y + h * 0.55;
        // Polar grid & (-1,0) critical point
        ctx.strokeStyle = "rgba(58,110,165,0.35)";
        ctx.lineWidth = 1;
        for (let r = 1; r <= 3; r++) {
          ctx.beginPath();
          ctx.arc(cx, cy, Math.min(w, h) * 0.14 * r, 0, Math.PI * 2);
          ctx.stroke();
        }
        const critX = x + w * 0.58, critY = y + h * 0.58;
        ctx.strokeStyle = "#ff5268";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(critX - 7, critY - 7); ctx.lineTo(critX + 7, critY + 7);
        ctx.moveTo(critX + 7, critY - 7); ctx.lineTo(critX - 7, critY + 7);
        ctx.stroke();
        // Nyquist J-curve sweeping around (-1,0)
        ctx.strokeStyle = "#4af2c8";
        ctx.lineWidth = Math.max(2.5, Math.min(w, h) * 0.025);
        ctx.beginPath();
        ctx.moveTo(x + w * 0.32, y + h * 0.16);
        ctx.bezierCurveTo(x + w * 0.30, y + h * 0.78, x + w * 0.44, y + h * 0.86, x + w * 0.78, y + h * 0.72);
        ctx.stroke();
        const t = phase;
        const px = lerp(x + w * 0.32, x + w * 0.78, t);
        const py = y + h * (0.16 + 0.64 * Math.sin(t * Math.PI * 0.65));
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(px, py, Math.max(4, Math.min(w, h) * 0.025), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
    },
    "proc-silk-tension": {
      draw(ctx, x, y, w, h, phase) {
        ctx.save();
        const n = 14;
        const ox = x + w * 0.25, oy = y + h * 0.18;
        const bx = x + w * 0.25, by = y + h * 0.82;
        const ex = x + w * 0.82, ey = y + h * 0.72;
        for (let i = 0; i <= n; i++) {
          const t = i / n;
          const x1 = lerp(ox, bx, t);
          const y1 = lerp(oy, by, t);
          const x2 = lerp(bx, ex, t + Math.sin(phase * Math.PI * 2) * 0.05);
          const y2 = lerp(by, ey, t);
          ctx.strokeStyle = i % 2 === 0 ? "rgba(201,56,66,0.75)" : "rgba(40,76,126,0.75)";
          ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        }
        ctx.fillStyle = "#d4b464";
        for (let i = 0; i <= n; i += 2) {
          const t = i / n;
          ctx.beginPath();
          ctx.arc(lerp(ox, bx, t), lerp(oy, by, t), 2.5, 0, Math.PI * 2);
          ctx.arc(lerp(bx, ex, t), lerp(by, ey, t), 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      },
    },
    "proc-pcb-bend": {
      draw(ctx, x, y, w, h, phase, isSub) {
        ctx.save();
        if (!isSub) {
          ctx.fillStyle = "#103b2e";
          ctx.fillRect(x, y, w, h);
        }
        const tracks = [-5, 0, 5];
        for (const off of tracks) {
          ctx.strokeStyle = isSub ? "#c99b2c" : "#e8c258";
          ctx.lineWidth = Math.max(2.2, Math.min(w, h) * 0.028);
          ctx.beginPath();
          ctx.moveTo(x + w * 0.24 + off, y + h * 0.08);
          ctx.lineTo(x + w * 0.24 + off, y + h * 0.72);
          ctx.lineTo(x + w * 0.42 + off, y + h * 0.88);
          ctx.lineTo(x + w * 0.88, y + h * 0.88 + off);
          ctx.stroke();
        }
        const px = lerp(x + w * 0.24, x + w * 0.88, phase);
        const py = phase < 0.5 ? lerp(y + h * 0.08, y + h * 0.88, phase * 2) : y + h * 0.88;
        ctx.fillStyle = "#5effb8";
        ctx.beginPath();
        ctx.arc(px, py, Math.max(3.5, Math.min(w, h) * 0.03), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
    },
    "proc-steel-caliper": {
      draw(ctx, x, y, w, h, phase) {
        const cx = x + w * 0.46, cy = y + h * 0.44;
        const slide = Math.sin(phase * Math.PI * 2) * h * 0.04;
        ctx.save();
        ctx.fillStyle = "#8a94a2";
        ctx.fillRect(cx - w * 0.05, y + h * 0.12, w * 0.1, h * 0.76);
        ctx.fillStyle = "#bcc4ce";
        ctx.fillRect(x + w * 0.14, cy + slide - h * 0.05, w * 0.72, h * 0.1);
        ctx.fillStyle = "#d4ae5a";
        ctx.beginPath();
        ctx.arc(cx, cy + slide, Math.min(w, h) * 0.06, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ff4747";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx - w * 0.18, cy + slide); ctx.lineTo(cx + w * 0.18, cy + slide);
        ctx.moveTo(cx, cy + slide - h * 0.18); ctx.lineTo(cx, cy + slide + h * 0.18);
        ctx.stroke();
        ctx.restore();
      },
    },
    "proc-halftone-echo": {
      draw(ctx, x, y, w, h, phase) {
        ctx.save();
        for (let row = 0; row < 2; row++) {
          const py = y + h * (0.2 + row * 0.44);
          const ph = h * 0.22;
          ctx.fillStyle = row === 0 ? "#1e2430" : "#252f42";
          ctx.fillRect(x + w * 0.14, py, w * 0.72, ph);
          for (let ix = 0; ix < 16; ix++) {
            const dx = x + w * (0.18 + ix * 0.042);
            const r = Math.max(1.5, ph * (0.12 + 0.14 * Math.sin(phase * Math.PI * 2 + ix * 0.45 - row * 1.1)));
            ctx.fillStyle = row === 0 ? "#ff5c38" : "#3d7af0";
            ctx.beginPath();
            ctx.arc(dx, py + ph * 0.5, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      },
    },
    "proc-mercury-arc": {
      draw(ctx, x, y, w, h, phase) {
        ctx.save();
        const g = ctx.createLinearGradient(x + w * 0.15, y + h * 0.75, x + w * 0.85, y + h * 0.25);
        g.addColorStop(0, "#7a8da3");
        g.addColorStop(0.5, "#f0f6fc");
        g.addColorStop(1, "#90a4ba");
        ctx.strokeStyle = g;
        ctx.lineWidth = Math.max(8, Math.min(w, h) * 0.12);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x + w * 0.18, y + h * 0.74);
        ctx.quadraticCurveTo(x + w * 0.56, y + h * 0.72, x + w * 0.82, y + h * (0.3 + Math.sin(phase * Math.PI * 2) * 0.04));
        ctx.stroke();
        ctx.restore();
      },
    },
    "proc-ai-prism": {
      draw(ctx, x, y, w, h, phase) {
        studioBg(ctx, x, y, w, h, "#101724", "#06090e", false);
        const cx = x + w * 0.36, cy = y + h * 0.5;
        ctx.save();
        // Seed beam
        ctx.strokeStyle = "#f4f7fb";
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(cx, cy); ctx.stroke();
        // Refracted 5 candidate beams
        const cols = ["#f5b642", "#47d1ff", "#ff6b8b", "#6ff7c6", "#b28dff"];
        for (let i = 0; i < 5; i++) {
          const ang = (i - 2) * 0.24 + Math.sin(phase * Math.PI * 2) * 0.05;
          const active = Math.abs(Math.sin(phase * Math.PI * 2 - i * 0.9));
          ctx.strokeStyle = cols[i];
          ctx.globalAlpha = 0.35 + active * 0.65;
          ctx.lineWidth = 1.5 + active * 4;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(x + w, cy + Math.tan(ang) * (w * 0.64));
          ctx.stroke();
        }
        // Central crystal prism
        ctx.globalAlpha = 1;
        ctx.fillStyle = "rgba(180,225,255,0.22)";
        ctx.strokeStyle = "#d9f0ff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy - h * 0.2);
        ctx.lineTo(cx + w * 0.09, cy + h * 0.16);
        ctx.lineTo(cx - w * 0.09, cy + h * 0.16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      },
    },
    "proc-logic-hazard": {
      draw(ctx, x, y, w, h, phase) {
        studioBg(ctx, x, y, w, h, "#0a1018", "#05070a", false);
        ctx.save();
        const lanes = 5;
        for (let l = 0; l < lanes; l++) {
          const ly = y + h * (0.18 + l * 0.16);
          const isOut = l === lanes - 1;
          ctx.strokeStyle = isOut ? "#ff4757" : "#44f2a8";
          ctx.lineWidth = isOut ? 2.6 : 1.8;
          ctx.beginPath();
          for (let ix = 0; ix <= 120; ix++) {
            const t = ix / 120;
            const px = x + w * t;
            const skew = (l * 0.06) + Math.sin(phase * Math.PI * 2) * 0.03;
            const edge = Math.sin((t - skew) * Math.PI * 6) > 0 ? -1 : 1;
            const spike = isOut && Math.abs(((t * 6 + phase * 2) % 1) - 0.5) < 0.035 ? -h * 0.09 : 0;
            const py = ly + edge * h * 0.035 + spike;
            if (ix === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        ctx.restore();
      },
    },
    "proc-plinth-grid": {
      draw(ctx, x, y, w, h, phase) {
        studioBg(ctx, x, y, w, h, "#1d242e", "#080b0f", false);
        const vx = x + w * 0.5, vy = y + h * 0.34;
        ctx.save();
        // Perspective brass datum floor lines
        ctx.strokeStyle = "rgba(200,163,88,0.42)";
        ctx.lineWidth = 1.2;
        for (let i = -6; i <= 6; i++) {
          ctx.beginPath();
          ctx.moveTo(vx + i * w * 0.03, vy);
          ctx.lineTo(vx + i * w * 0.16, y + h);
          ctx.stroke();
        }
        for (let r = 1; r <= 7; r++) {
          const t = Math.pow(r / 7, 1.8);
          const yy = lerp(vy, y + h, t);
          ctx.beginPath();
          ctx.moveTo(x, yy);
          ctx.lineTo(x + w, yy);
          ctx.stroke();
        }
        // Concrete stepped plinths
        const pulse = Math.sin(phase * Math.PI * 2) * w * 0.008;
        ctx.fillStyle = "#2b333e";
        ctx.fillRect(x + w * 0.14 + pulse, y + h * 0.58, w * 0.24, h * 0.18);
        ctx.fillRect(x + w * 0.58 - pulse, y + h * 0.52, w * 0.26, h * 0.22);
        ctx.fillStyle = "#c8a358";
        ctx.fillRect(x + w * 0.14 + pulse, y + h * 0.58, w * 0.24, 3);
        ctx.fillRect(x + w * 0.58 - pulse, y + h * 0.52, w * 0.26, 3);
        ctx.restore();
      },
    },
  };

  // Generic stroke-aware substitute wrapper for procedural renderers
  function genericSub(renderer, ctx, spec, phase) {
    if (spec.mode === "group" && spec.groups && spec.groups.length) {
      for (let i = 0; i < spec.groups.length; i++) {
        const g = spec.groups[i];
        const pad = Math.max(4, Math.min(g.w, g.h) * 0.12);
        renderer.draw(ctx, g.x - pad, g.y - pad, g.w + pad * 2, Math.max(g.h + pad * 2, 18), (phase + i * 0.17) % 1, true);
      }
      return;
    }
    if (spec.mode === "field") {
      ctx.save();
      ctx.beginPath();
      for (const c of (spec.unitInk || [])) {
        ctx.rect(c.x - 1, c.y - 1, c.w + 2, c.h + 2);
      }
      ctx.clip();
      renderer.draw(ctx, spec.x - 4, spec.y - 4, spec.w + 8, spec.h + 8, phase, true);
      ctx.restore();
      return;
    }
    renderer.draw(ctx, spec.x, spec.y, spec.w, spec.h, phase, true);
  }

  // ---- HYBRID & WORLD LAYER RENDERERS ----
  const SPECIAL = {
    "hybrid-riso-backdrop": {
      assets: { base: "./plate_base.png" },
      draw(ctx, x, y, w, h, phase, imgs) {
        ctx.fillStyle = "#f2ece0";
        ctx.fillRect(x, y, w, h);
        const dx = Math.sin(phase * Math.PI * 2) * 3;
        ctx.save();
        ctx.globalAlpha = 0.36;
        drawCover(ctx, imgs.base, x + dx, y, w, h);
        ctx.restore();
        // Warm paper open-field margin + crisp registration perimeter marks
        ctx.save();
        ctx.fillStyle = "rgba(244,239,230,0.68)";
        ctx.fillRect(x + w * 0.10, y + h * 0.10, w * 0.80, h * 0.80);
        ctx.strokeStyle = "rgba(37,63,110,0.45)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + w * 0.08, y + h * 0.08, w * 0.84, h * 0.84);
        ctx.strokeStyle = "rgba(232,104,74,0.65)";
        ctx.beginPath();
        ctx.moveTo(x + w * 0.5 - 16, y + h * 0.08); ctx.lineTo(x + w * 0.5 + 16, y + h * 0.08);
        ctx.moveTo(x + w * 0.5, y + h * 0.08 - 16); ctx.lineTo(x + w * 0.5, y + h * 0.08 + 16);
        ctx.stroke();
        ctx.restore();
      },
    },
    "hybrid-caustic-veil": {
      assets: { mob: "../mobius-grid-slice/cutout.png" },
      draw(ctx, x, y, w, h, phase, imgs, opts) {
        if (!opts.transparent) {
          ctx.fillStyle = "#04060a";
          ctx.fillRect(x, y, w, h);
        }
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.filter = "blur(12px)";
        ctx.globalAlpha = 0.55;
        const dx = Math.sin(phase * Math.PI * 2) * w * 0.04;
        drawCover(ctx, imgs.mob, x + dx, y, w, h);
        ctx.filter = "blur(4px)";
        ctx.globalAlpha = 0.30;
        drawCover(ctx, imgs.mob, x - dx * 1.4, y + h * 0.03, w, h);
        ctx.filter = "none";
        // Soft diagonal caustic shafts
        const shaft = ctx.createLinearGradient(x, y, x + w * 0.7, y + h);
        shaft.addColorStop(0, "rgba(77,184,255,0.16)");
        shaft.addColorStop(0.5, "rgba(234,179,84,0.08)");
        shaft.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = shaft;
        ctx.fillRect(x, y, w, h);
        ctx.restore();
      },
    },
    "world-riso-desk": {
      assets: {
        base: "../riso-washi-backdrop/plate_base.png",
        grid: "../riso-register-grid/generated.jpg",
        cards: "../prompt-echo-cards/cutout.png",
      },
      draw(ctx, x, y, w, h, phase, imgs) {
        ctx.fillStyle = "#f2ece0";
        ctx.fillRect(x, y, w, h);
        const dx = Math.sin(phase * Math.PI * 2) * 4;
        drawCover(ctx, imgs.base, x, y, w, h);
        ctx.save();
        ctx.globalAlpha = 0.38;
        ctx.globalCompositeOperation = "multiply";
        drawCover(ctx, imgs.grid, x + dx, y - dx * 0.5, w, h);
        ctx.restore();
        ctx.save();
        ctx.shadowColor = "rgba(20,16,12,0.42)";
        ctx.shadowBlur = 22;
        ctx.shadowOffsetX = 10;
        ctx.shadowOffsetY = 14;
        drawContain(ctx, imgs.cards, x + w * 0.36 + dx * 1.8, y + h * 0.18, w * 0.58, h * 0.66, 0.0);
        ctx.restore();
      },
    },
    "world-optical-bench": {
      assets: {
        prism: "../phase-prism-loop/cutout.png",
        sol: "../solenoid-relay-bank/cutout.png",
        mob: "../mobius-grid-slice/cutout.png",
      },
      draw(ctx, x, y, w, h, phase, imgs) {
        PROC["proc-plinth-grid"].draw(ctx, x, y, w, h, phase);
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = 0.28;
        drawCover(ctx, imgs.mob, x + Math.sin(phase * Math.PI * 2) * 14, y, w, h);
        ctx.restore();
        const bob = Math.sin(phase * Math.PI * 2) * 5;
        drawContain(ctx, imgs.prism, x + w * 0.08, y + h * 0.12 + bob, w * 0.36, h * 0.72, 0.0);
        drawContain(ctx, imgs.sol, x + w * 0.44, y + h * 0.28 - bob * 0.6, w * 0.48, h * 0.54, 0.0);
      },
    },
    "world-complex-atelier": {
      assets: {
        mob: "../mobius-grid-slice/cutout.png",
        beams: "../pole-zero-scales/cutout.png",
      },
      draw(ctx, x, y, w, h, phase, imgs) {
        studioBg(ctx, x, y, w, h, "#08101c", "#03050a", false);
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = 0.72;
        drawCover(ctx, imgs.mob, x + Math.sin(phase * Math.PI * 2) * 8, y, w, h);
        ctx.restore();
        PROC["proc-nyquist-curve"].draw(ctx, x + w * 0.15, y + h * 0.15, w * 0.7, h * 0.7, phase);
        drawContain(ctx, imgs.beams, x + w * 0.04, y + h * 0.04, w * 0.48, h * 0.36, 0.0);
      },
    },
  };

  const PROC_SUB = {
    "proc-conformal-arc"(ctx, spec, phase) {
      // Bold high-contrast sweeping conformal grid matching solid 700 stroke mass with zero top overshoot
      const { x, y, w, h } = spec;
      const cx = x + w * 0.64;
      const cy = y + h * 0.56;
      const maxR = Math.min(w, h) * 0.54;
      const minR = maxR * 0.36;
      const a0 = Math.PI * 0.60;
      const a1 = Math.PI * 1.33;
      const shift = Math.sin(phase * Math.PI * 2) * 0.03;
      ctx.save();
      const topY = y + h * 0.11;
      ctx.lineCap = "round";
      for (let i = 0; i < 4; i++) {
        const ty = topY + i * (h * 0.036);
        ctx.strokeStyle = i % 2 === 0 ? "rgba(104,224,255,0.96)" : "rgba(248,200,104,0.94)";
        ctx.lineWidth = Math.max(4.0, h * 0.022);
        ctx.beginPath();
        ctx.moveTo(x + w * 0.04, ty + Math.sin(phase * 6.28 + i) * 2);
        ctx.lineTo(x + w * 0.78, ty - h * 0.025);
        ctx.stroke();
      }
      for (let r = 0; r < 6; r++) {
        const rr = lerp(minR, maxR, r / 5);
        ctx.strokeStyle = r % 2 === 0 ? "rgba(104,224,255,0.98)" : "rgba(248,200,104,0.96)";
        ctx.lineWidth = r === 2 || r === 3 ? Math.max(5.5, h * 0.032) : Math.max(3.4, h * 0.020);
        ctx.beginPath();
        ctx.arc(cx, cy, rr, a0 + shift, a1 + shift);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(248,220,148,0.78)";
      ctx.lineWidth = Math.max(2.0, h * 0.011);
      for (let k = 0; k <= 8; k++) {
        const ang = lerp(a0 + shift, a1 + shift, k / 8);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * minR, cy + Math.sin(ang) * minR);
        ctx.lineTo(cx + Math.cos(ang) * maxR, cy + Math.sin(ang) * maxR);
        ctx.stroke();
      }
      ctx.restore();
    },
    "proc-letterpress-bridge"(ctx, spec, phase) {
      // Heavy monolithic lead-type horizontal blocks with continuous brass register bar (no sparse floating dots)
      const { x, y, w, h } = spec;
      const n = 5;
      const gap = Math.max(2.5, w * 0.014);
      const bw = (w - gap * (n - 1)) / n;
      const bh = Math.max(h * 0.88, w * 0.11);
      const by = y + (h - bh) * 0.5;
      const jitter = Math.sin(phase * Math.PI * 2);
      ctx.save();
      for (let i = 0; i < n; i++) {
        const bx = x + i * (bw + gap);
        const dy = Math.sin(phase * Math.PI * 2 + i * 0.9) * bh * 0.04;
        const grad = ctx.createLinearGradient(bx, by + dy, bx, by + dy + bh);
        grad.addColorStop(0, "#474f5c");
        grad.addColorStop(0.28, "#2a303a");
        grad.addColorStop(0.85, "#191d24");
        grad.addColorStop(1, "#3b424f");
        ctx.fillStyle = grad;
        ctx.fillRect(bx, by + dy, bw, bh);
        ctx.strokeStyle = "rgba(232,190,104,0.85)";
        ctx.lineWidth = Math.max(1.2, bh * 0.06);
        ctx.strokeRect(bx + 0.5, by + dy + 0.5, bw - 1, bh - 1);
      }
      // Continuous brass register bar threading all lead blocks
      const barH = Math.max(3.5, bh * 0.22);
      ctx.fillStyle = "#e6b858";
      ctx.fillRect(x - w * 0.01, y + h * 0.5 - barH * 0.5 + jitter * 0.8, w * 1.02, barH);
      ctx.restore();
    },
    "proc-mosaic-splinter"(ctx, spec, phase) {
      // Bold high-contrast geometric shard clusters anchored at 4 splash zones around central stem
      const { x, y, w, h } = spec;
      const colors = ["#e85942", "#3e8ef0", "#f2be4c", "#3cc4b6", "#f4ede0"];
      const clusters = [
        { cx: x + w * 0.16, cy: y + h * 0.22 },
        { cx: x + w * 0.12, cy: y + h * 0.72 },
        { cx: x + w * 0.84, cy: y + h * 0.22 },
        { cx: x + w * 0.88, cy: y + h * 0.72 },
      ];
      const base = Math.min(w, h) * 0.195;
      ctx.save();
      clusters.forEach((cl, ci) => {
        for (let k = 0; k < 5; k++) {
          const ang = (k / 5) * Math.PI * 2 + ci * 0.7 + Math.sin(phase * 6.28 + ci) * 0.2;
          const dist = k === 0 ? 0 : base * (0.55 + (k % 2) * 0.35);
          const sx = cl.cx + Math.cos(ang) * dist;
          const sy = cl.cy + Math.sin(ang) * dist;
          const sw = base * (0.72 + ((ci + k) % 3) * 0.16);
          const sh = base * (0.54 + ((ci * 2 + k) % 3) * 0.14);
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(ang * 0.6);
          ctx.fillStyle = colors[(ci * 2 + k) % colors.length];
          ctx.fillRect(-sw * 0.5, -sh * 0.5, sw, sh);
          ctx.strokeStyle = "rgba(12,16,24,0.65)";
          ctx.lineWidth = 1.2;
          ctx.strokeRect(-sw * 0.5, -sh * 0.5, sw, sh);
          ctx.restore();
        }
      });
      ctx.restore();
    },
    "proc-moire-screen"(ctx, spec, phase) {
      // High-contrast crisp moire interference architectural screen filling 皮 cleanly on dark ground
      const { x, y, w, h } = spec;
      ctx.save();
      ctx.fillStyle = "rgba(18,38,62,0.78)";
      ctx.fillRect(x, y, w, h);
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      const step = Math.max(5.5, w / 28);
      const off = (phase * step) % step;
      ctx.strokeStyle = "rgba(96,214,255,0.88)";
      ctx.lineWidth = Math.max(1.8, step * 0.28);
      for (let px = x - h; px < x + w + h; px += step) {
        ctx.beginPath();
        ctx.moveTo(px + off, y);
        ctx.lineTo(px + off + h * 0.48, y + h);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(244,236,220,0.65)";
      ctx.lineWidth = Math.max(1.4, step * 0.22);
      for (let px = x - h; px < x + w + h; px += step * 1.12) {
        ctx.beginPath();
        ctx.moveTo(px - off, y);
        ctx.lineTo(px - off + h * 0.62, y + h);
        ctx.stroke();
      }
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = "rgba(116,220,255,0.92)";
      ctx.lineWidth = Math.max(2.4, w * 0.014);
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
    },
    "proc-silk-tension"(ctx, spec, phase) {
      // Vivid crimson-vermilion & ivory hyperbolic string-art L-curve forming the entire し trajectory
      const { x, y, w, h } = spec;
      const n = 22;
      const breathe = Math.sin(phase * Math.PI * 2) * 0.03;
      const xL = x + w * 0.14;
      const yT = y + h * 0.04;
      const yB = y + h * 0.92;
      const xR = x + w * 0.96;
      ctx.save();
      // Subtle dark anchor rails
      ctx.strokeStyle = "rgba(245,232,216,0.92)";
      ctx.lineWidth = Math.max(3.2, w * 0.022);
      ctx.lineCap = "round";
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const px1 = xL + Math.sin(t * Math.PI) * w * 0.02;
        const py1 = lerp(yT, yB, t);
        const px2 = lerp(xL, xR, t);
        const py2 = yB - Math.pow(t, 2.2) * h * (0.28 + breathe);
        ctx.strokeStyle = i % 3 === 0 ? "rgba(255,240,224,0.88)" : "rgba(232,74,58,0.86)";
        ctx.lineWidth = i % 3 === 0 ? Math.max(2.2, w * 0.013) : Math.max(1.8, w * 0.01);
        ctx.beginPath();
        ctx.moveTo(px1, py1);
        ctx.lineTo(px2, py2);
        ctx.stroke();
      }
      // Highlight the caustic envelope curve itself so the し silhouette is unmistakable at distance
      ctx.strokeStyle = "#ff5b42";
      ctx.lineWidth = Math.max(7, w * 0.055);
      ctx.beginPath();
      ctx.moveTo(xL, yT);
      ctx.bezierCurveTo(xL - w * 0.02, yB * 0.92, xL + w * 0.06, yB + h * 0.04, xR, yB - h * (0.28 + breathe));
      ctx.stroke();
      ctx.strokeStyle = "#fff1e4";
      ctx.lineWidth = Math.max(2.4, w * 0.016);
      ctx.stroke();
      ctx.restore();
    },
    "proc-inkstamp-halo"(ctx, spec, phase) {
      // Bold high-contrast vermilion letterpress ink seal & concentric pulse rings
      const { x, y, w, h } = spec;
      const cx = x + w * 0.5;
      const cy = y + h * 0.5;
      const r = Math.min(w, h) * 0.44;
      const pulse = 1 + Math.sin(phase * Math.PI * 2) * 0.06;
      ctx.save();
      ctx.fillStyle = "#cf3626";
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.52 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#221b18";
      ctx.lineWidth = Math.max(2.5, r * 0.09);
      ctx.stroke();
      for (let i = 1; i <= 3; i++) {
        const rr = r * (0.64 + i * 0.16) * (0.96 + 0.06 * ((phase + i * 0.25) % 1));
        ctx.strokeStyle = i === 1 ? "rgba(207,54,38,0.88)" : i === 2 ? "rgba(207,54,38,0.58)" : "rgba(34,27,24,0.42)";
        ctx.lineWidth = Math.max(2.2, r * (0.11 - i * 0.022));
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    },
    "proc-cyanotype-zig"(ctx, spec, phase) {
      // Crisp Prussian blueprint plate with bright white architectural Z-zigzag matching れ's left folded wing
      const { x, y, w, h } = spec;
      ctx.save();
      ctx.fillStyle = "#143c70";
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = "rgba(180,218,255,0.28)";
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(x + (w * i) / 4, y);
        ctx.lineTo(x + (w * i) / 4, y + h);
        ctx.stroke();
      }
      const dx = Math.sin(phase * Math.PI * 2) * w * 0.03;
      ctx.strokeStyle = "#f4f8ff";
      ctx.lineWidth = Math.max(5.5, w * 0.085);
      ctx.lineCap = "square";
      ctx.lineJoin = "miter";
      ctx.beginPath();
      ctx.moveTo(x + w * 0.14, y + h * 0.18);
      ctx.lineTo(x + w * 0.86 + dx, y + h * 0.14);
      ctx.lineTo(x + w * 0.12 - dx, y + h * 0.84);
      ctx.lineTo(x + w * 0.88, y + h * 0.78);
      ctx.stroke();
      ctx.strokeStyle = "#8dc4ff";
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
    },
    "proc-twin-beacons"(ctx, spec, phase) {
      // Larger vivid Nixie/JK-FF glowing beacons on dark studio for unmistakable dakuten at distance
      const { x, y, w, h } = spec;
      const bw = w * 0.38;
      const gap = w * 0.24;
      const onLeft = Math.sin(phase * Math.PI * 2) >= -0.35;
      ctx.save();
      for (let i = 0; i < 2; i++) {
        const bx = x + i * (bw + gap);
        const lit = i === 0 ? onLeft : !onLeft;
        const glow = i === 0 ? "#ff9234" : "#56dcff";
        // Outer glass tube
        ctx.fillStyle = "rgba(28,38,54,0.88)";
        ctx.strokeStyle = lit ? glow : "rgba(140,165,195,0.65)";
        ctx.lineWidth = Math.max(2, bw * 0.09);
        ctx.beginPath();
        ctx.roundRect(bx, y, bw, h * 0.82, bw * 0.45);
        ctx.fill();
        ctx.stroke();
        // Glowing inner filament core
        ctx.fillStyle = lit ? glow : "rgba(120,175,210,0.45)";
        ctx.shadowColor = glow;
        ctx.shadowBlur = lit ? 16 : 5;
        ctx.beginPath();
        ctx.roundRect(bx + bw * 0.24, y + h * 0.12, bw * 0.52, h * 0.58, bw * 0.22);
        ctx.fill();
        ctx.shadowBlur = 0;
        // Brass base socket
        ctx.fillStyle = "#d9a74a";
        ctx.fillRect(bx - bw * 0.06, y + h * 0.82, bw * 1.12, h * 0.18);
      }
      ctx.restore();
    },
    "proc-chevron-fold"(ctx, spec, phase) {
      // High-contrast silver-slate & anodized-gold pleated architectural gable for dark studio
      const { x, y, w, h } = spec;
      const cx = x + w * 0.5;
      const topY = y + h * 0.10;
      const botY = y + h * 0.88;
      const spread = w * (0.46 + Math.sin(phase * Math.PI * 2) * 0.015);
      const pleats = 7;
      ctx.save();
      for (const side of [-1, 1]) {
        for (let i = 0; i < pleats; i++) {
          const t0 = i / pleats;
          const t1 = (i + 1) / pleats;
          const x0 = cx + side * spread * t0;
          const x1 = cx + side * spread * t1;
          const y0 = lerp(topY, botY, t0) + (i % 2 === 0 ? 0 : h * 0.045);
          const y1 = lerp(topY, botY, t1) + ((i + 1) % 2 === 0 ? 0 : h * 0.045);
          ctx.fillStyle = i % 2 === 0 ? "#dde3ec" : "#7e8a9c";
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.lineTo(x1 - side * w * 0.02, y1 + h * 0.16);
          ctx.lineTo(x0 - side * w * 0.02, y0 + h * 0.16);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = "#f2c66d";
          ctx.lineWidth = Math.max(1.8, w * 0.008);
          ctx.stroke();
        }
      }
      ctx.restore();
    },
    "proc-brass-scale"(ctx, spec, phase) {
      // Transparent-ground gleaming cylindrical brushed-brass vertical scale + vernier ticks + cyan index
      const { x, y, w, h } = spec;
      const bw = Math.max(w * 0.78, h * 0.09);
      const bx = x + (w - bw) * 0.5;
      ctx.save();
      const grad = ctx.createLinearGradient(bx, y, bx + bw, y);
      grad.addColorStop(0, "#a9863a");
      grad.addColorStop(0.28, "#efd37f");
      grad.addColorStop(0.55, "#fff0ad");
      grad.addColorStop(0.82, "#c69e48");
      grad.addColorStop(1, "#856625");
      ctx.fillStyle = grad;
      ctx.fillRect(bx, y, bw, h);
      ctx.strokeStyle = "rgba(42,30,12,0.78)";
      ctx.lineWidth = Math.max(1.2, bw * 0.04);
      const ticks = 22;
      for (let i = 1; i < ticks; i++) {
        const ty = y + (h * i) / ticks;
        const len = i % 5 === 0 ? bw * 0.52 : bw * 0.28;
        ctx.beginPath();
        ctx.moveTo(bx, ty);
        ctx.lineTo(bx + len, ty);
        ctx.stroke();
      }
      const cy = y + h * (0.28 + 0.46 * (0.5 + 0.5 * Math.sin(phase * Math.PI * 2)));
      ctx.fillStyle = "#48f0ff";
      ctx.shadowColor = "rgba(72,240,255,0.75)";
      ctx.shadowBlur = 8;
      ctx.fillRect(bx - bw * 0.26, cy - Math.max(2.2, h * 0.01), bw * 1.52, Math.max(4.4, h * 0.02));
      ctx.restore();
    },
    "img-pole-zero"(ctx, spec, phase) {
      // Full-weight luminous frosted-quartz balance beams matching bold 700 typography mass
      const groups = (spec.groups && spec.groups.length) ? spec.groups : [spec];
      const wobble = Math.sin(phase * Math.PI * 2) * 0.015;
      ctx.save();
      groups.forEach((g, gi) => {
        const bh = Math.max(22, g.h * 0.62);
        const by = g.y + (g.h - bh) * 0.5;
        const midX = g.x + g.w * 0.5;
        const midY = by + bh * 0.5;
        ctx.save();
        ctx.translate(midX, midY);
        ctx.rotate(gi === 0 ? wobble : -wobble * 1.1);
        ctx.translate(-midX, -midY);
        // Frosted quartz solid beam body with metallic sheen
        const grad = ctx.createLinearGradient(g.x, by, g.x, by + bh);
        grad.addColorStop(0, "#d8eeff");
        grad.addColorStop(0.28, "#7da8c9");
        grad.addColorStop(0.55, "#426480");
        grad.addColorStop(0.84, "#92bfd9");
        grad.addColorStop(1, "#e2f2ff");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(g.x, by, g.w, bh, bh * 0.22);
        ctx.fill();
        ctx.strokeStyle = "#dff4ff";
        ctx.lineWidth = Math.max(2.2, bh * 0.08);
        ctx.stroke();
        // End-cap ferrules
        const capW = Math.max(6, bh * 0.34);
        ctx.fillStyle = "#c8dceb";
        ctx.fillRect(g.x, by + 1, capW, bh - 2);
        ctx.fillRect(g.x + g.w - capW, by + 1, capW, bh - 2);
        // Luminous center scale line
        ctx.strokeStyle = "rgba(235,248,255,0.78)";
        ctx.lineWidth = Math.max(1.5, bh * 0.055);
        ctx.beginPath();
        ctx.moveTo(g.x + capW, midY);
        ctx.lineTo(g.x + g.w - capW, midY);
        ctx.stroke();
        // Cyan zero reticles (left) and magenta pole reticles (right)
        const rBig = bh * 0.72;
        const rSmall = bh * 0.36;
        const zeros = [g.x + g.w * 0.24, g.x + g.w * 0.36];
        const poles = [g.x + g.w * 0.64, g.x + g.w * 0.78];
        for (const zx of zeros) {
          ctx.strokeStyle = "#5ef2ff";
          ctx.lineWidth = Math.max(2.4, bh * 0.09);
          ctx.beginPath(); ctx.arc(zx, midY, rBig, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.arc(zx, midY, rSmall, 0, Math.PI * 2); ctx.stroke();
        }
        for (const px of poles) {
          ctx.strokeStyle = "#ff6eb4";
          ctx.lineWidth = Math.max(2.6, bh * 0.095);
          ctx.beginPath(); ctx.arc(px, midY, rBig, 0, Math.PI * 2); ctx.stroke();
          const d = rSmall * 1.15;
          ctx.beginPath();
          ctx.moveTo(px - d, midY - d); ctx.lineTo(px + d, midY + d);
          ctx.moveTo(px + d, midY - d); ctx.lineTo(px - d, midY + d);
          ctx.stroke();
        }
        ctx.restore();
      });
      ctx.restore();
    },
    "proc-glass-graft"(ctx, spec, phase) {
      // Bold sculptural cobalt-glass 木 radical matching 700 bold 羕 stroke weight 1:1
      const { x, y, w, h } = spec;
      const trunkX = x + w * 0.56;
      const barY = y + h * 0.27;
      const strokeW = Math.max(18, w * 0.23);
      const sway = Math.sin(phase * Math.PI * 2) * w * 0.015;
      const drawGlassLimb = (pts, widthScale) => {
        const lw = strokeW * widthScale;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        // Outer luminous cobalt-glass sleeve
        ctx.strokeStyle = "#3f8ec4";
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();
        // Translucent bright cyan-glass bevel body
        ctx.strokeStyle = "#8ce0ff";
        ctx.lineWidth = lw * 0.68;
        ctx.stroke();
        // Warm amber inner capillary core (botanical inheritance vein)
        ctx.strokeStyle = "#ffba42";
        ctx.lineWidth = lw * 0.28;
        ctx.stroke();
        // Specular highlight thread
        ctx.strokeStyle = "rgba(255,250,235,0.78)";
        ctx.lineWidth = Math.max(1.8, lw * 0.09);
        ctx.stroke();
      };
      ctx.save();
      // Left sweeping root branch
      drawGlassLimb([[trunkX, barY + h * 0.04], [x + w * 0.34, y + h * 0.56], [x + w * 0.14 + sway, y + h * 0.78]], 0.90);
      // Right diagonal graft shoot (staying cleanly inside 木 footprint)
      drawGlassLimb([[trunkX, barY + h * 0.10], [x + w * 0.86 - sway, y + h * 0.54]], 0.82);
      // Central vertical glass trunk
      drawGlassLimb([[trunkX, y + h * 0.03], [trunkX, y + h * 0.96]], 1.05);
      // Horizontal glass crossbar
      drawGlassLimb([[x + w * 0.10, barY], [x + w * 0.90, barY]], 0.98);
      // Graft union brass/amber collar ring at the cross junction
      ctx.fillStyle = "#ffba42";
      ctx.strokeStyle = "#e8f8ff";
      ctx.lineWidth = Math.max(2, strokeW * 0.08);
      ctx.beginPath();
      ctx.arc(trunkX, barY, strokeW * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    },
    "proc-mercury-arc"(ctx, spec, phase) {
      // Bold full-weight liquid-metal sweeping meniscus matching 700 bold stroke thickness
      const { x, y, w, h } = spec;
      const sway = Math.sin(phase * Math.PI * 2) * h * 0.04;
      const lw = Math.max(16, Math.min(w, h) * 0.26);
      const p0 = [x + w * 0.14, y + h * 0.76];
      const cp = [x + w * 0.56, y + h * 0.84 + sway];
      const p1 = [x + w * 0.88, y + h * 0.26 - sway];
      ctx.save();
      ctx.lineCap = "round";
      const g = ctx.createLinearGradient(p0[0], p0[1], p1[0], p1[1]);
      g.addColorStop(0, "#7f96b2");
      g.addColorStop(0.28, "#cddcee");
      g.addColorStop(0.55, "#ffffff");
      g.addColorStop(0.80, "#a6c0dc");
      g.addColorStop(1, "#dbe9f8");
      ctx.strokeStyle = "#485b74";
      ctx.lineWidth = lw * 1.14;
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.quadraticCurveTo(cp[0], cp[1], p1[0], p1[1]);
      ctx.stroke();
      ctx.strokeStyle = g;
      ctx.lineWidth = lw;
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.88)";
      ctx.lineWidth = lw * 0.28;
      ctx.beginPath();
      ctx.moveTo(p0[0] + lw * 0.06, p0[1] - lw * 0.18);
      ctx.quadraticCurveTo(cp[0], cp[1] - lw * 0.20, p1[0] - lw * 0.06, p1[1] - lw * 0.14);
      ctx.stroke();
      ctx.restore();
    },
  };

  window.IG_RUNTIME = {
    async createMaterial(id, rendererKey) {
      const spec = IMG_RENDERERS[rendererKey] || SPECIAL[rendererKey];
      const imgs = {};
      if (spec && spec.assets) {
        await Promise.all(
          Object.entries(spec.assets).map(async ([k, src]) => {
            imgs[k] = await loadImg(src);
          })
        );
      }
      const proc = PROC[rendererKey];
      return {
        id,
        width: 1280,
        height: 720,
        ready: true,
        draw(ctx, phase, opts = {}) {
          if (spec) return spec.draw(ctx, 0, 0, 1280, 720, phase, imgs, opts);
          if (proc) {
            if (!opts.transparent && rendererKey !== "proc-cyanotype-zig" && rendererKey !== "proc-pcb-bend") {
              studioBg(ctx, 0, 0, 1280, 720, "#12161f", "#06080c", false);
            }
            return proc.draw(ctx, 0, 0, 1280, 720, phase);
          }
        },
        substitute(ctx, subSpec, phase) {
          if (PROC_SUB[rendererKey]) return PROC_SUB[rendererKey](ctx, subSpec, phase);
          if (spec && spec.sub) return spec.sub(ctx, subSpec, phase, imgs);
          if (proc) return genericSub(proc, ctx, subSpec, phase);
        },
      };
    },
  };
})();
