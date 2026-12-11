// Validator (C1–C17) and coverage aggregation.
// Operates on an in-memory Repo so tests can build fixtures without disk IO.

import { readFileSync } from "node:fs";

import {
  AnyRecord,
  Repo,
  GLYPHS,
  STATUS,
  KIND,
  MATERIAL_KEYS,
  PROPOSAL_KEYS,
  WORLD_KEYS,
  EVAL_KEYS,
  MATERIAL_AXES,
  PROPOSAL_AXES,
  WORLD_AXES,
  MOTION_AXES,
  LFS_PATTERNS,
  axesFor,
  isCoreAxis,
  sha256,
  productionRecordPath,
  proposalRecordPath,
  proposalParts,
  evalRelPath,
} from "./model";

export interface Issue {
  code: string; // C1..C16
  severity: "error" | "warning";
  file: string;
  message: string;
}

const ID_RE = /^[\p{L}\p{N}][\p{L}\p{N}_-]*$/u;

function recordKindLocation(kind: string): { keys: Set<string> } {
  if (kind === "material") return { keys: MATERIAL_KEYS };
  if (kind === "glyph-proposal") return { keys: PROPOSAL_KEYS };
  if (kind === "world-layer") return { keys: WORLD_KEYS };
  return { keys: new Set() };
}

// Canonical record path per kind (asset-spec.md §0). Returns null when the
// kind is unknown so callers can skip the path check.
function expectedRecordPath(kind: string, id: string, rec: AnyRecord): string | null {
  if (kind === "material" || kind === "world-layer") return productionRecordPath(id, rec);
  if (kind === "glyph-proposal") return proposalRecordPath(id);
  return null;
}

function recById(repo: Repo, id: string): { rec: AnyRecord; path: string; kind: string } | null {
  if (repo.records[id]) return { rec: repo.records[id], path: repo.recordPaths[id], kind: "material" };
  if (repo.proposals[id]) return { rec: repo.proposals[id], path: repo.proposalPaths[id], kind: "glyph-proposal" };
  if (repo.worlds[id]) return { rec: repo.worlds[id], path: repo.worldPaths[id], kind: "world-layer" };
  return null;
}

function hasLfsPattern(repo: Repo, path: string): boolean {
  const ext = path.slice(path.lastIndexOf("."));
  if (!LFS_PATTERNS[ext]) return true; // not a binary type we track
  return repo.gitattributes.split(/\r?\n/).some((line) => {
    const t = line.trim();
    if (t.startsWith("#") || !t) return false;
    return t.includes(`*${ext}`) && t.includes("filter=lfs");
  });
}

function subjectPathSet(entries: { path?: string; id?: string }[] | undefined): string[] {
  return (entries ?? []).map((e) => (e.path ? String(e.path) : String(e.id))).sort();
}

function sameSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((v, i) => v === b[i]);
}

function expectedPreviewPaths(rec: AnyRecord): string[] {
  const p = rec.preview ?? {};
  return [p.still, p.video].filter((x: any) => typeof x === "string" && x.length > 0) as string[];
}

export function expectedSubject(repo: Repo, kind: string, id: string, rec: AnyRecord) {
  if (kind === "material") {
    return {
      spec: [repo.recordPaths[id]],
      sources: (rec.sources ?? []).map((s: any) => String(s.path)),
      previews: expectedPreviewPaths(rec),
      materials: [] as string[],
      compared_with: [] as string[],
    };
  }
  if (kind === "glyph-proposal") {
    return {
      spec: [repo.proposalPaths[id]],
      sources: [] as string[],
      previews: expectedPreviewPaths(rec),
      materials: (rec.parts ?? []).map((p: any) => String(p.asset)),
      compared_with: Object.keys(repo.proposals)
        .filter((pid) => pid !== id && repo.proposals[pid].target_glyph === rec.target_glyph)
        .sort(),
    };
  }
  // world-layer
  return {
    spec: [repo.worldPaths[id]],
    sources: (rec.sources ?? []).map((s: any) => String(s.path)),
    previews: expectedPreviewPaths(rec),
    materials: (rec.materials ?? []).map((m: any) => String(m)),
    compared_with: [] as string[],
  };
}

