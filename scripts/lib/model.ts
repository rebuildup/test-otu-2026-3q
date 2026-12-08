// Shared model for records, evaluations, validator and coverage.
// No external dependencies. YAML parsing uses Bun.YAML.

import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, posix, relative, extname, basename } from "node:path";

export const GLYPHS = ["期", "末", "試", "験", "お", "疲", "れ", "様", "で", "し", "た"] as const;

export const STATUS = new Set(["idea", "exploring", "prototyped"]);
export const KIND = new Set(["material", "glyph-proposal", "world-layer"]);

export const MATERIAL_AXES = [
  "form",
  "composition",
  "motion",
  "design",
  "motif-embedding",
  "independence",
] as const;
export const PROPOSAL_AXES = ["correspondence", "glyph-fit", "distinctness"] as const;
export const WORLD_AXES = [
  "visual-hierarchy",
  "information-density",
  "scale-relations",
  "motion-relation",
  "independence",
  "spatial-composition",
] as const;

// Core axes may never be marked 該当なし.
export const CORE_AXES: Record<string, string[]> = {
  material: ["form", "composition", "design", "independence"],
  "glyph-proposal": ["correspondence", "glyph-fit", "distinctness"],
  "world-layer": [
    "visual-hierarchy",
    "information-density",
    "scale-relations",
    "independence",
    "spatial-composition",
  ],
};

// Axes that require motion evidence (frames/video) when applicable.
export const MOTION_AXES = new Set(["motion", "motion-relation"]);

export const LFS_PATTERNS: Record<string, boolean> = {
  ".blend": true,
  ".aep": true,
  ".aepx": true,
  ".psd": true,
};

export const MATERIAL_KEYS = new Set([
  "id",
  "kind",
  "name",
  "created",
  "updated",
  "status",
  "produced_by",
  "intent",
  "subjects",
  "role",
  "media",
  "form_properties",
  "motion_properties",
  "form",
  "motion",
  "local_composition",
  "standalone_criteria",
  "parameters",
  "output_conditions",
  "sources",
  "preview",
  "deliverables",
  "regenerate",
  "ae_execution",
  "ae_evidence",
  "constraints",
  "usage",
]);

export const PROPOSAL_KEYS = new Set([
  "id",
  "kind",
  "name",
  "target_glyph",
  "glyph_scope",
  "coverage_complete",
  "abstraction",
  "parts",
  "approach_key",
  "status",
  "produced_by",
  "created",
  "updated",
  "preview",
  "standalone_criteria",
  "notes",
  "intent",
]);

export const WORLD_KEYS = new Set([
  "id",
  "kind",
  "name",
  "status",
  "produced_by",
  "created",
  "updated",
  "intent",
  "media",
  "space",
  "materials",
  "standalone_criteria",
  "output_conditions",
  "sources",
  "preview",
  "deliverables",
  "regenerate",
  "ae_execution",
  "ae_evidence",
  "constraints",
  "usage",
]);

export const EVAL_KEYS = new Set([
  "unit",
  "unit_kind",
  "evaluator",
  "produced_by",
  "evaluated_at",
  "subject",
  "axes",
  "handoff",
]);

export type AnyRecord = Record<string, any>;

export interface Repo {
  records: Record<string, AnyRecord>;
  recordPaths: Record<string, string>;
  proposals: Record<string, AnyRecord>;
  proposalPaths: Record<string, string>;
  worlds: Record<string, AnyRecord>;
  worldPaths: Record<string, string>;
  evaluations: Record<string, AnyRecord>;
  evalPaths: Record<string, string>;
  readBytes(rel: string): Uint8Array | null;
  exists(rel: string): boolean;
  gitattributes: string;
}

export function sha256(bytes: Uint8Array): string {
  return new Bun.CryptoHasher("sha256").update(bytes).digest("hex");
}

export function parseYaml(text: string): AnyRecord {
  const parsed = (Bun as any).YAML.parse(text);
  return parsed ?? {};
}

