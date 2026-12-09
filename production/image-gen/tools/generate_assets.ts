#!/usr/bin/env bun
// Generates production/web/<id>/ files, record.yaml files,
// assets/proposals/<glyph>/<slug>.yaml, and 4-panel correspondence HTML pages.

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { MATERIALS, PROPOSALS, WORLDS, type MaterialSpec, type ProposalSpec, type WorldSpec } from "./catalog";
import { charStrokes, measureUnit } from "./measure_unit";

const ROOT = resolve(import.meta.dir, "../../..");
const TODAY = "2026-12-09";
const PRODUCER = "agent:image-gen-01";
const uscore = (s: string) => s.replaceAll("-", "_");

function yamlStr(s: string): string {
  return JSON.stringify(s);
}

function writeMaterialFiles(m: MaterialSpec) {
  const dir = join(ROOT, "production", "web", m.id);
  mkdirSync(dir, { recursive: true });

  // main.js
  const mainJs = `// ${m.id} — ${m.name}
(function () {
  "use strict";
  window.MATERIAL = {
    id: ${JSON.stringify(m.id)},
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial(${JSON.stringify(m.id)}, ${JSON.stringify(m.rendererKey)});
      Object.assign(window.MATERIAL, inst);
      window.MATERIAL.ready = true;
      return window.MATERIAL;
    },
    draw() {},
    substitute() {},
  };
  window.__materialReady = window.MATERIAL.init();
})();
`;
  writeFileSync(join(dir, "main.js"), mainJs, "utf8");

  // index.html
  const html = `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<title>${m.id}</title>
<style>
  html, body { margin: 0; padding: 0; overflow: hidden; background: transparent; }
  canvas { display: block; width: 100vw; height: 100vh; object-fit: contain; }
</style>
</head>
<body>
<canvas id="stage" width="1280" height="720"></canvas>
<script src="../../image-gen/tools/renderers.js"></script>
<script src="./main.js"></script>
<script>
(function () {
  const PERIOD = 2000;
  const canvas = document.getElementById("stage");
  const ctx = canvas.getContext("2d");
  const params = new URLSearchParams(location.search);
  const forced = params.get("phase");
  const transparent = params.get("transparent") === "1";

  function render(phase) {
    ctx.clearRect(0, 0, 1280, 720);
    window.MATERIAL.draw(ctx, phase, { transparent });
  }
  window.renderPhase = render;

  window.__materialReady.then(() => {
    window.__ready = true;
    if (forced !== null) {
      render(Number(forced));
    } else {
      const tick = () => {
        const now = performance.now();
        render((((now % PERIOD) + PERIOD) % PERIOD) / PERIOD);
        requestAnimationFrame(tick);
      };
      render(0);
      requestAnimationFrame(tick);
    }
  });
})();
</script>
</body>
</html>
`;
  writeFileSync(join(dir, "index.html"), html, "utf8");

  // provenance.json (do not overwrite image-generator provenance created by ingest_generated.py)
  const provPath = join(dir, "provenance.json");
  if (!existsSync(provPath)) {
    const prov = {
      asset_id: m.id,
      origin: m.origin,
      model_reported: m.origin === "procedural-web-canvas"
        ? "not applicable (procedural Web Canvas2D after image-generator 5h quota limit)"
        : "hybrid-from-image-generator-cutout (see parent generated asset provenance)",
      transparency: {
        raw_alpha: m.alphaMode !== "opaque",
        alpha_type: m.alphaMode,
        transparent_export_flag: "?transparent=1 supported",
      },
      editability_and_reusability: m.aeNotes,
    };
    writeFileSync(provPath, JSON.stringify(prov, null, 2), "utf8");
  }

  // record.yaml
  const sourcesList = [
    `  - {env: web, path: production/web/${m.id}/index.html}`,
    `  - {env: web, path: production/web/${m.id}/main.js}`,
    `  - {env: web, path: production/web/${m.id}/provenance.json}`,
  ];
  if (m.hasGeneratedCutout) {
    sourcesList.push(`  - {env: web, path: production/web/${m.id}/generated.jpg}`);
    sourcesList.push(`  - {env: web, path: production/web/${m.id}/cutout.png}`);
  }
  if (m.id === "riso-washi-backdrop") {
    sourcesList.push(`  - {env: web, path: production/web/${m.id}/plate_base.png}`);
  }
  if (m.id === "solenoid-relay-bank") {
    for (let i = 1; i <= 4; i++) sourcesList.push(`  - {env: web, path: production/web/${m.id}/unit_${i}.png}`);
  }
  if (m.id === "pole-zero-scales") {
    sourcesList.push(`  - {env: web, path: production/web/${m.id}/beam_upper.png}`);
    sourcesList.push(`  - {env: web, path: production/web/${m.id}/beam_lower.png}`);
  }

  const record = `id: ${m.id}
kind: material
name: ${yamlStr(m.name)}
created: ${TODAY}
updated: ${TODAY}
status: prototyped
produced_by: ${PRODUCER}
intent: ${yamlStr(m.intent)}
subjects:
  - subject: ${m.subjectId}
    terms: [${m.subjectTerms.map(yamlStr).join(", ")}]
    provenance: user-brief
role: [${m.role.map(yamlStr).join(", ")}]
media: [${m.media.map(yamlStr).join(", ")}]
form_properties: [${m.formProperties.map(yamlStr).join(", ")}]
motion_properties: [${m.motionProperties.map(yamlStr).join(", ")}]
form: ${yamlStr(m.form)}
motion: ${yamlStr(m.motion)}
local_composition: ${yamlStr(m.localComposition)}
standalone_criteria:
${m.standaloneCriteria.map((c) => `  - ${yamlStr(c)}`).join("\n")}
parameters:
  - {name: phase, type: float, default: 0.0, range: "0..1"}
output_conditions:
  fps: 24
  resolution: 1280x720
  alpha: ${m.alphaMode}
  colorspace: sRGB
sources:
${sourcesList.join("\n")}
preview:
  still: assets/previews/materials/${m.id}/still.png
  video: assets/previews/materials/${m.id}/motion.mp4
deliverables:
  - kind: preview-pair
    path: assets/previews/materials/${m.id}
    obtain:
      kind: regenerate
      location: "bun run production/image-gen/tools/capture_all.ts --only ${m.id}"
      verified: false
      evidence: null
  - kind: editable-source
    path: production/web/${m.id}/index.html
    obtain:
      kind: regenerate
      location: "bun run production/image-gen/tools/capture_all.ts --only ${m.id}"
      verified: false
      evidence: null
regenerate:
  command: "bun run production/image-gen/tools/capture_all.ts --only ${m.id}"
  verified: false
ae_execution: not-applicable
ae_evidence: []
usage:
  unit: individual
  alpha: ${m.alphaMode}
  matte: null
  editable_source: ${m.hasGeneratedCutout ? `production/web/${m.id}/cutout.png` : `production/web/${m.id}/index.html`}
  ae_notes: ${yamlStr(m.aeNotes)}
constraints:
  - "origin=${m.origin}; 詳細は production/web/${m.id}/provenance.json を参照"
  - "ラベル・文字テキストを素材内に描かない"
`;
  writeFileSync(join(dir, "record.yaml"), record, "utf8");
}

