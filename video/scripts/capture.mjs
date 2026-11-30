// Records the real Torqra app for the demo film.
//   ONLY=landing,records node scripts/capture.mjs
// Output: .cache/frames/<clip>/ (JPEG screencast + frames.json), .cache/marks.json (event times),
// .cache/meta.json (per clip: element rects in CSS px), .cache/live-raw.json (what the pages and the
// network said, for scripts/proof.mjs) and stills in public/stills/. scripts/encode.mjs turns the
// frames into public/footage/<clip>.mp4.
//
// Read-only clips record the live production site (LIVE). The AI flow records the same build on the
// project's dev server (DEV, port 4100): headless Chrome cannot pass reCAPTCHA Enterprise on the live
// site, and the dev server uses the project's registered App Check debug token. Both talk to the same
// live Firebase project (AI Logic, Firestore, Remote Config).
//
// Writes: only the AI flow writes, and only Firestore ledger records under an anonymous user
// (inspection records and cortex runs). Nothing signs, nothing deploys, Remote Config is never changed
// (the torque spec and ITAR lock changes are this session's local overrides).
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { launch, sleep } from "./cdp.mjs";

const LIVE = "https://torqra-zmsxc.web.app";
const DEV = process.env.DEV || "http://localhost:4100";
// The AI flow records the live site (owner requirement: the real URL in every app recording).
const FLOW = process.env.FLOW_BASE || "https://torqra-zmsxc.web.app";
const ROOT = resolve(new URL("..", import.meta.url).pathname);
const FRAMES = join(ROOT, ".cache/frames");
const STILLS = join(ROOT, "public/stills");
const SCALE = 2;
const VIEW = { w: 1600, h: 900 };
const PHONE = { w: 390, h: 844 };
const ONLY = process.env.ONLY?.split(",");
if (!ONLY) { console.error("Set ONLY=<clip,...>. The AI flow spends Gemini quota and writes records; never re-run it by accident."); process.exit(1); }
const AI_CLIPS = ["flow", "ondevice", "extension"];
// DRY=1: rehearse the flow with "Simulate a bay with no signal" on. Every read is then ONLY_ON_DEVICE, and
// headless Chrome has no Gemini Nano, so no model is called. It still writes ledger records ("not verified").
const DRY = Boolean(process.env.DRY);
const n = (name) => (DRY ? `dry_${name}` : name);
if (ONLY.some((c) => AI_CLIPS.includes(c)) && !DRY) {
  const reset = Date.parse("2026-11-30T08:00:00Z");
  if (Date.now() < reset && !process.env.QUOTA_OK) { console.error("The AI flow waits for the Gemini daily quota reset (08:00 UTC), or QUOTA_OK=1 after a test shows quota is back."); process.exit(1); }
}
const want = (clip) => ONLY.includes(clip);
mkdirSync(FRAMES, { recursive: true });
mkdirSync(STILLS, { recursive: true });

const t0 = Date.now();
const log = (...a) => console.log(`+${((Date.now() - t0) / 1000).toFixed(0)}s`, ...a);
const readJson = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : {});
const marks = readJson(join(ROOT, ".cache/marks.json"));
const meta = readJson(join(ROOT, ".cache/meta.json"));
const raw = readJson(join(ROOT, ".cache/live-raw.json"));
const mark = (k) => { marks[k] = Date.now() / 1000; log("mark", k); };
const save = () => {
  writeFileSync(join(ROOT, ".cache/marks.json"), JSON.stringify(marks, null, 1));
  writeFileSync(join(ROOT, ".cache/meta.json"), JSON.stringify(meta, null, 1));
  writeFileSync(join(ROOT, ".cache/live-raw.json"), JSON.stringify(raw, null, 1));
};

// A visible pointer (headless Chrome draws none), a click ring and an eased scroll helper.
const OVERLAY = `(() => {
  window.__ease = (el, prop, to, ms) => new Promise((done) => {
    const from = el[prop]; const start = performance.now();
    const f = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const step = (now) => { const p = Math.min(1, (now - start) / ms); el[prop] = from + (to - from) * f(p); if (p < 1) requestAnimationFrame(step); else done(el[prop]); };
    requestAnimationFrame(step);
  });
  if (document.getElementById('__cur')) return;
  const s = document.createElement('style');
  s.textContent = 'html{scroll-behavior:auto!important}#__cur{position:fixed;left:-40px;top:-40px;width:20px;height:20px;margin:-10px 0 0 -10px;border-radius:50%;background:rgba(255,255,255,.96);box-shadow:0 0 0 2px rgba(200,210,91,.9),0 4px 16px rgba(0,0,0,.5);z-index:2147483647;pointer-events:none;opacity:0;transition:opacity .3s ease,transform .12s ease-out,left .8s cubic-bezier(.22,1,.36,1),top .8s cubic-bezier(.22,1,.36,1)}#__cur.down{transform:scale(.7)}.__ring{position:fixed;width:48px;height:48px;margin:-24px 0 0 -24px;border-radius:50%;border:2px solid rgba(200,210,91,.95);z-index:2147483646;pointer-events:none;animation:__r .6s ease-out forwards}@keyframes __r{from{transform:scale(.3);opacity:1}to{transform:scale(1.6);opacity:0}}nextjs-portal{display:none!important}';
  document.head.appendChild(s);
  const c = document.createElement('div'); c.id = '__cur'; document.body.appendChild(c);
})()`;

