#!/usr/bin/env bun
// Batch preview renderer for all image-gen + procedural materials, world layers,
// and 4-panel proposal correspondence diagrams.
//
// Usage:
//   bun run production/image-gen/tools/capture_all.ts [--only <id>] [--skip-mp4]

import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { Cdp, chromeBinary, normalizeUrl, sleep } from "../../web/tools/_cdp";
import { MATERIALS, PROPOSALS, WORLDS } from "./catalog";

const ROOT = resolve(import.meta.dir, "../../..");
const uscore = (s: string) => s.replaceAll("-", "_");
const args = process.argv.slice(2);
const onlyIdx = args.indexOf("--only");
const ONLY = onlyIdx >= 0 && args[onlyIdx + 1] ? args[onlyIdx + 1] : null;
const SKIP_MP4 = args.includes("--skip-mp4");
const PROPOSALS_ONLY = args.includes("--proposals-only");

async function waitForDevToolsEndpoint(profile: string, timeoutMs = 20000): Promise<string> {
  const portFile = join(profile, "DevToolsActivePort");
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (existsSync(portFile)) {
      const lines = readFileSync(portFile, "utf8").split(/\r?\n/);
      const port = Number(lines[0]);
      const path = (lines[1] ?? "").trim();
      if (port > 0 && path.startsWith("/devtools/")) return `ws://127.0.0.1:${port}${path}`;
    }
    await sleep(80);
  }
  throw new Error("Chrome never reported a DevTools endpoint");
}

async function launchBrowser() {
  const chrome = chromeBinary();
  const profile = join(tmpdir(), `ig-cdp-${Date.now()}-${Math.floor(Math.random() * 1e6)}`);
  const child = spawn(
    chrome,
    [
      "--headless=new",
      "--disable-gpu",
      "--hide-scrollbars",
      "--force-device-scale-factor=1",
      "--no-first-run",
      "--no-default-browser-check",
      "--allow-file-access-from-files",
      "--disable-extensions",
      "--disable-background-networking",
      "--disable-dev-shm-usage",
      `--user-data-dir=${profile.replace(/\\/g, "/")}`,
      "--window-size=1280,720",
      "--remote-debugging-port=0",
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  const endpoint = await waitForDevToolsEndpoint(profile);
  const cdp = await Cdp.connect(endpoint);
  const created = await cdp.send("Target.createTarget", { url: "about:blank" });
  const attached = await cdp.send("Target.attachToTarget", { targetId: created.targetId, flatten: true });
  const sessionId = attached.sessionId;
  await cdp.send("Page.enable", {}, sessionId);
  await cdp.send("Runtime.enable", {}, sessionId);
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }, sessionId);

  return {
    cdp,
    sessionId,
    async goto(url: string) {
      await cdp.send("Page.navigate", { url }, sessionId);
      const deadline = Date.now() + 15000;
      let ready = false;
      while (Date.now() < deadline) {
        const res = await cdp.send(
          "Runtime.evaluate",
          { expression: "Boolean(window.__ready)", returnByValue: true },
          sessionId,
        );
        if (res.result?.value === true) {
          ready = true;
          break;
        }
        await sleep(40);
      }
      if (!ready) throw new Error(`Page did not become ready within 15s: ${url}`);
      await sleep(50);
    },
    async evalJs(expr: string) {
      return cdp.send("Runtime.evaluate", { expression: expr, returnByValue: true }, sessionId);
    },
    async screenshot(outFile: string) {
      mkdirSync(dirname(outFile), { recursive: true });
      const cap = await cdp.send("Page.captureScreenshot", { format: "png" }, sessionId);
      writeFileSync(outFile, Buffer.from(cap.data, "base64"));
    },
    async close() {
      cdp.close();
      try { child.kill(); } catch {}
      for (let i = 0; i < 8; i++) {
        try { rmSync(profile, { recursive: true, force: true }); break; } catch { await sleep(200); }
      }
    },
  };
}