function shaOf(repo: Repo, path: string): string | null {
  const bytes = repo.readBytes(path);
  return bytes ? sha256(bytes) : null;
}

function checkSubjectIntegrity(repo: Repo, file: string, evalRec: AnyRecord, kind: string, id: string, issues: Issue[], code: string) {
  const subj = evalRec.subject ?? {};
  const expected = expectedSubject(repo, kind, id, recById(repo, id)!.rec);

  // spec must contain exactly the record path with matching sha
  const specEntries = subj.spec ?? [];
  const specPaths = specEntries.map((e: any) => String(e.path)).sort();
  if (!sameSet(specPaths, expected.spec.sort())) {
    issues.push({
      code,
      severity: "error",
      file,
      message: `subject.spec does not match current record file (expected ${expected.spec.join(", ")})`,
    });
  }
  for (const e of specEntries) {
    const s = shaOf(repo, String(e.path));
    if (s === null || s !== e.sha256) {
      issues.push({ code, severity: "error", file, message: `subject.spec sha256 mismatch for ${e.path}` });
    }
  }

  // sources
  const srcEntries = subj.sources ?? [];
  const srcPaths = subjectPathSet(srcEntries);
  if (!sameSet(srcPaths, expected.sources.slice().sort())) {
    issues.push({
      code,
      severity: "error",
      file,
      message: `subject.sources set differs from current record.sources (added/deleted references)`,
    });
  }
  for (const e of srcEntries) {
    const s = shaOf(repo, String(e.path));
    if (s === null || s !== e.sha256) {
      issues.push({ code, severity: "error", file, message: `subject.sources sha256 mismatch for ${e.path}` });
    }
  }

  // previews
  const prevEntries = subj.previews ?? [];
  const prevPaths = subjectPathSet(prevEntries);
  if (!sameSet(prevPaths, expected.previews.slice().sort())) {
    issues.push({
      code,
      severity: "error",
      file,
      message: `subject.previews set differs from current record.preview (added/deleted references)`,
    });
  }
  for (const e of prevEntries) {
    const s = shaOf(repo, String(e.path));
    if (s === null || s !== e.sha256) {
      issues.push({ code, severity: "error", file, message: `subject.previews sha256 mismatch for ${e.path}` });
    }
  }

  // constituent materials (proposal / world)
  const matEntries = subj.materials ?? [];
  const matIds = matEntries.map((m: any) => String(m.id)).sort();
  if (!sameSet(matIds, expected.materials.slice().sort())) {
    issues.push({
      code,
      severity: "error",
      file,
      message: `subject.materials set differs from current constituent materials`,
    });
  }
  for (const m of matEntries) {
    const p = repo.recordPaths[String(m.id)];
    const s = p ? shaOf(repo, p) : null;
    if (s === null || s !== m.sha256) {
      issues.push({ code, severity: "error", file, message: `subject.materials sha256 mismatch for ${m.id}` });
    }
  }

  // compared_with is checked as C13 in the evaluation loop (kept separate so
  // the failure code names the distinctness comparison explicitly).
}


/**
 * The keys a YAML file repeats inside one mapping.
 *
 * A YAML mapping with the same key twice parses to the LAST value and says
 * nothing about the first. That is how a record ends up carrying one
 * material's name and another material's spec: the file reads as correct and is
 * not. The repeat has to be found in the text, not in the parse.
 *
 * Only the top level of the document is scanned -- that is where a record's
 * schema lives, and where the duplication was found.
 */
/**
 * Every key repeated in the SAME mapping.
 *
 * A YAML mapping with the same key twice parses to the LAST value and says
 * nothing. That is how a record can carry one material's name and another
 * material's spec: the file looks right and is not. The duplicate has to be
 * found in the text, not in the parse.
 *
 * The check follows the indentation, so a nested mapping is checked too: a
 * record whose `subjects:` list carries two `subject:` keys is as broken as
 * one whose top level repeats `name:`, and both parse silently.
 */