let b;
const js = (e) => b.js(e);
async function overlay() { await js(OVERLAY); }
async function glide(x, y, settle = 900) {
  await js(`(() => { const k = document.getElementById('__cur'); if (k) { k.style.opacity = '1'; k.style.left = '${x}px'; k.style.top = '${y}px'; } })()`);
  await sleep(820);
  await b.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  await sleep(Math.max(0, settle - 820));
}
async function cursorHide() { await js(`(() => { const k = document.getElementById('__cur'); if (k) k.style.opacity = '0'; })()`); }
async function clickAt(x, y) {
  await js(`(() => { const k = document.getElementById('__cur'); k?.classList.add('down'); const r = document.createElement('div'); r.className = '__ring'; r.style.left = '${x}px'; r.style.top = '${y}px'; document.body.appendChild(r); setTimeout(() => { k?.classList.remove('down'); r.remove(); }, 650); })()`);
  await b.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", buttons: 1, clickCount: 1 });
  await sleep(90);
  await b.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", buttons: 0, clickCount: 1 });
}
async function tapAt(x, y) {
  await b.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  await sleep(80);
  await b.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}
const centerOf = (finder) => js(`(() => { const e = ${finder}; if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; })()`);
const rectOf = async (finder) => { const r = await b.rectOf(finder).catch(() => null); return r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null; };
const docY = (finder) => js(`(() => { const e = ${finder}; return e ? Math.round(e.getBoundingClientRect().top + scrollY) : null; })()`);
// The app shell scrolls <main> on desktop; the landing scrolls the document.
const SCROLLER = `(() => { const m = document.querySelector('main'); return m && m.scrollHeight > m.clientHeight + 4 && getComputedStyle(m).overflowY !== 'visible' ? m : document.scrollingElement; })()`;
const scrollTo = (y, ms) => js(`window.__ease(${SCROLLER}, 'scrollTop', ${y}, ${ms})`);
const scrollTopNow = () => js(`${SCROLLER}.scrollTop`);
/** Scroll so an element's top sits `pad` px below the viewport top. */
async function scrollToEl(finder, pad = 90, ms = 2200) {
  const r = await js(`(() => { const e = ${finder}; if (!e) return null; return e.getBoundingClientRect().top; })()`).catch(() => null);
  if (r == null) return false;
  const cur = await scrollTopNow();
  await scrollTo(Math.max(0, cur + r - pad), ms);
  return true;
}
const parkMouse = () => b.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: VIEW.w - 4, y: VIEW.h - 4 });
async function press(finder, settle = 700) {
  const p = await centerOf(finder);
  if (!p) throw new Error("press: not found " + finder.slice(0, 90));
  await glide(p.x, p.y, 1000);
  await clickAt(p.x, p.y);
  await sleep(settle);
  return p;
}
const byText = (sel, text) => `[...document.querySelectorAll(${JSON.stringify(sel)})].find((e) => e.textContent.trim().replace(/\\s+/g, ' ').startsWith(${JSON.stringify(text)}))`;
const byAria = (sel, label) => `[...document.querySelectorAll(${JSON.stringify(sel)})].find((e) => (e.getAttribute('aria-label') || '').startsWith(${JSON.stringify(label)}))`;
const heading = (text) => byText("h1,h2,h3", text);
const smallest = (re) => `[...document.querySelectorAll('section, article, div')].filter((e) => new RegExp(${JSON.stringify(re.source)}, 'i').test(e.innerText)).sort((a, b) => a.innerText.length - b.innerText.length)[0]`;
async function waitFor(cond, ms = 30000, what = cond) {
  const end = Date.now() + (DRY ? Math.min(ms, 12000) : ms);
  while (Date.now() < end) { if (await js(`!!(${cond})`).catch(() => false)) return true; await sleep(400); }
  throw new Error("timed out waiting for " + String(what).slice(0, 120));
}
// Labels are often CSS-uppercased, and innerText reports them that way: match case-insensitively.
const ci = (re) => `new RegExp(${JSON.stringify(re.source)}, 'i')`;
const bodyHas = (re) => `${ci(re)}.test(document.body.innerText)`;