function loadYamlDir(root: string, dir: string): { byId: Record<string, AnyRecord>; paths: Record<string, string> } {
  const byId: Record<string, AnyRecord> = {};
  const paths: Record<string, string> = {};
  const abs = join(root, dir);
  if (!existsSync(abs)) return { byId, paths };
  for (const name of readdirSync(abs)) {
    if (!name.endsWith(".yaml") && !name.endsWith(".yml")) continue;
    const rel = posix.join(dir, name);
    const text = readFileSync(join(root, rel), "utf8");
    const rec = parseYaml(text);
    const id = String(rec.id ?? rec.unit ?? basename(name, extname(name)));
    byId[id] = rec;
    paths[id] = rel;
  }
  return { byId, paths };
}

export function loadRepo(root: string): Repo {
  const records = loadYamlDir(root, "assets/records");
  const proposals = loadYamlDir(root, "assets/proposals");
  const worlds = loadYamlDir(root, "assets/worlds");
  const evaluations = loadYamlDir(root, "assets/evaluations");
  let gitattributes = "";
  const ga = join(root, ".gitattributes");
  if (existsSync(ga)) gitattributes = readFileSync(ga, "utf8");
  return {
    records: records.byId,
    recordPaths: records.paths,
    proposals: proposals.byId,
    proposalPaths: proposals.paths,
    worlds: worlds.byId,
    worldPaths: worlds.paths,
    evaluations: evaluations.byId,
    evalPaths: evaluations.paths,
    readBytes(rel: string) {
      const abs = join(root, rel);
      if (!existsSync(abs) || !statSync(abs).isFile()) return null;
      return new Uint8Array(readFileSync(abs));
    },
    exists(rel: string) {
      const abs = join(root, rel);
      return existsSync(abs) && statSync(abs).isFile();
    },
    gitattributes,
  };
}

// In-memory repo factory for tests / fixtures.
export function makeRepo(input: {
  records?: Record<string, AnyRecord>;
  proposals?: Record<string, AnyRecord>;
  worlds?: Record<string, AnyRecord>;
  evaluations?: Record<string, AnyRecord>;
  files?: Record<string, Uint8Array | string>;
  gitattributes?: string;
}): Repo {
  const files = new Map<string, Uint8Array>();
  for (const [k, v] of Object.entries(input.files ?? {})) {
    files.set(k, typeof v === "string" ? new TextEncoder().encode(v) : v);
  }
  const records = input.records ?? {};
  const proposals = input.proposals ?? {};
  const worlds = input.worlds ?? {};
  const evaluations = input.evaluations ?? {};
  const recordPaths: Record<string, string> = {};
  for (const id of Object.keys(records)) recordPaths[id] = `assets/records/${id}.yaml`;
  const proposalPaths: Record<string, string> = {};
  for (const id of Object.keys(proposals)) proposalPaths[id] = `assets/proposals/${id}.yaml`;
  const worldPaths: Record<string, string> = {};
  for (const id of Object.keys(worlds)) worldPaths[id] = `assets/worlds/${id}.yaml`;
  const evalPaths: Record<string, string> = {};
  for (const id of Object.keys(evaluations)) evalPaths[id] = `assets/evaluations/${id}.yaml`;
  return {
    records,
    recordPaths,
    proposals,
    proposalPaths,
    worlds,
    worldPaths,
    evaluations,
    evalPaths,
    readBytes(rel) {
      return files.get(rel) ?? null;
    },
    exists(rel) {
      return files.has(rel);
    },
    gitattributes: input.gitattributes ?? "",
  };
}

export function kindOf(rec: AnyRecord): string {
  return String(rec.kind ?? "");
}

export function axesFor(kind: string): readonly string[] {
  if (kind === "material") return MATERIAL_AXES;
  if (kind === "glyph-proposal") return PROPOSAL_AXES;
  if (kind === "world-layer") return WORLD_AXES;
  return [];
}

export function isCoreAxis(kind: string, axis: string): boolean {
  return (CORE_AXES[kind] ?? []).includes(axis);
}

export function evalUnitKind(evaluation: AnyRecord): string {
  return String(evaluation.unit_kind ?? "");
}

export function subjectEntries(evaluation: AnyRecord): { path: string; sha256?: string }[] {
  const s = evaluation.subject ?? {};
  const out: { path: string; sha256?: string }[] = [];
  for (const key of ["sources", "spec", "previews"]) {
    for (const e of s[key] ?? []) {
      if (e?.path) out.push({ path: String(e.path), sha256: e.sha256 });
    }
  }
  return out;
}
