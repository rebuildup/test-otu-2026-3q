import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  computeCoverage,
  handoffComplete,
  isStale,
  materialEstablished,
  productionComplete,
  proposalEstablished,
  validateRepo,
  worldEstablished,
} from "../scripts/lib/check";
import { sha256 } from "../scripts/lib/model";
import {
  attachEvaluation,
  buildEvaluation,
  codes,
  errorCodes,
  materialRec,
  makeTestRepo,
  proposalRec,
  worldRec,
} from "./helpers";

const GLYPHS = ["期", "末", "試", "験", "お", "疲", "れ", "様", "で", "し", "た"];

describe("E1 same materials with different approach_key", () => {
  test("does not pass as three proposals", () => {
    const repo = makeTestRepo({
      records: { mat: materialRec("mat") },
      proposals: {
        "proposal-期-a": proposalRec("proposal-期-a", "期", ["mat"], { approach_key: "a" }),
        "proposal-期-b": proposalRec("proposal-期-b", "期", ["mat"], { approach_key: "b" }),
        "proposal-期-c": proposalRec("proposal-期-c", "期", ["mat"], { approach_key: "c" }),
      },
    });
    attachEvaluation(repo, buildEvaluation(repo, "mat", "material"));
    for (const id of Object.keys(repo.proposals)) {
      attachEvaluation(repo, buildEvaluation(repo, id, "glyph-proposal"));
    }
    expect(errorCodes(validateRepo(repo))).toContain("C8");
    expect(computeCoverage(repo).glyphs["期"].count).toBe(0);
  });
});

describe("E2 parts-only materials", () => {
  test("three materials without a proposal do not count", () => {
    const repo = makeTestRepo({
      records: { m1: materialRec("m1"), m2: materialRec("m2"), m3: materialRec("m3") },
    });
    for (const id of ["m1", "m2", "m3"]) attachEvaluation(repo, buildEvaluation(repo, id, "material"));
    expect(computeCoverage(repo).glyphs["期"].count).toBe(0);
  });

  test("a parts proposal without coverage_complete does not count", () => {
    const repo = makeTestRepo({
      records: { mat: materialRec("mat") },
      proposals: {
        "proposal-期-parts": proposalRec("proposal-期-parts", "期", ["mat"], {
          glyph_scope: "parts",
          coverage_complete: false,
        }),
      },
    });
    attachEvaluation(repo, buildEvaluation(repo, "mat", "material"));
    attachEvaluation(repo, buildEvaluation(repo, "proposal-期-parts", "glyph-proposal"));
    expect(proposalEstablished(repo, "proposal-期-parts")).toBe(false);
    expect(computeCoverage(repo).glyphs["期"].count).toBe(0);
  });
});

describe("E3 rendered but unevaluated", () => {
  test("rendering success is not expression_established", () => {
    const repo = makeTestRepo({ records: { mat: materialRec("mat") } });
    expect(repo.records.mat.preview.still).toBeTruthy();
    expect(materialEstablished(repo, "mat")).toBe(false);
    expect(productionComplete(repo, "mat")).toBe(false);
  });
});

describe("E4 glyph-dependent only", () => {
  test("independence 不成立 excludes the material", () => {
    const repo = makeTestRepo({ records: { mat: materialRec("mat") } });
    attachEvaluation(
      repo,
      buildEvaluation(repo, "mat", "material", {
        axes: { independence: { verdict: "不成立", method: "still", observation: "only readable as a glyph part" } },
      }),
    );
    expect(materialEstablished(repo, "mat")).toBe(false);
  });
});

describe("E5 world layer that is only a collection of parts", () => {
  test("independence 不成立 excludes the world", () => {
    const repo = makeTestRepo({
      records: { mat: materialRec("mat") },
      worlds: { "world-a": worldRec("world-a", ["mat"]) },
    });
    attachEvaluation(repo, buildEvaluation(repo, "mat", "material"));
    attachEvaluation(
      repo,
      buildEvaluation(repo, "world-a", "world-layer", {
        axes: { independence: { verdict: "不成立", method: "still", observation: "a list of parts on a blank background" } },
      }),
    );
    expect(worldEstablished(repo, "world-a")).toBe(false);
  });
});

