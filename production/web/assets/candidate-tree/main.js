// candidate-tree — generative rule
//
// A radial phylogenetic tree of candidates. One root at the centre; four
// anchors, three children each, two children each: 40 candidates in all.
// Every candidate is a polygonal cell whose VERTEX COUNT is its inherited
// genome.
//
// The instrument that judges them is a rotating sweep ray that makes one
// full turn per turn and passes over every candidate exactly once per turn.
//
//   TURN 1  the ray sweeps the whole population. Each candidate is judged
//           the instant the ray reaches its angle: a survivor brightens to
//           amber and grows a score gauge, a rejected one collapses back
//           toward its parent and leaves an empty dashed vacancy. Each
//           survivor deposits light into its sector, so the wedge that
//           produced the winner floods warm while a failed wedge stays cold.
//   CROWN   the highest-scoring survivor is crowned, and the lineage that
//           carries it lights up from the root outward.
//   TURN 2  the ray sweeps again. It re-confirms every survivor as it
//           passes, and it reaches the five NEW nodes that sprouted from
//           the winner — those carry the winner's vertex count (the genome),
//           with at most one mutation each. They are judged in turn: the
//           rejected ones collapse, the best one is crowned as the next
//           generation's winner.
//
// Nothing is labelled. The population itself is "AI generation /
// comparison / revision / multiple candidates", and the crown-to-crown
// link is "which candidate won affects the next generation".
//
// Motion law: everything is a pure function of elapsed time t (ms) within a
// 1760 ms period, t = (performance.now() - t0) % PERIOD. CSS carries no
// animation at all.
//
// The loop is seamless because the scene is painted twice — once as the
// un-judged population and once as the judged population — and the two are
// crossfaded over the last moments of the period. The un-judged painting is
// exactly what t = 0 shows, so the period boundary is invisible.

