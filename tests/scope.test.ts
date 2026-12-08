import { describe, expect, test } from "bun:test";
import { affectedFiles } from "../scripts/lib/scope";
import {
  attachEvaluation,
  buildEvaluation,
  materialRec,
  makeTestRepo,
  proposalRec,
  worldRec,
} from "./helpers";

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
    const files = affectedFiles(repo, ["assets/records/m1.yaml"]);
    expect(files.has("assets/records/m1.yaml")).toBe(true);
    expect(files.has("assets/evaluations/m1.yaml")).toBe(true);
    expect(files.has("assets/proposals/proposal-期-a.yaml")).toBe(true);
    expect(files.has("assets/evaluations/proposal-期-a.yaml")).toBe(true);
    expect(files.has("assets/worlds/world-a.yaml")).toBe(true);
    expect(files.has("assets/evaluations/world-a.yaml")).toBe(true);
    // Distinctness is affected for the other proposal of the same glyph.
    expect(files.has("assets/proposals/proposal-期-b.yaml")).toBe(true);
    // m2's record itself did not change and is not a dependent of m1.
    expect(files.has("assets/records/m2.yaml")).toBe(false);
  });

  test("a changed proposal preview affects the proposal and same-glyph proposals", () => {
    const repo = scopeFixture();
    const files = affectedFiles(repo, ["assets/previews/proposal-期-a/correspondence.png"]);
    expect(files.has("assets/proposals/proposal-期-a.yaml")).toBe(true);
    expect(files.has("assets/evaluations/proposal-期-a.yaml")).toBe(true);
    expect(files.has("assets/proposals/proposal-期-b.yaml")).toBe(true);
    expect(files.has("assets/records/m1.yaml")).toBe(false);
  });

  test("a documentation-only change selects no unit files", () => {
    const repo = scopeFixture();
    const files = affectedFiles(repo, ["docs/policies/evaluation.md"]);
    expect(files.size).toBe(0);
  });
});
