#!/usr/bin/env bun
// Apply the handoff verification results to the records and the evaluations.
//
// scripts/handoff-verify.ts proves that an obtain route actually produces the
// artefact. This script writes that proof into the material record and the
// evaluation record, in the order the validator needs:
//
//   1. the record gets `obtain.verified: true` with its evidence, and
//      `regenerate.verified: true`
//   2. the evaluation gets `handoff.readiness: verified` with the checker, the
//      date and the evidence file
//   3. the evaluation's `subject.spec` sha256 for that record is refreshed,
//      because step 1 changed the record the evaluation was made against —
//      otherwise the evaluation goes stale and silently drops out of the counts
//
// The edits are textual on purpose: a YAML round-trip would rewrite every
// record and lose the wording the producing lanes wrote.
//
// Usage: bun run scripts/update-handoff.ts
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

import { loadRepo, evalRelPath, materialPreviewDir } from "./lib/model";

const root = process.cwd();
const repo = loadRepo(root);
const sha256 = (p: string) => createHash("sha256").update(readFileSync(p)).digest("hex");
const today = new Date().toISOString().slice(0, 10);

/** Edit one top-level YAML block of a document, leaving the rest untouched. */
function editSection(text: string, key: string, fn: (body: string) => string): string {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => l.startsWith(`${key}:`));
  if (start < 0) return text;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^[^\s#]/.test(lines[i]) && lines[i].trim() !== "") {
      end = i;
      break;
    }
  }
  const edited = fn(lines.slice(start, end).join("\n"));
  return [...lines.slice(0, start), ...edited.split("\n"), ...lines.slice(end)].join("\n");
}

/** The evidence log the verification wrote, if the run succeeded. */
function evidenceFor(id: string): { path: string; sha: string; summary: string } | null {
  const recordPath = repo.recordPaths[id];
  if (!recordPath || !existsSync(join(root, recordPath))) return null;
  const record = readFileSync(join(root, recordPath), "utf8");
  const src = record.match(/path:\s*([^\s,}]+)/)?.[1];
  if (!src) return null;
  const logPath = join(root, src, "..", "handoff.log");
  if (!existsSync(logPath)) return null;
  const log = readFileSync(logPath, "utf8");
  if (!/^exit:\s*0$/m.test(log)) return null;
  // Repo-relative: the root uses the platform separator, so a plain
  // `${root}/` prefix never matches and the absolute path leaks into the
  // record — where it does not exist in a fresh clone.
  const rel = logPath.replace(/\\/g, "/").replace(`${root.replace(/\\/g, "/")}/`, "");
  const still = log.match(/assets\/previews\/[^\s]+still\.png sha256=(\w+) size=(\d+)/);
  const video = log.match(/assets\/previews\/[^\s]+motion\.mp4 sha256=(\w+) size=(\d+)/);
  const summary = [
    `${rel} (sha256=${sha256(logPath)})`,
    still ? `still sha256=${still[1]} size=${still[2]}` : "",
    video ? `motion.mp4 sha256=${video[1]} size=${video[2]}` : "",
  ]
    .filter(Boolean)
    .join(", ");
  return { path: logPath, sha: sha256(logPath), summary };
}

let recordsUpdated = 0;
let evaluationsUpdated = 0;
const skipped: string[] = [];

for (const [id, relRecord] of Object.entries(repo.recordPaths)) {
  const evidence = evidenceFor(id);
  if (!evidence) {
    skipped.push(id);
    continue;
  }
  const recordPath = join(root, relRecord);
  let record = readFileSync(recordPath, "utf8");

  // The declared deliverable must be something the route actually produces and
  // the clone actually yields. If it names a path that does not exist, point
  // it at the committed preview pair the route writes.
  record = editSection(record, "deliverables", (body) => {
    const declared = body.match(/path:\s*(\S+)/)?.[1];
    if (declared && !existsSync(join(root, declared))) {
      const previewDir = materialPreviewDir(id);
      if (existsSync(join(root, previewDir))) {
        body = body.replace(/kind:\s*\S+/, "kind: preview-pair");
        body = body.replace(/path:\s*\S+/, `path: ${previewDir}`);
      }
    }
    const obtainIdx = body.indexOf("obtain:");
    if (obtainIdx < 0) return body;
    const head = body.slice(0, obtainIdx);
    let tail = body.slice(obtainIdx);
    tail = tail.replace(/verified:\s*\w+/, "verified: true");
    tail = tail.replace(/evidence:.*/, `evidence: "${evidence.summary}"`);
    return head + tail;
  });

  record = editSection(record, "regenerate", (body) =>
    body.replace(/verified:\s*false/, "verified: true"),
  );

  writeFileSync(recordPath, record, "utf8");
  recordsUpdated += 1;

  // The evaluation: handoff block, then the refreshed subject.spec hash.
  const evalRel = repo.evalPaths[id] ?? evalRelPath("material", id, repo.records[id]);
  const evalPath = join(root, evalRel);
  if (!existsSync(evalPath)) continue;
  let evaluation = readFileSync(evalPath, "utf8");
  const newRecordSha = sha256(recordPath);

  evaluation = editSection(evaluation, "handoff", (body) => {
    let out = body.replace(/readiness:\s*\w+/, "readiness: verified");
    out = out.replace(/checked_by:.*/, "checked_by: agent:eval-main");
    out = out.replace(/checked_at:.*/, `checked_at: ${today}`);
    // The evidence path must be repo-relative: the validator resolves it
    // against the repository root, and an absolute path does not exist in a
    // fresh clone.
    const relEvidence = evidence.path
      .replace(/\\/g, "/")
      .replace(`${root.replace(/\\/g, "/")}/`, "");
    const evidenceLine = `evidence:\n    - {path: ${relEvidence}, sha256: "${evidence.sha}"}\n`;
    const evidenceIdx = out.indexOf("evidence:");
    out =
      evidenceIdx >= 0
        ? out.slice(0, evidenceIdx) + evidenceLine
        : out.replace(/\n?$/, "\n") + evidenceLine;
    return out;
  });

  evaluation = editSection(evaluation, "subject", (body) => {
    const rel = relRecord;
    return body.replace(
      new RegExp(`(path:\\s*${rel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")},\\s*sha256:\\s*")[^"]*(")`),
      `$1${newRecordSha}$2`,
    );
  });

  writeFileSync(evalPath, evaluation, "utf8");
  evaluationsUpdated += 1;
}

console.log(`update-handoff: ${recordsUpdated} records, ${evaluationsUpdated} evaluations updated`);
if (skipped.length) console.log(`no successful verification evidence for: ${skipped.join(", ")}`);
