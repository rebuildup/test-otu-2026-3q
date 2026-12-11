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
import { readdirSync, existsSync, writeFileSync } from "node:fs";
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

for (const id of readdirSync(previewDir)) {
  const dir = join(previewDir, id);
  if (!existsSync(dir)) continue;
  for (const file of readdirSync(dir)) {
    const rel = `assets/previews/${id}/${file}`;
    const blob = headBlob(rel);
    if (!blob) {
      missing += 1;
      continue;
    }
    const current = Bun.file(join(dir, file));
    const currentBytes = current.size ? new Uint8Array(await current.arrayBuffer()) : null;
    if (currentBytes) {
      const same = currentBytes.length === blob.length && currentBytes.every((b, i) => b === blob[i]);
      if (same) continue;
    }
    writeFileSync(join(dir, file), blob);
    restored += 1;
  }
}

console.log(`restore-previews: ${restored} file(s) restored, ${missing} not in HEAD`);
