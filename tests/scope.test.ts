import { describe, expect, test } from "bun:test";
import { affectedFiles } from "../scripts/lib/scope";
import {
  attachEvaluation,
  buildEvaluation,
  materialRec,
  makeTestRepo,
  proposalRec,
  worldRec,
} from "./repo-fixture";

function scopeFixture() {
  const repo = makeTestRepo({
    records: { m1: materialRec("m1"), m2: materialRec("m2") },
    proposals: {
      "proposal-期-a": proposalRec("proposal-期-a", "期", ["m1"]),
      "proposal-期-b": proposalRec("proposal-期-b", "期", ["m2"]),
    },
    worlds: { "world-a": worldRec("world-a", ["m1"]) },
  });
  for (const id of Object.keys(repo.records)) attachEvaluation(repo, buildEvaluation(repo, id, "material"));
  for (const id of Object.keys(repo.proposals)) attachEvaluation(repo, buildEvaluation(repo, id, "glyph-proposal"));
  for (const id of Object.keys(repo.worlds)) attachEvaluation(repo, buildEvaluation(repo, id, "world-layer"));
  return repo;
}

describe("changed-scope validation selection", () => {
  test("a changed material pulls in its evaluation and dependents", () => {
    const repo = scopeFixture();
    const files = affectedFiles(repo, ["production/blender/m1/record.yaml"]);
    expect(files.has("production/blender/m1/record.yaml")).toBe(true);
    expect(files.has("assets/evaluations/materials/native/m1.yaml")).toBe(true);
    expect(files.has("assets/proposals/期/a.yaml")).toBe(true);
    expect(files.has("assets/evaluations/proposals/期/a.yaml")).toBe(true);
    expect(files.has("production/blender/world-a/record.yaml")).toBe(true);
    expect(files.has("assets/evaluations/worlds/a.yaml")).toBe(true);
    // Distinctness is affected for the other proposal of the same glyph.
    expect(files.has("assets/proposals/期/b.yaml")).toBe(true);
    // m2's record itself did not change and is not a dependent of m1.
    expect(files.has("production/blender/m2/record.yaml")).toBe(false);
  });

  test("a changed proposal preview affects the proposal and same-glyph proposals", () => {
    const repo = scopeFixture();
    const files = affectedFiles(repo, ["assets/previews/proposals/期/a.png"]);
    expect(files.has("assets/proposals/期/a.yaml")).toBe(true);
    expect(files.has("assets/evaluations/proposals/期/a.yaml")).toBe(true);
    expect(files.has("assets/proposals/期/b.yaml")).toBe(true);
    expect(files.has("production/blender/m1/record.yaml")).toBe(false);
  });

  test("a documentation-only change selects no unit files", () => {
    const repo = scopeFixture();
    const files = affectedFiles(repo, ["docs/policies/evaluation.md"]);
    expect(files.size).toBe(0);
  });
});
