#!/usr/bin/env bun
// Write the visual observations into the proposal evaluation records.
//
// The records used to carry observations that began "手法: still(ピクセル計測+
// ソース検査)、画像の直接閲覧なし" -- pixel counts and a reading of the source,
// with the picture never opened. That could not tell a correspondence from a
// placement, and it could not tell one proposal's reading from another's.
//
// Three outcomes are written, and they are different:
//
//   成立 / 不成立  the picture was read and the reading supports the verdict
//   未評価         the picture has NOT been read yet. Not a default success.
//
// The verdict is PER AXIS. Reading a picture settles nothing on its own: a
// proposal can be read and still fail on one axis only. So the observation
// carries a per-axis verdict, and this script reads it:
//
//   an explicit verdict in the observation -> that verdict, always
//   the proposal is in READ_AND_FAILED    -> 不成立 on axes with no override
//   the picture was read                  -> 成立
//   the picture was NOT read              -> 未評価
//
// `read = true` alone is NOT 成立: it only means the picture was opened.
//
// READ_AND_FAILED is a real set: the proposals whose picture was read and
// found not to stand. It lives in visual-observations.ts, with the readings
// themselves, and it is derived from them.
//
// The evaluator identity is kept: this script is run by the evaluation actor
// (agent:eval-36c), and the records it writes say so.
//
// Usage: bun run scripts/lib/apply-observations.ts
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { VISUAL_OBSERVATIONS, READ_AND_FAILED, NOT_ESTABLISHED } from "./visual-observations";
import { loadRepo, sha256 } from "./model";

const root = resolve(process.cwd());
const repo = loadRepo(root);

/** The axis names, in the order the record writes them. */
const AXES = ["correspondence", "glyph-fit", "distinctness"] as const;
type Axis = (typeof AXES)[number];

const UNREAD =
  "この案の再構成面は実画像として取得できない（プレビューが存在しない、またはまだ直接閲覧していない）。" +
  "実画像を見て判断できないため未評価とし、成立を既定にしない。";

/**
 * The reconstruction is the image the proposal is judged on: the guide-free
 * picture, with the character's live type and the material in place of the
 * unit. The four-panel diagram is the auxiliary that shows WHAT was
 * abstracted. Both are cited as evidence, each with the hash of the bytes
 * that were actually read -- the pictures are re-rendered, and a verdict bound
 * to a stale picture is not a verdict.
 */
function evidenceFor(glyph: string, slug: string): { path: string; sha256: string }[] {
  const out: { path: string; sha256: string }[] = [];
  const diagram = `assets/previews/proposals/${glyph}/${slug}.png`;
  const reconstruction = `assets/previews/proposals/${glyph}/${slug}.reconstruction.png`;
  for (const p of [reconstruction, diagram]) {
    const bytes = repo.readBytes(p);
    if (bytes) out.push({ path: p, sha256: sha256(bytes) });
  }
  return out;
}

/** The path of the evaluation record for a proposal, by the naming rule. */
function evalPath(unit: string, glyph: string): string {
  const slug = unit.replace(/^proposal-[^-]+-/, "").replaceAll("-", "_");
  return join("assets", "evaluations", "proposals", glyph, `${slug}.yaml`);
}

function fold(text: string, indent: string): string {
  return text.split("\n").map((l) => indent + l).join("\n");
}

let written = 0;
let unevaluated = 0;

for (const unit of Object.keys(repo.proposals)) {
  const record = repo.proposals[unit];
  const glyph = String(record.target_glyph);
  const slug = unit.replace(/^proposal-[^-]+-/, "").replaceAll("-", "_");
  const file = join(root, evalPath(unit, glyph));
  mkdirSync(join(root, "assets", "evaluations", "proposals", glyph), { recursive: true });

  const observation = VISUAL_OBSERVATIONS[unit];
  const evidence = evidenceFor(glyph, slug);

  // ---- subject: the files the judgement is bound to, with their hashes.
  const specPath = repo.proposalPaths[unit];
  const specHash = specPath ? sha256(repo.readBytes(specPath)!) : "";
  const preview = record.preview?.still;
  const previewHash = preview && repo.readBytes(preview) ? sha256(repo.readBytes(preview)!) : "";
  const materialLines = ((record.parts ?? []) as { asset: string }[])
    .map((p) => {
      const path = repo.recordPaths[p.asset];
      const h = path && repo.readBytes(path) ? sha256(repo.readBytes(path)!) : "";
      return `    - {id: ${p.asset}, sha256: "${h}"}`;
    })
    .join("\n");
  const comparedLines = Object.keys(repo.proposals)
    .filter((u) => u !== unit && repo.proposals[u].target_glyph === glyph)
    .sort()
    .map((u) => {
      const path = repo.proposalPaths[u];
      const h = path && repo.readBytes(path) ? sha256(repo.readBytes(path)!) : "";
      return `    - {proposal: ${u}, sha256: "${h}"}`;
    })
    .join("\n");

  // ---- axes: a verdict per axis, from the observation.
  const axisBlocks = AXES.map((axis: Axis) => {
    const key = axis === "glyph-fit" ? '"glyph-fit"' : axis;
    let verdict: string;
    let body: string;
    if (!observation || !observation.read) {
      // no reading yet: 未評価, never 成立 by default
      verdict = "未評価";
      body = observation ? `${UNREAD}\n${observation[axis]}` : UNREAD;
    } else {
      const explicit = observation.verdicts?.[axis];
      if (explicit) {
        verdict = explicit;
      } else if (READ_AND_FAILED.has(unit) || NOT_ESTABLISHED.has(unit)) {
        verdict = "不成立";
      } else {
        verdict = "成立";
      }
      body = observation[axis];
    }
    const ev = evidence.map((e) => `      - {path: ${e.path}, sha256: "${e.sha256}"}`).join("\n");
    return (
      `  ${key}:\n` +
      `    verdict: ${verdict}\n` +
      `    method: still\n` +
      `    observation: >-\n` +
      `${fold(body, "      ")}\n` +
      `    evidence:\n` +
      `${ev}`
    );
  }).join("\n");

  const body = `unit: "${unit}"
unit_kind: "glyph-proposal"
evaluator: agent:eval-36c
produced_by: "${record.produced_by ?? "agent:main"}"
evaluated_at: 2026-12-10
subject:
  spec:
    - {path: ${specPath}, sha256: "${specHash}"}
  previews:
    - {path: ${preview}, sha256: "${previewHash}"}
  materials:
${materialLines}
  compared_with:
${comparedLines}
axes:
${axisBlocks}
handoff:
  readiness: incomplete
  reproducibility: unverified
  checked_by: null
  checked_at: null
  evidence: []
`;

  writeFileSync(file, body, "utf8");
  written += 1;
  if (!observation || !observation.read) unevaluated += 1;
}

console.log(`wrote ${written} evaluation records (${unevaluated} without a read observation)`);
console.log(
  `READ_AND_FAILED (read, and failed on at least one axis): ${[...READ_AND_FAILED].sort().join(", ") || "none"}`,
);