function writeWorldFiles(w: WorldSpec) {
  const dir = join(ROOT, "production", "web", w.id);
  mkdirSync(dir, { recursive: true });

  const mainJs = `// ${w.id} — ${w.name}
(function () {
  "use strict";
  window.WORLD = {
    id: ${JSON.stringify(w.id)},
    width: 1280,
    height: 720,
    ready: false,
    async init() {
      const inst = await window.IG_RUNTIME.createMaterial(${JSON.stringify(w.id)}, ${JSON.stringify(w.rendererKey)});
      Object.assign(window.WORLD, inst);
      window.WORLD.ready = true;
      return window.WORLD;
    },
    draw() {},
  };
  window.__worldReady = window.WORLD.init();
})();
`;
  writeFileSync(join(dir, "main.js"), mainJs, "utf8");

  const html = `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<title>${w.id}</title>
<style>
  html, body { margin: 0; padding: 0; overflow: hidden; background: #000; }
  canvas { display: block; width: 100vw; height: 100vh; object-fit: contain; }
</style>
</head>
<body>
<canvas id="stage" width="1280" height="720"></canvas>
<script src="../../image-gen/tools/renderers.js"></script>
<script src="./main.js"></script>
<script>
(function () {
  const PERIOD = 3000;
  const canvas = document.getElementById("stage");
  const ctx = canvas.getContext("2d");
  const forced = new URLSearchParams(location.search).get("phase");
  function render(phase) {
    ctx.clearRect(0, 0, 1280, 720);
    window.WORLD.draw(ctx, phase, { transparent: false });
  }
  window.renderPhase = render;
  window.__worldReady.then(() => {
    window.__ready = true;
    if (forced !== null) render(Number(forced));
    else {
      const tick = () => {
        const now = performance.now();
        render((((now % PERIOD) + PERIOD) % PERIOD) / PERIOD);
        requestAnimationFrame(tick);
      };
      render(0);
      requestAnimationFrame(tick);
    }
  });
})();
</script>
</body>
</html>
`;
  writeFileSync(join(dir, "index.html"), html, "utf8");

  const prov = {
    asset_id: w.id,
    origin: "hybrid-image-gen-world-layer",
    constituent_materials: w.materials,
    model_reported: "uses pre-generated image-generator cutouts/plates (model unexposed in success schema) + Web Canvas composition",
    transparency: { output: "opaque 1280x720 world scene; constituent layers remain separable" },
    editability_and_reusability: "Each constituent material is loaded independently in main.js/renderers.js and can be repositioned or swapped for AE/Web compositing.",
  };
  writeFileSync(join(dir, "provenance.json"), JSON.stringify(prov, null, 2), "utf8");

  const record = `id: ${w.id}
kind: world-layer
name: ${yamlStr(w.name)}
status: prototyped
produced_by: ${PRODUCER}
created: ${TODAY}
updated: ${TODAY}
intent: ${yamlStr(w.intent)}
media: [${w.media.map(yamlStr).join(", ")}]
space: ${yamlStr(w.space)}
materials: [${w.materials.join(", ")}]
standalone_criteria:
${w.standaloneCriteria.map((c) => `  - ${yamlStr(c)}`).join("\n")}
output_conditions:
  fps: 24
  resolution: 1280x720
  alpha: opaque
  colorspace: sRGB
sources:
  - {env: web, path: production/web/${w.id}/index.html}
  - {env: web, path: production/web/${w.id}/main.js}
  - {env: web, path: production/web/${w.id}/provenance.json}
preview:
  still: assets/previews/worlds/${w.id}/still.png
  video: assets/previews/worlds/${w.id}/motion.mp4
deliverables:
  - kind: preview-pair
    path: assets/previews/worlds/${w.id}
    obtain:
      kind: regenerate
      location: "bun run production/image-gen/tools/capture_all.ts --only ${w.id}"
      verified: false
      evidence: null
regenerate:
  command: "bun run production/image-gen/tools/capture_all.ts --only ${w.id}"
  verified: false
ae_execution: not-applicable
ae_evidence: []
usage:
  unit: world
  alpha: opaque
  matte: null
  editable_source: production/web/${w.id}/index.html
  ae_notes: "構成素材(${w.materials.join(", ")})を独立レイヤーとしてAEへ再組立て可能。"
constraints:
  - "字形素材を配置しない単独成立の世界レイヤー"
`;
  writeFileSync(join(dir, "record.yaml"), record, "utf8");
}