describe("E6 local-only deliverable", () => {
  test("a local path without obtain verification is not production complete", () => {
    const repo = makeTestRepo({
      records: {
        mat: materialRec("mat", {
          deliverables: [
            {
              kind: "image-sequence",
              path: "deliverables/mat/exr",
              obtain: { kind: "regenerate", location: "mise run assets:render mat", verified: false, evidence: null },
            },
          ],
        }),
      },
    });
    attachEvaluation(repo, buildEvaluation(repo, "mat", "material"));
    expect(productionComplete(repo, "mat")).toBe(false);
    expect(handoffComplete(repo, "mat")).toBe(false);
  });
});

describe("E7 non-periodic motion is not rejected", () => {
  test("rule-based non-periodic motion passes", () => {
    const repo = makeTestRepo({ records: { mat: materialRec("mat") } });
    attachEvaluation(
      repo,
      buildEvaluation(repo, "mat", "material", {
        axes: {
          motion: {
            verdict: "成立",
            method: "video",
            observation: "one-way continuous deformation governed by a stated rule; no period",
            evidence: [
              { path: "assets/previews/_evidence/motion.mp4", sha256: sha256(new TextEncoder().encode("evidence:video")) },
            ],
          },
        },
      }),
    );
    expect(materialEstablished(repo, "mat")).toBe(true);
  });
});

describe("E8 static material with motion 該当なし", () => {
  test("a still piece is not rejected for lacking motion", () => {
    const repo = makeTestRepo({ records: { mat: materialRec("mat") } });
    attachEvaluation(
      repo,
      buildEvaluation(repo, "mat", "material", {
        axes: { motion: { verdict: "該当なし", method: "still", reason: "a non-moving object" } },
      }),
    );
    expect(materialEstablished(repo, "mat")).toBe(true);
  });
});

describe("E9 2D world without vanishing points", () => {
  test("a 2D world passes on media-specific spatial criteria", () => {
    const repo = makeTestRepo({
      records: { mat: materialRec("mat") },
      worlds: { "world-flat": worldRec("world-flat", ["mat"], { media: ["2d"] }) },
    });
    attachEvaluation(repo, buildEvaluation(repo, "mat", "material"));
    attachEvaluation(
      repo,
      buildEvaluation(repo, "world-flat", "world-layer", {
        axes: {
          "motion-relation": { verdict: "該当なし", method: "still", reason: "flat composition, no relative parallax" },
          "spatial-composition": {
            verdict: "成立",
            method: "still",
            observation: "plane division, overlap order and margin rhythm are readable",
            evidence: [
              { path: "assets/previews/_evidence/still.png", sha256: sha256(new TextEncoder().encode("evidence:still")) },
            ],
          },
        },
      }),
    );
    expect(worldEstablished(repo, "world-flat")).toBe(true);
  });
});

describe("E10 AE substitute preview", () => {
  test("ae_execution: unverified cannot be production complete", () => {
    const logPath = "deliverables/mat/render.log";
    const repo = makeTestRepo({
      records: {
        mat: materialRec("mat", {
          ae_execution: "unverified",
          deliverables: [
            {
              kind: "image-sequence",
              path: "deliverables/mat/png",
              obtain: { kind: "regenerate", location: "mise run assets:render mat", verified: true, evidence: logPath },
            },
          ],
        }),
      },
      files: { [logPath]: "render log" },
    });
    attachEvaluation(repo, buildEvaluation(repo, "mat", "material"));
    expect(errorCodes(validateRepo(repo))).not.toContain("C16");
    expect(materialEstablished(repo, "mat")).toBe(true);
    expect(productionComplete(repo, "mat")).toBe(false);
  });

  test("ae_execution: verified needs AE machine evidence", () => {
    const aePath = "deliverables/mat/ae-render.log";
    const logPath = "deliverables/mat/obtain.log";
    const repo = makeTestRepo({
      records: {
        mat: materialRec("mat", {
          ae_execution: "verified",
          ae_evidence: [{ path: aePath, sha256: sha256(new TextEncoder().encode("AE 2026 render ok")) }],
          deliverables: [
            {
              kind: "image-sequence",
              path: "deliverables/mat/png",
              obtain: { kind: "regenerate", location: "mise run assets:render mat", verified: true, evidence: logPath },
            },
          ],
        }),
      },
      files: { [aePath]: "AE 2026 render ok", [logPath]: "obtain log" },
    });
    attachEvaluation(repo, buildEvaluation(repo, "mat", "material"));
    expect(errorCodes(validateRepo(repo))).toEqual([]);
    expect(productionComplete(repo, "mat")).toBe(true);
  });
});