export function duplicateTopLevelKeys(text: string): string[] {
  const dups = new Set<string>();
  /** the mappings currently open, innermost last */
  const stack: { column: number; keys: Set<string> }[] = [];
  for (const raw of text.split(String.fromCharCode(10))) {
    if (!raw.trim() || raw.trimStart().startsWith("#")) continue;
    const m = /^(\s*)(-\s+)?([A-Za-z_][A-Za-z0-9_]*):(?:\s|$)/.exec(raw);
    if (!m) continue;
    const dash = Boolean(m[2]);
    // A list item's keys sit two columns right of its dash, so
    //   - kind: a
    //     path: b
    // are one mapping, and a second dash starts a NEW one.
    const column = m[1].length + (dash ? 2 : 0);
    const key = m[3];
    while (stack.length && stack[stack.length - 1].column > column) stack.pop();
    const top = stack[stack.length - 1];
    if (dash) {
      // a dash opens a fresh mapping, replacing the previous item's
      if (top && top.column === column) stack.pop();
      stack.push({ column, keys: new Set([key]) });
      continue;
    }
    if (top && top.column === column) {
      // the same mapping: a repeated key here parses to the last value
      if (top.keys.has(key)) dups.add(key);
      top.keys.add(key);
    } else {
      stack.push({ column, keys: new Set([key]) });
    }
  }
  return [...dups];
}