(function () {
  const W = 1280;
  const H = 720;
  const CX = 640;
  const CY = 372;
  const EY = 0.84; // vertical compression, so the fan fits a 16:9 frame
  const PERIOD = 1760;
  const TURN = 880; // one sweep ray revolution
  const TAU = Math.PI * 2;
  const THRESH = 0.42; // candidates below this score are rejected
  const GAUGE_R = 356;

  const cv = document.getElementById("stage");
  const ctx = cv.getContext("2d");

  // The judged half of the scene is painted on an offscreen canvas so it
  // can be crossfaded against the un-judged half.
  const off = document.createElement("canvas");
  off.width = W;
  off.height = H;
  const octx = off.getContext("2d");

  // ---------------------------------------------------------------- prng
  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rand = mulberry32(0x5eed1a);

  function smoothstep(a, b, x) {
    if (b === a) return x < a ? 0 : 1;
    const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return u * u * (3 - 2 * u);
  }
  const lerp = (a, b, u) => a + (b - a) * u;
  const rel = (a) => ((a % TAU) + TAU) % TAU;

  // ------------------------------------------------------------- geometry
  // Angular sector discipline: anchor i owns a wedge and its descendants
  // stay inside it, so no two branches can cross.
  const nodes = [];
  function addNode(gen, parent, angle, radius) {
    const n = {
      id: nodes.length,
      gen: gen,
      parent: parent,
      angle: angle,
      radius: radius,
      sides: 3 + Math.floor(rand() * 5), // genome: vertex count 3..7
      aspect: 0.66 + rand() * 0.4,
      spin: rand() * TAU,
      spinDir: rand() < 0.5 ? -1 : 1,
      jitter: [],
      score: rand(),
      te: 0,
      te2: 0,
      kids: [],
      shadow: false,
    };
    for (let i = 0; i < n.sides; i++) n.jitter.push(0.8 + rand() * 0.4);
    nodes.push(n);
    if (parent >= 0) nodes[parent].kids.push(n.id);
    return n;
  }

  const root = addNode(0, -1, 0, 0);

  const ANCHORS = [-116, -38, 44, 122]; // four wedges
  const g1 = ANCHORS.map(function (a) {
    return addNode(1, root.id, (a + rand() * 10 - 5) * (Math.PI / 180), 128 + rand() * 12).id;
  });

  const g2 = [];
  g1.forEach(function (id) {
    const p = nodes[id];
    [-31, 0, 31].forEach(function (o) {
      g2.push(
        addNode(2, id, p.angle + (o + rand() * 9 - 4.5) * (Math.PI / 180), 226 + rand() * 12).id,
      );
    });
  });

  const g3 = [];
  g2.forEach(function (id) {
    const p = nodes[id];
    [-15.5, 15.5].forEach(function (o) {
      g3.push(
        addNode(3, id, p.angle + (o + rand() * 7 - 3.5) * (Math.PI / 180), 322 + rand() * 12).id,
      );
    });
  });

  const candidates = g2.concat(g3);

  // The sweep starts here and turns clockwise; a candidate's judgement time
  // is the moment the ray reaches its angle. The +0.06 lead keeps the very
  // first candidate off the opening frame.
  const SWEEP0 = -142 * (Math.PI / 180);
  function judgeTime(angle, turn) {
    const r = rel(angle - SWEEP0) / TAU;
    const lead = (r + 0.06) % 1;
    return turn * TURN + lead * TURN;
  }
  candidates.forEach(function (id) {
    nodes[id].te = judgeTime(nodes[id].angle, 0);
    nodes[id].te2 = judgeTime(nodes[id].angle, 1);
  });

  // The winner is chosen among the candidates the first turn reaches late,
  // so that the second turn — the turn that judges the new generation — has
  // room to happen after the sprouts have grown.
  let winnerId = null;
  let winnerScore = -1;
  candidates.forEach(function (id) {
    const r = rel(nodes[id].angle - SWEEP0) / TAU;
    if (r < 0.58 || r > 0.92) return;
    if (nodes[id].score > winnerScore) {
      winnerScore = nodes[id].score;
      winnerId = id;
    }
  });
  if (winnerId === null) {
    candidates.forEach(function (id) {
      if (nodes[id].score > winnerScore) {
        winnerScore = nodes[id].score;
        winnerId = id;
      }
    });
  }
  const winner = nodes[winnerId];

  // lineage of the winner: the ancestor chain, so the winning branch can be
  // lit from the root outward
  const lineage = new Set();
  {
    let cur = winnerId;
    while (cur >= 0) {
      lineage.add(cur);
      cur = nodes[cur].parent;
    }
  }

  // a rejected candidate takes its whole subtree down with it
  candidates.forEach(function (id) {
    if (nodes[id].score >= THRESH) return;
    nodes[id].kids.forEach(function (kid) {
      nodes[kid].shadow = true;
    });
  });

  // ------------------------------------------------- the new generation
  // Five nodes sprout from the winner, carrying its vertex count. One of
  // them is better than the rest: the next generation's winner.
  const sprouts = [];
  for (let i = 0; i < 5; i++) {
    const a = winner.angle + (i - 2) * 0.235 + (rand() * 0.1 - 0.05);
    const s = {
      angle: a,
      radius: 388,
      sides: i === 2 ? winner.sides + 1 : i === 3 ? winner.sides - 1 : winner.sides,
      aspect: winner.aspect * (0.93 + rand() * 0.18),
      spin: rand() * TAU,
      jitter: [],
      score: Math.min(1, Math.max(0, winner.score + (rand() * 0.3 - 0.16))),
      te: judgeTime(a, 1),
    };
    s.score = i === 2 ? Math.min(1, s.score + 0.12) : s.score;
    for (let k = 0; k < s.sides; k++) s.jitter.push(0.8 + rand() * 0.4);
    sprouts.push(s);
  }
  let sproutBest = 0;
  sprouts.forEach(function (s, i) {
    if (s.score > sprouts[sproutBest].score) sproutBest = i;
  });

  // Each anchor owns a wedge of the field. The wedge is the branch's
  // territory: a bar on the outer ring fills in proportion to how many of
  // its candidates survived. Membership is by nearest anchor, never by
  // boundary arithmetic, which would drop or double-count candidates.
  const sectors = ANCHORS.map(function (a, i) {
    return { anchor: g1[i], members: [], a0: 0, a1: 0 };
  });
  candidates.forEach(function (id) {
    const ang = nodes[id].angle;
    let best = 0;
    let bestD = 1e9;
    ANCHORS.forEach(function (a, i) {
      const d = rel(ang - (a * Math.PI) / 180);
      const dd = Math.min(d, TAU - d);
      if (dd < bestD) {
        bestD = dd;
        best = i;
      }
    });
    sectors[best].members.push(id);
  });
  // The drawn wedge spans the anchor's own descendants, so the four wedges
  // leave visible gaps between them instead of tiling the disc. The angular
  // difference must be SIGNED, or a member just clockwise of the anchor
  // would land nearly a full turn away and the wedges would overlap.
  sectors.forEach(function (s) {
    const base = nodes[s.anchor].angle;
    let lo = 0;
    let hi = 0;
    s.members.forEach(function (id, k) {
      let d = nodes[id].angle - base;
      while (d > Math.PI) d -= TAU;
      while (d < -Math.PI) d += TAU;
      if (k === 0) {
        lo = hi = d;
      } else {
        lo = Math.min(lo, d);
        hi = Math.max(hi, d);
      }
    });
    s.a0 = base + lo - 0.09;
    s.a1 = base + hi + 0.09;
  });

  // -------------------------------------------------------------- drawing
  // The whole field yaws slowly and returns: a slow sinusoidal rotation that
  // is exactly periodic over PERIOD, so the loop closes cleanly.
  const YAW = 0.3;
  let rot = 0;

  const px = (n) => CX + Math.cos(n.angle + rot) * n.radius;
  const py = (n) => CY + Math.sin(n.angle + rot) * n.radius * EY;

  function polyPath(c, cx, cy, rad, sides, spin, jitter, squash) {
    c.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = spin + (i / sides) * TAU;
      const r = rad * jitter[i % jitter.length];
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r * squash;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.closePath();
  }

  function rayAngle(t) {
    const k = Math.floor(t / TURN);
    const tt = t - k * TURN;
    return SWEEP0 + (tt / TURN) * TAU;
  }

  // ------------------------------------------------------------ the paint
  // One function paints the whole scene. `judged` selects the un-judged
  // population (what the loop returns to) or the judged population.
  function paint(c, t, judged) {
    // --- ground: a soft pool of light so the dark is not flat
    const bg = c.createRadialGradient(CX, CY - 20, 30, CX, CY, 620);
    bg.addColorStop(0, "rgba(28,42,74,0.98)");
    bg.addColorStop(0.42, "rgba(13,20,38,0.98)");
    bg.addColorStop(1, "rgba(4,6,12,1)");
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);

    // --- generation rings
    c.lineWidth = 1;
    [128, 226, 322].forEach(function (r, i) {
      c.strokeStyle = "rgba(120,152,205," + (0.055 + i * 0.018) + ")";
      c.beginPath();
      c.ellipse(CX, CY, r, r * EY, 0, 0, TAU);
      c.stroke();
    });

    // --- sector spokes: the boundaries of each branch's wedge
    c.strokeStyle = "rgba(110,142,196,0.09)";
    sectors.forEach(function (s) {
      [s.a0, s.a1].forEach(function (a) {
        const aa = a + rot;
        c.beginPath();
        c.moveTo(CX, CY);
        c.lineTo(CX + Math.cos(aa) * GAUGE_R, CY + Math.sin(aa) * GAUGE_R * EY);
        c.stroke();
      });
    });

    // --- the sweep ray: a bright leading edge with a fading wake behind it
    const sweepA = rayAngle(t);
    c.save();
    c.translate(CX, CY);
    c.scale(1, EY);
    const wg = c.createRadialGradient(0, 0, 24, 0, 0, 392);
    wg.addColorStop(0, "rgba(150,200,255,0.34)");
    wg.addColorStop(0.55, "rgba(150,200,255,0.12)");
    wg.addColorStop(1, "rgba(150,200,255,0)");
    c.fillStyle = wg;
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, 392, sweepA - 0.62, sweepA);
    c.closePath();
    c.fill();
    // the wake's trailing edge
    c.strokeStyle = "rgba(150,200,255,0.16)";
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(Math.cos(sweepA - 0.62) * 392, Math.sin(sweepA - 0.62) * 392);
    c.stroke();
    // the leading edge
    c.strokeStyle = "rgba(206,234,255,0.7)";
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(Math.cos(sweepA) * 392, Math.sin(sweepA) * 392);
    c.stroke();
    c.restore();

    // --- root
    const rootPulse = 0.5 + 0.5 * Math.sin((t / PERIOD) * TAU);
    c.save();
    c.shadowColor = "rgba(160,205,255,0.9)";
    c.shadowBlur = 20 + 12 * rootPulse;
    c.fillStyle = "rgba(210,232,255,0.97)";
    c.beginPath();
    c.arc(CX, CY, 7.5 + 1.6 * rootPulse, 0, TAU);
    c.fill();
    c.restore();

    // --- anchors
    g1.forEach(function (id) {
      const n = nodes[id];
      const x = px(n);
      const y = py(n);
      const lit =
        judged && lineage.has(id)
          ? smoothstep(880, 1040, t) * (1 - smoothstep(1560, 1680, t))
          : 0;
      c.save();
      if (lit > 0.02) {
        c.shadowColor = "rgba(255,206,132,0.85)";
        c.shadowBlur = 16 * lit;
      }
      c.fillStyle = lit > 0.02 ? "rgba(255,214,140,0.95)" : "rgba(138,172,226,0.8)";
      c.beginPath();
      c.moveTo(x, y - 4.8);
      c.lineTo(x + 4.8, y);
      c.lineTo(x, y + 4.8);
      c.lineTo(x - 4.8, y);
      c.closePath();
      c.fill();
      c.restore();
    });

    // --- sector result bars on the outer ring
    if (judged) {
      sectors.forEach(function (s) {
        const lo = s.a0 + rot;
        const hi = s.a1 + rot;
        let judgedCount = 0;
        let alive = 0;
        s.members.forEach(function (id) {
          const n = nodes[id];
          if (t < n.te) return;
          judgedCount++;
          if (n.score >= THRESH) alive++;
        });
        if (judgedCount === 0) return;
        const ratio = alive / s.members.length;
        const warm = s.members.indexOf(winnerId) >= 0;
        const amt = Math.min(1, judgedCount / Math.max(1, s.members.length * 0.7));

        c.save();
        c.translate(CX, CY);
        c.scale(1, EY);
        c.strokeStyle = "rgba(104,128,176," + (0.22 * amt) + ")";
        c.lineWidth = 5;
        c.lineCap = "butt";
        c.beginPath();
        c.arc(0, 0, GAUGE_R, lo, hi);
        c.stroke();
        c.strokeStyle = warm
          ? "rgba(255,200,116," + (0.92 * amt) + ")"
          : "rgba(96,146,222," + (0.6 * amt) + ")";
        c.lineWidth = 5;
        c.beginPath();
        c.arc(0, 0, GAUGE_R, lo, lo + (hi - lo) * ratio);
        c.stroke();
        c.restore();
      });
    }

    // --- edges
    nodes.forEach(function (n) {
      if (n.parent < 0) return;
      const p = nodes[n.parent];
      const ax = px(p);
      const ay = py(p);
      let bx = px(n);
      let by = py(n);
      let alpha = 0.26;
      let width = 1.9 - p.depth * 0.35;
      let col = [104, 128, 176];
      let lit = 0;

      if (judged && n.gen >= 2) {
        const ev = t >= n.te;
        const pass = n.score >= THRESH;
        if (!ev) {
          alpha = 0.24;
          width = 1.7;
          col = [104, 128, 176];
        } else if (!pass) {
          // the branch retracts toward its parent, leaving a broken stub
          const cc = smoothstep(n.te + 120, n.te + 340, t);
          const k = 1 - 0.84 * cc;
          bx = ax + (bx - ax) * k;
          by = ay + (by - ay) * k;
          alpha = lerp(0.3, 0.12, cc);
          width = lerp(2.0, 1.2, cc);
          col = [116, 124, 146];
        } else if (n.shadow) {
          alpha = 0.16;
          width = 1.3;
          col = [96, 108, 138];
        } else {
          const amt = smoothstep(n.te, n.te + 180, t);
          alpha = 0.34 + 0.36 * amt;
          width = 2.2 - p.depth * 0.4 + 1.2 * amt;
          col = [180, 204, 248];
        }
      } else if (n.gen < 2) {
        alpha = 0.38;
        width = 2.6 - p.depth * 0.45;
        col = [130, 160, 216];
      }

      // the winning lineage glows from the root outward
      if (judged && lineage.has(n.id) && n.gen >= 1) {
        const g = smoothstep(880, 1040, t) * (1 - smoothstep(1560, 1680, t));
        lit = g;
        if (g > 0) {
          alpha = lerp(alpha, 0.96, g);
          width = lerp(width, 3.6, g);
          col = [lerp(col[0], 255, g), lerp(col[1], 214, g), lerp(col[2], 150, g)];
        }
      }

      const dx = bx - ax;
      const dy = by - ay;
      const mx = (ax + bx) / 2 - dy * 0.1;
      const my = (ay + by) / 2 + dx * 0.1;

      c.save();
      if (lit > 0.02) {
        c.shadowColor = "rgba(255,206,132,0.85)";
        c.shadowBlur = 18 * lit;
      }
      c.strokeStyle = "rgba(" + col[0] + "," + col[1] + "," + col[2] + "," + alpha + ")";
      c.lineWidth = width;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(ax, ay);
      c.quadraticCurveTo(mx, my, bx, by);
      c.stroke();
      c.restore();
    });

    // --- candidates
    nodes.forEach(function (n) {
      if (n.gen < 2) return;
      const x = px(n);
      const y = py(n);
      const spin = n.spin + t * 0.0005 * n.spinDir;
      const evaluated = judged && t >= n.te;
      const pass = n.score >= THRESH;

      let rad = 6.4 + n.sides * 1.5;
      let alpha = 0.85;
      let stroke = [156, 190, 240];
      let fill = "rgba(122,162,228,0.15)";
      const squash = n.aspect;

      if (!evaluated) {
        alpha = 0.5 + 0.14 * Math.sin(t * 0.003 + n.id * 1.7);
        rad = rad * 0.94;
        stroke = [140, 168, 220];
        fill = "rgba(118,150,212,0.12)";
      } else if (!pass) {
        const cc = smoothstep(n.te + 120, n.te + 340, t);
        rad = rad * (1 - 0.58 * cc);
        alpha = lerp(0.85, 0.18, cc);
        stroke = [124, 132, 152];
        fill = "rgba(110,118,142,0.05)";
        // the eliminated candidate leaves an empty outline behind
        if (cc > 0.02) {
          c.save();
          c.setLineDash([2, 3]);
          c.strokeStyle = "rgba(126,136,160," + (0.32 * cc) + ")";
          c.lineWidth = 1;
          polyPath(c, x, y, 6.4 + n.sides * 1.5, n.sides, spin, n.jitter, squash);
          c.stroke();
          c.restore();
        }
      } else {
        const amt = smoothstep(n.te, n.te + 180, t);
        alpha = 0.62 + 0.38 * amt;
        rad = rad * (1 + 0.16 * amt);
        stroke = [238, 204, 138];
        fill = "rgba(255,196,108," + (0.13 + 0.22 * amt) + ")";
      }

      if (n.shadow && evaluated && n.score >= THRESH) {
        stroke = [138, 148, 176];
        fill = "rgba(120,128,155,0.06)";
        alpha = 0.42;
      }

      // the winner is crowned: a bright second outline, a steady halo and
      // an expanding one
      if (judged && n.id === winnerId) {
        const crown = smoothstep(880, 980, t) * (1 - smoothstep(1560, 1680, t));
        if (crown > 0.01) {
          const wr = rad * (1 + 0.24 * crown);
          const pulse = 0.5 + 0.5 * Math.sin(t * 0.006);
          c.save();
          c.shadowColor = "rgba(255,214,140,0.95)";
          c.shadowBlur = 36 * crown;
          c.strokeStyle = "rgba(255,244,214," + (0.98 * crown) + ")";
          c.lineWidth = 3;
          polyPath(c, x, y, wr + 7, n.sides, spin, n.jitter, squash);
          c.stroke();
          c.restore();
          c.strokeStyle = "rgba(255,214,140," + (0.7 * crown) + ")";
          c.lineWidth = 1.6;
          c.beginPath();
          c.arc(x, y, wr + 13 + 2.5 * pulse, 0, TAU);
          c.stroke();
          const rr = wr + 10 + 34 * crown;
          c.strokeStyle = "rgba(255,214,140," + (0.5 * crown * (1 - crown * 0.3)) + ")";
          c.lineWidth = 1.5;
          c.beginPath();
          c.arc(x, y, rr, 0, TAU);
          c.stroke();
          stroke = [255, 246, 226];
          fill = "rgba(255,222,158," + (0.34 + 0.4 * crown) + ")";
          alpha = 1;
          rad = wr;
        }
      }

      c.save();
      c.shadowColor = evaluated && pass ? "rgba(255,196,110,0.9)" : "rgba(120,170,240,0.6)";
      c.shadowBlur = evaluated && pass ? 20 : 11;
      c.globalAlpha = Math.max(0, Math.min(1, alpha));
      polyPath(c, x, y, rad, n.sides, spin, n.jitter, squash);
      c.fillStyle = fill;
      c.fill();
      c.strokeStyle =
        "rgba(" + stroke[0] + "," + stroke[1] + "," + stroke[2] + "," + Math.min(1, alpha + 0.2) + ")";
      c.lineWidth = 1.7;
      c.stroke();
      c.restore();

      // score gauge: an arc outside a judged survivor. In the second turn
      // the ray re-confirms it, and the arc flashes as it is passed.
      if (evaluated && pass && !n.shadow) {
        const g = smoothstep(n.te + 50, n.te + 250, t);
        const flash = t >= n.te2 ? Math.max(0, 1 - (t - n.te2) / 260) : 0;
        if (g > 0.01) {
          c.strokeStyle = "rgba(255,205,120," + (0.62 * g + 0.38 * flash) + ")";
          c.lineWidth = 1.4 + 1.6 * flash;
          c.beginPath();
          c.arc(x, y, rad + 6, -Math.PI / 2, -Math.PI / 2 + TAU * n.score * g);
          c.stroke();
        }
      }
    });

    // --- the new generation sprouting from the winner
    if (judged) {
      const grow = smoothstep(1060, 1340, t);
      const retract = 1 - smoothstep(1600, 1730, t);
      const sproutAmt = grow * retract;
      if (sproutAmt > 0.01) {
        const wx = px(winner);
        const wy = py(winner);
        sprouts.forEach(function (s, i) {
          const sx = CX + Math.cos(s.angle + rot) * s.radius;
          const sy = CY + Math.sin(s.angle + rot) * s.radius * EY;
          const e = sproutAmt * smoothstep(1040 + i * 60, 1040 + i * 60 + 380, t);
          const ex = wx + (sx - wx) * e;
          const ey = wy + (sy - wy) * e;

          c.strokeStyle = "rgba(255,206,132," + (0.52 * e) + ")";
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(wx, wy);
          c.quadraticCurveTo(
            (wx + ex) / 2 - (ey - wy) * 0.1,
            (wy + ey) / 2 + (ex - wx) * 0.1,
            ex,
            ey,
          );
          c.stroke();

          const isJudged = t >= s.te;
          const pass = s.score >= THRESH;
          const cc = isJudged && !pass ? smoothstep(s.te + 120, s.te + 320, t) : 0;
          const rad = (9 + s.sides * 2.0) * e * (1 - 0.55 * cc);

          c.save();
          c.shadowColor = "rgba(255,206,132,0.95)";
          c.shadowBlur = 22 * e;
          polyPath(c, ex, ey, rad, s.sides, s.spin + t * 0.0011, s.jitter, s.aspect);
          c.fillStyle = "rgba(255,206,132," + (0.24 * e) + ")";
          c.fill();
          c.strokeStyle = "rgba(255,236,196," + (0.95 * e) + ")";
          c.lineWidth = 1.7;
          c.stroke();
          c.restore();

          // the best of the new generation is crowned at the end of turn two
          if (i === sproutBest) {
            const crown = smoothstep(1620, 1700, t);
            if (crown > 0.01) {
              c.save();
              c.shadowColor = "rgba(255,224,160,0.95)";
              c.shadowBlur = 28 * crown;
              c.strokeStyle = "rgba(255,246,220," + (0.98 * crown) + ")";
              c.lineWidth = 2.6;
              polyPath(c, ex, ey, rad + 7, s.sides, s.spin + t * 0.0011, s.jitter, s.aspect);
              c.stroke();
              c.restore();
              const rr = rad + 14 + 18 * crown;
              c.strokeStyle = "rgba(255,224,160," + (0.6 * crown) + ")";
              c.lineWidth = 1.4;
              c.beginPath();
              c.arc(ex, ey, rr, 0, TAU);
              c.stroke();
            }
          }
        });
      }
    }
  }

  function render(t) {
    rot = YAW * Math.sin((t / PERIOD) * TAU);

    ctx.clearRect(0, 0, W, H);
    // the un-judged population: what the loop returns to
    paint(ctx, t, false);
    // the judged population, crossfaded in over the tail of the period
    octx.clearRect(0, 0, W, H);
    paint(octx, t, true);
    const fade = 1 - smoothstep(1580, 1755, t);
    ctx.globalAlpha = fade;
    ctx.drawImage(off, 0, 0);
    ctx.globalAlpha = 1;
  }

  const t0 = performance.now();
  function frame() {
    render((performance.now() - t0) % PERIOD);
    requestAnimationFrame(frame);
  }
  render(0);
  requestAnimationFrame(frame);
})();