function proposalHtml(p: ProposalSpec, m: MaterialSpec, unitGeom: any): string {
  const partData = {
    label: p.regionLabel,
    shape: p.abstractShape,
    asset: p.materialId,
    assetPage: `../../${p.materialId}/index.html`,
    unit: {
      name: p.regionLabel,
      mode: unitGeom.mode,
      footprint: unitGeom.footprint,
      ink: unitGeom.ink,
      cut: unitGeom.cut,
      others: unitGeom.others,
      weight: unitGeom.weight,
      strokeInk: unitGeom.strokeInk,
      strokes: unitGeom.strokes,
      groups: unitGeom.groups.map((g: any) => ({ cells: g.cells, footprint: g.footprint })),
    },
  };

  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<title>${p.id}</title>
<style>
  html, body { margin: 0; padding: 0; overflow: hidden; background: #f7f4ee; }
  canvas { display: block; width: 100vw; height: 100vh; object-fit: contain; }
  iframe.mat { position: absolute; left: 60px; top: 416px; width: 576px; height: 244px; border: 1px solid rgba(40,36,30,0.2); background: #0b0e14; }
</style>
</head>
<body>
<canvas id="stage" width="1280" height="720"></canvas>
<iframe id="matFrame" class="mat" src="${partData.assetPage}?phase=0.25"></iframe>
<script>
(function () {
  "use strict";
  const W = 1280, H = 720;
  const GLYPH = ${JSON.stringify(p.glyph)};
  const PART = ${JSON.stringify(partData)};
  const TITLE = ${JSON.stringify(p.title)};
  const ABSTRACTION = ${JSON.stringify(p.abstraction)};
  const FOOTER = ${JSON.stringify(`${p.id}  /  ${p.materialId} (${m.media.join(",")} / ${m.subjectLabel})`)};
  const ONLY = new URLSearchParams(location.search).get("only");

  const canvas = document.getElementById("stage");
  const ctx = canvas.getContext("2d");
  const matFrame = document.getElementById("matFrame");
  if (ONLY === "reconstruction") matFrame.style.display = "none";

  const FONT = "300 300px 'Yu Gothic', 'Hiragino Sans', 'Noto Sans JP', 'MS Gothic', sans-serif";
  const glyphCv = document.createElement("canvas");
  glyphCv.width = 520; glyphCv.height = 520;
  const gCtx = glyphCv.getContext("2d");
  gCtx.fillStyle = "#181512";
  gCtx.font = FONT;
  gCtx.textAlign = "center";
  gCtx.textBaseline = "middle";
  gCtx.fillText(GLYPH, 260, 260);

  // Measure actual glyph ink box at 520x520
  const imgData = gCtx.getImageData(0, 0, 520, 520).data;
  let minX = 520, minY = 520, maxX = 0, maxY = 0;
  for (let y = 0; y < 520; y++) {
    for (let x = 0; x < 520; x++) {
      if (imgData[(y * 520 + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const inkBox = { x: minX, y: minY, w: Math.max(1, maxX - minX + 1), h: Math.max(1, maxY - minY + 1) };

  const CELL = { x: 60, y: 126, w: 576, h: 244 };
  const GLYPH_CX = CELL.x + CELL.w * 0.25, GLYPH_CY = CELL.y + CELL.h * 0.5;
  const SHAPE_CX = CELL.x + CELL.w * 1.25, SHAPE_CY = CELL.y + CELL.h * 0.5;
  const MAT = { x: 60, y: 416, w: 576, h: 244 };
  const REC = { x: 670, y: 416, w: 550, h: 244 };
  const FIT = 212;
  const INK_SCALE = FIT / Math.max(inkBox.w, inkBox.h);
  const INK_CX = inkBox.x + inkBox.w * 0.5;
  const INK_CY = inkBox.y + inkBox.h * 0.5;

  const REC_FIT = ONLY === "reconstruction" ? 420 : 212;
  const REC_SCALE = REC_FIT / Math.max(inkBox.w, inkBox.h);
  const REC_CX = ONLY === "reconstruction" ? W * 0.5 : REC.x + REC.w * 0.5;
  const REC_CY = ONLY === "reconstruction" ? H * 0.5 : REC.y + REC.h * 0.5;
  const REC_GLYPH_X = REC_CX - INK_CX * REC_SCALE;
  const REC_GLYPH_Y = REC_CY - INK_CY * REC_SCALE;

  function glyphWithout(cut, others) {
    const c = document.createElement("canvas");
    c.width = 520; c.height = 520;
    const cx = c.getContext("2d");
    cx.drawImage(glyphCv, 0, 0);
    if (cut && cut.length) {
      cx.save();
      cx.globalCompositeOperation = "destination-out";
      cx.fillStyle = "#000";
      for (const r of cut) {
        cx.fillRect(inkBox.x + r.x0 * inkBox.w - 1, inkBox.y + r.y0 * inkBox.h - 1, (r.x1 - r.x0) * inkBox.w + 2, (r.y1 - r.y0) * inkBox.h + 2);
      }
      cx.restore();
      if (others && others.length) {
        const keep = document.createElement("canvas");
        keep.width = 520; keep.height = 520;
        const kx = keep.getContext("2d");
        kx.drawImage(glyphCv, 0, 0);
        const mask = document.createElement("canvas");
        mask.width = 520; mask.height = 520;
        const mx = mask.getContext("2d");
        mx.fillStyle = "#000";
        for (const r of others) {
          mx.fillRect(inkBox.x + r.x0 * inkBox.w, inkBox.y + r.y0 * inkBox.h, (r.x1 - r.x0) * inkBox.w, (r.y1 - r.y0) * inkBox.h);
        }
        kx.globalCompositeOperation = "destination-in";
        kx.drawImage(mask, 0, 0);
        cx.drawImage(keep, 0, 0);
      }
    }
    return c;
  }

  function inkRect(r) {
    return {
      x: REC_GLYPH_X + (inkBox.x + r.x0 * inkBox.w) * REC_SCALE,
      y: REC_GLYPH_Y + (inkBox.y + r.y0 * inkBox.h) * REC_SCALE,
      w: (r.x1 - r.x0) * inkBox.w * REC_SCALE,
      h: (r.y1 - r.y0) * inkBox.h * REC_SCALE,
    };
  }

  function buildSpec() {
    const u = PART.unit;
    const f = u.footprint;
    return {
      unit: u.name,
      mode: u.mode,
      unitWeight: (u.weight || 0) * REC_SCALE,
      unitInk: (u.ink || []).map(inkRect),
      strokeInk: (u.strokeInk || []).map((cells) => cells.map(inkRect)),
      groups: (u.groups || []).map((g) => ({
        x: REC_GLYPH_X + (inkBox.x + g.footprint.x0 * inkBox.w) * REC_SCALE,
        y: REC_GLYPH_Y + (inkBox.y + g.footprint.y0 * inkBox.h) * REC_SCALE,
        w: (g.footprint.x1 - g.footprint.x0) * inkBox.w * REC_SCALE,
        h: (g.footprint.y1 - g.footprint.y0) * inkBox.h * REC_SCALE,
      })),
      x: REC_GLYPH_X + (inkBox.x + f.x0 * inkBox.w) * REC_SCALE,
      y: REC_GLYPH_Y + (inkBox.y + f.y0 * inkBox.h) * REC_SCALE,
      w: (f.x1 - f.x0) * inkBox.w * REC_SCALE,
      h: (f.y1 - f.y0) * inkBox.h * REC_SCALE,
    };
  }

  function drawAbstractUnit(cx, cy) {
    // Draw the exact geometric footprints of the abstracted strokes/groups in Panel 2
    const u = PART.unit;
    const s = FIT / Math.max(inkBox.w, inkBox.h);
    const gx = cx - INK_CX * s;
    const gy = cy - INK_CY * s;
    ctx.save();
    ctx.strokeStyle = "rgba(42,38,32,0.75)";
    ctx.fillStyle = "rgba(184,75,47,0.16)";
    ctx.lineWidth = 1.6;
    const gs = u.groups && u.groups.length ? u.groups : [{ footprint: u.footprint }];
    for (const g of gs) {
      const f = g.footprint;
      const rx = gx + (inkBox.x + f.x0 * inkBox.w) * s;
      const ry = gy + (inkBox.y + f.y0 * inkBox.h) * s;
      const rw = Math.max(4, (f.x1 - f.x0) * inkBox.w * s);
      const rh = Math.max(4, (f.y1 - f.y0) * inkBox.h * s);
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);
    }
    ctx.restore();
  }

  function draw(phase) {
    if (ONLY === "reconstruction") {
      ctx.fillStyle = "#f7f4ee";
      ctx.fillRect(0, 0, W, H);
      const mat = matFrame.contentWindow && matFrame.contentWindow.MATERIAL;
      if (mat && mat.ready) {
        if (PART.unit.mode === "field") {
          ctx.drawImage(glyphCv, REC_GLYPH_X, REC_GLYPH_Y, 520 * REC_SCALE, 520 * REC_SCALE);
        } else {
          ctx.drawImage(glyphWithout(PART.unit.cut, PART.unit.others), REC_GLYPH_X, REC_GLYPH_Y, 520 * REC_SCALE, 520 * REC_SCALE);
        }
        mat.substitute(ctx, buildSpec(), phase);
      }
      return;
    }

    ctx.fillStyle = "#f7f4ee";
    ctx.fillRect(0, 0, W, H);

    // Panel 1: Original character outline + highlighted abstracted strokes
    ctx.save();
    ctx.translate(GLYPH_CX - INK_CX * INK_SCALE, GLYPH_CY - INK_CY * INK_SCALE);
    ctx.scale(INK_SCALE, INK_SCALE);
    ctx.lineWidth = 2.4 / INK_SCALE;
    ctx.strokeStyle = "rgba(38,34,29,0.34)";
    ctx.font = FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.strokeText(GLYPH, 260, 260);

    const mCv = document.createElement("canvas");
    mCv.width = 520; mCv.height = 520;
    const mCtx = mCv.getContext("2d");
    mCtx.drawImage(glyphCv, 0, 0);
    const rCv = document.createElement("canvas");
    rCv.width = 520; rCv.height = 520;
    const rCtx = rCv.getContext("2d");
    rCtx.fillStyle = "#000";
    for (const c of PART.unit.cut) {
      rCtx.fillRect(inkBox.x + c.x0 * inkBox.w, inkBox.y + c.y0 * inkBox.h, (c.x1 - c.x0) * inkBox.w, (c.y1 - c.y0) * inkBox.h);
    }
    mCtx.globalCompositeOperation = "source-in";
    mCtx.drawImage(rCv, 0, 0);
    mCtx.fillStyle = "rgba(184,75,47,0.92)";
    mCtx.fillRect(0, 0, 520, 520);
    ctx.drawImage(mCv, 0, 0);
    ctx.restore();

    // Panel 2: Abstracted shape unit
    drawAbstractUnit(SHAPE_CX, SHAPE_CY);

    // Panel 4: Reconstruction
    ctx.save();
    ctx.fillStyle = "#fbf9f5";
    ctx.fillRect(REC.x, REC.y, REC.w, REC.h);
    ctx.strokeStyle = "rgba(40,36,30,0.18)";
    ctx.strokeRect(REC.x, REC.y, REC.w, REC.h);
    ctx.beginPath();
    ctx.rect(REC.x + 1, REC.y + 1, REC.w - 2, REC.h - 2);
    ctx.clip();
    const mat = matFrame.contentWindow && matFrame.contentWindow.MATERIAL;
    if (mat && mat.ready) {
      if (PART.unit.mode === "field") {
        ctx.drawImage(glyphCv, REC_GLYPH_X, REC_GLYPH_Y, 520 * REC_SCALE, 520 * REC_SCALE);
      } else {
        ctx.drawImage(glyphWithout(PART.unit.cut, PART.unit.others), REC_GLYPH_X, REC_GLYPH_Y, 520 * REC_SCALE, 520 * REC_SCALE);
      }
      mat.substitute(ctx, buildSpec(), phase);
    }
    ctx.restore();

    // Headings & Typography
    ctx.fillStyle = "rgba(85,78,68,1)";
    ctx.font = "15px 'Yu Gothic', 'Hiragino Sans', 'Noto Sans JP', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("1 元字形（抽象部位を強調）", GLYPH_CX, CELL.y - 12);
    ctx.fillText("2 形の抽象化（置換単位）", SHAPE_CX, CELL.y - 12);
    ctx.fillText("3 素材単体", MAT.x + MAT.w / 2, MAT.y - 12);
    ctx.fillText("4 再構成（下絵なし・実素材を字形へ置換）", REC.x + REC.w / 2, REC.y - 12);

    ctx.fillStyle = "rgba(38,34,29,0.88)";
    ctx.font = "600 17px 'Yu Gothic', 'Hiragino Sans', 'Noto Sans JP', sans-serif";
    ctx.fillText(PART.label, MAT.x + MAT.w / 2, MAT.y + MAT.h + 24);

    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(38,34,29,0.95)";
    ctx.font = "600 24px 'Yu Gothic', 'Hiragino Sans', 'Noto Sans JP', sans-serif";
    ctx.fillText(TITLE, 60, 48);
    ctx.fillStyle = "rgba(85,78,68,1)";
    ctx.font = "15px 'Yu Gothic', 'Hiragino Sans', 'Noto Sans JP', sans-serif";
    ctx.fillText(ABSTRACTION.slice(0, 74) + (ABSTRACTION.length > 74 ? "…" : ""), 60, 76);

    ctx.fillStyle = "rgba(95,88,78,0.82)";
    ctx.font = "12px ui-monospace, Menlo, Consolas, monospace";
    ctx.fillText(FOOTER, 60, 702);
  }

  async function boot() {
    while (!(matFrame.contentWindow && matFrame.contentWindow.MATERIAL && matFrame.contentWindow.MATERIAL.ready)) {
      await new Promise((r) => setTimeout(r, 40));
    }
    window.__ready = true;
    draw(0.25);
    window.renderPhase = draw;
  }
  boot();
})();
</script>
</body>
</html>
`;
}

function writeProposalFiles(p: ProposalSpec, m: MaterialSpec) {
  const allIndices = charStrokes(p.glyph).map((_, i) => i);
  const strokeSet = new Set(p.strokes);
  const liveType = allIndices.filter((i) => !strokeSet.has(i));
  const geom = measureUnit(p.glyph, p.strokes, p.mode, p.groups);

  const slugFile = uscore(p.slug);
  const yamlDir = join(ROOT, "assets", "proposals", p.glyph);
  mkdirSync(yamlDir, { recursive: true });
  const yaml = `id: ${p.id}
kind: glyph-proposal
name: ${yamlStr(p.title)}
target_glyph: ${p.glyph}
glyph_scope: parts
coverage_complete: true
abstraction: ${yamlStr(p.abstraction)}
parts:
  - asset: ${p.materialId}
    region: ${yamlStr(p.regionLabel)}
    contribution: ${yamlStr(p.abstraction)}
    role: primary
approach_key: ${p.glyph}-${p.slug}
status: prototyped
produced_by: ${PRODUCER}
created: ${TODAY}
updated: ${TODAY}
preview:
  still: assets/previews/proposals/${p.glyph}/${slugFile}.png
standalone_criteria:
  - "字形を見なくても素材単体として造形・構造が成立する"
  - "対応図で抽象部位と実素材の対応が1枚で読める"
  - "再構成面で活字残存部と置換素材の境界が明瞭である"
notes: ${yamlStr(`${m.media.join("/")} / ${m.subjectLabel} / ${p.oneLinerEval}`)}
substitution:
  unit: ${yamlStr(p.regionLabel)}
  strokes: [${p.strokes.join(", ")}]${p.groups ? `\n  groups: [${p.groups.map((g) => `[${g.join(", ")}]`).join(", ")}]` : ""}
  mode: ${p.mode}
  material: ${p.materialId}
  live_type: [${liveType.join(", ")}]
  type_region: "置換対象以外の画は実際の活字として残し、置換部位には旧筆画を残さない。"
  evidence:
    - assets/previews/proposals/${p.glyph}/reconstructions/${slugFile}.png
`;
  writeFileSync(join(yamlDir, `${slugFile}.yaml`), yaml, "utf8");

  const htmlDir = join(ROOT, "production", "web", "proposals", p.glyph);
  mkdirSync(htmlDir, { recursive: true });
  writeFileSync(join(htmlDir, `${slugFile}.html`), proposalHtml(p, m, geom), "utf8");
}

const matById = Object.fromEntries(MATERIALS.map((m) => [m.id, m]));
for (const m of MATERIALS) writeMaterialFiles(m);
for (const w of WORLDS) writeWorldFiles(w);
for (const p of PROPOSALS) writeProposalFiles(p, matById[p.materialId]);

console.log(`Generated ${MATERIALS.length} materials, ${WORLDS.length} world layers, ${PROPOSALS.length} proposals.`);
