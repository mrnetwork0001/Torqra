// Prepares real Gemini Nano in a fresh, headed Chrome profile (never the owner's own profile):
// opens Routing & policy on the dev server and, if Chrome reports the model as downloadable, presses
// the app's own "Download Gemini Nano" button with a real mouse click (a user gesture), then waits.
//   PROFILE=<dir> node scripts/nano.mjs        (prints availability and download progress)
import { mkdirSync } from "node:fs";
import { launch, sleep } from "./cdp.mjs";

const DEV = process.env.DEV || "http://localhost:4100";
const PROFILE = process.env.PROFILE;
if (!PROFILE) { console.error("PROFILE=<fresh scratch dir> required"); process.exit(1); }
mkdirSync(PROFILE, { recursive: true });
const b = await launch({ width: 1600, height: 900, headed: true, userDataDir: PROFILE });
const t0 = Date.now();
const log = (...a) => console.log(`+${((Date.now() - t0) / 1000).toFixed(0)}s`, ...a);
const avail = () => b.js(`(async () => { if (typeof LanguageModel === 'undefined') return 'no LanguageModel'; try { return await LanguageModel.availability({ expectedInputs: [{ type: 'image' }, { type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] }); } catch (e) { return 'error: ' + e.message; } })()`);
try {
  await b.goto(DEV + "/setup", 15000);
  let a = await avail();
  log("availability (image+text):", a, "| text only:", await b.js(`(async () => typeof LanguageModel === 'undefined' ? 'n/a' : await LanguageModel.availability())()`));
  if (a === "downloadable" || a === "downloading") {
    const p = await b.js(`(() => { const e = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith('Download Gemini Nano')); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    if (p) {
      await b.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: p.x, y: p.y });
      await b.send("Input.dispatchMouseEvent", { type: "mousePressed", x: p.x, y: p.y, button: "left", buttons: 1, clickCount: 1 });
      await b.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: p.x, y: p.y, button: "left", buttons: 0, clickCount: 1 });
      log("pressed Download Gemini Nano");
    } else log("no download button on the page");
    const end = Date.now() + Number(process.env.WAIT_MS || 1_500_000);
    while (Date.now() < end) {
      await sleep(15000);
      a = await avail();
      const ui = await b.js(`(() => { const t = document.querySelector('main')?.innerText || ''; const i = t.search(/ON-DEVICE MODEL/i); return t.slice(i, i + 160).replace(/\\s+/g, ' '); })()`).catch(() => "");
      log("availability:", a, "|", ui);
      if (a === "available") break;
    }
  }
  log("final:", a);
} finally {
  b.close();
}
