/**
 * Torqra Chrome Extension Content Script
 * Injects the Torqra Airworthiness & Fastener Verification HUD onto MRO and FAA portals.
 */

(function initTorqraOverlay() {
  if (document.getElementById("torqra-floating-overlay")) return;

  const hud = document.createElement("div");
  hud.id = "torqra-floating-overlay";
  hud.innerHTML = `
    <div class="vh-header">
      <span class="vh-dot"></span>
      <strong>Torqra AR</strong>
      <span class="vh-mode">PREFER_ON_DEVICE (Nano 4)</span>
      <button id="vh-test-btn">Scan AD 2024-02-51</button>
    </div>
    <div id="vh-body" class="vh-body">
      <div class="vh-pill">
        <div class="vh-meta">⚡ ON_DEVICE • 128ms • $0.00</div>
        <div class="vh-text">Ready to verify B737-9 MED door-plug retaining bolts & cotter pins...</div>
      </div>
    </div>
  `;
  document.body.appendChild(hud);

  const bodyEl = document.getElementById("vh-body");
  const testBtn = document.getElementById("vh-test-btn");

  if (testBtn) {
    testBtn.addEventListener("click", () => {
      chrome.runtime.sendMessage(
        {
          type: "TORQRA_VERIFY_FASTENER",
          text: "Inspector A&P-449182 auditing ITAR-994810 door-plug bolt UR-02 (0.0 ft-lbs, missing cotter pin).",
        },
        (resp) => {
          if (!resp || !resp.ok || !bodyEl) return;
          const r = resp.result;
          bodyEl.innerHTML = `
            <div class="vh-pill">
              <div class="vh-meta">⚡ ${r.inferenceSource.toUpperCase()} • ${r.latencyMs}ms • ${r.directiveCode}</div>
              <div class="vh-badge">${r.airworthinessStatus}</div>
              <div class="vh-text">"${r.scrubbedNote}"</div>
              <div class="vh-hint">🔩 ${r.actionRequired}</div>
            </div>
          `;
        }
      );
    });
  }
})();