export function validateRepo(repo: Repo): Issue[] {
  const issues: Issue[] = [];

  const allUnits = [
    ...Object.entries(repo.records).map(([id, rec]) => ({ id, rec, path: repo.recordPaths[id], kind: "material" })),
    ...Object.entries(repo.proposals).map(([id, rec]) => ({ id, rec, path: repo.proposalPaths[id], kind: "glyph-proposal" })),
    ...Object.entries(repo.worlds).map(([id, rec]) => ({ id, rec, path: repo.worldPaths[id], kind: "world-layer" })),
  ];

  const required: Record<string, string[]> = {
    material: ["id", "kind", "name", "created", "updated", "status", "produced_by", "intent", "preview", "sources"],
    "glyph-proposal": ["id", "kind", "name", "target_glyph", "glyph_scope", "approach_key", "status", "produced_by", "created", "updated", "parts", "preview"],
    "world-layer": ["id", "kind", "name", "status", "produced_by", "created", "updated", "intent", "media", "materials", "preview"],
  };

  for (const { id, rec, path, kind } of allUnits) {
    // C17 duplicate keys in the raw YAML.
    //
    // A YAML mapping with the same key twice parses to the LAST value and
    // says nothing. That is how a record can carry one material's name and
    // another material's spec: the file looks right and is not. The duplicate
    // has to be found in the text, not in the parse.
    let raw = "";
    try {
      raw = readFileSync(path, "utf8");
    } catch {
      // an in-memory fixture has no file to read; the check needs the text
    }
    for (const dup of duplicateTopLevelKeys(raw)) {
      issues.push({ code: "C17", severity: "error", file: path, message: `duplicate key '${dup}' in the same mapping` });
    }
    // C1 required keys / closed sets
    for (const k of required[kind]) {
      if (!(k in rec)) issues.push({ code: "C1", severity: "error", file: path, message: `missing required key '${k}'` });
    }
    if (!KIND.has(String(rec.kind))) {
      issues.push({ code: "C1", severity: "error", file: path, message: `invalid kind '${rec.kind}'` });
    }
    if (!STATUS.has(String(rec.status))) {
      issues.push({ code: "C1", severity: "error", file: path, message: `invalid status '${rec.status}'` });
    }

    // Status-dependent content requirements (§8.2 / §8.3).
    if (kind === "material" && rec.status === "prototyped") {
      for (const k of ["form", "local_composition", "standalone_criteria"]) {
        if (!rec[k] || (Array.isArray(rec[k]) && rec[k].length === 0)) {
          issues.push({ code: "C1", severity: "error", file: path, message: `status prototyped requires '${k}'` });
        }
      }
      if (!rec.preview?.still) {
        issues.push({ code: "C1", severity: "error", file: path, message: `status prototyped requires preview.still` });
      }
      if ((rec.sources ?? []).length === 0) {
        issues.push({ code: "C1", severity: "error", file: path, message: `status prototyped requires sources` });
      }
    }
    if (kind === "glyph-proposal") {
      if (!GLYPHS.includes(String(rec.target_glyph))) {
        issues.push({ code: "C1", severity: "error", file: path, message: `target_glyph '${rec.target_glyph}' is not one of the 11 glyphs` });
      }
      if (!["whole", "parts"].includes(String(rec.glyph_scope))) {
        issues.push({ code: "C1", severity: "error", file: path, message: `invalid glyph_scope '${rec.glyph_scope}'` });
      }
      if (rec.glyph_scope === "parts" && typeof rec.coverage_complete !== "boolean") {
        issues.push({ code: "C1", severity: "error", file: path, message: `glyph_scope: parts requires boolean coverage_complete` });
      }
      if (rec.status === "prototyped" && !rec.preview?.still) {
        issues.push({ code: "C1", severity: "error", file: path, message: `status prototyped requires preview.still (correspondence diagram)` });
      }
    }

    // C2 unknown keys
    const allowed = recordKindLocation(kind).keys;
    for (const k of Object.keys(rec)) {
      if (!allowed.has(k)) issues.push({ code: "C2", severity: "error", file: path, message: `unknown key '${k}'` });
    }

    // C3 id / canonical path
    if (!ID_RE.test(String(rec.id))) {
      issues.push({ code: "C3", severity: "error", file: path, message: `invalid id format '${rec.id}'` });
    }
    const expectedPath = expectedRecordPath(kind, String(rec.id ?? id), rec);
    if (expectedPath && path !== expectedPath) {
      issues.push({ code: "C3", severity: "error", file: path, message: `file is not at canonical path '${expectedPath}'` });
    }
    if (kind === "glyph-proposal") {
      const { glyph } = proposalParts(String(rec.id ?? id));
      if (glyph && glyph !== String(rec.target_glyph)) {
        issues.push({ code: "C3", severity: "error", file: path, message: `id glyph '${glyph}' does not match target_glyph '${rec.target_glyph}'` });
      }
    }

    // C4 referenced evidence / previews / sources exist
    for (const p of expectedPreviewPaths(rec)) {
      if (!repo.exists(p)) {
        issues.push({ code: "C4", severity: "error", file: path, message: `preview file does not exist: ${p}` });
      } else {
        const bytes = repo.readBytes(p);
        if (bytes && bytes.length > 2 * 1024 * 1024) {
          issues.push({ code: "C4", severity: "error", file: path, message: `preview exceeds 2MB limit: ${p}` });
        }
      }
    }
    for (const s of rec.sources ?? []) {
      if (!repo.exists(String(s.path))) issues.push({ code: "C4", severity: "error", file: path, message: `source file does not exist: ${s.path}` });
      if (!hasLfsPattern(repo, String(s.path))) {
        issues.push({ code: "C11", severity: "error", file: path, message: `LFS-tracked binary not declared in .gitattributes: ${s.path}` });
      }
    }

    // C10 referenced material ids exist
    if (kind === "glyph-proposal") {
      for (const part of rec.parts ?? []) {
        if (!repo.records[String(part.asset)]) {
          issues.push({ code: "C10", severity: "error", file: path, message: `unknown constituent material '${part.asset}'` });
        }
      }
    }
    if (kind === "world-layer") {
      for (const m of rec.materials ?? []) {
        if (!repo.records[String(m)]) {
          issues.push({ code: "C10", severity: "error", file: path, message: `unknown constituent material '${m}'` });
        }
      }
    }
  }

  // C8 / C9: same glyph proposals must not share material sets / approach_key
  const byGlyph: Record<string, { id: string; rec: AnyRecord; path: string }[]> = {};
  for (const [id, rec] of Object.entries(repo.proposals)) {
    const g = String(rec.target_glyph ?? "");
    (byGlyph[g] ??= []).push({ id, rec, path: repo.proposalPaths[id] });
  }
  for (const [glyph, list] of Object.entries(byGlyph)) {
    // Only proposals old enough to be counted are compared. Exploring ideas are
    // not blocked from converging on a similar approach_key.
    const active = list.filter((x) => String(x.rec.status) === "prototyped");
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        const a = active[i];
        const b = active[j];
        const setA = (a.rec.parts ?? []).map((p: any) => String(p.asset)).sort();
        const setB = (b.rec.parts ?? []).map((p: any) => String(p.asset)).sort();
        if (setA.length > 0 && sameSet(setA, setB)) {
          issues.push({ code: "C8", severity: "error", file: a.path, message: `proposals '${a.id}' and '${b.id}' share the same material set (glyph ${glyph})` });
        }
        if (String(a.rec.approach_key) === String(b.rec.approach_key)) {
          issues.push({ code: "C9", severity: "error", file: a.path, message: `proposals '${a.id}' and '${b.id}' share approach_key '${a.rec.approach_key}' (glyph ${glyph})` });
        }
      }
    }
  }

  // Evaluation checks
  for (const [unit, ev] of Object.entries(repo.evaluations)) {
    const file = repo.evalPaths[unit];
    const target = recById(repo, unit);
    if (!target) {
      issues.push({ code: "C10", severity: "error", file, message: `evaluation unit '${unit}' does not exist` });
      continue;
    }
    // C1 / C2
    for (const k of ["unit", "unit_kind", "evaluator", "produced_by", "evaluated_at", "subject", "axes", "handoff"]) {
      if (!(k in ev)) issues.push({ code: "C1", severity: "error", file, message: `missing required key '${k}'` });
    }
    for (const k of Object.keys(ev)) {
      if (!EVAL_KEYS.has(k)) issues.push({ code: "C2", severity: "error", file, message: `unknown key '${k}'` });
    }
    // C3
    if (!ID_RE.test(String(ev.unit))) {
      issues.push({ code: "C3", severity: "error", file, message: `invalid unit id '${ev.unit}'` });
    }
    const expectedEval = evalRelPath(String(ev.unit_kind ?? target.kind), String(ev.unit ?? unit), target.rec);
    if (file !== expectedEval) {
      issues.push({ code: "C3", severity: "error", file, message: `evaluation is not at canonical path '${expectedEval}'` });
    }
    if (String(ev.unit_kind) !== target.kind) {
      issues.push({ code: "C12", severity: "error", file, message: `unit_kind '${ev.unit_kind}' does not match record kind '${target.kind}'` });
    }

    // C7 self-evaluation -> warning, excluded (does not fail validation)
    if (String(ev.evaluator) === String(ev.produced_by)) {
      issues.push({ code: "C7", severity: "warning", file, message: `self-evaluated (evaluator == produced_by); excluded from counts` });
    }

    const kind = target.kind;
    const requiredAxes = axesFor(kind);
    const axes = ev.axes ?? {};
    for (const axis of requiredAxes) {
      const a = axes[axis];
      if (!a) {
        issues.push({ code: "C14", severity: "error", file, message: `axis '${axis}' missing (treated as 未評価, excluded)` });
        continue;
      }
      if (a.verdict === "該当なし") {
        if (!a.reason) {
          issues.push({ code: "C14", severity: "error", file, message: `axis '${axis}' is 該当なし without reason` });
        }
        if (isCoreAxis(kind, axis)) {
          issues.push({ code: "C14", severity: "error", file, message: `core axis '${axis}' cannot be 該当なし` });
        }
      }
      // C6 method / axis-kind coherence
      if (!["still", "frames", "video"].includes(String(a.method))) {
        issues.push({ code: "C6", severity: "error", file, message: `axis '${axis}' has invalid method '${a.method}' (still|frames|video)` });
      }
      if (MOTION_AXES.has(axis) && a.verdict !== "該当なし") {
        if (!["frames", "video"].includes(String(a.method))) {
          issues.push({ code: "C6", severity: "error", file, message: `motion axis '${axis}' requires method frames|video, got '${a.method}'` });
        }
      }
      if (!["成立", "不成立", "該当なし", "未評価"].includes(String(a.verdict))) {
        issues.push({ code: "C1", severity: "error", file, message: `axis '${axis}' has invalid verdict '${a.verdict}'` });
      }
      // C5 成立 evidence
      if (a.verdict === "成立") {
        if (!a.observation) issues.push({ code: "C5", severity: "error", file, message: `axis '${axis}' 成立 without observation` });
        if (!a.method) issues.push({ code: "C5", severity: "error", file, message: `axis '${axis}' 成立 without method` });
        const evs = a.evidence ?? [];
        if (evs.length === 0) issues.push({ code: "C5", severity: "error", file, message: `axis '${axis}' 成立 without evidence` });
        for (const e of evs) {
          if (!repo.exists(String(e.path))) {
            issues.push({ code: "C4", severity: "error", file, message: `evidence file does not exist: ${e.path}` });
          } else {
            const s = shaOf(repo, String(e.path));
            if (s !== e.sha256) issues.push({ code: "C5", severity: "error", file, message: `evidence sha256 mismatch for ${e.path}` });
          }
        }
      }
    }

    // C12 / C13 subject integrity
    checkSubjectIntegrity(repo, file, ev, kind, unit, issues, "C12");

    // C13 explicit: distinctness compared_with set + hashes
    if (kind === "glyph-proposal") {
      const expected = expectedSubject(repo, kind, unit, target.rec).compared_with;
      const actual = (ev.subject?.compared_with ?? []).map((c: any) => String(c.proposal)).sort();
      if (!sameSet(actual, expected.slice().sort())) {
        issues.push({ code: "C13", severity: "error", file, message: `distinctness compared_with does not match current same-glyph proposal set` });
      }
      for (const c of ev.subject?.compared_with ?? []) {
        const p = repo.proposalPaths[String(c.proposal)];
        const s = p ? shaOf(repo, p) : null;
        if (s === null || s !== c.sha256) {
          issues.push({ code: "C13", severity: "error", file, message: `compared_with sha256 mismatch for ${c.proposal}` });
        }
      }
    }

    // C15 handoff verified claims
    if (ev.handoff?.readiness === "verified") {
      if (kind !== "material") {
        issues.push({ code: "C15", severity: "error", file, message: `handoff.readiness verified is only valid for material units` });
      } else {
        const dels = (target.rec.deliverables ?? []).filter((d: any) => d.obtain?.verified === true && d.obtain?.evidence);
        if (dels.length === 0) {
          issues.push({ code: "C15", severity: "error", file, message: `handoff verified without a deliverable whose obtain.verified=true and evidence is set` });
        }
        if (!ev.handoff?.checked_by || !ev.handoff?.checked_at) {
          issues.push({ code: "C15", severity: "error", file, message: `handoff verified without checked_by/checked_at` });
        }
        if (!(ev.handoff?.evidence ?? []).length) {
          issues.push({ code: "C15", severity: "error", file, message: `handoff verified without evidence` });
        }
        for (const e of ev.handoff?.evidence ?? []) {
          if (!repo.exists(String(e.path))) {
            issues.push({ code: "C15", severity: "error", file, message: `handoff evidence file does not exist: ${e.path}` });
          }
        }
      }
    }
  }

  // C16 AE execution claims
  for (const [id, rec] of Object.entries(repo.records)) {
    const file = repo.recordPaths[id];
    const ae = String(rec.ae_execution ?? "");
    if (!["not-applicable", "unverified", "verified"].includes(ae)) {
      issues.push({ code: "C16", severity: "error", file, message: `invalid ae_execution '${ae}'` });
    }
    if (ae === "verified") {
      const ev = rec.ae_evidence ?? [];
      if (!ev.length) {
        issues.push({ code: "C16", severity: "error", file, message: `ae_execution: verified without ae_evidence (AE machine evidence required)` });
      }
      for (const e of ev) {
        if (!repo.exists(String(e.path))) {
          issues.push({ code: "C16", severity: "error", file, message: `AE evidence file does not exist: ${e.path}` });
        } else if (shaOf(repo, String(e.path)) !== e.sha256) {
          issues.push({ code: "C16", severity: "error", file, message: `AE evidence sha256 mismatch for ${e.path}` });
        }
      }
    }
  }

  // C12/C13 are recorded as warnings: a stale evaluation is excluded from
  // counts, but it must not block a normal asset/prototype PR (§10.3). The
  // exploration-complete gate is what fails on missing valid evaluations.
  for (const i of issues) {
    if (i.code === "C12" || i.code === "C13") i.severity = "warning";
  }

  return issues;
}

