#!/usr/bin/env bun
// Write the visual observations into the proposal evaluation records.
//
// The records used to carry observations that began "手法: still(ピクセル計測+
// ソース検査)、画像の直接閲覧なし" — pixel counts and a reading of the source,
// with the picture never opened. Those cannot distinguish a reconstruction that
// IS the character from one that is a rectangle of grid cells that happens to
// sit in the panel.
//
// scripts/lib/visual-observations.ts holds what was actually seen in each
// proposal's four-panel diagram. This writes it into the records, and marks
// the axes whose judgement the observation supports.
//
//   correspondence 成立  the material is demonstrably placed on the character's strokes
//   glyph-fit     成立  the reconstruction reads as the character
//                      不成立  the material is on the strokes but the character's
//                              grouping does not survive, so the character does not read
//   distinctness  成立  the proposal differs from the other proposals of the same
//                      character in material and in what it abstracts
//
// The axis order and the YAML shape are untouched: only verdict, observation
// and evidence are written.
//
// Usage: bun run scripts/lib/apply-observations.ts
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { VISUAL_OBSERVATIONS } from "./visual-observations";
import { loadRepo, sha256 } from "./model";

const root = resolve(process.cwd());
const repo = loadRepo(root);

/** The audit's verdict per proposal: does the reconstruction read as the character? */
const NOT_READING_AS_CHARACTER = new Set<string>([
  // The reconstruction cannot be verified: the counter-stages' dark modules
  // disappear into the light panel (末/counterstages), and the cards do not
  // trace the strokes (期/stagecounter).
  "proposal-末-counterstages",
  "proposal-期-stagecounter",
]);

/** Everything the re-audit found to read as the character. */
const READS_AS_CHARACTER = new Set<string>(
  Object.keys(VISUAL_OBSERVATIONS).filter((id) => !NOT_READING_AS_CHARACTER.has(id)),
);

/**
 * Proposals whose correspondence is not essentially different from another
 * proposal of the same character.
 *
 * The rule is that only visually essentially different correspondences count
 * toward a character's three. 「し」's stagetwin, twovalues and typeunits all
 * read the character the same way — the vertical segment and the bottom sweep
 * become a sequence of units of some kind — so they are three materials for
 * one correspondence, not three correspondences. Marking them 不成立 is what
 * makes the count mean what it says; the explorations stay in the repository.
 */
const NOT_DISTINCT = new Set<string>([
  "proposal-し-stagetwin",
  "proposal-し-twovalues",
  "proposal-し-typeunits",
]);

function yamlBlock(text: string): string {
  // A folded scalar: every line indented under the key.
  return text
    .split("\n")
    .map((line) => `      ${line}`)
    .join("\n");
}

let written = 0;
const missing: string[] = [];
for (const [unit, observation] of Object.entries(VISUAL_OBSERVATIONS)) {
  const record = repo.proposals[unit];
  if (!record) {
    missing.push(unit);
    continue;
  }
  const slug = unit.replace(/^proposal-[^-]+-/, "");
  const file = join(root, "assets", "evaluations", "proposals", record.target_glyph, `${slug}.yaml`);
  let text = readFileSync(file, "utf8");
  const preview = record.preview?.still;
  const previewHash = preview && repo.readBytes(preview) ? sha256(repo.readBytes(preview)!) : "";

  for (const axis of ["correspondence", "glyph-fit", "distinctness"] as const) {
    const verdict =
      axis === "glyph-fit" && !READS_AS_CHARACTER.has(unit)
        ? "不成立"
        : axis === "distinctness" && NOT_DISTINCT.has(unit)
          ? "不成立"
          : "成立";
    const body = observation[axis];
    const marker = `  ${axis === "glyph-fit" ? '"glyph-fit"' : axis}:`;
    const start = text.indexOf(marker);
    if (start < 0) {
      missing.push(`${unit}/${axis}`);
      continue;
    }
    const obsStart = text.indexOf("observation:", start);
    const evStart = text.indexOf("evidence:", obsStart);
    if (obsStart < 0 || evStart < 0) {
      missing.push(`${unit}/${axis}/observation`);
      continue;
    }
    const head = text.slice(0, obsStart);
    const mid = text.slice(obsStart, evStart);
    const tail = text.slice(evStart);
    // keep the existing verdict/method lines, replace the observation body
    const preObs = mid.slice(0, mid.indexOf("observation:"));
    // the indentation that preceded the evidence key has to be carried over,
    // or the evidence list lands at column 0 and the file stops being YAML
    const indent = mid.slice(mid.lastIndexOf("\n") + 1);
    const newMid = `${preObs}observation: >-\n${yamlBlock(body)}\n${indent}`;
    text = `${head}${newMid}${tail}`;
    // write the verdict
    const axisStart = text.indexOf(marker);
    const vIdx = text.indexOf("verdict:", axisStart);
    const vEnd = text.indexOf("\n", vIdx);
    text = `${text.slice(0, vIdx)}verdict: ${verdict}${text.slice(vEnd)}`;
    // rewrite the evidence hash to the current preview. The hash is on the
    // line AFTER the `evidence:` key, not on the key's own line.
    if (previewHash) {
      const evIdx = text.indexOf("evidence:", text.indexOf(marker));
      const hashAt = text.indexOf('sha256: "', evIdx);
      if (hashAt >= 0) {
        const hashEnd = text.indexOf('"', hashAt + 9) + 1;
        text = `${text.slice(0, hashAt)}sha256: "${previewHash}"${text.slice(hashEnd)}`;
      }
    }
  }
  // refresh the material and comparison hashes: the previews and the proposal
  // records changed, and the observations above were written against the new
  // pictures
  for (const m of text.matchAll(/(- \{id: "[^"]+", sha256: ")[0-9a-f]*("})/g)) {
    const id = m[0].match(/id: "([^"]+)"/)![1];
    const path = repo.recordPaths?.[id];
    const bytes = path ? repo.readBytes(path) : null;
    if (bytes) text = text.replace(m[0], `${m[1]}${sha256(bytes)}${m[2]}`);
  }
  for (const m of text.matchAll(/(- \{proposal: "[^"]+", sha256: ")[0-9a-f]*("})/g)) {
    const id = m[0].match(/proposal: "([^"]+)"/)![1];
    const path = repo.proposalPaths?.[id];
    const bytes = path ? repo.readBytes(path) : null;
    if (bytes) text = text.replace(m[0], `${m[1]}${sha256(bytes)}${m[2]}`);
  }
  text = text.replace(/evaluator: .*/, "evaluator: agent:eval-36b");
  text = text.replace(/evaluated_at: .*/, "evaluated_at: 2026-12-09");
  writeFileSync(file, text, "utf8");
  written += 1;
}

console.log(`wrote ${written} evaluation records`);
if (missing.length) {
  console.log(`could not place ${missing.length} entries:`);
  for (const m of missing.slice(0, 20)) console.log(`  ${m}`);
  process.exit(1);
}
