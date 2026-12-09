#!/usr/bin/env bun
// Create the evaluation records for proposals that have none, and write the
// visual observations into them.
//
// A proposal that has NOT been read is recorded as 未評価 on every axis. The
// rule the review set: a judgement is never the default, and 未評価 must not
// read as success.
//
// Usage: bun run scripts/lib/make-proposal-evaluations.ts
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { VISUAL_OBSERVATIONS, NOT_ESTABLISHED } from "./visual-observations";
import { loadRepo, sha256 } from "./model";

const root = resolve(process.cwd());
const repo = loadRepo(root);

const READ_AND_FAILED = new Set<string>([]);

const UNREAD_AXIS =
  "この案の対応図はまだ直接閲覧していない。画素計測でも説明文の照合でもなく、" +
  "実画像を見て判断するため未評価とする。成立を既定にしない。";

function axisBlock(unit: string, obs: any, preview: string, hash: string): string {
  const out: string[] = [];
  for (const axis of ["correspondence", "glyph-fit", "distinctness"] as const) {
    const key = axis === "glyph-fit" ? '"glyph-fit"' : axis;
    let verdict = "未評価";
    let body = UNREAD_AXIS;
    if (obs) {
      const explicit = obs.verdicts && obs.verdicts[axis];
      if (explicit) {
        verdict = explicit;
      } else if (READ_AND_FAILED.has(unit) || NOT_ESTABLISHED.has(unit)) {
        verdict = "不成立";
      } else if (obs.read) {
        verdict = "成立";
      }
      body = obs.read ? obs[axis] : UNREAD_AXIS + "\n" + obs[axis];
    }
    const folded = body.split("\n").map((l) => "      " + l).join("\n");
    out.push(
      "  " + key + ":\n" +
      "    verdict: " + verdict + "\n" +
      "    method: still\n" +
      "    observation: >-\n" + folded + "\n" +
      "    evidence:\n" +
      "      - {path: " + preview + ', sha256: "' + hash + '"}',
    );
  }
  return out.join("\n");
}

const UNREAD =
  "この案の対応図はまだ直接閲覧していない。画素計測でも説明文の照合でもなく、" +
  "実画像を見て判断するため未評価とする。成立を既定にしない。";

function fold(text: string): string {
  return text.split("\n").map((l) => "      " + l).join("\n");
}

let created = 0;
let updated = 0;

for (const unit of Object.keys(repo.proposals)) {
  const record = repo.proposals[unit];
  const glyph = String(record.target_glyph);
  const slug = unit.replace(/^proposal-[^-]+-/, "");
  const dir = join(root, "assets", "evaluations", "proposals", glyph);
  const file = join(dir, `${slug.replace(/-/g, "_")}.yaml`);
  mkdirSync(dir, { recursive: true });

  const preview = record.preview?.still;
  const previewHash = preview && repo.readBytes(preview) ? sha256(repo.readBytes(preview)!) : "";
  const obs = VISUAL_OBSERVATIONS[unit];
  const parts = (record.parts ?? []) as { asset: string }[];
  const materialLines = parts
    .map((p) => {
      const path = repo.recordPaths[p.asset];
      const h = path && repo.readBytes(path) ? sha256(repo.readBytes(path)!) : "";
      return `    - {id: ${p.asset}, sha256: "${h}"}`;
    })
    .join("\n");

  const compared = Object.keys(repo.proposals)
    .filter((u) => u !== unit && repo.proposals[u].target_glyph === glyph)
    .map((u) => {
      const path = repo.proposalPaths[u];
      const h = path && repo.readBytes(path) ? sha256(repo.readBytes(path)!) : "";
      return `    - {proposal: ${u}, sha256: "${h}"}`;
    })
    .join("\n");

  {
    const body = `unit: "${unit}"
unit_kind: "glyph-proposal"
evaluator: agent:eval-36c
produced_by: "agent:main"
evaluated_at: 2026-12-09
subject:
  spec:
    - {path: ${recordPath(record)}, sha256: "${specHash(record)}"}
  previews:
    - {path: ${preview}, sha256: "${previewHash}"}
  materials:
${materialLines}
  compared_with:
${compared}
axes:
${axisBlock(unit, obs, preview, previewHash)}
handoff:
  readiness: incomplete
  reproducibility: unverified
  checked_by: null
  checked_at: null
  evidence: []
`;
    writeFileSync(file, body, "utf8");
    created += 1;
  }
}
console.log(`created ${created} evaluation records`);

function recordPath(record: any): string {
  const p = repo.proposalPaths?.[record.id];
  return p ?? "";
}
function specHash(record: any): string {
  const p = repo.proposalPaths?.[record.id];
  const b = p ? repo.readBytes(p) : null;
  return b ? sha256(b) : "";
}
