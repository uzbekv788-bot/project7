// node tools/shot.mjs out.jpg "track=city&s=0.1" ... Renders stills in headless Chromium, several at once.
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = path.resolve(import.meta.dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg", ".webp": "image/webp", ".png": "image/png", ".mp3": "audio/mpeg", ".json": "application/json" };
export const serve = () =>
  new Promise((ok) => {
    const s = http.createServer((q, r) => {
      const f = path.join(root, decodeURIComponent(q.url.split("?")[0]));
      fs.readFile(f.endsWith("/") ? f + "index.html" : f, (e, d) => {
        r.writeHead(e ? 404 : 200, { "content-type": TYPES[path.extname(f)] ?? "application/octet-stream" });
        r.end(d);
      });
    });
    s.listen(0, () => ok({ url: `http://localhost:${s.address().port}/`, close: () => s.close() }));
  });
export const launch = () => chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
if (process.argv[1] === import.meta.filename) {
  const [out, ...shots] = process.argv.slice(2);
  const [w, h] = (process.env.SIZE ?? "960x540").split("x").map(Number);
  const srv = await serve();
  const b = await launch();
  const one = async (q, i) => {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    const log = [];
    p.on("console", (m) => ["error", "warning"].includes(m.type()) && !/GPU stall|ReadPixels/.test(m.text()) && log.push(m.text().slice(0, 900)));
    p.on("pageerror", (e) => log.push("PAGE " + e.stack?.slice(0, 500)));
    const t = Date.now();
    await p.goto(srv.url + "shot.html?" + q);
    const ok = await p.waitForFunction("window.ready || window.errors?.length", null, { timeout: 110000 }).then(() => 1, () => 0);
    console.log(q, ok ? "" : "TIMEOUT", Date.now() - t + "ms", JSON.stringify(await p.evaluate("window.info")), JSON.stringify(await p.evaluate("window.errors")), [...new Set(log)].slice(0, 4).join("\n"));
    await p.screenshot({ path: out.replace("%", i), type: "jpeg", quality: 90 });
    await p.close();
  };
  await Promise.all(shots.map(one));
  await b.close();
  srv.close();
}
