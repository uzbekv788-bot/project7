import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const browserExecutable = process.env.REMOTION_BROWSER || "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell";
const serveUrl = await bundle({ entryPoint: path.join(here, "remotion/index.ts") });
const composition = await selectComposition({ serveUrl, id: "Workshop", browserExecutable });
if (process.argv[2] === "stills") {
  for (const frame of [60, 135, 230]) {
    await renderStill({ composition, serveUrl, frame, output: path.join(here, `out/still-${frame}.png`), browserExecutable });
  }
} else {
  await renderMedia({
    composition, serveUrl, codec: "h264", crf: 14,
    outputLocation: path.join(here, "out/workshop.mp4"), browserExecutable,
    onProgress: ({ progress }) => process.stdout.write(`\r${Math.round(progress * 100)}%`),
  });
}
console.log("\ndone");
