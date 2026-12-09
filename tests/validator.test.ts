import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { computeCoverage, duplicateTopLevelKeys, validateRepo } from "../scripts/lib/check";
import { evalRelPath, loadRepo } from "../scripts/lib/model";
import {
  attachEvaluation,
  buildEvaluation,
  codes,
  errorCodes,
  materialRec,
  makeTestRepo,
  proposalRec,
  recSha,
  STILL,
  worldRec,
} from "./repo-fixture";

function validMaterialRepo() {
  const repo = makeTestRepo({ records: { mat: materialRec("mat") } });
  attachEvaluation(repo, buildEvaluation(repo, "mat", "material"));
  return repo;
}

function validProposalRepo() {
  const repo = makeTestRepo({
    records: { mat: materialRec("mat") },
    proposals: { "proposal-期-a": proposalRec("proposal-期-a", "期", ["mat"]) },
  });
  attachEvaluation(repo, buildEvaluation(repo, "mat", "material"));
  attachEvaluation(repo, buildEvaluation(repo, "proposal-期-a", "glyph-proposal"));
  return repo;
}

describe("baseline validity", () => {
  test("a complete material fixture has no errors", () => {
    expect(errorCodes(validateRepo(validMaterialRepo()))).toEqual([]);
  });

  test("a complete proposal fixture has no errors", () => {
    expect(errorCodes(validateRepo(validProposalRepo()))).toEqual([]);
  });

  test("a complete world fixture has no errors", () => {
    const repo = makeTestRepo({
      records: { mat: materialRec("mat") },
      worlds: { "world-a": worldRec("world-a", ["mat"]) },
    });
    attachEvaluation(repo, buildEvaluation(repo, "mat", "material"));
    attachEvaluation(repo, buildEvaluation(repo, "world-a", "world-layer"));
    expect(errorCodes(validateRepo(repo))).toEqual([]);
  });
});

describe("C1 required keys and closed sets", () => {
  test("missing required key", () => {
    const repo = validMaterialRepo();
    delete repo.records.mat.name;
    expect(errorCodes(validateRepo(repo))).toContain("C1");
  });

  test("invalid status", () => {
    const repo = validMaterialRepo();
    repo.records.mat.status = "approved";
    expect(errorCodes(validateRepo(repo))).toContain("C1");
  });

  test("target_glyph outside the 11 glyphs", () => {
    const repo = validProposalRepo();
    repo.proposals["proposal-期-a"].target_glyph = "字";
    expect(errorCodes(validateRepo(repo))).toContain("C1");
  });
});

describe("C2 unknown keys", () => {
  test("priority field is rejected", () => {
    const repo = validMaterialRepo();
    repo.records.mat.priority = "high";
    expect(errorCodes(validateRepo(repo))).toContain("C2");
  });

  test("adoption rank is rejected on a proposal", () => {
    const repo = validProposalRepo();
    repo.proposals["proposal-期-a"].rank = 1;
    expect(errorCodes(validateRepo(repo))).toContain("C2");
  });
});

describe("C3 identity and location", () => {
  test("id format", () => {
    const repo = validMaterialRepo();
    repo.records.mat.id = "Bad ID!";
    expect(errorCodes(validateRepo(repo))).toContain("C3");
  });

  test("filename must match id", () => {
    const repo = validMaterialRepo();
    repo.records.mat.id = "other";
    expect(errorCodes(validateRepo(repo))).toContain("C3");
  });
});

describe("C4 referenced files exist", () => {
  test("missing preview file", () => {
    const repo = validMaterialRepo();
    repo.records.mat.preview.still = "assets/previews/materials/mat/missing.png";
    expect(errorCodes(validateRepo(repo))).toContain("C4");
  });

  test("missing source file", () => {
    const repo = validMaterialRepo();
    repo.records.mat.sources[0].path = "production/blender/mat/missing.blend";
    expect(errorCodes(validateRepo(repo))).toContain("C4");
  });

  test("preview over 2MB", () => {
    const bigPath = "assets/previews/materials/mat/big.png";
    const repo = makeTestRepo({
      records: { mat: materialRec("mat", { preview: { still: bigPath, video: undefined } }) },
      files: { [bigPath]: "x".repeat(2 * 1024 * 1024 + 1) },
    });
    attachEvaluation(repo, buildEvaluation(repo, "mat", "material"));
    expect(errorCodes(validateRepo(repo))).toContain("C4");
  });
});