// ---------- Coverage ----------

function axisPasses(ev: AnyRecord, kind: string, axis: string): boolean {
  const a = (ev.axes ?? {})[axis];
  if (!a) return false;
  if (a.verdict === "成立") return true;
  if (a.verdict === "該当なし") {
    return !!a.reason && !isCoreAxis(kind, axis);
  }
  return false; // 不成立 / 未評価
}

export function isSelfEvaluated(ev: AnyRecord): boolean {
  return String(ev.evaluator) === String(ev.produced_by);
}

export function isStale(repo: Repo, unit: string): boolean {
  const ev = repo.evaluations[unit];
  if (!ev) return true;
  const target = recById(repo, unit);
  if (!target) return true;
  if (String(ev.unit_kind) !== target.kind) return true;
  // reuse integrity by computing expected subject and comparing shas/sets
  const local: Issue[] = [];
  checkSubjectIntegrity(repo, repo.evalPaths[unit], ev, target.kind, unit, local, "C12");
  return local.length > 0;
}

function evalUsable(repo: Repo, unit: string): boolean {
  const ev = repo.evaluations[unit];
  if (!ev) return false;
  const target = recById(repo, unit);
  if (!target || String(ev.unit_kind) !== target.kind) return false;
  if (isSelfEvaluated(ev)) return false;
  if (isStale(repo, unit)) return false;
  return true;
}

