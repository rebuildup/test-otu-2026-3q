#!/usr/bin/env bun
// Build evaluation skeletons with the `subject` block filled in.
//
// The evaluation record must name exactly which files the evaluation looked
// at, with their SHA-256. Getting that wrong makes the evaluation stale and
// it silently drops out of the counts, so the mechanical part is generated
// here and the evaluator only writes the judgements.
//
// Usage:
//   bun run scripts/build-evaluation.ts <unit-id> [<unit-id> ...]
//   bun run scripts/build-evaluation.ts --out <dir> <unit-id> [...]
//   bun run scripts/build-evaluation.ts --hash <path>       # sha256 of one file
//
// Writes one YAML skeleton per unit to <dir> (default: stdout) with every
// axis at 未評価 and the subject hashes filled in. The evaluator replaces the
// verdicts and observations; it must not edit the subject block by hand.
//
// This script writes skeletons only. The evaluation is written by the
// evaluating session (docs/policies/evaluation.md §6).
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import { loadRepo, sha256, evalRelPath, type AnyRecord } from "./lib/model";
import { expectedSubject } from "./lib/check";

function kindOfUnit(repo: ReturnType<typeof loadRepo>, id: string): string {
  if (repo.records[id]) return "material";
  if (repo.proposals[id]) return "glyph-proposal";
  if (repo.worlds[id]) return "world-layer";
  return "";
}

const AXES: Record<string, string[]> = {
  material: ["form", "composition", "motion", "design", "motif-embedding", "independence"],
  "glyph-proposal": ["correspondence", "glyph-fit", "distinctness"],
  "world-layer": [
    "visual-hierarchy",
    "information-density",
    "scale-relations",
    "motion-relation",
    "independence",
    "spatial-composition",
  ],
};

function yamlString(value: string): string {
  return /[:#\-{}[\],&*?|>%@`"']/.test(value) || value.trim() !== value
    ? `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`
    : value;
}

function main(): void {
  const argv = process.argv.slice(2);
  const hashIdx = argv.indexOf("--hash");
  if (hashIdx >= 0) {
    const path = argv[hashIdx + 1];
    if (!path) throw new Error("--hash needs a path");
    const bytes = readFileSync(resolve(path));
    console.log(sha256(new Uint8Array(bytes)));
    return;
  }

  const outIdx = argv.indexOf("--out");
  const outDir = outIdx >= 0 ? argv[outIdx + 1] : null;
  const ids = argv.filter((a, i) => !a.startsWith("--") && !(outIdx >= 0 && i === outIdx + 1));
  if (ids.length === 0) throw new Error("give at least one unit id");

  const root = process.cwd();
  const repo = loadRepo(root);

  if (outDir) mkdirSync(resolve(outDir), { recursive: true });

  for (const id of ids) {
    const kind = kindOfUnit(repo, id);
    if (!kind) {
      console.error(`unknown unit: ${id}`);
      continue;
    }
    const rec: AnyRecord =
      kind === "material" ? repo.records[id] : kind === "glyph-proposal" ? repo.proposals[id] : repo.worlds[id];
    const exp = expectedSubject(repo, kind, id, rec);

    const subjectLines: string[] = [];
    const section = (key: string, entries: { path?: string; id?: string; proposal?: string; sha256?: string }[], mode: "path" | "id" | "proposal") => {
      if (entries.length === 0) return;
      subjectLines.push(`  ${key}:`);
      for (const e of entries) {
        const p = mode === "path" ? String(e.path) : mode === "id" ? String(e.id) : String(e.proposal);
        subjectLines.push(`    - {${mode === "path" ? "path" : mode === "id" ? "id" : "proposal"}: ${yamlString(p)}, sha256: "${e.sha256 ?? ""}"}`);
      }
    };
    section(
      "sources",
      exp.sources.map((p) => {
        const bytes = repo.readBytes(p);
        return { path: p, sha256: bytes ? sha256(bytes) : "" };
      }),
      "path",
    );
    section(
      "spec",
      exp.spec.map((p) => {
        const bytes = repo.readBytes(p);
        return { path: p, sha256: bytes ? sha256(bytes) : "" };
      }),
      "path",
    );
    section(
      "previews",
      exp.previews.map((p) => {
        const bytes = repo.readBytes(p);
        return { path: p, sha256: bytes ? sha256(bytes) : "" };
      }),
      "path",
    );
    section(
      "materials",
      exp.materials.map((m) => {
        const p = repo.recordPaths[m];
        const bytes = p ? repo.readBytes(p) : null;
        return { id: m, sha256: bytes ? sha256(bytes) : "" };
      }),
      "id",
    );
    section(
      "compared_with",
      exp.compared_with.map((pid) => {
        const p = repo.proposalPaths[pid];
        const bytes = p ? repo.readBytes(p) : null;
        return { proposal: pid, sha256: bytes ? sha256(bytes) : "" };
      }),
      "proposal",
    );

    const axisLines = AXES[kind].map((axis) => {
      const motion = axis === "motion" || axis === "motion-relation";
      return `  ${yamlString(axis)}: {verdict: 未評価, method: ${motion ? "frames" : "still"}, observation: "", evidence: []}`;
    });

    const yaml = [
      `unit: ${yamlString(id)}`,
      `unit_kind: ${yamlString(kind)}`,
      "evaluator: agent:eval-01",
      `produced_by: ${yamlString(String(rec.produced_by ?? ""))}`,
      `evaluated_at: ${new Date().toISOString().slice(0, 10)}`,
      "subject:",
      ...subjectLines,
      "axes:",
      ...axisLines,
      "handoff:",
      "  readiness: incomplete",
      "  reproducibility: unverified",
      "  checked_by: null",
      "  checked_at: null",
      "  evidence: []",
      "",
    ].join("\n");

    if (outDir) {
      const rel = evalRelPath(kind, id, rec);
      const path = join(resolve(outDir), rel.replace(/^assets\/evaluations\//, ""));
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, yaml, "utf8");
      console.log(path);
    } else {
      console.log(yaml);
    }
  }
}

main();
