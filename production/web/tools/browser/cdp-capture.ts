#!/usr/bin/env bun
// Preview capture for pages that embed other pages.
//
// Why this exists beside capture.ts:
//
// capture.ts drives Chrome with --virtual-time-budget, which advances the
// page clock without waiting in real time. That is fast and reproducible for a
// single self-contained page. It is pathological for a page that EMBEDS a live
// page (the correspondence diagram embeds the material it is describing):
// the nested documents keep requesting frames, the virtual clock keeps
// advancing, and each advance repaints both documents at full size.
// Measured on this machine, one frame of the four-panel page with a
// --virtual-time-budget of 41 took 2m55s. Sixty-four such frames is not a
// capture, it is a stall.
//
// So this tool drives Chrome over the DevTools Protocol instead: it opens a
// real page, waits real milliseconds, and asks for real screenshots. The cost
// is that the sequence is no longer bit-reproducible -- which docs/policies/
// evaluation.md §7 already allows ("equivalent, not identical"). The motion
// still has to be authored in JS from performance.now(); real time simply
// advances that clock honestly.
//
// Usage:
//   bun run production/web/tools/browser/cdp-capture.ts --url <url> --out <dir> \
//     [--frames 24] [--fps 24] [--size 1280x720] [--warmup 900] \
//     [--still-out <png>]
//
//   --frames   number of PNG frames to write (default 24)
//   --fps      playback frame rate of the produced MP4 (default 24)
//   --size     viewport WxH (default 1280x720)
//   --warmup   milliseconds to let the page settle before the first frame
//   --url      page to capture; a local path is resolved to file://
//   --out      directory for the frames and the MP4 (created if absent)
//
// Use production/web/tools/browser/check-frames.ts <frames-dir> to confirm the
// sequence really advances.

import { mkdirSync, existsSync, readFileSync, writeFileSync, copyFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawn, spawnSync } from "node:child_process";

interface Options {
  url: string;
  out: string;
  frames: number;
  fps: number;
  size: string;
  warmup: number;
  stillOut: string | null;
}

function parseArgs(argv: string[]): Options {
  const raw = new Map<string, string>();
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) raw.set(key, "true");
    else {
      raw.set(key, next);
      i += 1;
    }
  }
  const url = raw.get("url");
  if (!url) throw new Error("--url is required");
  const out = raw.get("out");
  if (!out) throw new Error("--out is required");
  const [w, h] = (raw.get("size") ?? "1280x720").split(/[x,]/i);
  return {
    url,
    out,
    frames: Number(raw.get("frames") ?? 24),
    fps: Number(raw.get("fps") ?? 24),
    size: `${Number(w)}x${Number(h)}`,
    warmup: Number(raw.get("warmup") ?? 900),
    stillOut: raw.get("still-out") ?? null,
  };
}

function chromeBinary(): string {
  const candidates = [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ];
  for (const candidate of candidates) if (existsSync(candidate)) return candidate;
  throw new Error("Chrome not found in the known install locations");
}

function ffmpegBinary(): string {
  const probe = spawnSync("ffmpeg", ["-version"], { encoding: "utf8" });
  if (probe.status === 0) return "ffmpeg";
  throw new Error("ffmpeg not found on PATH");
}

function normalizeUrl(url: string): string {
  if (/^[a-z]+:\/\//i.test(url)) return url;
  return `file:///${resolve(url).replace(/\\/g, "/")}`;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A minimal CDP client over one WebSocket. */
class Cdp {
  private ws: WebSocket;
  private nextId = 1;
  private pending = new Map<number, { resolve: (v: any) => void; reject: (e: any) => void }>();
  readonly events: Array<{ method: string; params: any }> = [];

  constructor(ws: WebSocket) {
    this.ws = ws;
    ws.addEventListener("message", (ev: MessageEvent) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const slot = this.pending.get(msg.id)!;
        this.pending.delete(msg.id);
        if (msg.error) slot.reject(new Error(`${msg.error.message} (${msg.error.code})`));
        else slot.resolve(msg.result);
      } else if (msg.method) {
        this.events.push({ method: msg.method, params: msg.params });
      }
    });
  }

  static async connect(url: string): Promise<Cdp> {
    const ws = new WebSocket(url);
    await new Promise<void>((resolve, reject) => {
      ws.addEventListener("open", () => resolve());
      ws.addEventListener("error", () => reject(new Error(`cannot connect to ${url}`)));
    });
    return new Cdp(ws);
  }

  send(method: string, params: any = {}, sessionId?: string): Promise<any> {
    const id = this.nextId++;
    const payload: any = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((res, rej) => {
      this.pending.set(id, { resolve: res, reject: rej });
      this.ws.send(JSON.stringify(payload));
    });
  }

  close(): void {
    try {
      this.ws.close();
    } catch {
      /* already closed */
    }
  }
}

