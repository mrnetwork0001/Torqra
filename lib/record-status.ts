import type { TagTone } from "@/components/ui/Primitives";
import type { LedgerEntry } from "@/lib/firebase";

/** Plain-words status of one ledger record, shared by the hangar board and the phone Today screen. */
export function describeRecord(e: LedgerEntry): { label: string; tone: TagTone; line: string } {
  if (e.stage === "RELEASE_SIGNOFF") {
    return e.status === "RELEASED"
      ? { label: "Released", tone: "ok", line: "Two inspectors signed" }
      : { label: "1 of 2 signed", tone: "warn", line: "Awaiting an independent inspector" };
  }
  if (e.stage === "AIRWORTHINESS_CORTEX") return { label: "Cortex", tone: "void", line: String(e.verdict ?? "").replace(/_/g, " ").toLowerCase() };
  switch (e.status) {
    case "FLIGHT_RELEASE_LOCKED":
      return Number(e.mismatchCount) > 0
        ? { label: "Record mismatch", tone: "bad", line: "Checklist says done, camera says no" }
        : { label: "Do not dispatch", tone: "bad", line: "Missing hardware or a crack" };
    case "CAUTION_TORQUE_DRIFT":
      return { label: "Rework", tone: "warn", line: "Torque or cotter pin out of spec" };
    case "AWAITING_VISUAL_VERIFICATION":
      return { label: "Not verified", tone: "void", line: "No confident visual check yet" };
    case "AIRWORTHY_VERIFIED":
      return { label: "Rules pass", tone: "ok", line: "Awaiting two signatures" };
    default:
      return { label: String(e.status ?? e.stage ?? "—"), tone: "void", line: "" };
  }
}
