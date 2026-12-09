// Shared model for records, evaluations, validator and coverage.
// No external dependencies. YAML parsing uses Bun.YAML.

import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, posix, basename, dirname, extname } from "node:path";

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
  // which part of the character the material answers for, and the region the
  // character is set in live type outside it
  "substitution",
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
  evalDuplicates?: Record<string, string[]>;
  recordDuplicates?: Record<string, string[]>;
  proposalDuplicates?: Record<string, string[]>;
  worldDuplicates?: Record<string, string[]>;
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

function loadYamlTree(root: string, dir: string): {
  byId: Record<string, AnyRecord>;
  paths: Record<string, string>;
  duplicates: Record<string, string[]>;
} {
  const byId: Record<string, AnyRecord> = {};
  const paths: Record<string, string> = {};
  const seen: Record<string, string[]> = {};
  const abs = join(root, dir);
  if (!existsSync(abs)) return { byId, paths, duplicates: {} };
  const walk = (sub: string) => {
    for (const name of readdirSync(join(root, sub)).sort()) {
      const rel = posix.join(sub, name);
      const st = statSync(join(root, rel));
      if (st.isDirectory()) {
        walk(rel);
        continue;
      }
      if (!name.endsWith(".yaml") && !name.endsWith(".yml")) continue;
      const text = readFileSync(join(root, rel), "utf8");
      const rec = parseYaml(text);
      const fallback =
        basename(name) === "record.yaml" ? basename(dirname(rel)) : basename(name, extname(name));
      const id = String(rec.id ?? rec.unit ?? fallback);
      (seen[id] ??= []).push(rel);
      if (!(id in byId)) {
        byId[id] = rec;
        paths[id] = rel;
      }
    }
  };
  walk(dir);
  const duplicates: Record<string, string[]> = {};
  for (const [id, list] of Object.entries(seen)) {
    if (list.length > 1) duplicates[id] = list;
  }
  return { byId, paths, duplicates };
}

// ---- canonical unit path conventions (asset-spec.md) ----

export function envOf(rec: AnyRecord | undefined): string {
  return String(rec?.sources?.[0]?.env ?? "web");
}

// material / world-layer records live next to their production sources.
export function productionRecordPath(id: string, rec: AnyRecord): string {
  return `production/${envOf(rec)}/${id}/record.yaml`;
}

export function proposalParts(id: string): { glyph: string; slug: string } {
  const m = String(id).match(/^proposal-(.+?)-(.+)$/);
  return m ? { glyph: m[1], slug: m[2] } : { glyph: "", slug: String(id) };
}

const uscore = (s: string) => s.replaceAll("-", "_");

export function proposalRecordPath(id: string): string {
  const { glyph, slug } = proposalParts(id);
  return `assets/proposals/${glyph}/${uscore(slug)}.yaml`;
}

export function proposalPreviewPath(id: string): string {
  const { glyph, slug } = proposalParts(id);
  return `assets/previews/proposals/${glyph}/${uscore(slug)}.png`;
}

export function materialPreviewDir(id: string): string {
  return `assets/previews/materials/${id}`;
}

export function worldPreviewDir(id: string): string {
  return `assets/previews/worlds/${id}`;
}

function materialRoleBucket(rec: AnyRecord): string {
  const role = rec?.role ?? [];
  if (role.includes("world-structure")) return "world-structure";
  if (role.includes("glyph-independent")) return "glyph-independent";
  return "component";
}

function materialMediaFamily(rec: AnyRecord): string {
  const f = (rec?.media ?? [])[1];
  return f === "abstract-space" || f === "diagrammatic" ? f : "";
}

const ANALYTIC_FIELDS_ROLES = new Set([
  "conformal-strip",
  "fluid-metal",
  "grid",
  "light-atmosphere",
  "mathematical-field",
  "mathematical-interference",
]);

const ANALYTIC_ROLES = new Set([
  ...ANALYTIC_FIELDS_ROLES,
  "mathematical-space",
  "geometric-figure",
  "measured-series",
  "mathematical-reticle",
  "nyquist-plot",
  "matrix-strata",
  "optical-instrument",
  "optical-aperture",
]);

const MECHANICAL_LOGIC_ROLES = new Set([
  "machine",
  "mechanical-system",
  "display-field",
]);

const MECHANICAL_ROLES = new Set([
  ...MECHANICAL_LOGIC_ROLES,
  "mechanical-axis",
  "mechanical-valve",
  "electromechanical",
  "vacuum-indicator",
  "measurement-column",
  "precision-caliper",
  "circuit-trace",
]);

const DIAGRAMMATIC_PRINT_ROLES = new Set([
  "typography",
  "paper-texture",
  "editorial-artifact",
]);

const DIAGRAMMATIC_TACTILE_ROLES = new Set([
  "mechanical-balance",
  "paper-sculpture",
  "colour-field",
  "fragment-mosaic",
  "architectural-fold",
  "string-art",
  "textile",
  "tactile-collage",
]);

