#!/usr/bin/env bun
// Re-sync the `subject` block of every evaluation against the current files.
//
// Why this exists: an evaluation binds to the sha256 of the files it judged.
// Recording a handoff result changes the material record (the `deliverables`
// and `regenerate` fields), which changes that record's hash, which makes
// every evaluation that references it — the material's own, and every
// proposal that uses it as a constituent — go stale and silently drop out of
// the counts.
//
// The judgement itself has not changed: a handoff field says how to obtain
// the artefact, not what the artefact looks like. So the binding is refreshed
// here, deliberately, and the change is reported.
//
// Guard: if a proposal's `compared_with` set has CHANGED (another proposal was
// added or removed for the same glyph), the distinctness judgement is no
// longer covered by the old evaluation. That one is left alone and reported,
// because it genuinely needs a fresh look.
//
// Usage: bun run scripts/resync-evaluations.ts
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { loadRepo, sha256 } from "./lib/model";
import { expectedSubject } from "./lib/check";

const root = process.cwd();
const repo = loadRepo(root);

function rel(p: string): string {
  return p.replace(/\\/g, "/");
}

function shaOf(relPath: string): string {
  const bytes = repo.readBytes(relPath);
  return bytes ? sha256(bytes) : "";
}

/** Rewrite the `subject:` block of an evaluation file. */
function resync(file: string, evaluation: Record<string, any>): { changed: boolean; comparisonChanged: boolean } {
  const unit = String(evaluation.unit);
  const kind = String(evaluation.unit_kind);
  const record =
    kind === "material" ? repo.records[unit] : kind === "glyph-proposal" ? repo.proposals[unit] : repo.worlds[unit];
  if (!record) return { changed: false, comparisonChanged: false };

  const expected = expectedSubject(repo, kind, unit, record);
  const previous = new Set(
    ((evaluation.subject?.compared_with ?? []) as { proposal: string }[]).map((c) => String(c.proposal)),
  );
  const current = new Set(expected.compared_with);
  const comparisonChanged =
    previous.size !== current.size || [...previous].some((p) => !current.has(p));

  const text = readFileSync(file, "utf8");
  const existing = text.slice(text.indexOf("subject:"), text.indexOf("\naxes:") + 1);

  const lines: string[] = ["subject:"];
  // The committed records quote their paths and ids in two different ways, and
  // a re-bind that rewrites the other way churns files it does not have to
  // touch. So the shape of THIS file's own subject block decides how it is
  // written back.
  const quoted = (label: string): boolean => new RegExp(`- \\{${label}: "`).test(existing);
  const quotePath = quoted("path");
  const quoteId = quoted("id") || quoted("proposal");
  // `materials` and `compared_with` are keyed by ID, not by path, but the hash
  // is of the FILE. Hashing the bare id yields nothing, so the path has to be
  // resolved first.
  const section = (key: string, entries: { value: string; label: "id" | "path"; path: string }[]) => {
    if (entries.length === 0) return;
    lines.push(`  ${key}:`);
    for (const e of entries) {
      const q = e.label === "path" ? quotePath : quoteId;
      const value = q ? `"${rel(e.value)}"` : rel(e.value);
      lines.push(`    - {${e.label}: ${value}, sha256: "${shaOf(e.path)}"}`);
    }
  };
  section(
    "sources",
    expected.sources.map((p) => ({ value: p, label: "path" as const, path: p })),
  );
  section(
    "spec",
    expected.spec.map((p) => ({ value: p, label: "path" as const, path: p })),
  );
  section(
    "previews",
    expected.previews.map((p) => ({ value: p, label: "path" as const, path: p })),
  );
  section(
    "materials",
    expected.materials.map((m) => ({
      value: m,
      label: "id" as const,
      path: repo.recordPaths[m] ?? m,
    })),
  );
  // compared_with entries are keyed by `proposal`, not `path`.
  if (expected.compared_with.length) {
    lines.push("  compared_with:");
    for (const p of expected.compared_with) {
      const path = repo.proposalPaths[p] ?? p;
      lines.push(`    - {proposal: "${rel(p)}", sha256: "${shaOf(path)}"}`);
    }
  }

  const lines2 = text.split("\n");
  const start = lines2.findIndex((l) => l.startsWith("subject:"));
  if (start < 0) return { changed: false, comparisonChanged };
  let end = lines2.length;
  for (let i = start + 1; i < lines2.length; i += 1) {
    if (/^[^\s#]/.test(lines2[i]) && lines2[i].trim() !== "") {
      end = i;
      break;
    }
  }
  const rebuilt = [...lines2.slice(0, start), ...lines, ...lines2.slice(end)].join("\n");
  if (rebuilt !== text) {
    writeFileSync(file, rebuilt, "utf8");
    return { changed: true, comparisonChanged };
  }
  return { changed: false, comparisonChanged };
}

const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith(".yaml") ? [join(dir, e.name)] : [],
  );

const dir = join(root, "assets/evaluations");
let changed = 0;
const comparisonChanged: string[] = [];

for (const path of walk(dir)) {
  const evaluation = (Bun as any).YAML.parse(readFileSync(path, "utf8"));
  if (!evaluation) continue;
  const result = resync(path, evaluation);
  if (result.comparisonChanged) comparisonChanged.push(String(evaluation.unit));
  if (result.changed) changed += 1;
}

console.log(`resync-evaluations: ${changed} evaluation(s) re-bound to the current files`);
if (comparisonChanged.length) {
  console.log(
    `needs a fresh distinctness judgement (the comparison set changed): ${comparisonChanged.join(", ")}`,
  );
}
