#!/usr/bin/env bun
// Restore the committed preview files after a handoff verification run.
//
// The verification runs each asset's regenerate command, and those commands
// write into assets/previews/<id>/. A regenerated preview is equivalent but
// NOT byte-identical, so overwriting the committed pair would invalidate every
// evaluation that binds to that preview's sha256 and silently drop the asset
// out of the counts.
//
// The committed preview stays the reference. Provenance is carried by the
// regenerate command and the evidence log, not by hash equality.
//
// Usage: bun run scripts/restore-previews.ts
import { readdirSync, existsSync, writeFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const root = process.cwd();
const previewDir = join(root, "assets/previews");

function headBlob(relPath: string): Buffer | null {
  try {
    return execFileSync("git", ["show", `HEAD:${relPath}`], {
      cwd: root,
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return null;
  }
}

let restored = 0;
let missing = 0;

// Preview files live at assets/previews/<kind>/<unit>/... — walk recursively.
function* walkFiles(dir: string): Generator<string> {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) yield* walkFiles(full);
    else yield full;
  }
}

for (const full of walkFiles(previewDir)) {
  const rel = full.slice(root.length + 1).replace(/\\/g, "/");
  const blob = headBlob(rel);
  if (!blob) {
    missing += 1;
    continue;
  }
  const current = Bun.file(full);
  const currentBytes = current.size ? new Uint8Array(await current.arrayBuffer()) : null;
  if (currentBytes) {
    const same = currentBytes.length === blob.length && currentBytes.every((b, i) => b === blob[i]);
    if (same) continue;
  }
  writeFileSync(full, blob);
  restored += 1;
}

// Committed evidence logs sit beside the asset sources:
// production/<env>/<unit>/handoff.log (and build.log for ae). Restore them the
// same way as previews — a verification run may produce a new one, but the
// committed blob is what the record's sha256 refers to.
function* walkFiles(dir: string): Generator<string> {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) yield* walkFiles(full);
    else if (/^(handoff|build)\.log$/.test(name)) yield full;
  }
}

for (const env of ["ae", "blender", "web"]) {
  for (const logPath of walkFiles(join(root, "production", env))) {
    const rel = logPath.slice(root.length + 1).replace(/\\/g, "/");
    const blob = headBlob(rel);
    if (!blob) {
      missing += 1;
      continue;
    }
    const currentBytes = new Uint8Array(await Bun.file(logPath).arrayBuffer());
    if (currentBytes.length === blob.length && currentBytes.every((b, i) => b === blob[i])) continue;
    writeFileSync(logPath, blob);
    restored += 1;
  }
}

console.log(`restore-previews: ${restored} file(s) restored, ${missing} not in HEAD`);