function encodeMp4(framesDir: string, outMp4: string) {
  const res = spawnSync(
    "ffmpeg",
    [
      "-y",
      "-framerate",
      "24",
      "-i",
      join(framesDir, "frame_%03d.png"),
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-crf",
      "21",
      "-movflags",
      "+faststart",
      outMp4,
    ],
    { encoding: "utf8" },
  );
  if (res.status !== 0) throw new Error(`ffmpeg failed for ${outMp4}: ${res.stderr}`);
}

const browser = await launchBrowser();
const frameScratch = join(ROOT, ".cache", "ig_frames");
mkdirSync(frameScratch, { recursive: true });

try {
  // 1. Materials
  if (!PROPOSALS_ONLY) for (const m of MATERIALS) {
    if (ONLY && m.id !== ONLY) continue;
    const prevDir = join(ROOT, "assets", "previews", "materials", m.id);
    mkdirSync(prevDir, { recursive: true });
    const url = normalizeUrl(`production/web/${m.id}/index.html?phase=0.25`, ROOT);
    await browser.goto(url);
    await browser.screenshot(join(prevDir, "still.png"));

    if (!SKIP_MP4) {
      const fdir = join(frameScratch, m.id);
      mkdirSync(fdir, { recursive: true });
      for (let f = 0; f < 24; f++) {
        await browser.evalJs(`window.renderPhase(${(f / 24).toFixed(4)})`);
        await sleep(10);
        await browser.screenshot(join(fdir, `frame_${String(f).padStart(3, "0")}.png`));
      }
      encodeMp4(fdir, join(prevDir, "motion.mp4"));
      rmSync(fdir, { recursive: true, force: true });
    }
    console.log(`material ok: ${m.id}`);
  }

  // 2. World layers
  if (!PROPOSALS_ONLY) for (const w of WORLDS) {
    if (ONLY && w.id !== ONLY) continue;
    const prevDir = join(ROOT, "assets", "previews", "worlds", w.id);
    mkdirSync(prevDir, { recursive: true });
    const url = normalizeUrl(`production/web/${w.id}/index.html?phase=0.25`, ROOT);
    await browser.goto(url);
    await browser.screenshot(join(prevDir, "still.png"));

    if (!SKIP_MP4) {
      const fdir = join(frameScratch, w.id);
      mkdirSync(fdir, { recursive: true });
      for (let f = 0; f < 24; f++) {
        await browser.evalJs(`window.renderPhase(${(f / 24).toFixed(4)})`);
        await sleep(10);
        await browser.screenshot(join(fdir, `frame_${String(f).padStart(3, "0")}.png`));
      }
      encodeMp4(fdir, join(prevDir, "motion.mp4"));
      rmSync(fdir, { recursive: true, force: true });
    }
    console.log(`world ok: ${w.id}`);
  }

  // 3. Proposals (4-panel diagram + solo reconstruction)
  for (const p of PROPOSALS) {
    if (ONLY && p.id !== ONLY) continue;
    const slugFile = uscore(p.slug);
    const prevDir = join(ROOT, "assets", "previews", "proposals", p.glyph);
    mkdirSync(prevDir, { recursive: true });

    const url4 = normalizeUrl(`production/web/proposals/${p.glyph}/${slugFile}.html`, ROOT);
    await browser.goto(url4);
    await browser.screenshot(join(prevDir, `${slugFile}.png`));

    const urlSolo = normalizeUrl(`production/web/proposals/${p.glyph}/${slugFile}.html?only=reconstruction`, ROOT);
    await browser.goto(urlSolo);
    const recDir = join(prevDir, "reconstructions");
    mkdirSync(recDir, { recursive: true });
    await browser.screenshot(join(recDir, `${slugFile}.png`));

    console.log(`proposal ok: ${p.id}`);
  }
} finally {
  await browser.close();
}
console.log("ALL CAPTURES COMPLETE");
