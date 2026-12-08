#!/usr/bin/env bun
// Driving Chrome over the DevTools Protocol.
//
// Chrome's --virtual-time-budget path is fast for a self-contained page but
// pathological for a page that embeds another live page: the nested documents
// keep requesting frames, the virtual clock keeps advancing, and each advance
// repaints both documents. Measured here, one frame of the four-panel page
// took 2m55s. So the tools that need to look INTO a page drive it over CDP
// instead: real time, real screenshots, and the ability to read a value back
// out of the page.

import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function chromeBinary(): string {
  const candidates = [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ];
  for (const candidate of candidates) if (existsSync(candidate)) return candidate;
  throw new Error("Chrome not found in the known install locations");
}

export function normalizeUrl(url: string, root: string): string {
  if (/^[a-z]+:\/\//i.test(url)) return url;
  const abs = url.startsWith("/") || /^[A-Za-z]:[\\/]/.test(url) ? url : join(root, url);
  return `file:///${abs.replace(/\\/g, "/")}`;
}

/** A minimal CDP client over one WebSocket. */
export class Cdp {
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
    await sleep(120);
  }
  throw new Error("Chrome never reported a DevTools endpoint");
}

export interface Page {
  cdp: Cdp;
  sessionId: string;
  close(): Promise<void>;
}

/** Launch Chrome, open a page at `url`, and wait for it to load. */
export async function openPage(url: string, size: string, warmup = 900): Promise<Page> {
  const chrome = chromeBinary();
  const profile = join(tmpdir(), `cdp-${Date.now()}-${Math.floor(Math.random() * 1e6)}`);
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
      `--window-size=${size.replace(/x/i, ",")}`,
      "--remote-debugging-port=0",
      "about:blank",
    ],
    { stdio: "ignore" },
  );

  let cdp: Cdp | null = null;
  try {
    const endpoint = await waitForDevToolsEndpoint(profile);
    cdp = await Cdp.connect(endpoint);
    const created = await cdp.send("Target.createTarget", { url: "about:blank" });
    const attached = await cdp.send("Target.attachToTarget", { targetId: created.targetId, flatten: true });
    const sessionId = attached.sessionId;
    await cdp.send("Page.enable", {}, sessionId);
    await cdp.send("Runtime.enable", {}, sessionId);
    const [vw, vh] = size.split("x").map(Number);
    await cdp.send(
      "Emulation.setDeviceMetricsOverride",
      { width: vw, height: vh, deviceScaleFactor: 1, mobile: false },
      sessionId,
    );
    await cdp.send("Page.navigate", { url }, sessionId);
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline) {
      if (cdp.events.some((e) => e.method === "Page.loadEventFired")) break;
      await sleep(60);
    }
    await sleep(warmup);
    return {
      cdp,
      sessionId,
      close: async () => {
        cdp?.close();
        try {
          child.kill();
        } catch {
          /* already gone */
        }
        for (let attempt = 0; attempt < 10; attempt += 1) {
          try {
            rmSync(profile, { recursive: true, force: true });
            break;
          } catch {
            await sleep(300);
          }
        }
      },
    };
  } catch (error) {
    cdp?.close();
    try {
      child.kill();
    } catch {
      /* already gone */
    }
    throw error;
  }
}

/** Evaluate an expression in the page and return its value. */
export async function evaluate(page: Page, expression: string): Promise<any> {
  const res = await page.cdp.send(
    "Runtime.evaluate",
    { expression, returnByValue: true, awaitPromise: true },
    page.sessionId,
  );
  if (res.exceptionDetails) {
    throw new Error(res.exceptionDetails.exception?.description ?? "evaluation failed");
  }
  return res.result?.value;
}
