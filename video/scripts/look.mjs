// Dev helper: viewport screenshots of live routes for planning the capture. Read-only routes only
// (never /workbench: it scans on load, which spends Gemini quota and writes a record).
//   OUT=<dir> W=1600 H=900 node scripts/look.mjs [route ...]
import { launch, sleep } from "./cdp.mjs";
import { join } from "node:path";
const BASE = process.env.BASE || "https://torqra-zmsxc.web.app";
const OUT = process.env.OUT;
const W = +(process.env.W || 1600), H = +(process.env.H || 900);
const routes = process.argv.slice(2);
if (routes.some((r) => r.startsWith("/workbench"))) { console.error("look.mjs never opens /workbench"); process.exit(1); }
const b = await launch({ width: W, height: H });
for (const r of routes) {
  await b.goto(BASE + r, +(process.env.SETTLE || 9000));
  const name = r.replace(/[^a-z0-9]+/gi, "_") || "root";
  await b.shot(join(OUT, `${name}.png`));
  const h = await b.js("document.documentElement.scrollHeight");
  const text = await b.js("document.body.innerText.slice(0, 2500)");
  console.log("=====", r, "height", h, "\n", text);
}
console.log(b.consoleLines.slice(0, 10));
b.close();