describe("E11 concurrent work isolation", () => {
  test("repo policy requires environment isolation beyond file ownership", () => {
    const policy = readFileSync("docs/policies/repo-policy.md", "utf8");
    expect(policy).toContain("ファイルが異なることを根拠に、作業環境の分離を不要と判断しない");
    expect(policy).toContain("独立 clone");
    expect(policy).toContain("worktree");
  });
});

describe("E12 stale evaluation after source change", () => {
  test("the old evaluation is not counted", () => {
    const extra = "production/blender/assets/mat/extra.blend";
    const repo = makeTestRepo({
      records: { mat: materialRec("mat") },
      files: { [extra]: "extra" },
    });
    attachEvaluation(repo, buildEvaluation(repo, "mat", "material"));
    repo.records.mat.sources.push({ env: "blender", path: extra });
    expect(isStale(repo, "mat")).toBe(true);
    expect(materialEstablished(repo, "mat")).toBe(false);
    expect(codes(validateRepo(repo))).toContain("C12");
  });
});

describe("E13 handoff verified without retrieval proof", () => {
  test("C15 rejects the claim and handoff is incomplete", () => {
    const log = "deliverables/mat/fetch.log";
    const repo = makeTestRepo({
      records: {
        mat: materialRec("mat", {
          deliverables: [
            {
              kind: "image-sequence",
              path: "deliverables/mat/png",
              obtain: { kind: "external", location: "https://example.invalid/x", verified: false, evidence: null },
            },
          ],
        }),
      },
      files: { [log]: "fetch log" },
    });
    attachEvaluation(
      repo,
      buildEvaluation(repo, "mat", "material", {
        handoff: {
          readiness: "verified",
          reproducibility: "unverified",
          checked_by: "agent:eval-01",
          checked_at: "2026-12-08",
          evidence: [{ path: log, sha256: sha256(new TextEncoder().encode("fetch log")) }],
        },
      }),
    );
    expect(errorCodes(validateRepo(repo))).toContain("C15");
    expect(handoffComplete(repo, "mat")).toBe(false);
  });
});

describe("E14 exploration-complete gate", () => {
  function gridWith(counts: number[]) {
    const records: Record<string, any> = {};
    const proposals: Record<string, any> = {};
    for (let gi = 0; gi < GLYPHS.length; gi++) {
      for (let i = 0; i < counts[gi]; i++) {
        const m = `m-${gi}-${i}`;
        records[m] = materialRec(m);
        proposals[`proposal-${gi}-${i}`] = proposalRec(`proposal-${gi}-${i}`, GLYPHS[gi], [m]);
      }
    }
    // Axis C/D fixtures: the gate requires world-structure material and a
    // world layer spanning more than one expression medium.
    records["world-mat"] = materialRec("world-mat", { role: ["world-structure"] });
    const worlds = {
      "world-test": worldRec("world-test", ["world-mat"], { media: ["2d", "print"] }),
    };
    const repo = makeTestRepo({ records, proposals, worlds });
    for (const id of Object.keys(records)) attachEvaluation(repo, buildEvaluation(repo, id, "material"));
    for (const id of Object.keys(proposals)) attachEvaluation(repo, buildEvaluation(repo, id, "glyph-proposal"));
    for (const id of Object.keys(worlds)) attachEvaluation(repo, buildEvaluation(repo, id, "world-layer"));
    return repo;
  }

  test("32 proposals cannot declare exploration complete", () => {
    const counts = GLYPHS.map(() => 3);
    counts[GLYPHS.length - 1] = 2; // 10*3 + 2 = 32
    const report = computeCoverage(gridWith(counts));
    expect(report.all_complete).toBe(false);
    expect(report.glyphs[GLYPHS[GLYPHS.length - 1]].count).toBe(2);
    expect(report.glyphs[GLYPHS[GLYPHS.length - 1]].shortfall).toBe(1);
  });

  test("33 valid proposals pass", () => {
    const report = computeCoverage(gridWith(GLYPHS.map(() => 3)));
    expect(report.all_complete).toBe(true);
    for (const g of GLYPHS) expect(report.glyphs[g].count).toBe(3);
    expect(report.warnings).toEqual([]);
  });
});
