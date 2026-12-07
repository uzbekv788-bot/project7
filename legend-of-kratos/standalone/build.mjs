// Builds the site without a server, as a Claude chat artifact or a page that opens from disk.
//
//   node standalone/build.mjs          ONE self-contained HTML file (standalone/dist/index.html):
//                                      scripts, styles, fonts and ≤1000 px images inlined.
//   node standalone/build.mjs --multi  standalone/dist-multi/: index.html with scripts, styles and
//                                      fonts inlined, plus the full-size images and the 3D model as
//                                      files beside it, loaded by relative path; opens from disk too.
//                                      The soundtrack is left out and its player hidden, unless
//                                      --audio is given (for a private copy, not for publishing).
//   node standalone/build.mjs --laptop ONE file for a private copy on your own computer
//                                      (standalone/dist-laptop/index.html): images at native size (up to 4K),
//                                      the 3D model and the soundtrack all inside; no size limit.
import { build } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import sharp from "sharp";
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const src = path.join(root, "src");
const MULTI = process.argv.includes("--multi");
const LAPTOP = !MULTI && process.argv.includes("--laptop");
// --audio: include the soundtrack (for a private copy; the chat artifact is published without it).
const WITH_AUDIO = LAPTOP || (MULTI && process.argv.includes("--audio"));
const outDir = path.join(here, MULTI ? "dist-multi" : LAPTOP ? "dist-laptop" : "dist");
const out = path.join(outDir, "index.html");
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
      // Laptop copy: the bundled file as it is (native resolution, up to 4K), never re-encoded.
      const file = path.join(root, "public/media", `${id}.webp`);
      const buf = LAPTOP
        ? await readFile(file)
        : await sharp(file).resize({ width: 1000, height: 1000, fit: "inside", withoutEnlargement: true }).webp({ quality: 68, effort: 5 }).toBuffer();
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
    "@/lib/asset": path.join(here, "shims/asset.ts"),
  };
  const plugin = {
    name: "single-file",
    setup(b) {
      b.onResolve({ filter: /^(next\/(link|navigation|dynamic)|@\/lib\/(url|asset))$/ }, (a) => ({ path: shims[a.path] }));
      b.onLoad({ filter: /[\\/]src[\\/]data[\\/]media\.ts$/ }, async (a) => {
        const text = await readFile(a.path, "utf8");
        const contents = MULTI
          ? text.replace(/"\/media\/([\w-]+)\.webp"/g, '"media/$1.webp"')
          : text.replace(/"\/media\/([\w-]+)\.webp"/g, (whole, id) => (media.map.has(id) ? JSON.stringify(media.map.get(id)) : whole));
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
      // The soundtrack player only appears in a build that ships the track (--multi --audio).
      "process.env.NEXT_PUBLIC_LOK_AUDIO": WITH_AUDIO ? "undefined" : '"0"',
    },
  });
  const js = res.outputFiles[0].text;
  console.log(`js       ${kb(js.length)} (with images)`);
  return js;
}

const media = MULTI ? { map: new Map() } : await mediaDataUris();
const [fontFaces, css, js] = await Promise.all([fonts(), styles(), script(media)]);
const favicon = `data:image/svg+xml;base64,${(await readFile(path.join(root, "public/favicon.svg"))).toString("base64")}`;

// Binary files the page reads (see standalone/shims/asset.ts), inlined for the one-file private copy.
const binKey = (f) => `__lok_bin_${f.replace(/\W/g, "_")}`;
let inlineBins = "";
if (LAPTOP) {
  for (const f of ["models/blades-of-chaos.glb", "audio/soundtrack.mp3"]) {
    const b64 = (await readFile(path.join(root, "public", f))).toString("base64");
    inlineBins += `window[${JSON.stringify(binKey(f))}]=${JSON.stringify(b64)};\n`;
  }
  console.log(`binaries ${kb(inlineBins.length)} (3D model and soundtrack, base64)`);
}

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
${inlineBins ? `<script>${inlineBins}</script>\n` : ""}<script>${js.replace(/<\/script/gi, "<\\/script")}</script>
</body>
</html>
`;

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });
await writeFile(out, html);
if (MULTI) {
  // Every image the page names, in all its sizes; the model; the soundtrack.
  const text = await readFile(path.join(src, "data/media.ts"), "utf8");
  const ids = [...new Set([...text.matchAll(/"\/media\/([\w-]+)\.webp"/g)].map((m) => m[1]))];
  await mkdir(path.join(outDir, "media"), { recursive: true });
  const have = new Set(await readdir(path.join(root, "public/media")));
  let n = 0;
  for (const id of ids) {
    for (const f of [`${id}.webp`, `${id}-sm.webp`, `${id}-md.webp`]) {
      if (!have.has(f)) continue;
      await copyFile(path.join(root, "public/media", f), path.join(outDir, "media", f));
      n++;
    }
  }
  // The artifact host serves only web file types and file:// pages cannot fetch, so the model ships
  // as a script holding its bytes in base64 (read by standalone/shims/asset.ts).
  for (const f of ["models/blades-of-chaos.glb"]) {
    await mkdir(path.dirname(path.join(outDir, f)), { recursive: true });
    const key = `__lok_bin_${f.replace(/\W/g, "_")}`;
    const b64 = (await readFile(path.join(root, "public", f))).toString("base64");
    await writeFile(path.join(outDir, `${f}.js`), `window[${JSON.stringify(key)}]=${JSON.stringify(b64)};\n`);
  }
  if (WITH_AUDIO) {
    await mkdir(path.join(outDir, "audio"), { recursive: true });
    await copyFile(path.join(root, "public/audio/soundtrack.mp3"), path.join(outDir, "audio/soundtrack.mp3"));
  }
  console.log(`files    ${n} images, the 3D model${WITH_AUDIO ? " and the soundtrack" : ""} beside index.html`);
}
const size = Buffer.byteLength(html);
console.log(`\n${path.relative(root, out)}  ${(size / 1024 / 1024).toFixed(2)} MB`);
if (size > LIMIT && !LAPTOP) {
  console.error(`Too large for a chat artifact (limit ${LIMIT / 1024 / 1024} MB).`);
  process.exit(1);
}
