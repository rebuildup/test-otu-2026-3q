#!/usr/bin/env bun
// Create the evaluation record for a proposal that has none.
//
// The evaluation SUBJECT runs this: it lays down the record, the subject's
// hashes and the axes that the visual observation already settles, and leaves
// the handoff block empty for the subject to fill.
//
// A proposal that has NOT been read is recorded as 未評価 on every axis. The
// rule the review set: a judgement is never the default, and 未評価 must not
// read as success. So an observation that was never made is written as
// 未評価, never as 成立.
//
// Usage: bun run scripts/lib/proposal-evaluations.ts
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { VISUAL_OBSERVATIONS, type VisualObservation } from "./visual-observations";
import { loadRepo, sha256 } from "./model";

const root = resolve(process.cwd());
const repo = loadRepo(root);

const UNREAD =
  "この案の対応図はまだ直接閲覧していない。画素計測でも説明文の照合でもなく、" +
  "実画像を見て判断するため未評価とする。成立を既定にしない。";

/** The three axes a proposal is judged on, and how each one is written. */
const AXES = [
  { key: "correspondence", label: "correspondence" },
  { key: "glyph-fit", label: '"glyph-fit"' },
  { key: "distinctness", label: "distinctness" },
] as const;

let created = 0;

for (const unit of Object.keys(repo.proposals)) {
  const record = repo.proposals[unit];
  const glyph = String(record.target_glyph);
  const slug = unit.replace(/^proposal-[^-]+-/, "");
  const dir = join(root, "assets", "evaluations", "proposals", glyph);
  const file = join(dir, `${slug}.yaml`);
  mkdirSync(dir, { recursive: true });

  const still = String(record.preview?.still ?? "");
  const previewHash = still && repo.readBytes(still) ? sha256(repo.readBytes(still)!) : "";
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

  if (!existsSync(file)) {
    const body = `unit: "${unit}"
unit_kind: "glyph-proposal"
evaluator: agent:eval-36c
produced_by: "agent:main"
evaluated_at: ${evaluatedAt()}
subject:
  spec:
    - {path: ${recordPath(record)}, sha256: "${specHash(record)}"}
  previews:
    - {path: ${still}, sha256: "${previewHash}"}
  materials:
${materialLines}
  compared_with:
${compared}
axes:
${axesBlock(unit, still, previewHash)}handoff:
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

/** The date the record is written on. */
function evaluatedAt(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * The axes block, from the visual observation.
 *
 * An observation that was never made leaves every axis 未評価 with the reason
 * written out; an observation that was made carries its own verdict per axis.
 */
function axesBlock(unit: string, still: string, stillHash: string): string {
  const obs = VISUAL_OBSERVATIONS[unit] as VisualObservation | undefined;
  const read = Boolean(obs?.read);
  const reconstruction = still.replace(/\.png$/, ".reconstruction.png");
  const reconstructionBytes = repo.readBytes(reconstruction);
  const evidence = [
    ...(reconstructionBytes
      ? [`      - {path: ${reconstruction}, sha256: "${sha256(reconstructionBytes)}"}`]
      : []),
    ...(still ? [`      - {path: ${still}, sha256: "${stillHash}"}`] : []),
  ].join("\n");

  return AXES.map(({ key, label }) => {
    const verdict = read ? (obs?.verdicts?.[key] ?? "未評価") : "未評価";
    const observation = read ? obs?.[key] ?? UNREAD : UNREAD;
    return `  ${label}:
    verdict: ${verdict}
    method: still
    observation: >-
      ${observation}
    evidence:
${evidence}
`;
  }).join("");
}

function recordPath(record: any): string {
  const p = repo.proposalPaths?.[record.id];
  return p ?? "";
}
function specHash(record: any): string {
  const p = repo.proposalPaths?.[record.id];
  const b = p ? repo.readBytes(p) : null;
  return b ? sha256(b) : "";
}
