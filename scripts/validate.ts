#!/usr/bin/env bun
// C1–C16 validator.
//
// Usage:
//   bun run scripts/validate.ts                  # full repository (release)
//   bun run scripts/validate.ts --changed <ref>  # changed scope (normal PR)
//
// Exit 1 on any error-severity issue. Warnings (C7 self-evaluation, C12/C13
// stale subject) do not fail a normal PR; they exclude the evaluation from
// counts instead.
import { execSync } from "node:child_process";
import { loadRepo } from "./lib/model";
import { validateRepo } from "./lib/check";
import { affectedFiles } from "./lib/scope";

const args = process.argv.slice(2);
const changedIdx = args.indexOf("--changed");
const filter =
  changedIdx >= 0 && args[changedIdx + 1]
    ? (() => {
        const base = args[changedIdx + 1];
        const out = execSync(`git diff --name-only "${base}...HEAD"`, { encoding: "utf8" });
        const changed = out.split(/\r?\n/).filter(Boolean);
        return affectedFiles(loadRepo(process.cwd()), changed);
      })()
    : null;

const repo = loadRepo(process.cwd());
let issues = validateRepo(repo);
if (filter) issues = issues.filter((i) => filter.has(i.file));

const errors = issues.filter((i) => i.severity === "error");
const warnings = issues.filter((i) => i.severity === "warning");

for (const w of warnings) console.warn(`WARN ${w.code} ${w.file}: ${w.message}`);
for (const e of errors) console.error(`FAIL ${e.code} ${e.file}: ${e.message}`);

const scope = filter ? `changed scope (${filter.size} file(s))` : "full repository";
console.log(`validator: ${errors.length} error(s), ${warnings.length} warning(s) [${scope}]`);
if (errors.length > 0) process.exit(1);
