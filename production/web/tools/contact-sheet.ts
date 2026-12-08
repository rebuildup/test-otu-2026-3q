#!/usr/bin/env bun
// Contact sheet: a visual index of everything produced so far.
//
// Reads the still previews under `assets/previews/<unit-id>/still.png` and
// renders them into a single labelled grid image, so the whole collection
// can be looked at in one image instead of one file at a time.
//
// This is an INDEX, not a ranking. The order is by unit id, the labels are
// ids and names — there is deliberately no priority, no "pick", no ordering
// by merit. Selection is the user's call (docs/policies/agent-boundary.md).
//
// Usage:
//   bun run production/web/tools/contact-sheet.ts --out <dir> [--root <repo root>]
//     [--cols 4] [--size 640x360]
//
// Outputs:
//   <dir>/contact-sheet.html   the grid page
//   <dir>/contact-sheet.png    the rendered sheet
//   <dir>/contact-sheet.json   { units: [{id, name, kind, glyph, still}] }

import { mkdirSync, readdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve, basename } from "node:path";
import { spawnSync } from "node:child_process";

interface Unit {
  id: string;
  name: string;
  kind: string;
  glyph: string | null;
  still: string;
}

function parseArgs(argv: string[]): { out: string; root: string; cols: number; size: string } {
  const raw = new Map<string, string>();
  for (let i = 0; i < argv.length; i += 1) {
    const t = argv[i];
    if (!t.startsWith("--")) continue;
    const key = t.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) raw.set(key, "true");
    else {
      raw.set(key, next);
      i += 1;
    }
  }
  const out = raw.get("out");
  if (!out) throw new Error("--out is required");
  return {
    out,
    root: raw.get("root") ?? process.cwd(),
    cols: Number(raw.get("cols") ?? 4),
    size: raw.get("size") ?? "640x360",
  };
}

function readYamlRecords(dir: string): Record<string, any> {
  const out: Record<string, any> = {};
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (!name.endsWith(".yaml")) continue;
    const text = readFileSync(join(dir, name), "utf8");
    const parsed = (Bun as any).YAML.parse(text);
    if (parsed && typeof parsed === "object") out[String(parsed.id ?? basename(name, ".yaml"))] = parsed;
  }
  return out;
}

function chromeBinary(): string {
  const candidates = [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ];
  for (const c of candidates) if (existsSync(c)) return c;
  throw new Error("Chrome not found in the known install locations");
}

function main(): void {
  const options = parseArgs(process.argv.slice(2));
  const root = resolve(options.root);
  const outDir = resolve(options.out);
  mkdirSync(outDir, { recursive: true });

  const records = readYamlRecords(join(root, "assets/records"));
  const proposals = readYamlRecords(join(root, "assets/proposals"));
  const worlds = readYamlRecords(join(root, "assets/worlds"));

  const units: Unit[] = [];
  const push = (id: string, rec: any, kind: string, glyph: string | null) => {
    const still = rec?.preview?.still;
    if (!still) return;
    if (!existsSync(join(root, still))) return;
    units.push({ id, name: String(rec?.name ?? id), kind, glyph, still });
  };
  for (const [id, rec] of Object.entries(records)) push(id, rec, "material", null);
  for (const [id, rec] of Object.entries(proposals)) push(id, rec, "proposal", String(rec?.target_glyph ?? ""));
  for (const [id, rec] of Object.entries(worlds)) push(id, rec, "world", null);

  // Deterministic order by id. This is an alphabetical index, not a ranking.
  units.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  const cells = units
    .map((u) => {
      const src = `file:///${resolve(root, u.still).replace(/\\/g, "/")}`;
      const tag = u.glyph ? `<span class="glyph">${u.glyph}</span>` : "";
      return `<figure><img src="${src}" alt="${u.id}"><figcaption><b>${u.id}</b>${tag}<span class="name">${u.name}</span><span class="kind">${u.kind}</span></figcaption></figure>`;
    })
    .join("\n");

  const html = `<!doctype html><html lang="ja"><meta charset="utf-8">
<title>contact sheet</title>
<style>
  html,body{margin:0;background:#0e1013;color:#e8eaed;font-family:"Yu Gothic","Hiragino Sans",system-ui,sans-serif}
  header{padding:18px 24px 8px}
  h1{font-size:17px;margin:0 0 4px;font-weight:600;letter-spacing:.04em}
  .note{font-size:11px;color:#8b9198;margin:0}
  .grid{display:grid;grid-template-columns:repeat(${options.cols},1fr);gap:14px;padding:12px 24px 28px}
  figure{margin:0;background:#15181d;border:1px solid #23272e;border-radius:6px;overflow:hidden}
  figure img{width:100%;display:block;aspect-ratio:${options.size.replace("x", "/")};object-fit:cover;background:#000}
  figcaption{padding:7px 9px 9px;font-size:10px;line-height:1.45}
  figcaption b{font-weight:600;font-size:11px}
  .glyph{display:inline-block;margin-left:6px;padding:0 5px;border-radius:3px;background:#2f6df6;color:#fff;font-size:11px}
  .name{display:block;color:#b9bfc7}
  .kind{display:block;color:#6f7680;text-transform:uppercase;font-size:9px;letter-spacing:.08em}
</style>
<header><h1>素材コンタクトシート — ${units.length} 件</h1>
<p class="note">id 順の索引。順位付けも採否の判断も含まない（採否は本人所管）。</p></header>
<div class="grid">
${cells}
</div></html>`;

  const htmlPath = join(outDir, "contact-sheet.html");
  writeFileSync(htmlPath, html, "utf8");

  const png = join(outDir, "contact-sheet.png");
  const shot = spawnSync(
    chromeBinary(),
    [
      "--headless",
      "--disable-gpu",
      "--hide-scrollbars",
      "--force-device-scale-factor=1",
      "--window-size=1600,1200",
      "--virtual-time-budget=4000",
      `--screenshot=${png.replace(/\\/g, "/")}`,
      `file:///${htmlPath.replace(/\\/g, "/")}`,
    ],
    { encoding: "utf8", timeout: 180_000 },
  );
  if (!existsSync(png)) {
    throw new Error(`contact sheet render failed: ${shot.stderr ?? shot.stdout ?? "unknown error"}`);
  }

  writeFileSync(
    join(outDir, "contact-sheet.json"),
    JSON.stringify({ units }, null, 2),
    "utf8",
  );
  process.stdout.write(`contact sheet: ${png} (${units.length} units)\n`);
}

main();
