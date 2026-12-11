import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";

import { sha256, type AnyRecord } from "../scripts/lib/model";
import { planRebind } from "../scripts/lib/rebind";
import { validateRepo } from "../scripts/lib/check";
import { makeTestRepo, materialRec, proposalRec, buildEvaluation, attachEvaluation, errorCodes, codes } from "./repo-fixture";

const SCRIPT = join(import.meta.dir, "..", "scripts", "resync-evaluations.ts");

function write(root: string, rel: string, text: string): void {
  const path = join(root, rel);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text, "utf8");
}

function sha(root: string, rel: string): string {
  return sha256(readFileSync(join(root, rel)));
}

/**
 * A minimal repository on disk: one material, its sources and its previews,
 * and one evaluation that binds to them.
 */
function materialRepo(): { root: string; evaluation: string } {
  const root = mkdtempSync(join(tmpdir(), "rebind-"));
  write(root, "production/web/mat/index.html", "<html>one</html>");
  write(root, "production/web/mat/main.js", "// one");
  write(root, "production/web/mat/record.yaml", "id: mat\nkind: material\nname: one\n");
  write(root, "assets/previews/materials/mat/still.png", "PNG-STILL");
  write(root, "assets/previews/materials/mat/motion.mp4", "MP4-MOTION");
  const evaluation = "assets/evaluations/materials/web/glyph-independent/mat.yaml";
  write(
    root,
    evaluation,
    [
      'unit: "mat"',
      'unit_kind: "material"',
      "evaluator: agent:eval-01",
      'produced_by: "agent:prod-01"',
      "evaluated_at: 2026-12-08",
      "subject:",
      "  sources:",
      `    - {path: production/web/mat/index.html, sha256: "${sha(root, "production/web/mat/index.html")}"}`,
      `    - {path: production/web/mat/main.js, sha256: "${sha(root, "production/web/mat/main.js")}"}`,
      "  spec:",
      `    - {path: production/web/mat/record.yaml, sha256: "${sha(root, "production/web/mat/record.yaml")}"}`,
      "  previews:",
      `    - {path: assets/previews/materials/mat/still.png, sha256: "${sha(root, "assets/previews/materials/mat/still.png")}"}`,
      "axes:",
      "  form: {verdict: 成立, method: still, observation: observed}",
      "handoff:",
      "  readiness: incomplete",
      "  reproducibility: unverified",
      "  checked_by: null",
      "  checked_at: null",
      "  evidence: []",
      "",
    ].join("\n"),
  );
  return { root, evaluation };
}

function runResync(root: string): string {
  const run = spawnSync("bun", ["run", SCRIPT], { cwd: root, encoding: "utf8" });
  return `${run.stdout ?? ""}${run.stderr ?? ""}`;
}

describe("a stale evaluation is not made effective by rewriting its hashes", () => {
  test("a changed source leaves the evaluation stale and the script writes nothing", () => {
    const { root, evaluation } = materialRepo();
    try {
      const before = readFileSync(join(root, evaluation), "utf8");
      // the material's own source changes: what was judged is not what is there
      write(root, "production/web/mat/main.js", "// two — the material moved");
      const after = readFileSync(join(root, evaluation), "utf8");
      expect(after).toBe(before);

      const out = runResync(root);
      expect(out).toContain("out of step");
      // the script reports, it does not write
      expect(readFileSync(join(root, evaluation), "utf8")).toBe(before);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("a changed preview leaves the evaluation stale", () => {
    const { root, evaluation } = materialRepo();
    try {
      const before = readFileSync(join(root, evaluation), "utf8");
      write(root, "assets/previews/materials/mat/still.png", "PNG-ANOTHER");
      runResync(root);
      expect(readFileSync(join(root, evaluation), "utf8")).toBe(before);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("a changed comparison set leaves the distinctness judgement stale", () => {
    const repo = makeTestRepo({
      records: { mat: materialRec("mat") },
      proposals: {
        "proposal-期-a": proposalRec("proposal-期-a", "期", ["mat"]),
        "proposal-期-b": proposalRec("proposal-期-b", "期", ["mat"]),
      },
    });
    attachEvaluation(repo, buildEvaluation(repo, "mat", "material"));
    attachEvaluation(repo, buildEvaluation(repo, "proposal-期-a", "glyph-proposal"));
    const evaluation = repo.evaluations["proposal-期-a"] as AnyRecord;

    expect(planRebind(repo, "x", evaluation).comparisonChanged).toBe(false);

    // a third proposal of the same glyph joins: the distinctness judgement was
    // made against a different set
    repo.proposals["proposal-期-c"] = proposalRec("proposal-期-c", "期", ["mat"]);
    const plan = planRebind(repo, "x", evaluation);
    expect(plan.comparisonChanged).toBe(true);
    expect(plan.refreshable).toBe(false);
    expect(plan.reason).toContain("comparison set changed");
  });

  test("a changed source is reported as stale by the validator, and never as valid", () => {
    const repo = makeTestRepo({ records: { mat: materialRec("mat") } });
    attachEvaluation(repo, buildEvaluation(repo, "mat", "material"));
    expect(errorCodes(validateRepo(repo))).toEqual([]);

    // the material's source changes underneath the evaluation
    const evaluation = repo.evaluations["mat"] as AnyRecord;
    const source = evaluation.subject.sources[0] as AnyRecord;
    source.sha256 = "0".repeat(64);
    const found = codes(validateRepo(repo));
    expect(found).toContain("C12");
  });
});
