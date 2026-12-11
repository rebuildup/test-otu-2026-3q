#!/usr/bin/env bun
// Handoff verification: actually run each material's regenerate command and
// record what came out.
//
// The policy (docs/policies/handoff.md §3) says a `regenerate` obtain route is
// verified only when the command has been run and the artefact observed. A
// declaration is not evidence.
//
// For every material this:
//   1. runs the record's `regenerate.command`
//   2. records exit code, duration, and the sha256/size of the preview pair it
//      produced, into a per-asset evidence log that IS committed
//   3. restores the committed preview files afterwards, because a regenerated
//      preview is equivalent but not bit-identical, and the evaluation records
//      bind to the committed preview's sha256
//
// Usage: bun run scripts/handoff/verify.ts [--only <asset-id>]
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { loadRepo } from "../lib/model";
import { createHash } from "node:crypto";

const root = process.cwd();
const args = process.argv.slice(2);
const onlyIdx = args.indexOf("--only");
const only = onlyIdx >= 0 ? args[onlyIdx + 1] : null;

function sha256(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function parseRecord(path: string): Record<string, any> {
  return (Bun as any).YAML.parse(readFileSync(path, "utf8"));
}

// The material and world-layer records live next to their production
// sources, so the shared model is where they are found.
const repo = loadRepo(root);
const recordPaths = new Map<string, string>();
for (const [id, rec] of Object.entries(repo.records)) {
  const src = (rec as any)?.sources?.[0]?.path;
  if (src) recordPaths.set(id, join(root, src, "..", "record.yaml"));
}
for (const [id, rec] of Object.entries(repo.worlds)) {
  const src = (rec as any)?.sources?.[0]?.path;
  if (src) recordPaths.set(id, join(root, src, "..", "record.yaml"));
}
const records = [...recordPaths.entries()]
  .filter(([id]) => (only ? id === only : true))
  .map(([, path]) => path);

let ok = 0;
let failed = 0;

for (const path of records) {
  const rec = parseRecord(path);
  const id = String(rec.id);
  const cmd = String(rec.regenerate?.command ?? "");
  if (!cmd) {
    console.log(`${id}: no regenerate command — skipped`);
    failed += 1;
    continue;
  }

  // Where the evidence log lives: beside the asset source, never in a shared
  // config directory, so parallel lanes never touch the same file.
  const sources = (rec.sources ?? []) as { env: string; path: string }[];
  const src = sources[0]?.path ?? "";
  const assetDir = src ? join(root, src, "..") : "";
  const evidenceDir = assetDir ? join(assetDir, "evidence") : "";
  if (evidenceDir) mkdirSync(evidenceDir, { recursive: true });
  const logPath = evidenceDir ? join(evidenceDir, "handoff.log") : "";

  // The preview folder follows the kind: a material's previews sit under
  // materials/, a world layer's under worlds/.
  const previewDir = join(
    root,
    "assets",
    "previews",
    String(rec.kind) === "world-layer" ? "worlds" : "materials",
    id,
  );
  const stillPath = join(previewDir, "still.png");
  const videoPath = join(previewDir, "motion.mp4");

  // a regenerated preview is equivalent but not bit-identical, and the
  // evaluation records bind to the committed preview's sha256: keep the
  // committed bytes aside and put them back after the run
  const committed = new Map<string, Buffer>();
  for (const p of [stillPath, videoPath]) {
    if (existsSync(p)) committed.set(p, readFileSync(p));
  }

  const started = new Date();
  const t0 = Date.now();
  const run = spawnSync(cmd, {
    shell: true,
    cwd: root,
    encoding: "utf8",
    timeout: 900_000,
    maxBuffer: 64 * 1024 * 1024,
  });
  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);

  const lines: string[] = [];
  lines.push(`# handoff verification — ${id}`);
  lines.push(`date: ${started.toISOString()}`);
  lines.push(`command: ${cmd}`);
  lines.push(`exit: ${run.status}`);
  lines.push(`elapsed_s: ${elapsed}`);
  if (run.status !== 0) {
    lines.push("--- stderr ---");
    lines.push((run.stderr ?? "").slice(0, 4000));
  }
  lines.push("--- produced preview pair ---");
  for (const p of [stillPath, videoPath]) {
    if (existsSync(p)) {
      lines.push(`${p.replace(root + "/", "")} sha256=${sha256(p)} size=${statSync(p).size}`);
    } else {
      lines.push(`${p.replace(root + "/", "")} MISSING`);
    }
  }
  if (logPath) writeFileSync(logPath, lines.join("\n") + "\n", "utf8");

  // put the committed preview bytes back
  for (const [p, bytes] of committed) writeFileSync(p, bytes);

  if (run.status === 0 && existsSync(stillPath)) {
    ok += 1;
    console.log(`${id}: OK (${elapsed}s) -> ${logPath.replace(root + "/", "")}`);
  } else {
    failed += 1;
    console.log(`${id}: FAILED exit=${run.status} (${elapsed}s)`);
  }
}

console.log(`\nhandoff-verify: ${ok} succeeded, ${failed} failed`);