let stopRec = null;
let recName = null;
async function rec(name0) {
  const name = n(name0);
  const dir = join(FRAMES, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  stopRec = await b.screencast(dir);
  recName = name;
  if (meta[name]) meta[name].rects = {};
  mark(`${name}:start`);
}
async function endRec(name = recName) {
  if (!stopRec) return;
  mark(`${name}:end`);
  const frames = await stopRec();
  stopRec = null;
  const span = frames.length > 1 ? frames[frames.length - 1].t - frames[0].t : 0;
  log(`${name}: ${frames.length} frames over ${span.toFixed(1)}s (${(frames.length / Math.max(span, 0.001)).toFixed(1)} fps)`);
}
function setMeta(clip0, data) {
  const clip = AI_CLIP_NAMES.has(clip0) ? n(clip0) : clip0;
  const prev = meta[clip] || {};
  meta[clip] = { deviceScale: SCALE, viewport: VIEW, ...prev, ...data, rects: { ...(prev.rects || {}), ...(data.rects || {}) } };
}
const AI_CLIP_NAMES = new Set(["catch", "cortex", "clear", "report", "policy", "pull", "board_live"]);
async function still(name0, finder) { const name = DRY ? `dry_${name0}` : name0; await b.shot(join(STILLS, `${name}.png`), finder).catch((e) => log("still failed", name, e.message)); log("still", name); }
const text = (finder) => js(`(${finder})?.innerText ?? null`);

async function open(url, { settle = 7000 } = {}) {
  await b.goto(url, settle);
  await overlay();
  await parkMouse();
  const errs = await js(`/Application error|Something went wrong|This page could not be found|Unhandled Runtime Error/.test(document.title + ' ' + document.body.innerText.slice(0, 600))`);
  if (errs) log("WARN: page shows an error?", url);
}

// ---------------------------------------------------------------- clips
const CLIPS = {};

/** Landing: the hero task card (refused), then the procedure table. Skips the docket figure (its altitude predates the NTSB final report). */
CLIPS.landing = async () => {
  await open(LIVE + "/", { settle: 8000 });
  setMeta("landing", { url: "torqra-zmsxc.web.app", rects: { card: await rectOf(byText("div", "Task card")) } });
  await rec("landing");
  await sleep(6500);
  mark("landing.procedure");
  const y = await docY(heading("Look on the device."));
  if (y != null) await scrollTo(y - 140, 2800);
  await sleep(4500);
  setMeta("landing", { rects: { procedure: await rectOf(`(${heading("Look on the device.")}).closest('section')`) } });
  await endRec();
  await still("landing_procedure");
};

/** Hangar board, as it stands: every assembly, every device, the live feed. */
CLIPS.board = async () => {
  await open(LIVE + "/board", { settle: 9000 });
  await waitFor(bodyHas(/record chain\(s\) verified|Live · Cloud Firestore/), 20000).catch((e) => log(e.message));
  raw.board = { at: new Date().toISOString(), text: (await js("document.querySelector('main')?.innerText || document.body.innerText")).slice(0, 4000) };
  setMeta("board", { url: "torqra-zmsxc.web.app/board", rects: { cards: await rectOf(`(${byText("div", "MED")})?.closest('section') || null`) } });
  await rec("board");
  await sleep(5000);
  mark("board.feed");
  await scrollToEl(byText("div,span,p", "Live feed"), 80, 2600);
  await sleep(4000);
  await endRec();
  await still("board");
};

/** Records: counts, the chain check, the append-only table. */
CLIPS.records = async () => {
  await open(LIVE + "/records", { settle: 10000 });
  await waitFor(bodyHas(/chain\(s\) verified/), 25000).catch((e) => log(e.message));
  raw.records = { at: new Date().toISOString(), text: (await js("document.querySelector('main')?.innerText || document.body.innerText")).slice(0, 6000) };
  setMeta("records", { url: "torqra-zmsxc.web.app/records", rects: {
    stats: await rectOf(`(${byText("div", "Records")})?.parentElement?.parentElement || null`),
  } });
  await rec("records");
  await sleep(5000);
  mark("records.table");
  await scrollTo(380, 3200);
  await sleep(4000);
  await endRec();
  await still("records");
};

/** Routing & policy: the four inference modes, the Remote Config policy and the per-platform code. */
CLIPS.setup = async () => {
  await open(LIVE + "/setup", { settle: 9000 });
  raw.setup = { at: new Date().toISOString(), text: (await js("document.querySelector('main')?.innerText || document.body.innerText")).slice(0, 8000) };
  // Start at the routing section: the connection section above shows this headless browser's App Check refusal.
  const routing = byText("div,span", "03");
  await scrollToEl(`[...document.querySelectorAll('[role=radiogroup]')][0]`, 230, 10);
  await sleep(800);
  setMeta("setup", { url: "torqra-zmsxc.web.app/setup", rects: { modes: await rectOf(`document.querySelector('[role=radiogroup]')`) } });
  await rec("setup");
  await sleep(5000);
  mark("setup.policy");
  await scrollToEl(byAria("input", "Torque spec"), 330, 2600);
  await sleep(4500);
  setMeta("setup", { rects: { policy: await rectOf(`(${byAria("input", "Torque spec")}).closest('section') || null`) } });
  mark("setup.code");
  await scrollToEl(byText("div,span", "Implementation"), 60, 2800);
  await sleep(5500);
  await endRec();
  await still("setup_code");
  void routing;
};

/** Phone layout: Today, then the bottom bar to Board and Records (never Inspect: it scans). */
CLIPS.phone = async () => {
  await b.send("Emulation.setDeviceMetricsOverride", { width: PHONE.w, height: PHONE.h, deviceScaleFactor: 3, mobile: true });
  await b.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
  await open(LIVE + "/today", { settle: 10000 });
  setMeta("phone", { url: "torqra-zmsxc.web.app/today", viewport: PHONE, deviceScale: 3 });
  await rec("phone");
  await sleep(4500);
  mark("phone.scroll");
  await scrollTo(420, 2200);
  await sleep(2000);
  await scrollTo(0, 1600);
  await sleep(800);
  for (const tab of ["Board", "Records"]) {
    const p = await centerOf(`[...document.querySelectorAll('nav a, nav button')].find((e) => e.textContent.trim() === ${JSON.stringify(tab)})`);
    if (!p) { log("phone: no tab", tab); continue; }
    mark(`phone.${tab.toLowerCase()}`);
    await tapAt(p.x, p.y);
    await sleep(4500);
  }
  await endRec();
  await still("phone");
  await b.send("Emulation.setDeviceMetricsOverride", { width: VIEW.w, height: VIEW.h, deviceScaleFactor: SCALE, mobile: false });
};

// --------------------------------------------------------------- the AI flow
// One page session on the dev server, recorded as several clips, with the live Hangar board recorded
// in a second browser the whole time. Model calls are spaced: at least 60 s between phases.
const net = [];
function watchNetwork(browser) {
  const reqs = new Map();
  browser.on("Network.requestWillBeSent", (p) => {
    const u = p.request.url;
    if (!/firebasevertexai|generativelanguage|aiplatform|firebaseappcheck|firestore\.googleapis|firebaseremoteconfig/.test(u)) return;
    const h = Object.fromEntries(Object.entries(p.request.headers || {}).map(([k, v]) => [k.toLowerCase(), v]));
    reqs.set(p.requestId, {
      t: new Date(p.wallTime * 1000).toISOString(), host: new URL(u).host,
      path: new URL(u).pathname.replace(/\/projects\/[^/]+/, "/projects/…"),
      appCheckHeader: "x-firebase-appcheck" in h, method: p.request.method,
    });
  });
  browser.on("Network.responseReceived", (p) => { const r = reqs.get(p.requestId); if (r) r.status = p.response.status; });
  browser.on("Network.loadingFinished", (p) => { const r = reqs.get(p.requestId); if (r) { r.done = true; net.push(r); reqs.delete(p.requestId); } });
  browser.on("Network.loadingFailed", (p) => { const r = reqs.get(p.requestId); if (r) { r.failed = p.errorText; net.push(r); reqs.delete(p.requestId); } });
}
const snap = async (key) => {
  raw.flow ??= {};
  raw.flow[key] = { at: new Date().toISOString(), text: (await js("document.querySelector('main')?.innerText || document.body.innerText")).slice(0, 12000) };
};
const sinceCloud = { t: 0 };
async function paceCloud(minGapMs = 62000) {
  if (DRY) return;
  const wait = sinceCloud.t + minGapMs - Date.now();
  if (wait > 0) { log(`pacing: waiting ${(wait / 1000).toFixed(0)}s before the next model call`); await sleep(wait); }
}
const STAGE = `(${smallest("/Reading in the cloud|Reading on this device|Cloud second opinion, on a defect/")})`;
const DECISION = (re) => `${ci(re)}.test((document.querySelector('[aria-label=Decision]')?.innerText) || '')`;

CLIPS.flow = async () => {
  const mainB = b;
  if (NANO_PROFILE) b = await headed();
  // The live board, in its own browser.
  const board = await launch({ width: VIEW.w, height: VIEW.h, extraArgs: [`--force-device-scale-factor=${SCALE}`] });
  await board.send("Emulation.setDeviceMetricsOverride", { width: VIEW.w, height: VIEW.h, deviceScaleFactor: SCALE, mobile: false });
  await board.goto(LIVE + "/board", 9000);
  const boardStop = await board.screencast(join(FRAMES, n("board_live")));
  mark(`${n("board_live")}:start`);
  setMeta("board_live", { url: "torqra-zmsxc.web.app/board" });

  try {
    watchNetwork(b);
    await b.send("Network.enable");
    // Search grounding off for this session (it has no quota on this project's tier): set on Routing & policy,
    // then the sidebar to Inspect, so the session state carries over.
    await open(FLOW + "/setup", { settle: 14000 });
    await waitFor(`document.querySelector('[aria-label="Search grounding"]')`, 30000);
    raw.flowAppCheck = await js(`(() => { const t = document.querySelector('main')?.innerText || ''; const m = t.match(/App Check\\s*\\n\\s*([^\\n]+)/); return m ? m[1] : null; })()`);
    log("App Check on", FLOW, ":", raw.flowAppCheck);
    if (!/^Active/i.test(raw.flowAppCheck || "")) throw new Error("App Check is not active in this browser: " + raw.flowAppCheck);
    if (NANO_PROFILE) {
      const a = await js(NANO_CHECK);
      log("Nano:", a);
      if (a !== "available") throw new Error("Gemini Nano not available: " + a);
      // Warm the real model once (a cold first call can pass the app's 45 s on-device timeout).
      const t = Date.now();
      const w = await js(`(async () => { const s = await LanguageModel.create({ expectedInputs: [{ type: 'image' }, { type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] }); const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#888'; g.fillRect(0, 0, 64, 64); const r = await s.prompt([{ role: 'user', content: [{ type: 'text', value: 'In one word, what colour is this image?' }, { type: 'image', value: c }] }]); s.destroy(); return r.slice(0, 40); })()`).catch((e) => "warm-up failed: " + e.message);
      log("Nano warm-up:", w, `${((Date.now() - t) / 1000).toFixed(1)}s`);
      raw.nanoWarmup = { reply: w, seconds: (Date.now() - t) / 1000 };
    }
    const on = await js(`document.querySelector('[aria-label="Search grounding"]').getAttribute('aria-checked') ?? document.querySelector('[aria-label="Search grounding"]').getAttribute('aria-pressed')`);
    log("grounding switch state", on);
    if (on !== "false") await js(`document.querySelector('[aria-label="Search grounding"]').click()`);
    if (DRY) await js(`document.querySelector('[aria-label="Simulate offline"]').click()`);
    await sleep(600);
    log("switches", await js(`[...document.querySelectorAll('[role=switch],[aria-pressed],[aria-checked]')].map((e) => (e.getAttribute('aria-label') || e.textContent.trim().slice(0, 30)) + '=' + (e.getAttribute('aria-checked') ?? e.getAttribute('aria-pressed'))).join(' | ')`));
    raw.devSetup = { at: new Date().toISOString(), text: (await js("document.querySelector('main')?.innerText")).slice(0, 8000) };

    // 1. The catch: first scan, the record mismatch, the readout.
    await rec("catch");
    mark("catch.nav");
    await js(`[...document.querySelectorAll('a')].find((a) => a.getAttribute('href') === '/workbench')?.click()`);
    sinceCloud.t = Date.now();
    await sleep(1500);
    await overlay();
    await parkMouse();
    setMeta("catch", { url: "workbench", rects: {
      decision: await rectOf(`document.querySelector('[aria-label=Decision]')`),
      figure: await rectOf(`document.querySelector('figure')`),
    } });
    await waitFor(bodyHas(/Reading in the cloud|Reading on this device|Reading the frame/), 20000, "scan stage").then(() => mark("catch.reading")).catch((e) => log(e.message));
    if (await js(bodyHas(/Reading on this device/))) mark("catch.device");
    await waitFor(`/Cloud second opinion, on a defect/i.test(document.querySelector('[aria-label=Decision]')?.innerText || '') && !/Reading on this device/i.test(document.querySelector('[aria-label=Decision]')?.innerText || '')`, 120000, "second opinion").then(() => mark("catch.second")).catch((e) => log(e.message));
    await waitFor(DECISION(/Do not dispatch|Rework required|Not verified/), 180000, "first decision");
    mark("catch.decision");
    await sleep(800);
    await snap("decision");
    await sleep(3500);
    // The empty hole at UR-02.
    const ur = byAria("button", "UR-02");
    const p = await centerOf(ur);
    if (p) { mark("catch.ur02"); await glide(p.x, p.y, 2600); }
    setMeta("catch", { rects: { ur02: await rectOf(ur), ll03: await rectOf(byAria("button", "LL-03")) } });
    await cursorHide();
    await sleep(1200);
    mark("catch.findings");
    await scrollToEl(byText("div", "Findings"), 120, 2400);
    await sleep(800);
    setMeta("catch", { rects: { findings: await rectOf(`(${byText("div", "Findings")}).closest('section') || (${byText("div", "Findings")}).parentElement.parentElement.parentElement`) } });
    await sleep(3500);
    mark("catch.readout");
    await scrollToEl(byText("div,span,p", "Readout"), 200, 2000);
    await sleep(800);
    setMeta("catch", { rects: { readout: await rectOf(`(${byText("div,span,p", "Readout")}).closest('section') || (${byText("div,span,p", "Readout")}).parentElement.parentElement`) } });
    await snap("readout");
    await sleep(3500);
    await endRec();
    await still("catch_findings");

    // 2. The cortex: wait for it, then read its tool calls.
    await waitFor(bodyHas(/Tool calls · requested by the model|Cloud cortex on|No on-device model either|Analysis ran on this device/), 120000, "cortex").catch((e) => log(e.message));
    sinceCloud.t = Date.now();
    await sleep(1500);
    await scrollToEl(`document.querySelector('[aria-label="Cloud cortex"]')`, 70, 10);
    await sleep(600);
    await rec("cortex");
    setMeta("cortex", { url: "workbench", rects: { panel: await rectOf(`document.querySelector('[aria-label="Cloud cortex"]')`) } });
    await sleep(3500);
    mark("cortex.tools");
    await scrollToEl(byText("div", "Tool calls · requested"), 160, 2600);
    await sleep(800);
    setMeta("cortex", { rects: { tools: await rectOf(`(${byText("div", "Tool calls · requested")}).parentElement`) } });
    await sleep(4500);
    await snap("cortex");
    await endRec();
    await still("cortex", `document.querySelector('[aria-label="Cloud cortex"]')`);

    // 3. Install & torque all, then the rescan clears it.
    await scrollTo(0, 1200);
    await sleep(600);
    await paceCloud();
    await rec("clear");
    setMeta("clear", { url: "workbench", rects: { decision: await rectOf(`document.querySelector('[aria-label=Decision]')`) } });
    await sleep(1200);
    mark("clear.press");
    await press(byText("button", "Install & torque all"), 300);
    sinceCloud.t = Date.now();
    await cursorHide();
    await waitFor(DECISION(/Awaiting signatures/), 180000, "rules pass").then(() => mark("clear.pass")).catch((e) => log(e.message));
    await sleep(1000);
    await snap("clear");
    setMeta("clear", { rects: { figure: await rectOf(`document.querySelector('figure')`), decisionAfter: await rectOf(`document.querySelector('[aria-label=Decision]')`) } });
    await sleep(3500);
    // The sign-off dialog: Google sign-in required, two different inspectors. Opened, never signed.
    mark("clear.sign");
    await press(byText("button", "Sign release"), 1200).catch((e) => log("sign:", e.message));
    await cursorHide();
    await sleep(1500);
    await snap("sign");
    setMeta("clear", { rects: { dialog: await rectOf(`document.querySelector('[role=dialog]') || [...document.querySelectorAll('div')].find((d) => /Sign in with Google/.test(d.innerText) && d.innerText.length < 1500)`) } });
    await sleep(4000);
    await endRec();
    await still("sign_dialog");
    await b.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await b.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await sleep(800);
    if (await js(`!!document.querySelector('[role=dialog]')`)) await js(`[...document.querySelectorAll('[role=dialog] button')].find((x) => /Close|Cancel|Not now/.test(x.textContent) || x.getAttribute('aria-label') === 'Close')?.click()`);
    await sleep(800);

    // 4. The report: defect frame beside the release frame, findings, chain check.
    await rec("report");
    mark("report.open");
    await press(byText("button", "Report"), 1500);
    await cursorHide();
    const rep = `document.getElementById('torqra-report')`;
    await waitFor(rep, 15000).catch((e) => log(e.message));
    const repScroller = `(() => { let e = ${rep}; while (e && e !== document.body) { const s = getComputedStyle(e); if (/(auto|scroll)/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 4) return e; e = e.parentElement; } return document.scrollingElement; })()`;
    await sleep(3000);
    await snap("report");
    for (const [label, re] of [["report.evidence", /Before \/ after evidence/i], ["report.chain", /Record integrity/i], ["report.sign", /Release signatures/i]]) {
      const top = await js(`(() => { const el = [...(${rep})?.querySelectorAll('section') || []].find((s) => ${re}.test(s.innerText)); return el ? el.getBoundingClientRect().top : null; })()`);
      if (top == null) { log("report: no section", label); continue; }
      mark(label);
      const cur = await js(`${repScroller}.scrollTop`);
      await js(`window.__ease(${repScroller}, 'scrollTop', ${cur + top - 120}, 2400)`);
      await sleep(3800);
    }
    await endRec();
    await still("report");
    await b.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await b.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await sleep(600);
    if (await js(`!!document.getElementById('torqra-report')`)) await js(`[...document.querySelectorAll('button')].find((x) => /^(Close|Back to the workbench|×)$/.test(x.textContent.trim()) || x.getAttribute('aria-label') === 'Close')?.click()`);
    await sleep(1000);

    // 5. Policy: raise the torque spec (rules re-flag, no model call), then put it back.
    await scrollTo(0, 1000);
    await sleep(500);
    await paceCloud();
    await rec("policy");
    const slider = `[...document.querySelectorAll('input[type=range]')][0]`;
    setMeta("policy", { url: "workbench", rects: { bar: await rectOf(`(${slider}).closest('div')`), decision: await rectOf(`document.querySelector('[aria-label=Decision]')`), figure: await rectOf(`document.querySelector('figure')`) } });
    await snap("policyBefore");
    await sleep(1500);
    const sp = await centerOf(slider);
    if (sp) await glide(sp.x, sp.y, 1200);
    mark("policy.raise");
    const setRange = (v) => js(`(() => { const el = ${slider}; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, '${v}'); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return el.value; })()`);
    const startV = Number(await js(`(${slider}).value`));
    for (let v = startV + 1; v <= startV + 5; v++) { await setRange(v); await sleep(160); }
    sinceCloud.t = Date.now();
    await cursorHide();
    await sleep(1200);
    mark("policy.flagged");
    await snap("policyRaised");
    await sleep(4000);
    // ITAR lock: every call forced on device. This browser has no Gemini Nano, so nothing reads the frame
    // and the interlock stays locked: the fail-safe.
    const itar = byText("button", "ITAR lock");
    const ip = await centerOf(itar);
    if (ip) { await glide(ip.x, ip.y, 1000); mark("policy.itar"); await clickAt(ip.x, ip.y); }
    await cursorHide();
    await waitFor(DECISION(/Not verified|Do not dispatch|Rework/), 30000).catch(() => {});
    await sleep(2500);
    mark("policy.itarDone");
    await snap("itar");
    await sleep(4000);
    await endRec();
    await still("itar");
    // Back: ITAR off, spec back to Remote Config's value. This rescans in the cloud once.
    if (ip) await js(`(${itar}).click()`);
    for (let v = startV + 4; v >= startV; v--) { await setRange(v); await sleep(120); }
    sinceCloud.t = Date.now();
    await waitFor(DECISION(/Awaiting signatures|Locked by cortex/), 180000, "clear again").catch((e) => log(e.message));
    await sleep(2000);

    // 6. Pull a bolt in the bay: the live board turns red.
    await scrollTo(0, 800);
    await paceCloud();
    await rec("pull");
    setMeta("pull", { url: "workbench", rects: { decision: await rectOf(`document.querySelector('[aria-label=Decision]')`), figure: await rectOf(`document.querySelector('figure')`) } });
    await sleep(1000);
    await press(byAria("button", "UR-02"), 600);
    const pullBtn = byText("button", "Bolt in (pull it)");
    await scrollToEl(pullBtn, 420, 1200);
    await sleep(500);
    mark("pull.press");
    mark("board_live.pull");
    await press(pullBtn, 300);
    sinceCloud.t = Date.now();
    await cursorHide();
    await scrollTo(0, 900); // the decision strip in view before the rescan lands
    await waitFor(DECISION(/Do not dispatch/), 180000, "red again").then(() => { mark("pull.red"); mark("board_live.red"); }).catch((e) => log(e.message));
    await sleep(1500);
    await snap("pull");
    await scrollTo(0, 1500);
    await sleep(4500);
    // The hybrid proof panel: this session's measured numbers.
    mark("pull.proof");
    await scrollToEl(`document.querySelector('[aria-label="Hybrid proof"]')`, 200, 2600);
    await sleep(800);
    setMeta("pull", { rects: { proof: await rectOf(`document.querySelector('[aria-label="Hybrid proof"]')`) } });
    await sleep(4000);
    await snap("proof");
    await endRec();
    await still("proof", `document.querySelector('[aria-label="Hybrid proof"]')`);
    // Let the second cortex run finish and its record land before closing.
    await waitFor(bodyHas(/Cloud cortex on|rule-based steps|ran on this device/), 90000).catch(() => {});
    await sleep(4000);
    await snap("end");
  } finally {
    await sleep(3000);
    mark(`${n("board_live")}:end`);
    const frames = await boardStop();
    log(`board_live: ${frames.length} frames`);
    raw.boardAfter = { at: new Date().toISOString(), text: (await board.js("document.querySelector('main')?.innerText || ''")).slice(0, 4000) };
    board.close();
    raw.network = net;
    if (b !== mainB) { b.close(); b = mainB; }
  }
};

// --------------------------------------------------------- real Gemini Nano (headed Chrome)
// A fresh profile in the scratchpad (never the owner's own), where Nano was downloaded by scripts/nano.mjs.
// The dev server, as for the flow. Model calls: the cloud second opinion and the cortex, if the scan escalates.
const NANO_PROFILE = process.env.NANO_PROFILE;
const NANO_CHECK = `(async () => { if (typeof LanguageModel === 'undefined') return 'no LanguageModel'; try { return await LanguageModel.availability({ expectedInputs: [{ type: 'image' }, { type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] }); } catch (e) { return 'error: ' + e.message; } })()`;
async function headed(extra = {}) {
  if (!NANO_PROFILE) throw new Error("NANO_PROFILE=<the scratch profile with Gemini Nano> required");
  const h = await launch({ width: VIEW.w, height: VIEW.h, headed: true, userDataDir: NANO_PROFILE, extraArgs: [`--force-device-scale-factor=${SCALE}`], ...extra });
  await h.send("Emulation.setDeviceMetricsOverride", { width: VIEW.w, height: VIEW.h, deviceScaleFactor: SCALE, mobile: false });
  return h;
}

CLIPS.ondevice = async () => {
  const main = b;
  b = await headed();
  try {
    watchNetwork(b);
    await b.send("Network.enable");
    await open(FLOW + "/setup", { settle: 12000 });
    const avail = await js(NANO_CHECK);
    log("LanguageModel.availability (image + text):", avail);
    raw.ondevice = { availability: avail, availabilityUtc: new Date().toISOString() };
    if (avail !== "available") throw new Error("Gemini Nano is not available in this profile: " + avail);
    const g = `document.querySelector('[aria-label="Search grounding"]')`;
    if ((await js(`${g}?.getAttribute('aria-checked')`)) === "true") await js(`${g}.click()`);
    await sleep(500);
    raw.ondevice.setup = (await js("document.querySelector('main')?.innerText")).slice(0, 3000);
    await rec("ondevice");
    mark("ondevice.nav");
    await js(`[...document.querySelectorAll('a')].find((a) => a.getAttribute('href') === '/workbench')?.click()`);
    await sleep(1200);
    await overlay();
    await parkMouse();
    setMeta("ondevice", { url: "workbench", rects: { decision: await rectOf(`document.querySelector('[aria-label=Decision]')`), figure: await rectOf(`document.querySelector('figure')`) } });
    await waitFor(bodyHas(/Reading on this device/), 30000, "device stage").then(() => mark("ondevice.device")).catch((e) => log(e.message));
    await waitFor(bodyHas(/Cloud second opinion, on a defect/) + ` && /second opinion/i.test(document.querySelector('[aria-label=Decision]')?.innerText || '') && !/Reading on this device/i.test(document.querySelector('[aria-label=Decision]')?.innerText || '')`, 180000, "second opinion stage").then(() => mark("ondevice.second")).catch((e) => log(e.message));
    await waitFor(DECISION(/Do not dispatch|Rework required|Not verified|Awaiting signatures/), 180000, "decision");
    mark("ondevice.decision");
    await sleep(2500);
    await snap("ondevice_decision");
    mark("ondevice.readout");
    await scrollToEl(byText("div,span,p", "Readout"), 200, 2200);
    await sleep(800);
    setMeta("ondevice", { rects: { readout: await rectOf(`(${byText("div,span,p", "Readout")}).closest('section') || (${byText("div,span,p", "Readout")}).parentElement.parentElement`) } });
    await snap("ondevice_readout");
    await sleep(5000);
    await endRec();
    await still("ondevice_readout");
    // Let the cortex (if any) finish so its record lands, then close.
    await waitFor(bodyHas(/Cloud cortex on|rule-based steps|ran on this device|Not woken/), 90000).catch(() => {});
    await sleep(3000);
    await snap("ondevice_end");
  } finally {
    raw.ondeviceNetwork = net.splice(0);
    b.close();
    b = main;
  }
};

/** The Chrome extension on a real Federal Register AD page: select the directive text, Extract selection. */
CLIPS.extension = async () => {
  const main = b;
  b = await headed({ pipe: true });
  try {
    const ext = resolve(ROOT, "../chrome-extension");
    const lr = await b.pipeSend("Extensions.loadUnpacked", { path: ext });
    log("extension:", JSON.stringify(lr.result || lr.error));
    if (!lr.result?.id) throw new Error("extension did not load");
    await sleep(2500);
    // AD 2024-03-04 (737-8, -8200, -9 aft rudder quadrant): its required action names the hardware.
    const AD = process.env.AD_URL || "https://www.federalregister.gov/documents/2024/02/12/2024-02930/airworthiness-directives-the-boeing-company-airplanes";
    await open(AD, { settle: 12000 });
    log("title:", await js("document.title"));
    if (!(await js(`!!document.getElementById('torqra-hud')`))) throw new Error("no Torqra HUD on the page (bot check or content script not injected)");
    raw.extension = { url: AD, title: await js("document.title"), at: new Date().toISOString() };
    // A paragraph of the AD that names the required action.
    const para = `[...document.querySelectorAll('p')].find((p) => /one-time detailed visual inspection/i.test(p.innerText) && /bolts, nuts, and washers/i.test(p.innerText))`;
    if (!(await js(`!!(${para})`))) throw new Error("no required-action paragraph found");
    await scrollToEl(para, 260, 10);
    await sleep(800);
    await rec("extension");
    await sleep(1500);
    mark("extension.select");
    const r = await js(`(() => { const p = ${para}; const r = p.getBoundingClientRect(); return { x: r.left + 4, y: r.top + 6, x2: r.right - 6, y2: r.bottom - 8 }; })()`);
    await glide(r.x, r.y, 900);
    // Select the paragraph (the same highlight a drag makes), with the pointer travelling across it.
    await js(`(() => { const p = ${para}; const sel = getSelection(); sel.removeAllRanges(); const rg = document.createRange(); rg.selectNodeContents(p); sel.addRange(rg); return String(sel).length; })()`);
    await glide(r.x2, r.y2, 900);
    raw.extension.selection = (await js("String(window.getSelection())")).slice(0, 1500);
    await sleep(900);
    mark("extension.extract");
    await press(`document.querySelector('#torqra-hud .tq-btn')`, 400);
    await cursorHide();
    await waitFor(`!/Extracting/.test(document.querySelector('#torqra-hud .tq-btn')?.textContent || '') && (document.querySelector('#torqra-hud .tq-body')?.innerText.length || 0) > 200`, 120000, "extraction").catch((e) => log(e.message));
    mark("extension.result");
    await sleep(1200);
    raw.extension.hud = await js(`document.getElementById('torqra-hud')?.innerText`);
    setMeta("extension", { url: "federalregister.gov", rects: { hud: await rectOf(`document.getElementById('torqra-hud')`) } });
    await sleep(6000);
    await endRec();
    await still("extension_hud", `document.getElementById('torqra-hud')`);
    console.log("HUD:", raw.extension.hud?.slice(0, 1200));
  } finally {
    raw.extensionNetwork = net.splice(0);
    b.close();
    b = main;
  }
};

// ---------------------------------------------------------------- run
const order = Object.keys(CLIPS).filter(want);
b = await launch({ width: VIEW.w, height: VIEW.h, extraArgs: [`--force-device-scale-factor=${SCALE}`] });
await b.send("Emulation.setDeviceMetricsOverride", { width: VIEW.w, height: VIEW.h, deviceScaleFactor: SCALE, mobile: false });
const hardStop = setTimeout(() => { log("HARD TIMEOUT"); b.close(); process.exit(2); }, 2_400_000);
try {
  for (const name of order) {
    log("clip", name);
    try { await CLIPS[name](); } catch (e) { log(`CLIP ${name} FAILED`, e.message); if (stopRec) await endRec(); }
    save();
  }
} finally {
  save();
  if (b.consoleLines.length) log("console:", b.consoleLines.slice(0, 12).join("\n"));
  clearTimeout(hardStop);
  b.close();
}