describe("C5 成立 needs observation, method and evidence", () => {
  test("missing observation", () => {
    const repo = validMaterialRepo();
    repo.evaluations.mat.axes.form.observation = "";
    expect(errorCodes(validateRepo(repo))).toContain("C5");
  });

  test("evidence sha mismatch", () => {
    const repo = validMaterialRepo();
    repo.evaluations.mat.axes.form.evidence[0].sha256 = "0".repeat(64);
    expect(errorCodes(validateRepo(repo))).toContain("C5");
  });

  test("成立 without evidence", () => {
    const repo = validMaterialRepo();
    repo.evaluations.mat.axes.form.evidence = [];
    expect(errorCodes(validateRepo(repo))).toContain("C5");
  });
});

describe("C6 method must match axis kind", () => {
  test("motion judged from a still", () => {
    const repo = validMaterialRepo();
    repo.evaluations.mat.axes.motion.method = "still";
    repo.evaluations.mat.axes.motion.evidence = repo.evaluations.mat.axes.form.evidence;
    expect(errorCodes(validateRepo(repo))).toContain("C6");
  });

  test("invalid method value", () => {
    const repo = validMaterialRepo();
    repo.evaluations.mat.axes.form.method = "guess";
    expect(errorCodes(validateRepo(repo))).toContain("C6");
  });
});

describe("C7 self-evaluation", () => {
  test("evaluator == produced_by is a warning and is excluded from counts", () => {
    const repo = validMaterialRepo();
    repo.evaluations.mat.evaluator = repo.evaluations.mat.produced_by;
    const issues = validateRepo(repo);
    expect(issues.some((i) => i.code === "C7" && i.severity === "warning")).toBe(true);
  });
});

describe("C8/C9 proposal distinctness structure", () => {
  test("same material set is rejected", () => {
    const repo = makeTestRepo({
      records: { mat: materialRec("mat") },
      proposals: {
        "proposal-期-a": proposalRec("proposal-期-a", "期", ["mat"], { approach_key: "a" }),
        "proposal-期-b": proposalRec("proposal-期-b", "期", ["mat"], { approach_key: "b" }),
      },
    });
    expect(errorCodes(validateRepo(repo))).toContain("C8");
  });

  test("duplicate approach_key among prototyped proposals is rejected", () => {
    const repo = makeTestRepo({
      records: { mat: materialRec("mat"), mat2: materialRec("mat2") },
      proposals: {
        "proposal-期-a": proposalRec("proposal-期-a", "期", ["mat"], { approach_key: "same" }),
        "proposal-期-b": proposalRec("proposal-期-b", "期", ["mat2"], { approach_key: "same" }),
      },
    });
    expect(errorCodes(validateRepo(repo))).toContain("C9");
  });
});

describe("C10 references resolve", () => {
  test("unknown constituent material", () => {
    const repo = makeTestRepo({
      records: { mat: materialRec("mat") },
      proposals: { "proposal-期-a": proposalRec("proposal-期-a", "期", ["mat", "ghost"]) },
    });
    expect(errorCodes(validateRepo(repo))).toContain("C10");
  });
});

describe("C11 LFS declaration", () => {
  test(".blend source without LFS declaration", () => {
    const repo = makeTestRepo({ records: { mat: materialRec("mat") } });
    repo.gitattributes = "*.md text eol=lf";
    expect(errorCodes(validateRepo(repo))).toContain("C11");
  });
});

describe("C12 subject integrity", () => {
  test("added source reference makes the old evaluation stale", () => {
    const extra = "production/blender/mat/extra.blend";
    const repo = makeTestRepo({
      records: { mat: materialRec("mat") },
      files: { [extra]: "extra-source" },
    });
    attachEvaluation(repo, buildEvaluation(repo, "mat", "material"));
    repo.records.mat.sources.push({ env: "blender", path: extra });
    const issues = validateRepo(repo);
    expect(codes(issues)).toContain("C12");
    // Staleness is excluded from counts; it must not block a normal PR.
    expect(issues.filter((i) => i.code === "C12").every((i) => i.severity === "warning")).toBe(true);
    expect(errorCodes(issues)).toEqual([]);
  });

  test("spec sha mismatch", () => {
    const repo = validMaterialRepo();
    repo.evaluations.mat.subject.spec[0].sha256 = "0".repeat(64);
    expect(codes(validateRepo(repo))).toContain("C12");
  });

  test("materials sha mismatch on a proposal", () => {
    const repo = validProposalRepo();
    repo.evaluations["proposal-期-a"].subject.materials[0].sha256 = "0".repeat(64);
    expect(codes(validateRepo(repo))).toContain("C12");
  });
});

