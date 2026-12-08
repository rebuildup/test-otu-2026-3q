import { afterAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  computeCoverage,
  handoffComplete,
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
  errorCodes,
  materialRec,
  makeTestRepo,
  proposalRec,
  recText,
  worldRec,
} from "./helpers";

const enc = new TextEncoder();
const tempDirs: string[] = [];

afterAll(() => {
  for (const d of tempDirs) rmSync(d, { recursive: true, force: true });
});

describe("V7 counting unit is the proposal, not the material", () => {
  test("one proposal made of three materials counts as one", () => {
    const repo = makeTestRepo({
      records: { m1: materialRec("m1"), m2: materialRec("m2"), m3: materialRec("m3") },
      proposals: { "proposal-期-a": proposalRec("proposal-期-a", "期", ["m1", "m2", "m3"]) },
    });
    for (const id of ["m1", "m2", "m3"]) attachEvaluation(repo, buildEvaluation(repo, id, "material"));
    attachEvaluation(repo, buildEvaluation(repo, "proposal-期-a", "glyph-proposal"));
    const report = computeCoverage(repo);
    expect(report.glyphs["期"].count).toBe(1);
    expect(report.glyphs["期"].counted_proposals).toEqual(["proposal-期-a"]);
  });
});

describe("V12 expression / production / handoff are separate states", () => {
  test("artifact existence alone is not production complete", () => {
    const logA = "deliverables/matHand/fetch.log";
    const logB = "deliverables/matProd/fetch.log";
    const logC = "deliverables/matArt/fetch.log";
    const repo = makeTestRepo({
      records: {
        matHand: materialRec("matHand", {
          deliverables: [
            { kind: "image-sequence", path: "deliverables/matHand/png", obtain: { kind: "regenerate", location: "x", verified: true, evidence: logA } },
          ],
        }),
        matProd: materialRec("matProd", {
          deliverables: [
            { kind: "image-sequence", path: "deliverables/matProd/png", obtain: { kind: "regenerate", location: "x", verified: true, evidence: logB } },
          ],
        }),
        matArt: materialRec("matArt", {
          deliverables: [
            { kind: "image-sequence", path: "deliverables/matArt/png", obtain: { kind: "regenerate", location: "x", verified: true, evidence: logC } },
          ],
        }),
      },
      files: { [logA]: "a", [logB]: "b", [logC]: "c" },
    });

    attachEvaluation(
      repo,
      buildEvaluation(repo, "matHand", "material", {
        handoff: {
          readiness: "verified",
          reproducibility: "unverified",
          checked_by: "agent:eval-01",
          checked_at: "2026-12-08",
          evidence: [{ path: logA, sha256: sha256(enc.encode("a")) }],
        },
      }),
    );
    attachEvaluation(repo, buildEvaluation(repo, "matProd", "material"));
    // matArt has a retrievable artifact but no evaluation.

    expect(materialEstablished(repo, "matHand")).toBe(true);
    expect(productionComplete(repo, "matHand")).toBe(true);
    expect(handoffComplete(repo, "matHand")).toBe(true);

    expect(productionComplete(repo, "matProd")).toBe(true);
    expect(handoffComplete(repo, "matProd")).toBe(false);

    expect(materialEstablished(repo, "matArt")).toBe(false);
    expect(productionComplete(repo, "matArt")).toBe(false);
    expect(handoffComplete(repo, "matArt")).toBe(false);

    const report = computeCoverage(repo);
    expect(report.handoff.production_complete).toBe(2);
    expect(report.handoff.handoff_complete).toBe(1);
    expect(report.handoff.items.matArt.production).toBe(false);
  });
});

describe("V17 core axes cannot be evaded with 該当なし", () => {
  test("material independence 該当なし", () => {
    const repo = makeTestRepo({ records: { mat: materialRec("mat") } });
    attachEvaluation(
      repo,
      buildEvaluation(repo, "mat", "material", {
        axes: { independence: { verdict: "該当なし", method: "still", reason: "not applicable" } },
      }),
    );
    expect(materialEstablished(repo, "mat")).toBe(false);
    expect(errorCodes(validateRepo(repo))).toContain("C14");
  });

  test("proposal correspondence 該当なし", () => {
    const repo = makeTestRepo({
      records: { mat: materialRec("mat") },
      proposals: { "proposal-期-a": proposalRec("proposal-期-a", "期", ["mat"]) },
    });
    attachEvaluation(repo, buildEvaluation(repo, "mat", "material"));
    attachEvaluation(
      repo,
      buildEvaluation(repo, "proposal-期-a", "glyph-proposal", {
        axes: { correspondence: { verdict: "該当なし", method: "still", reason: "not applicable" } },
      }),
    );
    expect(proposalEstablished(repo, "proposal-期-a")).toBe(false);
    expect(errorCodes(validateRepo(repo))).toContain("C14");
  });

  test("world visual-hierarchy 該当なし", () => {
    const repo = makeTestRepo({
      records: { mat: materialRec("mat") },
      worlds: { "world-a": worldRec("world-a", ["mat"]) },
    });
    attachEvaluation(repo, buildEvaluation(repo, "mat", "material"));
    attachEvaluation(
      repo,
      buildEvaluation(repo, "world-a", "world-layer", {
        axes: { "visual-hierarchy": { verdict: "該当なし", method: "still", reason: "not applicable" } },
      }),
    );
    expect(worldEstablished(repo, "world-a")).toBe(false);
    expect(errorCodes(validateRepo(repo))).toContain("C14");
  });
});

describe("V18 freshness affects only the exploration-complete gate", () => {
  test("a stale evaluation is a warning, not a thrown failure", () => {
    const extra = "production/blender/assets/mat/extra.blend";
    const repo = makeTestRepo({
      records: { mat: materialRec("mat") },
      files: { [extra]: "extra" },
    });
    attachEvaluation(repo, buildEvaluation(repo, "mat", "material"));
    repo.records.mat.sources.push({ env: "blender", path: extra });

    const report = computeCoverage(repo);
    expect(report.warnings.some((w) => w.includes("stale"))).toBe(true);
    expect(report.all_complete).toBe(false);
    expect(materialEstablished(repo, "mat")).toBe(false);
  });

  test("the CLI warns in normal mode and fails only with --gate", () => {
    const dir = mkdtempSync(join(tmpdir(), "otu-gate-"));
    tempDirs.push(dir);
    mkdirSync(join(dir, "assets/records"), { recursive: true });
    mkdirSync(join(dir, "assets/previews/mat"), { recursive: true });
    mkdirSync(join(dir, "production/blender/assets/mat"), { recursive: true });

    const rec = materialRec("mat", { status: "exploring" });
    writeFileSync(join(dir, "assets/records/mat.yaml"), recText(rec));
    writeFileSync(join(dir, "assets/previews/mat/still.png"), "preview");
    writeFileSync(join(dir, "assets/previews/mat/motion.mp4"), "preview");
    writeFileSync(join(dir, "production/blender/assets/mat/scene.blend"), "scene");
    writeFileSync(join(dir, ".gitattributes"), "*.blend filter=lfs diff=lfs merge=lfs -text\n");

    const script = join(import.meta.dir, "..", "scripts", "coverage.ts");
    const normal = Bun.spawnSync([process.execPath, script], { cwd: dir });
    expect(normal.exitCode).toBe(0);
    expect(normal.stdout.toString()).toContain("exploration: INCOMPLETE");

    const gate = Bun.spawnSync([process.execPath, script, "--gate"], { cwd: dir });
    expect(gate.exitCode).toBe(1);
    expect(gate.stderr.toString()).toContain("exploration-complete gate failed");
  });
});
