// Builds a single-file HTML version of Usta Servis (site, chat, admin, Mini App) for a Claude chat artifact.
// The Next.js API is replaced by an in-page backend (artifact/backend.ts) with the same contract.
import { build } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const here = path.join(root, "artifact");
const cssPath = path.join(root, "src/app/globals.css");

/** Next-only modules → small shims; full-page redirects → in-artifact navigation */
const nextShims = {
  name: "next-shims",
  setup(b) {
    b.onResolve({ filter: /^next\/link$/ }, () => ({ path: path.join(here, "shims/next-link.tsx") }));
    b.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: path.join(here, "shims/next-navigation.ts") }));
    b.onResolve({ filter: /^server-only$/ }, () => ({ path: path.join(here, "shims/empty.ts") }));
    b.onLoad({ filter: /src[\\/].*\.tsx?$/ }, async (args) => {
      const src = await readFile(args.path, "utf8");
      return {
        contents: src.replace(/window\.location\.href\s*=/g, "window.__ustaNav ="),
        loader: args.path.endsWith(".tsx") ? "tsx" : "ts",
      };
    });
  },
};

const js = await build({
  entryPoints: [path.join(here, "entry.tsx")],
  bundle: true,
  minify: true,
  format: "iife",
  write: false,
  jsx: "automatic",
  target: "es2020",
  alias: { "@": path.join(root, "src") },
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [nextShims],
  logLevel: "warning",
});

const twCss = `${await readFile(cssPath, "utf8")}\n@source "../artifact";\n`;
const css = await postcss([tailwind({ base: root, optimize: { minify: true } })]).process(twCss, {
  from: cssPath,
});

const html = `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Usta Servis</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Onest:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap">
<style>:root{--font-onest:"Onest";--font-jetbrains:"JetBrains Mono";color-scheme:light}${css.css.replace(/<\/style/gi, "<\\/style")}</style>
</head>
<body>
<div id="root"></div>
<script>${js.outputFiles[0].text.replace(/<\/script/gi, "<\\/script")}</script>
</body>
</html>
`;

await mkdir(path.join(here, "dist"), { recursive: true });
await writeFile(path.join(here, "dist/index.html"), html);
console.log(`artifact/dist/index.html ${(html.length / 1024).toFixed(0)} KB`);
