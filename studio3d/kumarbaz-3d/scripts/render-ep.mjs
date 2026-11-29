// usage: node scripts/render-ep.mjs <ep.json> <out.mp4 | outPrefix_> [frames,for,stills] [concurrency]
// Renders a KUMARBAZ (or ELIF) 3D episode from its props JSON. With a frame list it writes stills <prefix><f>.jpg (half size).
import fs from "node:fs";
if (process.env.REMOTION_TMP) { fs.mkdirSync(process.env.REMOTION_TMP, { recursive: true }); process.env.TEMP = process.env.TMP = process.env.TMPDIR = process.env.REMOTION_TMP; }
const { bundle } = await import("@remotion/bundler");
const { renderMedia, renderStill, selectComposition } = await import("@remotion/renderer");
const path = await import("node:path");
const [json, out, frames, conc = "2"] = process.argv.slice(2);
const ep = JSON.parse(fs.readFileSync(json, "utf8"));
const id = process.env.COMP || ({ elif: "ElifEp", merak: "MerakEp" }[ep.series] ?? "KumarbazEp");
const inputProps = { ep, dpr: Number(process.env.DPR || 0.667) };
const browserExecutable = process.env.CHROME || null, chromiumOptions = { gl: "angle" };
const t0 = Date.now();
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public") });
const composition = await selectComposition({ serveUrl, id, inputProps, browserExecutable, chromiumOptions });
const t1 = Date.now();
const onBrowserLog = (l) => { if (l.type === "error") console.log("[error]", l.text.slice(0, 300)); };
if (frames) {
  fs.mkdirSync(path.dirname(path.resolve(out + "x")), { recursive: true });
  for (const f of frames.split(",").map(Number)) {
    await renderStill({ composition, serveUrl, inputProps, frame: f, output: `${out}${f}.jpg`, imageFormat: "jpeg", jpegQuality: 85, scale: 0.5, browserExecutable, chromiumOptions, timeoutInMilliseconds: 180000, onBrowserLog });
    console.log("still", f);
  }
} else {
  let last = 0;
  await renderMedia({ composition, serveUrl, inputProps, codec: "h264", crf: 18, outputLocation: out, concurrency: Number(conc), browserExecutable, chromiumOptions, timeoutInMilliseconds: 240000,
    onProgress: ({ renderedFrames }) => { if (renderedFrames - last >= 60) { last = renderedFrames; console.log(`frames ${renderedFrames}/${composition.durationInFrames} ${((Date.now() - t1) / 1000).toFixed(0)}s`); } } });
}
console.log(JSON.stringify({ bundle_s: (t1 - t0) / 1000, render_s: (Date.now() - t1) / 1000, frames: composition.durationInFrames }));