function sameMaterialSet(a: AnyRecord, b: AnyRecord): boolean {
  const sa = (a.parts ?? []).map((p: any) => String(p.asset)).sort();
  const sb = (b.parts ?? []).map((p: any) => String(p.asset)).sort();
  if (sa.length === 0 || sa.length !== sb.length) return false;
  return sa.every((v, i) => v === sb[i]);
}

export function hasDuplicateMaterialSet(repo: Repo, id: string): boolean {
  const rec = repo.proposals[id];
  if (!rec) return false;
  return Object.keys(repo.proposals).some(
    (pid) =>
      pid !== id &&
      repo.proposals[pid].target_glyph === rec.target_glyph &&
      String(repo.proposals[pid].status) === "prototyped" &&
      sameMaterialSet(rec, repo.proposals[pid]),
  );
}

export function materialEstablished(repo: Repo, id: string): boolean {
  const rec = repo.records[id];
  if (!rec) return false;
  if (String(rec.status) === "idea") return false;
  const ev = repo.evaluations[id];
  if (!evalUsable(repo, id)) return false;
  return MATERIAL_AXES.every((axis) => axisPasses(ev, "material", axis));
}

export function proposalEstablished(repo: Repo, id: string): boolean {
  const rec = repo.proposals[id];
  if (!rec) return false;
  if (String(rec.status) !== "prototyped") return false;
  if (String(rec.glyph_scope) === "parts" && rec.coverage_complete !== true) return false;
  if (hasDuplicateMaterialSet(repo, id)) return false;
  if (!evalUsable(repo, id)) return false;
  const ev = repo.evaluations[id];
  if (!PROPOSAL_AXES.every((axis) => axisPasses(ev, "glyph-proposal", axis))) return false;
  for (const part of rec.parts ?? []) {
    if (!materialEstablished(repo, String(part.asset))) return false;
  }
  return true;
}

