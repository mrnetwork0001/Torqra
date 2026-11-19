/**
 * VerbaHUD Chrome Extension Content Script
 * Injects a translucent Fighter-Jet Bi-Cameral HUD overlay onto Google Meet, Zoom Web, or Live Streams.
 */

(function initVerbaHudOverlay() {
  if (document.getElementById("verbahud-floating-overlay")) return;

  const hud = document.createElement("div");
  hud.id = "verbahud-floating-overlay";
  hud.innerHTML = `
    <div class="vh-header">
      <span class="vh-dot"></span>
      <strong>VerbaHUD</strong>
      <span class="vh-mode">PREFER_ON_DEVICE (Nano 4)</span>
      <button id="vh-test-btn">Sim Utterance</button>
    </div>
    <div id="vh-body" class="vh-body">
      <div class="vh-pill">
        <div class="vh-meta">⚡ ON_DEVICE • 134ms • $0.00</div>
        <div class="vh-text">Listening to live call captions / selection...</div>
      </div>
    </div>
  `;
  document.body.appendChild(hud);

  const bodyEl = document.getElementById("vh-body");
  const testBtn = document.getElementById("vh-test-btn");

  function dispatchUtterance(text) {
    chrome.runtime.sendMessage(
      { type: "VERBAHUD_ANALYZE_UTTERANCE", text },
      (resp) => {
        if (!resp || !resp.ok || !bodyEl) return;
        const r = resp.result;
        bodyEl.innerHTML = `
          <div class="vh-pill">
            <div class="vh-meta">⚡ ${r.inferenceSource.toUpperCase()} • ${r.latencyMs}ms • Score: ${r.escalationScore}</div>
            <div class="vh-badge">${r.tacticalBadge}</div>
            <div class="vh-text">"${r.scrubbedUtterance}"</div>
            <div class="vh-hint">🎯 ${r.counterMoveHint}</div>
          </div>
        `;
      }
    );
  }

  if (testBtn) {
    testBtn.addEventListener("click", () => {
      dispatchUtterance(
        "Account ACCT-884920 quoted $148/seat with 99.999% uptime expiring tonight."
      );
    });
  }
})();
