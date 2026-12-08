// Change-scope selection for normal PR validation (§10.3).
//
// Given the changed paths from `git diff --name-only`, return the set of
// record / proposal / world / evaluation files whose consistency must be
// checked: the changed units themselves, units that reference them, the
// same-glyph proposals affected by distinctness, and their evaluations.
//
// Unrelated units are omitted so a normal asset PR is not blocked by an
// unrelated record's structural problem.

import type { Repo } from "./model";
import { proposalParts } from "./model";

const uscore = (s: string) => s.replaceAll("-", "_");

// Canonical file path -> unit id, covering record files, proposal records,
// generated proposal pages and evaluations.
function pathToUnitMaps(repo: Repo): { unit: Map<string, string>; evalUnit: Map<string, string> } {
  const unit = new Map<string, string>();
  const evalUnit = new Map<string, string>();
  for (const [id, p] of Object.entries(repo.recordPaths)) unit.set(p, id);
  for (const [id, p] of Object.entries(repo.worldPaths)) unit.set(p, id);
  for (const [id, p] of Object.entries(repo.proposalPaths)) {
    unit.set(p, id);
    const { glyph, slug } = proposalParts(id);
    unit.set(`production/web/proposals/${glyph}/${uscore(slug)}.html`, id);
  }
  for (const [id, p] of Object.entries(repo.evalPaths)) evalUnit.set(p, id);
  return { unit, evalUnit };
}

export function affectedFiles(repo: Repo, changed: string[]): Set<string> {
  const units = new Set<string>();
  const evalUnits = new Set<string>();

  const isRecord = (id: string) => Boolean(repo.records[id]);
  const isProposal = (id: string) => Boolean(repo.proposals[id]);
  const isWorld = (id: string) => Boolean(repo.worlds[id]);

  const addUnit = (id: string) => {
    if (isRecord(id) || isProposal(id) || isWorld(id)) units.add(id);
  };

  const maps = pathToUnitMaps(repo);
  for (const path of changed) {
    const unitId = maps.unit.get(path);
    if (unitId) addUnit(unitId);
    const evId = maps.evalUnit.get(path);
    if (evId && (isRecord(evId) || isProposal(evId) || isWorld(evId))) {
      addUnit(evId);
      evalUnits.add(evId);
    }
  }

  // A changed source or preview belongs to the unit that references it.
  for (const [id, rec] of Object.entries(repo.records)) {
    for (const s of rec.sources ?? []) if (changed.includes(String(s.path))) addUnit(id);
    for (const p of [rec.preview?.still, rec.preview?.video]) if (p && changed.includes(String(p))) addUnit(id);
  }
  for (const [id, rec] of Object.entries(repo.proposals)) {
    for (const p of [rec.preview?.still, rec.preview?.video]) if (p && changed.includes(String(p))) addUnit(id);
  }
  for (const [id, rec] of Object.entries(repo.worlds)) {
    for (const s of rec.sources ?? []) if (changed.includes(String(s.path))) addUnit(id);
    for (const p of [rec.preview?.still, rec.preview?.video]) if (p && changed.includes(String(p))) addUnit(id);
  }

  // A changed evaluation invalidates itself and its unit; a changed unit
  // invalidates its evaluation.
  for (const id of units) if (repo.evaluations[id]) evalUnits.add(id);

  // Expand to dependents: proposals/worlds that consume a changed material,
  // and same-glyph proposals whose distinctness comparison changed.
  let grew = true;
  while (grew) {
    grew = false;
    for (const [id, rec] of Object.entries(repo.proposals)) {
      if (units.has(id)) continue;
      const consumes = (rec.parts ?? []).some((p: any) => units.has(String(p.asset)));
      if (consumes) {
        units.add(id);
        if (repo.evaluations[id]) evalUnits.add(id);
        grew = true;
      }
    }
    for (const [id, rec] of Object.entries(repo.worlds)) {
      if (units.has(id)) continue;
      const consumes = (rec.materials ?? []).some((m: any) => units.has(String(m)));
      if (consumes) {
        units.add(id);
        if (repo.evaluations[id]) evalUnits.add(id);
        grew = true;
      }
    }
    const glyphs = new Set<string>();
    for (const id of units) if (repo.proposals[id]) glyphs.add(String(repo.proposals[id].target_glyph));
    for (const [id, rec] of Object.entries(repo.proposals)) {
      if (units.has(id)) continue;
      if (glyphs.has(String(rec.target_glyph))) {
        units.add(id);
        if (repo.evaluations[id]) evalUnits.add(id);
        grew = true;
      }
    }
  }

  const files = new Set<string>();
  for (const id of units) {
    if (repo.recordPaths[id]) files.add(repo.recordPaths[id]);
    if (repo.proposalPaths[id]) files.add(repo.proposalPaths[id]);
    if (repo.worldPaths[id]) files.add(repo.worldPaths[id]);
  }
  for (const id of evalUnits) if (repo.evalPaths[id]) files.add(repo.evalPaths[id]);
  return files;
}
