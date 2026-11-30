# Torqra: technical spec

## Data flow (one scan)
1. **Capture.** `lib/render-canvas.ts` renders a neutral simulated frame (no status colours) or a camera frame with guide circles and fastener codes.
2. **Stage 0.** `scrubSensitiveText()` redacts identifiers from the mechanic note.
3. **Stage 1.** `runOnDeviceVisionReflex()` calls the hybrid vision model. Mode resolution: ITAR lock, no project, or offline → `ONLY_ON_DEVICE`; otherwise the selected mode (default `PREFER_ON_DEVICE`). `ONLY_ON_DEVICE` calls are skipped unless Chrome reports the model as `available`. If findings are missing, incomplete, below `min_vision_confidence`, or report any defect (no bolt, no pin, a crack), an `ONLY_IN_CLOUD` second opinion runs on the same frame. The cloud acts as referee: where the two disagree, its finding wins if it meets `min_vision_confidence`. A small on-device model can contradict itself; a release decision must not rest on that.
4. **Rules.** `fuseInspection()` → `decideInterlock()` → `computeEscalationScore()`.
5. **Stage 2** (score ≥ `cortex_escalation_threshold`, once per distinct defect signature). The steps are Search grounding (`ONLY_IN_CLOUD`), then a `PREFER_IN_CLOUD` chat with function declarations, up to 5 tool turns. Tools run through `executeTorqraTool()`, which refuses unlocks while the rules lock.
6. **Cloud models.** Every cloud call goes through `withCloudModelFallback()`: the Remote Config model first, then `gemini-3-flash-preview`, `gemini-3.5-flash-lite`, `gemini-flash-lite-latest`. A model that times out or is overloaded rests for 10 minutes, per call kind (vision, grounding, cortex), so a slow grounding call never benches the vision model. Timeouts: vision 15 s, cortex 35 s, grounding 45 s.
7. **Ledger.** One record per distinct defect signature, with `inspectorUid`; reported as synced, queued offline, or local-only.

## Fusion rules
| Camera | Records | Result |
| --- | --- | --- |
| confident finding | any | worse of camera state and torque-log state |
| low-confidence "missing" | any | missing (an unsure defect still counts) |
| low-confidence "fine" | any | UNVERIFIED |
| none (camera mode) | any | UNVERIFIED (or worse, from torque) |
| none (simulation) | simulated telemetry | telemetry state, marked "telemetry only" |

**Record mismatch** = checklist signed off AND the camera sees a missing bolt or cotter pin.

**Release** requires: every fastener seen with confidence and nominal, every checklist item signed off, and no mismatch.

## Escalation scores
| Condition | Score |
| --- | --- |
| Record mismatch | 0.98 |
| Missing bolt or crack | 0.96 |
| Under-torqued or missing pin | 0.84 |
| Unsure on-device result | 0.78 |
| No vision result | 0.40 |
| All clear | 0.10 |

Default threshold: 0.72.

## Remote Config keys
`torque_tolerance_ft_lbs`, `cortex_escalation_threshold`, `min_vision_confidence`, `strict_itar_privacy_lock`, `default_inference_mode`, `cloud_cortex_model`. See `remoteconfig.template.json`.
