import { AfterEffects } from "@ido-bata/ae-a8n";
import { writeFileSync, appendFileSync, mkdirSync, copyFileSync, readdirSync } from "node:fs";

const LOG = "/Users/rebui/aenative-build.log";
const OUT = "/Users/rebui/aenative-frames";
writeFileSync(LOG, "start\n");
const step = (...a) => appendFileSync(LOG, a.join(" ") + "\n");

mkdirSync(OUT, { recursive: true });

const FRAMES = 24;
const FPS = 24;
const W = 960;
const H = 540;

try {
  const ae = await AfterEffects.launch({ timeoutMs: 240000 });
  step("launch:ok", JSON.stringify(ae.info()));

  const project = await ae.project();
  // The comp name must be unique per run: AE keeps the previous session's
  // project items, and creating a comp whose name already exists fails with
  // "an item named 'aefield' already exists".
  const comp = await project.createComp({
    name: `aefield-${Date.now().toString(36)}`,
    width: W,
    height: H,
    duration: FRAMES / FPS,
    frameRate: FPS,
  });
  step("comp:ok", JSON.stringify(await comp.info()));

  // Three AE-native text layers. Each is softened by an After Effects
  // Gaussian Blur whose amount is driven per frame, so the motion is
  // rendered by After Effects itself, not by us.
  const specs = [
    { text: "終", size: 320, color: [0.97, 0.97, 1.0], pos: [300, 250], name: "glyph-a", phase: 0.0 },
    { text: "試", size: 240, color: [0.95, 0.34, 0.29], pos: [640, 200], name: "glyph-b", phase: 2.09 },
    { text: "験", size: 240, color: [0.28, 0.54, 0.98], pos: [640, 420], name: "glyph-c", phase: 4.19 },
  ];

  const layers = [];
  for (const s of specs) {
    const { layer } = await comp.addTextLayer({
      text: s.text,
      fontSize: s.size,
      fillColor: s.color,
      position: s.pos,
      name: s.name,
    });
    const fx = await layer.effects.apply("ADBE Gaussian Blur 2");
    const params = await fx.parameters();
    // Display names are localised ("ブラー"); matchName is stable.
    const blur = params.find((p) => p.matchName === "ADBE Gaussian Blur 2-0001");
    step("layer:ok", s.name, "blurParam=" + JSON.stringify(blur && blur.matchName));
    layers.push({ name: s.name, fx, blurMatch: blur ? blur.matchName : null, phase: s.phase });
  }

  const t0 = Date.now();
  for (let f = 0; f < FRAMES; f += 1) {
    const t = f / FRAMES;
    for (const l of layers) {
      if (!l.blurMatch) continue;
      // Damped oscillation: each layer reaches full sharpness at a different
      // phase and settles back, so the field reads as a wave of focus.
      const d = Math.exp(-2.2 * t);
      const value = 2 + 34 * d * (0.5 + 0.5 * Math.cos(t * Math.PI * 2 + l.phase));
      await l.fx.parameter(l.blurMatch).set(Math.round(value));
    }
    const frame = await comp.renderFrame(f, { subdirectory: "aenative", prefix: "af_" });
    if (f === 0) step("frame0", JSON.stringify(frame));
    step("frame", String(f), String(Math.round((Date.now() - t0) / 1000)));
  }
  step("rendered", String(FRAMES));

  const dir = "/var/folders/1l/fmlzfnk57zndv1pxwwkw6xrc0000gn/T";
  // The session artifact dir is reported by renderFrame; collect from the
  // most recent ae-a8n session under the system temp dir.
  const { execSync } = await import("node:child_process");
  const found = execSync("ls -dt /var/folders/*/*/T/ae-a8n-*/artifacts/aenative 2>/dev/null | head -1", {
    encoding: "utf8",
  }).trim();
  step("artifactDir", found);
  if (found) {
    for (const name of readdirSync(found)) {
      copyFileSync(`${found}/${name}`, `${OUT}/${name}`);
    }
    step("copied", String(readdirSync(OUT).length));
  }
  step("DONE");
  try {
    await Promise.race([
      ae.close({ unsavedChanges: "discard" }),
      new Promise((_, r) => setTimeout(() => r(new Error("close timeout")), 20000)),
    ]);
    step("closed");
  } catch (e) {
    step("closeFailed", String(e.message));
  }
} catch (e) {
  step("ERROR", String(e && e.message ? e.message : e).slice(0, 600));
}
process.exit(0);
