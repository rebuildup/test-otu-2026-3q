#!/usr/bin/env bun
// Report the evaluations that no longer describe what they judged.
//
// Why this exists
//
// An evaluation binds to the sha256 of the files it judged (asset-spec.md,
// evaluation.md §7). When one of those files changes, the evaluation is
// STALE: the record of the judgement is still a true record, but it no longer
// describes what is on screen, so it must not be counted.
//
// The shortcut this script used to take was to rewrite the hashes and let the
// evaluation count again. A hash says that a file's bytes are intact; it does
// not say that anybody looked at them. Rewriting it without a fresh reading
// turns a stale evaluation into a counted one, and nothing in the record says
// that happened.
//
// So this script writes NOTHING. It says which evaluations are out of step,
// which files moved, and where the comparison set changed. The evaluation
// subject reads the picture again and writes the binding themselves.
//
// A stale evaluation is a warning, not a failure: it does not stop an
// ordinary PR, and it only fails the exploration gate as a missing valid
// evaluation (evaluation.md §7).
//
// Usage: bun run scripts/resync-evaluations.ts
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { loadRepo } from "./lib/model";
import { planRebind, reportLine } from "./lib/rebind";

const root = process.cwd();
const repo = loadRepo(root);

function evaluationFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      out.push(...evaluationFiles(path));
      continue;
    }
    if (name.endsWith(".yaml")) out.push(path);
  }
  return out;
}

const dir = join(root, "assets/evaluations");
let stale = 0;
let comparison = 0;
const lines: string[] = [];

for (const path of evaluationFiles(dir)) {
  let evaluation: Record<string, any>;
  try {
    evaluation = (Bun as any).YAML.parse(readFileSync(path, "utf8"));
  } catch {
    continue;
  }
  if (!evaluation || !evaluation.unit) continue;
  const plan = planRebind(repo, path, evaluation);
  if (plan.mismatches.length === 0 && !plan.comparisonChanged) continue;
  stale += 1;
  if (plan.comparisonChanged) comparison += 1;
  lines.push(reportLine(plan));
}

for (const line of lines) console.log(line);
console.log(
  `\nresync-evaluations: ${stale} evaluation(s) are out of step with the files they judged` +
    (comparison ? ` (${comparison} of them because the comparison set changed)` : "") +
    ". Nothing was written: read those pictures again and write the binding yourself.",
);
