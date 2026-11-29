// usage: node scripts/render-timed.mjs <compositionId> <out.mp4> [scale] [concurrency]  — renders with timing (bundle vs frames)
import fs from "node:fs";
if (process.env.REMOTION_TMP) { fs.mkdirSync(process.env.REMOTION_TMP, { recursive: true }); process.env.TEMP = process.env.TMP = process.env.TMPDIR = process.env.REMOTION_TMP; }
const { bundle } = await import("@remotion/bundler");
const { renderMedia, selectComposition } = await import("@remotion/renderer");
const path = await import("node:path");
const [id, out, scale = "1", conc = "2"] = process.argv.slice(2);
const browserExecutable = process.env.CHROME || null, chromiumOptions = { gl: "angle" };
const t0 = Date.now();
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public") });
const composition = await selectComposition({ serveUrl, id, browserExecutable, chromiumOptions });
const t1 = Date.now();
let last = 0;
await renderMedia({ composition, serveUrl, codec: "h264", crf: 18, outputLocation: out, scale: Number(scale), concurrency: Number(conc),
  browserExecutable, chromiumOptions, timeoutInMilliseconds: 240000,
  onProgress: ({ renderedFrames }) => { if (renderedFrames - last >= 30) { last = renderedFrames; console.log(`frames ${renderedFrames}/${composition.durationInFrames} ${((Date.now() - t1) / 1000).toFixed(0)}s`); } } });
const t2 = Date.now();
console.log(JSON.stringify({ bundle_s: (t1 - t0) / 1000, render_s: (t2 - t1) / 1000, frames: composition.durationInFrames, s_per_frame: (t2 - t1) / 1000 / composition.durationInFrames }));
