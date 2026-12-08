// Test helpers: build in-memory repos and evaluation records that satisfy the
// mechanical parts of the schema, then vary one thing per test.
import {
  makeRepo,
  sha256,
  productionRecordPath,
  proposalRecordPath,
  proposalPreviewPath,
  materialPreviewDir,
  worldPreviewDir,
  evalRelPath,
  type AnyRecord,
  type Repo,
} from "../scripts/lib/model";
import { expectedSubject } from "../scripts/lib/check";

const enc = new TextEncoder();

export const STILL = "assets/previews/_evidence/still.png";
export const VIDEO = "assets/previews/_evidence/motion.mp4";

export const DEFAULT_GITATTRIBUTES = [
  "*.blend filter=lfs diff=lfs merge=lfs -text",
  "*.aep filter=lfs diff=lfs merge=lfs -text",
  "*.aepx filter=lfs diff=lfs merge=lfs -text",
  "*.psd filter=lfs diff=lfs merge=lfs -text",
  "*.md text eol=lf",
].join("\n");

export function recText(rec: AnyRecord): string {
  return JSON.stringify(rec, null, 2);
}

export function recSha(rec: AnyRecord): string {
  return sha256(enc.encode(recText(rec)));
}

interface RepoInput {
  records?: Record<string, AnyRecord>;
  proposals?: Record<string, AnyRecord>;
  worlds?: Record<string, AnyRecord>;
  evaluations?: Record<string, AnyRecord>;
  files?: Record<string, string>;
  omit?: string[];
}

export function makeTestRepo(input: RepoInput = {}): Repo {
  const records = input.records ?? {};
  const proposals = input.proposals ?? {};
  const worlds = input.worlds ?? {};
  const evaluations = input.evaluations ?? {};
  const files: Record<string, string> = {};

  for (const [id, rec] of Object.entries(records)) {
    files[productionRecordPath(id, rec)] = recText(rec);
    for (const s of rec.sources ?? []) files[String(s.path)] ??= `source:${s.path}`;
    for (const p of [rec.preview?.still, rec.preview?.video]) if (p) files[p] ??= `preview:${p}`;
    for (const e of rec.ae_evidence ?? []) if (e?.path) files[e.path] ??= `ae:${e.path}`;
  }
  for (const [id, rec] of Object.entries(proposals)) {
    files[proposalRecordPath(id)] = recText(rec);
    for (const p of [rec.preview?.still, rec.preview?.video]) if (p) files[p] ??= `preview:${p}`;
  }
  for (const [id, rec] of Object.entries(worlds)) {
    files[productionRecordPath(id, rec)] = recText(rec);
    for (const s of rec.sources ?? []) files[String(s.path)] ??= `source:${s.path}`;
    for (const p of [rec.preview?.still, rec.preview?.video]) if (p) files[p] ??= `preview:${p}`;
  }
  for (const [id, ev] of Object.entries(evaluations)) {
    const unit = String(ev.unit ?? id);
    const kind = String(ev.unit_kind ?? "");
    const target =
      kind === "material" ? records[unit] : kind === "world-layer" ? worlds[unit] : proposals[unit];
    files[evalRelPath(kind, unit, target)] = recText(ev);
    for (const e of ev.handoff?.evidence ?? []) if (e?.path) files[e.path] ??= `handoff:${e.path}`;
  }

  files[STILL] ??= "evidence:still";
  files[VIDEO] ??= "evidence:video";

  for (const p of input.omit ?? []) delete files[p];
  Object.assign(files, input.files ?? {});

  const byteFiles: Record<string, Uint8Array> = {};
  for (const [k, v] of Object.entries(files)) byteFiles[k] = enc.encode(v);

  return makeRepo({ records, proposals, worlds, evaluations, files: byteFiles, gitattributes: DEFAULT_GITATTRIBUTES });
}

export function materialRec(id: string, over: AnyRecord = {}): AnyRecord {
  return {
    id,
    kind: "material",
    name: `test material ${id}`,
    created: "2026-12-08",
    updated: "2026-12-08",
    status: "prototyped",
    produced_by: "agent:prod-01",
    intent: "test intent",
    subjects: [],
    role: ["glyph-independent"],
    media: ["3d"],
    form_properties: ["concrete"],
    motion_properties: ["dynamic"],
    form: "test form",
    motion: "test motion",
    local_composition: "test composition",
    standalone_criteria: ["stands alone"],
    parameters: [],
    output_conditions: { fps: 24, resolution: "640x360" },
    sources: [{ env: "blender", path: `production/blender/${id}/scene.blend` }],
    preview: {
      still: `${materialPreviewDir(id)}/still.png`,
      video: `${materialPreviewDir(id)}/motion.mp4`,
    },
    deliverables: [],
    regenerate: { command: "", verified: false },
    ae_execution: "not-applicable",
    ae_evidence: [],
    constraints: [],
    ...over,
  };
}

