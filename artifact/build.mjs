// Builds a single-file HTML version of the app for a Claude chat artifact.
import { build } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cssPath = path.join(root, "src/app/globals.css");

const js = await build({
  entryPoints: [path.join(root, "artifact/entry.tsx")],
  bundle: true,
  minify: true,
  format: "iife",
  write: false,
  jsx: "automatic",
  target: "es2020",
  alias: { "@": path.join(root, "src") },
  define: { "process.env.NODE_ENV": '"production"' },
});

const css = await postcss([tailwind({ base: root, optimize: { minify: true } })]).process(
  await readFile(cssPath, "utf8"),
  { from: cssPath },
);

const html = `<title>SMM Spark</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap">
<style>:root{--font-manrope:"Manrope"}${css.css.replace(/<\/style/gi, "<\\/style")}</style>
<div class="bg-blobs" aria-hidden="true"><span></span><span></span><span></span></div>
<div id="root"></div>
<script>${js.outputFiles[0].text.replace(/<\/script/gi, "<\\/script")}</script>
`;

await mkdir(path.join(root, "artifact/dist"), { recursive: true });
await writeFile(path.join(root, "artifact/dist/smm-spark.html"), html);
console.log(`artifact/dist/smm-spark.html ${(html.length / 1024).toFixed(0)} KB`);
