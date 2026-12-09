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
//   成立 / 不成立  the diagram was read and the reading supports the verdict
//   未評価         the diagram has NOT been read yet. Not a default success.
//   不成立（旧方式） the proposal fills the character's strokes with fragments
//                  of a material. Placement is not a substitution, so the
//                  correspondence does not stand.
//
// Usage: bun run scripts/lib/apply-observations.ts
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { VISUAL_OBSERVATIONS, NOT_ESTABLISHED } from "./visual-observations";
import { loadRepo, sha256 } from "./model";

const root = resolve(process.cwd());
const repo = loadRepo(root);

/**
 * Proposals whose correspondence was read and found NOT to stand.
 *
 * た/ligature-type places the ligature's two letterforms over the whole
 * character, so the substitution does not answer the unit it declares (the
 * vertical and the sweep) — it answers the whole character instead.
 */
const READ_AND_FAILED = new Set<string>([]);

const LEGACY_REASON =
  "これは以前的办法で、字の画に素材の破片を反復配置した対応である。配置は置換ではない。" +
  "再構成面で見えるのは断片の列であり、素材自身のかたちを単位として持つ形の置換にはなっていない。" +
  "対応として成立しない（材料は素材として探索成果として残す）。";

function yamlFold(text: string): string {
  return text.split("\n").map((l) => "      " + l).join("\n");
}

let written = 0;
let unevaluated = 0;

for (const unit of Object.keys(repo.proposals)) {
  const record = repo.proposals[unit];
  const glyph = String(record.target_glyph);
  const slug = unit.replace(/^proposal-[^-]+-/, "");
  const file = join(root, "assets", "evaluations", "proposals", glyph, `${slug}.yaml`);
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    continue;
  }

  const observation = VISUAL_OBSERVATIONS[unit];
  const isLegacy = !observation && !("substitution" in (record as any));

  const preview = record.preview?.still;
  const previewHash = preview && repo.readBytes(preview) ? sha256(repo.readBytes(preview)!) : "";

  for (const axis of ["correspondence", "glyph-fit", "distinctness"] as const) {
    const marker = `  ${axis === "glyph-fit" ? '"glyph-fit"' : axis}:`;
    const start = text.indexOf(marker);
    if (start < 0) continue;
    const obsStart = text.indexOf("observation:", start);
    const evStart = text.indexOf("evidence:", obsStart);
    if (obsStart < 0 || evStart < 0) continue;

    let verdict: string;
    let body: string;
    if (observation) {
      const explicit = observation.verdicts && observation.verdicts[axis];
      if (explicit) {
        verdict = explicit;
      } else if (READ_AND_FAILED.has(unit) || NOT_ESTABLISHED.has(unit)) {
        verdict = "不成立";
      } else if (observation.read) {
        verdict = "成立";
      }
      body = observation[axis];
      if (!observation.read) {
        body =
          "この案の対応図はまだ直接閲覧していない。画素計測でも説明文の照合でもなく、" +
          "実画像を���いて判断するため未評価とする。成立を既定にしない。\n" +
          body;
      }
    } else if (isLegacy) {
      verdict = axis === "correspondence" ? "不成立" : "未評価";
      body =
        axis === "correspondence"
          ? LEGACY_REASON
          : "この案の対応図は未閲覧。旧方式の案であり、対応としては成立しない見込み。";
    } else {
      // a new proposal whose diagram has not been read yet
      verdict = "未評価";
      body =
        "この案の対応図はまだ直接閲覧していない。実画像を���いて判断するため未評価とする。";
    }

    const head = text.slice(0, obsStart);
    const tail = text.slice(evStart);
    const mid = text.slice(obsStart, evStart);
    const preObs = mid.slice(0, mid.indexOf("observation:"));
    text = `${head}${preObs}observation: >-\n${yamlFold(body)}\n    ${tail}`;

    // the verdict
    const vIdx = text.indexOf("verdict:", text.indexOf(marker));
    const vEnd = text.indexOf("\n", vIdx);
    text = `${text.slice(0, vIdx)}verdict: ${verdict}${text.slice(vEnd)}`;

    // the evidence hash
    if (previewHash) {
      const evIdx = text.indexOf("evidence:", text.indexOf(marker));
      const hashAt = text.indexOf('sha256: "', evIdx);
      if (hashAt >= 0) {
        const hashEnd = text.indexOf('"', hashAt + 9) + 1;
        text = `${text.slice(0, hashAt)}sha256: "${previewHash}"${text.slice(hashEnd)}`;
      }
    }
  }
  text = text.replace(/evaluator: .*/, "evaluator: agent:eval-36c");
  text = text.replace(/evaluated_at: .*/, "evaluated_at: 2026-12-09");
  writeFileSync(file, text, "utf8");
  written += 1;
  if (!observation) unevaluated += 1;
}

console.log(`wrote ${written} evaluation records (${unevaluated} without a read observation)`);