export function proposalRec(
  id: string,
  glyph: string,
  parts: string[],
  over: AnyRecord = {},
): AnyRecord {
  return {
    id,
    kind: "glyph-proposal",
    name: `test proposal ${id}`,
    target_glyph: glyph,
    glyph_scope: "whole",
    abstraction: "test abstraction",
    parts: parts.map((asset, i) => ({
      asset,
      region: `region ${i}`,
      contribution: `contribution ${i}`,
      role: i === 0 ? "primary" : "supporting",
    })),
    approach_key: `approach-${id}`,
    status: "prototyped",
    produced_by: "agent:prod-02",
    created: "2026-12-08",
    updated: "2026-12-08",
    preview: {
      still: proposalPreviewPath(id),
    },
    standalone_criteria: ["stands alone"],
    notes: "",
    ...over,
  };
}

export function worldRec(id: string, materials: string[], over: AnyRecord = {}): AnyRecord {
  return {
    id,
    kind: "world-layer",
    name: `test world ${id}`,
    status: "prototyped",
    produced_by: "agent:prod-03",
    created: "2026-12-08",
    updated: "2026-12-08",
    intent: "test world intent",
    media: ["2d"],
    space: "flat planes",
    materials,
    standalone_criteria: ["stands alone"],
    output_conditions: { fps: 24, resolution: "640x360" },
    sources: [{ env: "blender", path: `production/blender/${id}/scene.blend` }],
    preview: { still: `${worldPreviewDir(id)}/still.png`, video: `${worldPreviewDir(id)}/motion.mp4` },
    deliverables: [],
    regenerate: { command: "", verified: false },
    ae_execution: "not-applicable",
    ae_evidence: [],
    constraints: [],
    ...over,
  };
}

function shaOf(repo: Repo, path: string): string {
  const b = repo.readBytes(path);
  if (!b) throw new Error(`missing fixture file ${path}`);
  return sha256(b);
}

export interface EvalOptions {
  evaluator?: string;
  produced_by?: string;
  axes?: Record<string, AnyRecord>;
  handoff?: AnyRecord;
  subject?: AnyRecord;
  omitAxes?: string[];
}

export function buildEvaluation(
  repo: Repo,
  unit: string,
  kind: "material" | "glyph-proposal" | "world-layer",
  opts: EvalOptions = {},
): AnyRecord {
  const rec =
    kind === "material" ? repo.records[unit] : kind === "glyph-proposal" ? repo.proposals[unit] : repo.worlds[unit];
  const exp = expectedSubject(repo, kind, unit, rec);
  const subject = {
    sources: exp.sources.map((p) => ({ path: p, sha256: shaOf(repo, p) })),
    spec: exp.spec.map((p) => ({ path: p, sha256: shaOf(repo, p) })),
    previews: exp.previews.map((p) => ({ path: p, sha256: shaOf(repo, p) })),
    materials: exp.materials.map((id) => ({ id, sha256: shaOf(repo, repo.recordPaths[id]) })),
    compared_with: exp.compared_with.map((id) => ({ proposal: id, sha256: shaOf(repo, repo.proposalPaths[id]) })),
  };

  const stillEvidence = [{ path: STILL, sha256: shaOf(repo, STILL) }];
  const videoEvidence = [{ path: VIDEO, sha256: shaOf(repo, VIDEO) }];
  const ok = (method: "still" | "video") => ({
    verdict: "成立",
    method,
    observation: "observed",
    evidence: method === "still" ? stillEvidence : videoEvidence,
  });

  let defaultAxes: Record<string, AnyRecord>;
  if (kind === "material") {
    defaultAxes = {
      form: ok("still"),
      composition: ok("still"),
      motion: ok("video"),
      design: ok("still"),
      "motif-embedding": { verdict: "該当なし", method: "still", reason: "pure form" },
      independence: ok("still"),
    };
  } else if (kind === "glyph-proposal") {
    defaultAxes = { correspondence: ok("still"), "glyph-fit": ok("still"), distinctness: ok("still") };
  } else {
    defaultAxes = {
      "visual-hierarchy": ok("still"),
      "information-density": ok("still"),
      "scale-relations": ok("still"),
      "motion-relation": ok("video"),
      independence: ok("still"),
      "spatial-composition": ok("still"),
    };
  }

  for (const axis of opts.omitAxes ?? []) delete defaultAxes[axis];
  const axes = { ...defaultAxes, ...(opts.axes ?? {}) };

  return {
    unit,
    unit_kind: kind,
    evaluator: opts.evaluator ?? "agent:eval-01",
    produced_by: opts.produced_by ?? String(rec.produced_by),
    evaluated_at: "2026-12-08",
    subject: opts.subject ?? subject,
    axes,
    handoff: {
      readiness: "incomplete",
      reproducibility: "unverified",
      checked_by: null,
      checked_at: null,
      evidence: [],
      ...(opts.handoff ?? {}),
    },
  };
}

export function attachEvaluation(repo: Repo, ev: AnyRecord): void {
  repo.evaluations[ev.unit] = ev;
  const unit = String(ev.unit);
  const kind = String(ev.unit_kind ?? "");
  const target =
    kind === "material" ? repo.records[unit] : kind === "world-layer" ? repo.worlds[unit] : repo.proposals[unit];
  repo.evalPaths[unit] = evalRelPath(kind, unit, target);
}

export function errorCodes(issues: { code: string; severity: string }[]): string[] {
  return issues.filter((i) => i.severity === "error").map((i) => i.code);
}

export function codes(issues: { code: string }[]): string[] {
  return issues.map((i) => i.code);
}
