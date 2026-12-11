// What has to be re-judged, and what may be re-bound.
//
// An evaluation binds to the sha256 of the files it judged. When one of those
// files changes, the evaluation is stale: the record of the judgement is
// still true as a record, but it no longer describes what is on screen, so it
// must not count.
//
// The tempting shortcut is to rewrite the hashes and let the evaluation count
// again. That is exactly the shortcut this module exists to refuse: a hash
// says the file's bytes are intact, not that anybody looked at them. Writing
// the hash back without a fresh reading turns a stale evaluation into a
// counted one, and nothing in the record says that happened.
//
// So nothing here writes. This module says what no longer matches and why, and
// the evaluation subject reads the picture again and writes the binding
// themselves (scripts/lib/apply-observations.ts does that for the proposals it
// writes; a material's evaluation is written by hand, by the subject).

import { sha256, type AnyRecord, type Repo } from "./model";
import { expectedSubject } from "./check";

export type MismatchKind = "source" | "preview" | "spec" | "material" | "compared";

export interface Mismatch {
  /** the path the evaluation names */
  path: string;
  kind: MismatchKind;
  /** the sha256 the evaluation holds, if it holds one */
  recorded?: string;
  /** the sha256 the file has now */
  current?: string;
}

export interface RebindPlan {
  unit: string;
  file: string;
  /** the paths whose content no longer matches the evaluation */
  mismatches: Mismatch[];
  /** the comparison set changed: the distinctness judgement was made against another set */
  comparisonChanged: boolean;
  /**
   * Whether the binding may be refreshed without a fresh reading.
   *
   * Never, here. A source, a preview or a comparison set that changed IS what
   * was judged, and a record that changed cannot be shown to have changed in a
   * way that leaves the judgement alone. The caller that re-reads the picture
   * is the one that writes the binding.
   */
  refreshable: false;
  reason: string;
}

function shaOf(repo: Repo, path: string): string | undefined {
  const bytes = repo.readBytes(path);
  return bytes ? sha256(bytes) : undefined;
}

/** The comparison set of a proposal: the other proposals of the same glyph. */
function comparisonSet(repo: Repo, unit: string, evaluation: AnyRecord): string[] {
  const kind = String(evaluation.unit_kind ?? "");
  if (kind !== "glyph-proposal") return [];
  const record = repo.proposals[unit];
  if (!record) return [];
  return expectedSubject(repo, kind, unit, record).compared_with.slice().sort();
}

/**
 * What has to be re-read for this evaluation, and what has to be re-bound.
 *
 * The plan never authorises a rewrite. It is the report a producer reads to
 * know which pictures to look at again.
 */
export function planRebind(repo: Repo, file: string, evaluation: AnyRecord): RebindPlan {
  const unit = String(evaluation.unit ?? "");
  const subject = (evaluation.subject ?? {}) as AnyRecord;
  const mismatches: Mismatch[] = [];

  const check = (entries: AnyRecord[], pathKind: MismatchKind, key: "path" | "id" | "proposal") => {
    for (const entry of entries) {
      const named = String(entry[key] ?? "");
      if (!named) continue;
      const path = key === "path" ? named : (key === "id" ? repo.recordPaths[named] : repo.proposalPaths[named]);
      if (!path) continue;
      const current = shaOf(repo, path);
      const recorded = entry.sha256 === undefined ? undefined : String(entry.sha256);
      if (current !== recorded) {
        mismatches.push({ path, kind: pathKind, recorded, current });
      }
    }
  };

  check(subject.sources ?? [], "source", "path");
  check(subject.previews ?? [], "preview", "path");
  check(subject.spec ?? [], "spec", "path");
  check(subject.materials ?? [], "material", "id");
  check(subject.compared_with ?? [], "compared", "proposal");

  const current = comparisonSet(repo, unit, evaluation);
  const recorded = ((subject.compared_with ?? []) as AnyRecord[])
    .map((c) => String(c.proposal ?? ""))
    .sort();
  const comparisonChanged =
    current.length !== recorded.length || current.some((p, i) => p !== recorded[i]);

  const reason = comparisonChanged
    ? "the comparison set changed: the distinctness judgement was made against another set"
    : mismatches.length > 0
      ? `the judged files changed: ${mismatches.map((m) => m.path).join(", ")}`
      : "in step";

  return { unit, file, mismatches, comparisonChanged, refreshable: false, reason };
}

/** One line per evaluation that is not in step with the files it judged. */
export function reportLine(plan: RebindPlan): string {
  if (plan.mismatches.length === 0 && !plan.comparisonChanged) return "";
  const what = plan.comparisonChanged
    ? `comparison set changed (${plan.mismatches.length} file(s) also differ)`
    : plan.mismatches.map((m) => `${m.kind}:${m.path}`).join(", ");
  return `${plan.file} — ${plan.reason}${what ? ` [${what}]` : ""}`;
}