describe("C13 distinctness comparison set", () => {
  test("adding a same-glyph proposal stales the old distinctness subject", () => {
    const repo = validProposalRepo();
    repo.proposals["proposal-期-b"] = proposalRec("proposal-期-b", "期", ["mat"], {
      approach_key: "b",
    });
    repo.proposalPaths["proposal-期-b"] = "assets/proposals/期/b.yaml";
    expect(codes(validateRepo(repo))).toContain("C13");
  });
});

describe("C14 該当なし", () => {
  test("core axis cannot be 該当なし", () => {
    const repo = validMaterialRepo();
    repo.evaluations.mat.axes.independence = { verdict: "該当なし", method: "still", reason: "maybe" };
    expect(errorCodes(validateRepo(repo))).toContain("C14");
  });

  test("該当なし requires a reason", () => {
    const repo = validMaterialRepo();
    repo.evaluations.mat.axes.motion = { verdict: "該当なし", method: "still" };
    expect(errorCodes(validateRepo(repo))).toContain("C14");
  });

  test("motion 該当なし with reason is accepted", () => {
    const repo = validMaterialRepo();
    repo.evaluations.mat.axes.motion = { verdict: "該当なし", method: "still", reason: "static piece" };
    expect(errorCodes(validateRepo(repo))).toEqual([]);
  });
});

describe("C15 handoff verified claims", () => {
  test("verified without an actually obtained deliverable", () => {
    const repo = validMaterialRepo();
    repo.evaluations.mat.handoff = {
      readiness: "verified",
      reproducibility: "unverified",
      checked_by: "agent:eval-01",
      checked_at: "2026-12-08",
      evidence: [{ path: STILL, sha256: recSha({ x: 1 }) }],
    };
    expect(errorCodes(validateRepo(repo))).toContain("C15");
  });
});

describe("C16 AE execution claims", () => {
  test("verified without AE evidence", () => {
    const repo = validMaterialRepo();
    repo.records.mat.ae_execution = "verified";
    expect(errorCodes(validateRepo(repo))).toContain("C16");
  });

  test("invalid ae_execution value", () => {
    const repo = validMaterialRepo();
    repo.records.mat.ae_execution = "done";
    expect(errorCodes(validateRepo(repo))).toContain("C16");
  });

  test("unverified is a valid recorded state", () => {
    const repo = validMaterialRepo();
    repo.records.mat.ae_execution = "unverified";
    expect(errorCodes(validateRepo(repo))).toEqual([]);
  });
});

// The distinction the policy states in words, pinned by a test: a stale
// evaluation (the target changed after the evaluation was made) is a WARNING
// and never blocks a normal PR, while invalid evidence (the recorded sha no
// longer matches the file it names) is an ERROR and fails the build.
describe("stale vs invalid evidence", () => {
  test("a stale subject is a warning and produces no errors", () => {
    const base = makeTestRepo({ records: { mat: materialRec("mat") } });
    const ev = buildEvaluation(base, "mat", "material");
    // The record file changed after the evaluation was written.
    const stale = makeTestRepo({
      records: { mat: materialRec("mat") },
      evaluations: { mat: ev },
      files: { "production/blender/mat/record.yaml": "changed after the evaluation was made" },
    });
    const issues = validateRepo(stale);
    expect(issues.some((i) => i.code === "C12" && i.severity === "warning")).toBe(true);
    expect(errorCodes(issues)).toEqual([]);
  });

  test("evidence whose sha no longer matches is an error, not a warning", () => {
    const base = makeTestRepo({ records: { mat: materialRec("mat") } });
    const ev = buildEvaluation(base, "mat", "material");
    ev.axes.form.evidence[0].sha256 = "0".repeat(64);
    const broken = makeTestRepo({ records: { mat: materialRec("mat") }, evaluations: { mat: ev } });
    expect(errorCodes(validateRepo(broken))).toContain("C5");
  });
});

describe("duplicate keys", () => {
  test("a key repeated in the same mapping is an error", () => {
    const text = ["id: mat", "kind: material", "form: one", "form: two", "status: prototyped"].join(String.fromCharCode(10));
    expect(duplicateTopLevelKeys(text)).toEqual(["form"]);
  });

  test("the same key at different depths is not a duplicate", () => {
    const text = ["form: one", "parameters:", "  - {name: form, type: int}"].join(String.fromCharCode(10));
    expect(duplicateTopLevelKeys(text)).toEqual([]);
  });

  test("a record with a repeated key is rejected", () => {
    const repo = validMaterialRepo();
    const dir = mkdtempSync(join(tmpdir(), "dupkey-"));
    const path = join(dir, "record.yaml");
    writeFileSync(
      path,
      ["id: mat", "kind: material", "form: one", "form: two", "status: prototyped"].join(String.fromCharCode(10)),
      "utf8",
    );
    repo.recordPaths["mat"] = path;
    const found = validateRepo(repo).filter((i) => i.code === "C17");
    expect(found.length).toBe(1);
    expect(found[0].message).toContain("form");
    rmSync(dir, { recursive: true, force: true });
  });
});