export function worldEstablished(repo: Repo, id: string): boolean {
  const rec = repo.worlds[id];
  if (!rec) return false;
  if (String(rec.status) === "idea") return false;
  if (!evalUsable(repo, id)) return false;
  const ev = repo.evaluations[id];
  if (!WORLD_AXES.every((axis) => axisPasses(ev, "world-layer", axis))) return false;
  for (const m of rec.materials ?? []) {
    if (!materialEstablished(repo, String(m))) return false;
  }
  return true;
}

export function productionComplete(repo: Repo, id: string): boolean {
  const rec = repo.records[id];
  if (!rec) return false;
  const ae = String(rec.ae_execution ?? "");
  if (ae === "unverified") return false;
  if (!materialEstablished(repo, id)) return false;
  const dels = (rec.deliverables ?? []).filter((d: any) => d.obtain?.verified === true && d.obtain?.evidence);
  return dels.length > 0;
}

export function handoffComplete(repo: Repo, id: string): boolean {
  if (!productionComplete(repo, id)) return false;
  const ev = repo.evaluations[id];
  return ev?.handoff?.readiness === "verified";
}

export interface CoverageReport {
  glyphs: Record<string, { counted_proposals: string[]; count: number; complete: boolean; shortfall: number }>;
  glyphIndependent: string[];
  worldMaterials: string[];
  worldLayers: string[];
  world_media: string[];
  handoff: {
    materials: number;
    production_complete: number;
    handoff_complete: number;
    items: Record<string, { material: boolean; production: boolean; handoff: boolean; ae_execution: string }>;
  };
  all_complete: boolean;
  warnings: string[];
}

