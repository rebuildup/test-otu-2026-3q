#!/usr/bin/env bun
// Vendored-skills contract.
//
// Verifies that the skills installed under .claude/skills match
// skills-lock.json (same algorithm as the `skills` CLI), that the lock pins
// the adopted official releases, and that no untracked skill directory exists.
//
// Usage:
//   bun run scripts/vendored-skills-contract.ts
//   bun run scripts/vendored-skills-contract.ts --json
//
// Remote version drift is NOT checked here (it would make CI depend on the
// network). Remote checks are recorded in docs/verification/.

import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

interface LockEntry {
  commit: string;
  computedHash: string;
  installMode: string;
  skillPath: string;
  source: string;
  sourceType: string;
}

interface Lock {
  version: number;
  skills: Record<string, LockEntry>;
}

// Official pins verified on 2026-12-08.
const OFFICIAL_PINS: Record<string, { ref: string; commit: string }> = {
  "rebuildup/aude-skills": { ref: "v0.15.3", commit: "43d6393ba5bc2fe62df3123ccea9492ce51c4b04" },
  "rebuildup/design-skills": { ref: "v0.7.1", commit: "5ca210a1b8a72ec3857a50caf7f25971b1b111b6" },
  // writing-skills publishes no tags or releases; pin the default-branch HEAD.
  "rebuildup/writing-skills": { ref: "main (no tags/releases upstream)", commit: "15b4c08344be401ef06472fea839079db13c0586" },
  "GoogleChrome/modern-web-guidance": { ref: "v1.0.4", commit: "583b65a74d801452949eee62242c1e432b804b1e" },
};

const EXPECTED_SKILLS = new Set([
  // aude-skills v0.15.3
  "agent-recovery", "code-naming", "debug-execution", "design-refinement",
  "engineering-decisions", "github-delivery", "interaction-discipline", "onboarding",
  "parallel-orchestration", "policy-evaluation", "quality-gate", "resource-efficiency",
  "skill-selection", "system-quality", "worktree-workflow",
  // design-skills v0.7.1
  "compositing", "composition-review", "design-discipline", "design-intent",
  "kinetic-typography", "limited-animation", "loop-animation", "motion-poster", "visual-review",
  // writing-skills main
  "natural-japanese", "writing-discipline",
  // GoogleChrome modern-web-guidance v1.0.4
  "modern-web-guidance",
]);

const EXCLUDE_FILES = new Set(["metadata.json"]);
const EXCLUDE_DIRS = new Set([".git", "__pycache__", "__pypackages__"]);

function collect(dir: string, base: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const isDir = statSync(full).isDirectory();
    if (!isDir && EXCLUDE_FILES.has(name)) continue;
    if (isDir && EXCLUDE_DIRS.has(name)) continue;
    if (isDir) collect(full, base, out);
    else out.push(relative(base, full));
  }
  return out;
}

function normalize(b: Buffer): Buffer {
  if (b.includes(0) || !b.includes("\r\n")) return b;
  return Buffer.from(b.toString("latin1").replaceAll("\r\n", "\n"), "latin1");
}

export function folderHash(dir: string): string {
  const entries = collect(dir, dir)
    .map((p) => ({ path: p.split("\\").join("/"), content: normalize(readFileSync(join(dir, p))) }))
    .sort((a, b) => Buffer.compare(Buffer.from(a.path), Buffer.from(b.path)));
  const h = createHash("sha256");
  for (const { path, content } of entries) {
    h.update(path);
    h.update("\0");
    h.update(String(content.length));
    h.update("\0");
    h.update(content);
  }
  return h.digest("hex");
}

const errors: string[] = [];
const notes: string[] = [];

const lockPath = "skills-lock.json";
if (!existsSync(lockPath)) {
  console.error("FAIL missing skills-lock.json");
  process.exit(1);
}
const lock = JSON.parse(readFileSync(lockPath, "utf8")) as Lock;

if (lock.version !== 2) errors.push(`unexpected lock version ${lock.version} (expected 2)`);

const lockNames = new Set(Object.keys(lock.skills));
for (const name of EXPECTED_SKILLS) {
  if (!lockNames.has(name)) errors.push(`adopted skill missing from lock: ${name}`);
}
for (const name of lockNames) {
  if (!EXPECTED_SKILLS.has(name)) errors.push(`unexpected skill in lock: ${name}`);
}

for (const [name, entry] of Object.entries(lock.skills)) {
  const pin = OFFICIAL_PINS[entry.source];
  if (!pin) errors.push(`${name}: unknown source ${entry.source}`);
  else if (entry.commit !== pin.commit) {
    errors.push(`${name}: commit ${entry.commit} does not match official pin ${entry.source}@${pin.ref} (${pin.commit})`);
  }
  if (entry.installMode !== "copy") errors.push(`${name}: installMode ${entry.installMode} (expected copy)`);
  if (entry.sourceType !== "github") errors.push(`${name}: sourceType ${entry.sourceType} (expected github)`);

  const dir = join(".claude/skills", name);
  if (!existsSync(dir)) {
    errors.push(`${name}: installed directory missing (${dir})`);
    continue;
  }
  const actual = folderHash(dir);
  if (actual !== entry.computedHash) {
    errors.push(`${name}: installed content hash mismatch (lock ${entry.computedHash}, disk ${actual})`);
  }
  notes.push(`${name}\t${entry.source}@${entry.commit.slice(0, 12)}\t${actual.slice(0, 12)}`);
}

// Detect untracked skill directories.
const skillsDir = ".claude/skills";
if (existsSync(skillsDir)) {
  for (const name of readdirSync(skillsDir)) {
    if (statSync(join(skillsDir, name)).isDirectory() && !lockNames.has(name)) {
      errors.push(`untracked skill directory: ${name}`);
    }
  }
}

if (process.argv.includes("--json")) {
  console.log(JSON.stringify({ ok: errors.length === 0, errors, notes, count: lockNames.size }, null, 2));
} else {
  for (const n of notes) console.log(`ok   ${n}`);
  for (const e of errors) console.error(`FAIL ${e}`);
  console.log(`vendored-skills: ${lockNames.size} skill(s), ${errors.length} error(s)`);
}

if (errors.length > 0) process.exit(1);
