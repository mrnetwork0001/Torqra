/* global torqraRenderResult */
/**
 * In-page HUD on airworthiness-directive sites: a small button that extracts the hardware
 * checklist from the current text selection, on device. Built with DOM APIs only.
 */
(function initTorqraHud() {
  if (document.getElementById("torqra-hud")) return;

  const hud = document.createElement("div");
  hud.id = "torqra-hud";

  const header = document.createElement("div");
  header.className = "tq-header";
  const title = document.createElement("strong");
  title.textContent = "Torqra";
  const btn = document.createElement("button");
  btn.className = "tq-btn";
  btn.textContent = "Extract selection";
  const close = document.createElement("button");
  close.className = "tq-close";
  close.setAttribute("aria-label", "Hide");
  close.textContent = "Close";
  header.append(title, btn, close);

  const body = document.createElement("div");
  body.className = "tq-body";
  const hint = document.createElement("div");
  hint.className = "tq-sub";
  hint.textContent = "Select directive text, then extract. Gemini Nano on this device first; identifiers are redacted before any cloud fallback.";
  body.appendChild(hint);

  hud.append(header, body);
  document.body.appendChild(hud);

  close.addEventListener("click", () => hud.remove());
  btn.addEventListener("click", () => {
    const text = String(window.getSelection() || "");
    btn.disabled = true;
    btn.textContent = "Extracting…";
    chrome.runtime.sendMessage({ type: "TORQRA_EXTRACT", text }, (res) => {
      btn.disabled = false;
      btn.textContent = "Extract selection";
      torqraRenderResult(body, res || { ok: false, error: "No response from extension." });
    });
  });
})();
