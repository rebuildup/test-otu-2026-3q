#!/usr/bin/env bun
// Regenerate the previews for this asset.
//
//   bun run production/web/assets/layer-plane-stack/render.ts
//
// Uses the repository's shared capture tool; no shared configuration is
// touched and every parameter lives in this file.

import { renderPreview } from "../_lib/preview-kit";

const result = renderPreview({
  id: "layer-plane-stack",
  page: "production/web/assets/layer-plane-stack/index.html",
  stillFrame: 14,
  frames: 48,
  fps: 24,
  size: "1280x720",
  step: 41,
  videoSize: "960x540",
  keepFrames: true,
});

console.log(`still: ${result.still} (${result.stillBytes} bytes)`);
console.log(`video: ${result.video} (${result.videoBytes} bytes, ${result.frames} frames)`);
