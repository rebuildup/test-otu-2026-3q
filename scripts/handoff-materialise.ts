#!/usr/bin/env bun
// Make the handoff real for every material: state the usage conditions, and
// produce the artefact a downstream actually receives.
//
// The review found the deliverable was the preview pair — the evaluation
// evidence, not the material. A preview pair is not what gets dropped into
// After Effects. So each material now declares:
//
//   usage:                    unit / alpha / matte / editable_source / ae_notes
//   deliverables[frame-sequence]: the rendered frame sequence, with a route
//
// The frame sequence is produced by the shared capture tool from the
// material's own page, into deliverables/<id>/frames. The editable source
// stays committed.
//
// Usage: bun run scripts/handoff-materialise.ts [--only <asset-id>] [--no-run]
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";

const root = process.cwd();
const args = process.argv.slice(2);
const onlyIdx = args.indexOf("--only");
const only = onlyIdx >= 0 ? args[onlyIdx + 1] : null;
const doRun = !args.includes("--no-run");

const sha256 = (path: string) =>
  createHash("sha256").update(readFileSync(path)).digest("hex");

/** Which kind of unit this material is, from its own role vocabulary. */
function unitOf(role: string[]): "individual" | "collective" | "world" {
  if (role.some((r) => r.includes("world"))) return "world";
  if (role.some((r) => r.includes("collective"))) return "collective";
  return "individual";
}

function usageFor(rec: any): string {
  const role: string[] = Array.isArray(rec.role) ? rec.role : [];
  const alpha = String(rec.output_conditions?.alpha ?? "opaque");
  const env = String(rec.sources?.[0]?.env ?? "web");
  const editable = String(rec.sources?.[0]?.path ?? "");
  const notes: Record<string, string> = {
    web: "Web 制作。連番 PNG はそのまま AE の footage として読み込める。色は sRGB、矩形は 1280x720 の原寸。",
    blender:
      "Blender 制作。連番 PNG はそのまま AE の footage として読み込める。背景は transparent（Premultiplied で読み込むこと）。",
    ae: "AE ネイティブ制作。After Effects 2027 で直接開ける .aep を正とする。",
  };
  return [
    "usage:",
    `  unit: ${unitOf(role)}`,
    `  alpha: ${alpha}`,
    "  matte: null",
    `  editable_source: ${editable}`,
    `  ae_notes: ${notes[env] ?? notes.web}`,
  ].join("\n");
}

/** The capture command that produces the frame sequence for a page. */
function captureCmdFor(rec: any, id: string): string {
  const page = String(
    (rec.sources ?? []).find((x: any) => String(x.path).endsWith("index.html"))?.path ?? "",
  );
  if (!page) return "";
  return `bun run production/web/tools/capture.ts --url ${page} --out deliverables/${id} --frames 48 --fps 24 --size 1280x720 --step 41`;
}

let filled = 0;
let already = 0;
const produced: string[] = [];
const failed: string[] = [];

function processUnit(dir: string, isWorld: boolean) {
  if (!existsSync(dir)) return;
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".yaml"))) {
    const path = join(dir, file);
    const rec = (Bun as any).YAML.parse(readFileSync(path, "utf8"));
    const id = String(rec.id ?? file.replace(/\.yaml$/, ""));
    if (only && id !== only) continue;

    let text = readFileSync(path, "utf8");

    // --- usage block
    if (!/^usage:/m.test(text)) {
      text = text.replace(/^(constraints:)/m, `${usageFor(rec)}\n$1`);
      filled += 1;
    } else {
      already += 1;
    }

    // --- the real deliverable, distinct from the preview pair
    const captureCmd = isWorld ? "" : captureCmdFor(rec, id);
    if (captureCmd) {
      const existing = /kind:\s*frame-sequence/.test(text);
      const location = `"${captureCmd}"`;
      if (!existing) {
        const deliverable = [
          "  - kind: frame-sequence",
          `    path: deliverables/${id}/frames`,
          "    obtain:",
          "      kind: regenerate",
          `      location: ${location}`,
          "      verified: false",
          "      evidence: null",
        ].join("\n");
        const idx = text.indexOf("\ndeliverables:");
        const after = idx >= 0 ? text.indexOf("\nregenerate:", idx) : -1;
        if (after > 0) text = text.slice(0, after) + "\n" + deliverable + text.slice(after);
        filled += 1;
      } else {
        // point the existing entry at the capture route
        text = text.replace(
          /(kind: frame-sequence\n(?:.*\n)*?\s+location:\s*)"[^"]*"/,
          `$1${location}`,
        );
      }
    }

    writeFileSync(path, text, "utf8");

    // --- produce it
    if (doRun && captureCmd) {
      const outDir = join(root, "deliverables", id);
      mkdirSync(outDir, { recursive: true });
      const run = spawnSync(captureCmd, {
        cwd: root,
        shell: true,
        encoding: "utf8",
        timeout: 900_000,
        maxBuffer: 32 * 1024 * 1024,
      });
      const framesDir = join(outDir, "frames");
      const frames = existsSync(framesDir)
        ? readdirSync(framesDir).filter((f) => f.endsWith(".png"))
        : [];
      if (run.status === 0 && frames.length) {
        const still = join(outDir, "preview.png");
        const evidence =
          `frames=${frames.length}` +
          (existsSync(still) ? ` still sha256=${sha256(still)} size=${statSync(still).size}` : "");
        produced.push(`${id} (${frames.length} frames)`);
        let t = readFileSync(path, "utf8");
        t = t.replace(
          /(kind: frame-sequence\n(?:.*\n)*?\s+verified:\s*)false/,
          `$1true`,
        );
        t = t.replace(
          /(kind: frame-sequence\n(?:.*\n)*?\s+evidence:\s*)null/,
          `$1"${evidence}. 取得: ${captureCmd}"`,
        );
        writeFileSync(path, t, "utf8");
      } else {
        failed.push(`${id} (exit ${run.status}, ${frames.length} frames)`);
      }
    }
  }
}

processUnit(join(root, "assets/records"), false);
processUnit(join(root, "assets/worlds"), true);

console.log(`handoff-materialise: ${filled} edits, ${already} already had usage`);
console.log(`produced: ${produced.length ? produced.join(", ") : "none"}`);
if (failed.length) console.log(`FAILED: ${failed.join(", ")}`);
