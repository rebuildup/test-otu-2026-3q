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

// Committed evidence logs are references too: a verification run may produce a
// new one, but the committed blob is what the record's sha256 refers to.
async function restoreTree(dir: string, relBase: string): Promise<void> {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const rel = `${relBase}/${name}`;
    const blob = headBlob(rel);
    if (!blob) {
      missing += 1;
      continue;
    }
    if (!Bun.file(full).size) continue;
    const current = new Uint8Array(await Bun.file(full).arrayBuffer());
    if (current.length === blob.length && current.every((b, i) => b === blob[i])) continue;
    writeFileSync(full, blob);
    restored += 1;
  }
}

for (const id of readdirSync(previewDir)) {
  const dir = join(previewDir, id);
  if (!existsSync(dir) || !statSync(dir).isDirectory()) continue;
  for (const file of readdirSync(dir)) {
    const full = join(dir, file);
    if (statSync(full).isDirectory()) continue; // e.g. a frames/ subdirectory
    const rel = `assets/previews/${id}/${file}`;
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
    writeFileSync(join(dir, file), blob);
    restored += 1;
  }
}

// Evidence directories beside the asset sources.
for (const env of ["ae", "blender", "web"]) {
  const base = join(root, "production", env, "assets");
  if (!existsSync(base)) continue;
  for (const id of readdirSync(base)) {
    await restoreTree(join(base, id, "evidence"), `production/${env}/assets/${id}/evidence`);
  }
}

console.log(`restore-previews: ${restored} file(s) restored, ${missing} not in HEAD`);