/** Read the DevTools endpoint Chrome wrote into the profile directory. */
async function waitForDevToolsEndpoint(profile: string, timeoutMs = 20000): Promise<string> {
  const portFile = join(profile, "DevToolsActivePort");
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (existsSync(portFile)) {
      const lines = readFileSync(portFile, "utf8").split(/\r?\n/);
      const port = Number(lines[0]);
      const path = (lines[1] ?? "").trim();
      if (port > 0 && path.startsWith("/devtools/")) {
        return `ws://127.0.0.1:${port}${path}`;
      }
    }
    await sleep(120);
  }
  throw new Error("Chrome never reported a DevTools endpoint");
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const outDir = resolve(options.out);
  const framesDir = join(outDir, "frames");
  mkdirSync(framesDir, { recursive: true });
  for (const stale of ["preview.png", "preview.mp4"]) {
    const p = join(outDir, stale);
    if (existsSync(p)) rmSync(p);
  }

  const chrome = chromeBinary();
  const ffmpeg = ffmpegBinary();
  const target = normalizeUrl(options.url);
  const profile = join(tmpdir(), `cdp-cap-${Date.now()}-${Math.floor(Math.random() * 1e6)}`);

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
      `--window-size=${options.size.replace(/x/i, ",")}`,
      "--remote-debugging-port=0",
      "about:blank",
    ],
    { stdio: "ignore", detached: false },
  );

  let cdp: Cdp | null = null;
  try {
    const endpoint = await waitForDevToolsEndpoint(profile);
    const browser = await Cdp.connect(endpoint);
    const created = await browser.send("Target.createTarget", { url: "about:blank" });
    const targetId = created.targetId;
    const attached = await browser.send("Target.attachToTarget", { targetId, flatten: true });
    const sessionId = attached.sessionId;

    await browser.send("Page.enable", {}, sessionId);
    await browser.send("Runtime.enable", {}, sessionId);
    // --window-size is the WINDOW size, not the viewport: headless Chrome
    // subtracts its own chrome, so the captured image came out 1264x621 and
    // H.264 refused the odd height. Override the device metrics instead.
    const [vw, vh] = options.size.split("x").map(Number);
    await browser.send(
      "Emulation.setDeviceMetricsOverride",
      { width: vw, height: vh, deviceScaleFactor: 1, mobile: false },
      sessionId,
    );
    await browser.send("Page.navigate", { url: target }, sessionId);

    // Wait for the load event, then settle: the page embeds live documents
    // whose first paint can land after load.
    const loadDeadline = Date.now() + 20000;
    while (Date.now() < loadDeadline) {
      if (browser.events.some((e) => e.method === "Page.loadEventFired")) break;
      await sleep(60);
    }
    await sleep(options.warmup);

    const interval = 1000 / options.fps;
    for (let index = 0; index < options.frames; index += 1) {
      const file = join(framesDir, `frame_${String(index).padStart(3, "0")}.png`);
      const shot = await browser.send(
        "Page.captureScreenshot",
        { format: "png", captureBeyondViewport: false },
        sessionId,
      );
      writeFileSync(file, Buffer.from(shot.data, "base64"));
      process.stdout.write(`captured ${file}\n`);
      if (index < options.frames - 1) await sleep(interval);
    }

    cdp = browser;
  } finally {
    cdp?.close();
    try {
      child.kill();
    } catch {
      /* already gone */
    }
    // Chrome releases its profile lock asynchronously; retry the delete a few
    // times rather than failing the capture over a leftover temp directory.
    for (let attempt = 0; attempt < 10; attempt += 1) {
      try {
        rmSync(profile, { recursive: true, force: true });
        break;
      } catch {
        await sleep(300);
      }
    }
  }

  const video = join(outDir, "preview.mp4");
  const encode = spawnSync(
    ffmpeg,
    [
      "-y",
      "-framerate",
      String(options.fps),
      "-i",
      join(framesDir, "frame_%03d.png"),
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      video,
    ],
    { encoding: "utf8", timeout: 300_000 },
  );
  if (encode.status !== 0) throw new Error(`ffmpeg failed: ${encode.stderr ?? "unknown error"}`);
  process.stdout.write(`video ${video}\n`);

  const still = options.stillOut ?? join(outDir, "preview.png");
  copyFileSync(join(framesDir, "frame_000.png"), still);
  process.stdout.write(`still ${still}\n`);
}

await main();