function abstractSpaceDomain(rec: AnyRecord): string {
  const roles = Array.isArray(rec?.role) ? rec.role.map(String) : [];
  if (roles.some((r) => ANALYTIC_FIELDS_ROLES.has(r))) return "analytic-fields";
  if (roles.some((r) => ANALYTIC_ROLES.has(r))) return "analytic-optics";
  if (roles.some((r) => MECHANICAL_LOGIC_ROLES.has(r))) return "mechanical-logic";
  if (roles.some((r) => MECHANICAL_ROLES.has(r))) return "mechanical-actuators";
  return "tectonic";
}

function diagrammaticDomain(rec: AnyRecord): string {
  const media = Array.isArray(rec?.media) ? rec.media.map(String) : [];
  const roles = Array.isArray(rec?.role) ? rec.role.map(String) : [];
  if (media[0] === "print" || roles.some((r) => DIAGRAMMATIC_PRINT_ROLES.has(r))) return "print";
  if (roles.some((r) => DIAGRAMMATIC_TACTILE_ROLES.has(r))) return "tactile";
  return "schematic";
}

// rec is the evaluated unit's record (needed for material env/role/media).
export function evalRelPath(unitKind: string, unitId: string, rec?: AnyRecord): string {
  if (unitKind === "glyph-proposal") {
    const { glyph, slug } = proposalParts(unitId);
    return `assets/evaluations/proposals/${glyph}/${uscore(slug)}.yaml`;
  }
  if (unitKind === "world-layer") {
    return `assets/evaluations/worlds/${uscore(String(unitId).replace(/^world-/, ""))}.yaml`;
  }
  const file = `${uscore(unitId)}.yaml`;
  const r = rec ?? {};
  if (envOf(r) !== "web") return `assets/evaluations/materials/native/${file}`;
  const bucket = materialRoleBucket(r);
  if (bucket !== "component") return `assets/evaluations/materials/web/${bucket}/${file}`;
  const mf = materialMediaFamily(r);
  if (mf === "abstract-space") {
    return `assets/evaluations/materials/web/component/abstract-space/${abstractSpaceDomain(r)}/${file}`;
  }
  if (mf === "diagrammatic") {
    return `assets/evaluations/materials/web/component/diagrammatic/${diagrammaticDomain(r)}/${file}`;
  }
  return mf
    ? `assets/evaluations/materials/web/component/${mf}/${file}`
    : `assets/evaluations/materials/web/component/${file}`;
}

export function loadRepo(root: string): Repo {
  const prod = loadYamlTree(root, "production");
  const records: Record<string, AnyRecord> = {};
  const recordPaths: Record<string, string> = {};
  const worlds: Record<string, AnyRecord> = {};
  const worldPaths: Record<string, string> = {};
  const recordDuplicates: Record<string, string[]> = {};
  const worldDuplicates: Record<string, string[]> = {};
  for (const [id, rec] of Object.entries(prod.byId)) {
    if (kindOf(rec) === "world-layer") {
      worlds[id] = rec;
      worldPaths[id] = prod.paths[id];
      if (prod.duplicates[id]) worldDuplicates[id] = prod.duplicates[id];
    } else {
      records[id] = rec;
      recordPaths[id] = prod.paths[id];
      if (prod.duplicates[id]) recordDuplicates[id] = prod.duplicates[id];
    }
  }
  const proposals = loadYamlTree(root, "assets/proposals");
  const evaluations = loadYamlTree(root, "assets/evaluations");
  let gitattributes = "";
  const ga = join(root, ".gitattributes");
  if (existsSync(ga)) gitattributes = readFileSync(ga, "utf8");
  return {
    records,
    recordPaths,
    proposals: proposals.byId,
    proposalPaths: proposals.paths,
    worlds,
    worldPaths,
    evaluations: evaluations.byId,
    evalPaths: evaluations.paths,
    evalDuplicates: evaluations.duplicates,
    recordDuplicates,
    proposalDuplicates: proposals.duplicates,
    worldDuplicates,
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
  for (const [id, rec] of Object.entries(records)) recordPaths[id] = productionRecordPath(id, rec);
  const proposalPaths: Record<string, string> = {};
  for (const id of Object.keys(proposals)) proposalPaths[id] = proposalRecordPath(id);
  const worldPaths: Record<string, string> = {};
  for (const [id, rec] of Object.entries(worlds)) worldPaths[id] = productionRecordPath(id, rec);
  const evalPaths: Record<string, string> = {};
  for (const [id, ev] of Object.entries(evaluations)) {
    const unit = String(ev.unit ?? id);
    const kind = String(ev.unit_kind ?? "");
    const target =
      kind === "material" ? records[unit] : kind === "world-layer" ? worlds[unit] : proposals[unit];
    evalPaths[id] = evalRelPath(kind, unit, target);
  }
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