describe("canonical evaluation paths and duplicate detection", () => {
  test("evalRelPath normalizes proposal hyphens and routes abstract-space components by role", () => {
    expect(evalRelPath("glyph-proposal", "proposal-期-bit-counter", {})).toBe(
      "assets/evaluations/proposals/期/bit_counter.yaml",
    );
    expect(
      evalRelPath("material", "nyquist-locus", {
        sources: [{ env: "web" }],
        media: ["2d", "abstract-space"],
        role: ["nyquist-plot"],
      }),
    ).toBe("assets/evaluations/materials/web/component/abstract-space/analytic-optics/nyquist_locus.yaml");
    expect(
      evalRelPath("material", "conformal-arc-map", {
        sources: [{ env: "web" }],
        media: ["math", "abstract-space"],
        role: ["conformal-strip"],
      }),
    ).toBe("assets/evaluations/materials/web/component/abstract-space/analytic-fields/conformal_arc_map.yaml");
    expect(
      evalRelPath("material", "bit-counter", {
        sources: [{ env: "web" }],
        media: ["2d", "abstract-space"],
        role: ["mechanical-system"],
      }),
    ).toBe("assets/evaluations/materials/web/component/abstract-space/mechanical-logic/bit_counter.yaml");
    expect(
      evalRelPath("material", "solenoid-relay-bank", {
        sources: [{ env: "web" }],
        media: ["2d", "abstract-space"],
        role: ["electromechanical"],
      }),
    ).toBe("assets/evaluations/materials/web/component/abstract-space/mechanical-actuators/solenoid_relay_bank.yaml");
    expect(
      evalRelPath("material", "book-spread", {
        sources: [{ env: "web" }],
        media: ["2d", "abstract-space"],
        role: ["book"],
      }),
    ).toBe("assets/evaluations/materials/web/component/abstract-space/tectonic/book_spread.yaml");
    expect(
      evalRelPath("material", "cyanotype-zig-ribbon", {
        sources: [{ env: "web" }],
        media: ["print", "diagrammatic"],
        role: ["cyanotype-blueprint"],
      }),
    ).toBe("assets/evaluations/materials/web/component/diagrammatic/print/cyanotype_zig_ribbon.yaml");
  });

  test("loadRepo and validateRepo reject hyphenated alias duplicate evaluations with C3 and exclude them from coverage", () => {
    const dir = mkdtempSync(join(tmpdir(), "dupil-"));
    try {
      const evalBody = [
        "unit: proposal-期-bit-counter",
        "unit_kind: glyph-proposal",
        "evaluator: agent:eval-01",
        "produced_by: agent:main",
        "evaluated_at: 2026-12-09",
        "subject:",
        "  spec:",
        "    - {path: assets/proposals/期/bit_counter.yaml, sha256: dummy}",
        "axes:",
        "  correspondence:",
        "    verdict: 成立",
        "    method: still",
        "    evidence: []",
        "  glyph-fit:",
        "    verdict: 成立",
        "    method: still",
        "    evidence: []",
        "  distinctness:",
        "    verdict: 成立",
        "    method: still",
        "    evidence: []",
        "handoff:",
        "  readiness: incomplete",
        "  reproducibility: unverified",
        "  checked_by: null",
        "  checked_at: null",
        "  evidence: []",
      ].join("\n");
      const files = [
        "assets/evaluations/proposals/期/bit-counter.yaml",
        "assets/evaluations/proposals/期/bit_counter.yaml",
      ];
      for (const rel of files) {
        const abs = join(dir, rel);
        mkdirSync(dirname(abs), { recursive: true });
        writeFileSync(abs, evalBody, "utf8");
      }
      const loaded = loadRepo(dir);
      expect(loaded.evalDuplicates?.["proposal-期-bit-counter"]).toEqual(files);

      const repo = validProposalRepo();
      repo.evalDuplicates = { "proposal-期-a": ["assets/evaluations/proposals/期/a.yaml", "assets/evaluations/proposals/期/a-dup.yaml"] };
      const issues = validateRepo(repo);
      expect(issues.some((i) => i.code === "C3" && i.severity === "error" && i.message.includes("duplicate"))).toBe(true);
      const cov = computeCoverage(repo);
      expect(cov.glyphs["期"].count).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
