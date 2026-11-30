/* global torqraRenderResult */
const statusEl = document.getElementById("status");
const routeEl = document.getElementById("route");
const outEl = document.getElementById("out");
const extractBtn = document.getElementById("extract");
const downloadBtn = document.getElementById("download");
const pasteEl = document.getElementById("paste");
const onDeviceEl = document.getElementById("ondevice");

const STATUS_TEXT = {
  available: "Gemini Nano: ready on this device",
  downloadable: "Gemini Nano: not downloaded yet",
  downloading: "Gemini Nano: downloading…",
  unavailable: "Gemini Nano: not supported on this device",
  "no-api": "No Prompt API in this Chrome (needs Chrome 138+)",
};

/** One sentence on where the next extraction will run, from the same rules the worker applies. */
function routeText(s) {
  const nano = s.availability === "available";
  if (s.onDeviceOnly) return nano ? "Next run: on this device. Cloud is off." : "Next run: blocked. On-device only is on and Gemini Nano is not ready.";
  if (nano) return `Next run: on this device. Cloud fallback: ${s.cloudConfigured ? s.cloudModel : "not configured"}.`;
  return s.cloudConfigured
    ? `Next run: in the cloud on ${s.cloudModel}, because Gemini Nano is not ready.`
    : "Next run: blocked. Gemini Nano is not ready and this build has no Firebase project.";
}

function show(s) {
  statusEl.textContent = STATUS_TEXT[s.availability] || `Gemini Nano: ${s.availability}`;
  downloadBtn.style.display = s.availability === "downloadable" ? "block" : "none";
  onDeviceEl.checked = s.onDeviceOnly;
  routeEl.textContent = routeText(s);
  return s;
}

async function refreshStatus() {
  return show(await chrome.runtime.sendMessage({ type: "TORQRA_STATUS" }));
}

onDeviceEl.addEventListener("change", async () => {
  show(await chrome.runtime.sendMessage({ type: "TORQRA_SET_ON_DEVICE_ONLY", value: onDeviceEl.checked }));
});

// Downloading needs a user gesture, so it runs here in the popup rather than the worker.
downloadBtn.addEventListener("click", async () => {
  downloadBtn.disabled = true;
  try {
    const session = await LanguageModel.create({
      expectedInputs: [{ type: "text", languages: ["en"] }],
      expectedOutputs: [{ type: "text", languages: ["en"] }],
      monitor(m) {
        m.addEventListener("downloadprogress", (e) => {
          statusEl.textContent = `Downloading Gemini Nano… ${Math.round(e.loaded * 100)}%`;
        });
      },
    });
    session.destroy();
  } catch (e) {
    statusEl.textContent = `Download failed: ${e.message || e}`;
  }
  downloadBtn.disabled = false;
  refreshStatus();
});

async function selectionFromActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return "";
  try {
    const [res] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => String(window.getSelection() || ""),
    });
    return res?.result || "";
  } catch {
    return ""; // e.g. chrome:// pages cannot be scripted
  }
}

extractBtn.addEventListener("click", async () => {
  const text = pasteEl.value.trim() || (await selectionFromActiveTab());
  extractBtn.disabled = true;
  extractBtn.textContent = "Extracting…";
  const res = await chrome.runtime.sendMessage({ type: "TORQRA_EXTRACT", text });
  torqraRenderResult(outEl, res);
  extractBtn.disabled = false;
  extractBtn.textContent = "Extract from selection";
});

refreshStatus();
