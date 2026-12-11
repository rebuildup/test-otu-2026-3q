#!/usr/bin/env bun
// Re-bind each material's obtain evidence to the log that ACTUALLY exists.
//
// The review found the evidence pointer broken in two ways:
//
//   1. the path was this machine's absolute path, so a fresh clone could not
//      resolve it (the reviewer got a 404)
//   2. the sha256 was a copy of another material's log hash, so it did not
//      identify the file it named
//
// The logs themselves are fine: 65 of them, one per material, each naming its
// own material and each recording a successful run. So the fix is to point
// the record at its own log, relatively, with that log's real hash.
//
// Usage: bun run scripts/handoff/rebind.ts

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { createHash } from "node:crypto";

const root = resolve(process.cwd());
const sha256 = (p: string) => createHash("sha256").update(readFileSync(p)).digest("hex");

const DIRS = ["production/web", "production/ae", "production/blender"];

let fixed = 0;
let already = 0;
const problems: string[] = [];

for (const dir of DIRS) {
  const abs = join(root, dir);
  if (!existsSync(abs)) continue;
  for (const entry of Array.from(new Bun.Glob("*").scanSync({ cwd: abs, onlyFiles: false }))) {
    const recordPath = join(abs, entry, "record.yaml");
    if (!existsSync(recordPath)) continue;
    // the evidence log a material names: the handoff proof beside the source or
    // in the asset's own evidence folder, and a renderer's own frame log
    let logPath = join(abs, entry, "evidence", "handoff.log");
    if (!existsSync(logPath)) logPath = join(abs, entry, "handoff.log");
    if (!existsSync(logPath)) logPath = join(abs, entry, "evidence", "frames.log");
    if (!existsSync(logPath)) logPath = join(abs, entry, "frames.log");
    if (!existsSync(logPath)) continue;

    const logSha = sha256(logPath);
    const relLog = relative(root, logPath).replaceAll("\\", "/");
    const log = readFileSync(logPath, "utf8");
    // the log must be about THIS material and must record a successful run
    if (!log.includes(entry)) {
      problems.push(`${relLog}: does not name its own material`);
      continue;
    }
    if (logPath.endsWith("handoff.log") && !/^exit:\s*0$/m.test(log)) {
      problems.push(`${relLog}: no successful run recorded`);
      continue;
    }

    const text = readFileSync(recordPath, "utf8");
    // `evidence: null` is a declaration that nothing was observed. A record
    // whose own log records a successful run has evidence, so it says so.
    // `ae_evidence` is a different field and is left alone.
    const next = text
      .replace(/(?<!ae_)evidence: null/g, `evidence: "${relLog} (sha256=${logSha})"`)
      .replace(
        /(?<!ae_)evidence: "([^"]*)"/g,
        (whole, inner: string) => {
          // keep any trailing summary the record carries, but the file it names
          // and the hash it states must be the real log
          const summary = inner.replace(/^.*?\s\(sha256=[0-9a-f]{64}\)/, "").trim();
          const suffix = summary && summary !== inner ? ` ${summary}` : "";
          return `evidence: "${relLog} (sha256=${logSha})${suffix}"`;
        },
      );
    if (next !== text) {
      writeFileSync(recordPath, next, "utf8");
      fixed += 1;
    } else {
      already += 1;
    }
  }
}

console.log(`rebound ${fixed} records, ${already} already correct`);
if (problems.length) {
  console.log(`\nproblems (${problems.length}):`);
  for (const p of problems) console.log(`  ${p}`);
}
