// Builds the whole site as ONE self-contained HTML file (standalone/dist/index.html):
// scripts, styles, fonts and images are all inlined, so it opens from disk with a
// double-click and can be published as a Claude chat artifact.
import { build } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import sharp from "sharp";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const src = path.join(root, "src");
const out = path.join(here, "dist", "index.html");
const require = createRequire(import.meta.url);
const LIMIT = 16 * 1024 * 1024; // chat artifact limit for a single HTML document

const kb = (n) => `${(n / 1024).toFixed(0)} KB`;

// ---------- images: one ≤1000 px WebP per item, inlined as data URIs ----------
async function mediaDataUris() {
  const file = path.join(src, "data/media.ts");
  const text = await readFile(file, "utf8");
  const ids = [...new Set([...text.matchAll(/"\/media\/([\w-]+)\.webp"/g)].map((m) => m[1]))];
  const map = new Map();
  let bytes = 0;
  await Promise.all(
    ids.map(async (id) => {
      const buf = await sharp(path.join(root, "public/media", `${id}.webp`))
        .resize({ width: 1000, height: 1000, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 68, effort: 5 })
        .toBuffer();
      bytes += buf.length;
      map.set(id, `data:image/webp;base64,${buf.toString("base64")}`);
    }),
  );
  console.log(`images   ${ids.length} files, ${kb(bytes)} before base64`);
  return { file, map };
}

// ---------- fonts: the same Fontsource faces as the site, inlined ----------
const fontCss = [
  "@fontsource/forum/400.css",
  "@fontsource/spectral/300.css",
  "@fontsource/spectral/400.css",
  "@fontsource/spectral/400-italic.css",
  "@fontsource/spectral/600.css",
  "@fontsource/cormorant-garamond/500-italic.css",
  "@fontsource/cormorant-garamond/600.css",
  "@fontsource-variable/manrope/wght.css",
  "@fontsource/noto-sans-runic/400.css",
];
// Subsets the content needs: Russian, English, Norse diacritics, Greek letters, runes.
const keepSubsets = ["latin", "latin-ext", "cyrillic", "greek", "runic"];

async function fonts() {
  let css = "";
  let count = 0;
  let bytes = 0;
  for (const spec of fontCss) {
    const cssPath = require.resolve(spec);
    const text = await readFile(cssPath, "utf8");
    for (const m of text.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*(@font-face\s*\{[^}]*\})/g)) {
      const [, name, block] = m;
      const subset = keepSubsets.find((s) => new RegExp(`-${s}-(\\d+|wght)-(normal|italic)$`).test(name));
      if (!subset) continue;
      if (spec.includes("noto-sans-runic") && subset !== "runic") continue;
      const woff2 = /url\((\.\/files\/[^)]+\.woff2)\)/.exec(block)?.[1];
      if (!woff2) continue;
      const data = await readFile(path.join(path.dirname(cssPath), woff2));
      bytes += data.length;
      count++;
      css += block.replace(/src:[^;]+;/, `src: url(data:font/woff2;base64,${data.toString("base64")}) format('woff2');`) + "\n";
    }
  }
  console.log(`fonts    ${count} faces, ${kb(bytes)} before base64`);
  return css;
}

// ---------- Tailwind ----------
async function styles() {
  const cssPath = path.join(src, "app/globals.css");
  const res = await postcss([tailwind({ base: root, optimize: { minify: true } })]).process(await readFile(cssPath, "utf8"), {
    from: cssPath,
  });
  console.log(`css      ${kb(res.css.length)}`);
  return res.css;
}

// ---------- JavaScript ----------
async function script(media) {
  const shims = {
    "next/link": path.join(here, "shims/next-link.tsx"),
    "next/navigation": path.join(here, "shims/next-navigation.ts"),
    "next/dynamic": path.join(here, "shims/next-dynamic.tsx"),
    "@/lib/url": path.join(here, "shims/url.ts"),
  };
  const plugin = {
    name: "single-file",
    setup(b) {
      b.onResolve({ filter: /^(next\/(link|navigation|dynamic)|@\/lib\/url)$/ }, (a) => ({ path: shims[a.path] }));
      b.onLoad({ filter: /[\\/]src[\\/]data[\\/]media\.ts$/ }, async (a) => {
        const text = await readFile(a.path, "utf8");
        const contents = text.replace(/"\/media\/([\w-]+)\.webp"/g, (whole, id) => (media.map.has(id) ? JSON.stringify(media.map.get(id)) : whole));
        return { contents, loader: "ts" };
      });
      b.onLoad({ filter: /\.css$/ }, () => ({ contents: "", loader: "js" }));
    },
  };
  const res = await build({
    entryPoints: [path.join(here, "entry.tsx")],
    bundle: true,
    minify: true,
    format: "iife",
    platform: "browser",
    target: "es2022",
    write: false,
    jsx: "automatic",
    legalComments: "none",
    logLevel: "error",
    alias: { "@": src },
    plugins: [plugin],
    define: {
      "process.env.NODE_ENV": '"production"',
      "process.env.NEXT_PUBLIC_SITE_URL": "undefined",
    },
  });
  const js = res.outputFiles[0].text;
  console.log(`js       ${kb(js.length)} (with images)`);
  return js;
}

const media = await mediaDataUris();
const [fontFaces, css, js] = await Promise.all([fonts(), styles(), script(media)]);
const favicon = `data:image/svg+xml;base64,${(await readFile(path.join(root, "public/favicon.svg"))).toString("base64")}`;

const html = `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#0a0908">
<meta name="color-scheme" content="dark">
<meta name="description" content="Неофициальная двуязычная энциклопедия саги о Кратосе · An unofficial bilingual encyclopedia of the saga of Kratos">
<title>Легенда о Кратосе · The Legend of Kratos</title>
<link rel="icon" href="${favicon}">
<style>${fontFaces}</style>
<style>${css.replace(/<\/style/gi, "<\\/style")}</style>
</head>
<body class="min-h-dvh bg-obsidian font-serif text-marble antialiased">
<div id="root"></div>
<noscript><p style="padding:2rem;font-family:sans-serif">Для работы сайта нужен JavaScript. · This site needs JavaScript.</p></noscript>
<script>${js.replace(/<\/script/gi, "<\\/script")}</script>
</body>
</html>
`;

await mkdir(path.dirname(out), { recursive: true });
await writeFile(out, html);
const size = Buffer.byteLength(html);
console.log(`\n${path.relative(root, out)}  ${(size / 1024 / 1024).toFixed(2)} MB`);
if (size > LIMIT) {
  console.error(`Too large for a chat artifact (limit ${LIMIT / 1024 / 1024} MB).`);
  process.exit(1);
}
