/**
 * Shared result renderer for the popup and the in-page HUD.
 * Model output is untrusted: it is only ever inserted with textContent, never innerHTML.
 */
// eslint-disable-next-line no-unused-vars
function torqraRenderResult(container, res) {
  container.replaceChildren();
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };

  const meta = el(
    "div",
    "tq-meta",
    res.ok
      ? `${res.inferenceSource === "in_cloud" ? "IN_CLOUD" : "ON_DEVICE"} · ${res.model || "Gemini Nano"} · ${
          res.latencyMs
        } ms · redacted ${res.redactedCount}${res.truncated ? " · input truncated to 8,000 chars" : ""}`
      : `Redacted ${res.redactedCount ?? 0} identifier(s) locally`
  );
  container.appendChild(meta);
  if (res.ok && res.routeNote) container.appendChild(el("div", "tq-sub", res.routeNote));

  if (!res.ok) {
    container.appendChild(el("div", "tq-error", res.error || "Extraction failed."));
    return;
  }

  const d = res.data || {};
  if (d.documentTitle) container.appendChild(el("div", "tq-title", d.documentTitle));
  if (d.appliesTo) container.appendChild(el("div", "tq-sub", `Applies to: ${d.appliesTo}`));
  if (d.complianceTime) container.appendChild(el("div", "tq-sub", `Compliance: ${d.complianceTime}`));

  const hw = Array.isArray(d.hardware) ? d.hardware : [];
  container.appendChild(el("div", "tq-h", `Hardware (${hw.length})`));
  if (hw.length === 0) container.appendChild(el("div", "tq-sub", "No hardware requirements found in the selection."));
  for (const h of hw) {
    const row = el("div", "tq-row");
    row.appendChild(el("div", "tq-item", h.item || "(unnamed)"));
    row.appendChild(el("div", "tq-req", h.requirement || ""));
    if (h.torqueOrSpec) row.appendChild(el("div", "tq-spec", h.torqueOrSpec));
    container.appendChild(row);
  }

  const steps = Array.isArray(d.inspectionSteps) ? d.inspectionSteps : [];
  if (steps.length) {
    container.appendChild(el("div", "tq-h", "Inspection steps"));
    const ol = el("ol", "tq-steps");
    for (const s of steps) ol.appendChild(el("li", undefined, s));
    container.appendChild(ol);
  }
  container.appendChild(el("div", "tq-foot", "Extracted by a small model. Check against the source document."));
}