export function computeCoverage(repo: Repo): CoverageReport {
  const glyphs: CoverageReport["glyphs"] = {};
  for (const g of GLYPHS) {
    const counted = Object.keys(repo.proposals).filter(
      (id) => repo.proposals[id].target_glyph === g && proposalEstablished(repo, id),
    );
    glyphs[g] = { counted_proposals: counted, count: counted.length, complete: counted.length >= 3, shortfall: Math.max(0, 3 - counted.length) };
  }

  const glyphIndependent = Object.keys(repo.records).filter((id) => {
    const role = repo.records[id].role ?? [];
    return Array.isArray(role) && role.includes("glyph-independent") && materialEstablished(repo, id);
  });

  const worldMaterials = Object.keys(repo.records).filter((id) => {
    const role = repo.records[id].role ?? [];
    return Array.isArray(role) && role.includes("world-structure") && materialEstablished(repo, id);
  });

  const worldLayers = Object.keys(repo.worlds).filter((id) => worldEstablished(repo, id));

  // The world layers must not all sit in one expression medium: one world
  // layer is not completion. The count itself is NOT fixed here — the owner
  // has not set a minimum — so what is required is that the exploration does
  // not collapse into a single medium.
  const worldMedia = new Set<string>();
  for (const id of worldLayers) {
    for (const m of (repo.worlds[id].media ?? []) as string[]) worldMedia.add(String(m));
  }

  const items: CoverageReport["handoff"]["items"] = {};
  let pc = 0;
  let hc = 0;
  for (const id of Object.keys(repo.records)) {
    const mat = materialEstablished(repo, id);
    const prod = productionComplete(repo, id);
    const hand = handoffComplete(repo, id);
    if (prod) pc++;
    if (hand) hc++;
    items[id] = { material: mat, production: prod, handoff: hand, ae_execution: String(repo.records[id].ae_execution ?? "") };
  }

  const warnings: string[] = [];
  for (const g of GLYPHS) {
    if (!glyphs[g].complete) warnings.push(`glyph ${g}: ${glyphs[g].count}/3 expression_established`);
  }
  for (const id of Object.keys(repo.evaluations)) {
    if (isStale(repo, id)) warnings.push(`evaluation ${id}: stale (not counted)`);
  }

  return {
    glyphs,
    glyphIndependent,
    worldMaterials,
    worldLayers,
    world_media: [...worldMedia].sort(),
    handoff: { materials: Object.keys(repo.records).length, production_complete: pc, handoff_complete: hc, items },
    all_complete:
      GLYPHS.every((g) => glyphs[g].complete) &&
      glyphIndependent.length > 0 &&
      worldMaterials.length > 0 &&
      worldLayers.length > 0 &&
      worldMedia.size > 1,
    warnings,
  };
}
