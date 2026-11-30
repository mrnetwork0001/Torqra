"use client";

import { useState } from "react";
import { InspectorStamp, initialsOf } from "@/components/ui/Primitives";
import type { InspectorIdentity } from "@/lib/firebase";
import {
  validateAdditionalSignature,
  type InspectorSignature,
  type InterlockDecision,
} from "@/lib/inspection-core";
import { Portal } from "@/components/ui/Portal";

export function SignOffDialog(props: {
  decision: InterlockDecision;
  assembly: string;
  directiveCode: string;
  existing: InspectorSignature[];
  requiredSignatures: number;
  frameHash: string | null;
  identity: InspectorIdentity | null;
  cloudConfigured: boolean;
  onGoogleSignIn: () => void;
  onSignOutForSecondInspector: () => void;
  onSign: (s: InspectorSignature) => void;
  onClose: () => void;
}) {
  const { identity, cloudConfigured, existing } = props;
  const isSecond = existing.length > 0;
  const googleIdentity = identity && !identity.isAnonymous ? identity : null;
  const [localName, setLocalName] = useState("");
  const [attest, setAttest] = useState(false);
  const needsGoogle = cloudConfigured && !googleIdentity;
  const name = googleIdentity ? googleIdentity.displayName : localName.trim();

  const candidate = {
    name,
    uid: googleIdentity?.uid ?? null,
    verifiedIdentity: Boolean(googleIdentity),
  };
  const check = validateAdditionalSignature(existing, candidate);
  const sameGoogleUser = Boolean(googleIdentity && existing.some((s) => s.uid === googleIdentity.uid));
  const canSign = !needsGoogle && attest && check.ok;

  const sign = () => {
    if (!canSign) return;
    props.onSign({
      ...candidate,
      provider: googleIdentity ? "Google" : "Local demo (identity not verified)",
      signedAt: new Date().toISOString(),
      frameHash: props.frameHash,
    });
  };

  return (
    <Portal>
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={isSecond ? "Independent inspection signature" : "Sign release"}>
      <div className="sheet task-card on-card w-full max-w-xl shadow-2xl">
        <div className="grid grid-cols-[1fr_auto_auto] border-b border-card-rule">
          <div className="border-r border-card-rule px-4 py-2.5">
            <div className="cell-k">{isSecond ? "Independent inspection · RII" : "Return to service"}</div>
            <div className="text-[14px] font-semibold">{props.assembly}</div>
          </div>
          <div className="border-r border-card-rule px-4 py-2.5">
            <div className="cell-k">Signature</div>
            <div className="font-mono text-[14px]">
              {existing.length + 1} / {props.requiredSignatures}
            </div>
          </div>
          <button onClick={props.onClose} className="px-4 text-[12px] text-card-dim hover:text-card-ink" aria-label="Close">
            Close
          </button>
        </div>

        <div className="border-b border-card-rule px-4 py-3 text-[13px]">
          <div className="font-mono text-[11px] text-card-dim">
            {props.decision.verifiedCount}/{props.decision.totalCount} fasteners visually verified · {props.directiveCode}
          </div>
          <p className="mt-1">
            {isSecond
              ? `Already signed by ${existing.map((s) => s.name).join(", ")}. Flight-critical hardware needs a second, independent inspector, as with a Required Inspection Item. It must be a different person.`
              : `Rules pass. Release needs ${props.requiredSignatures} inspectors: the camera and the models are a second pair of eyes, not the signature.`}
          </p>
          {props.frameHash && (
            <div className="mt-1 font-mono text-[10.5px] text-card-dim">Frame you are signing for · SHA-256 {props.frameHash.slice(0, 20)}…</div>
          )}
        </div>

        <div className="grid gap-4 px-4 py-4 sm:grid-cols-[1fr_auto]">
          <div className="space-y-3 text-[13px]">
            {needsGoogle ? (
              <div>
                <p>Signing needs a named inspector. Anonymous sessions can inspect, never sign.</p>
                <button onClick={props.onGoogleSignIn} className="mt-2 border border-card-ink px-3 py-1.5 text-[12.5px] font-medium hover:bg-card-2">
                  Sign in with Google
                </button>
              </div>
            ) : googleIdentity ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  Signing as <b>{googleIdentity.displayName}</b> · Google
                </div>
                {sameGoogleUser && (
                  <button onClick={props.onSignOutForSecondInspector} className="border border-card-ink px-3 py-1.5 text-[12.5px] font-medium hover:bg-card-2">
                    Switch to the second inspector&apos;s account
                  </button>
                )}
              </div>
            ) : (
              <label className="block">
                <span className="cell-k mb-1 block">
                  {isSecond ? "Independent inspector" : "Inspector"} · local demo, identity not verified
                </span>
                <input
                  value={localName}
                  onChange={(e) => setLocalName(e.target.value)}
                  className="w-full border-b border-card-ink bg-transparent px-0.5 py-1.5 text-[15px] outline-none placeholder:text-card-dim focus:border-stamp"
                  placeholder="Full name"
                />
              </label>
            )}
            {!check.ok && name.length >= 2 && <p className="text-[12.5px] font-medium text-bad-card">{check.reason}</p>}
            <label className="flex cursor-pointer items-start gap-2">
              <input type="checkbox" checked={attest} onChange={(e) => setAttest(e.target.checked)} className="mt-0.5" />
              {isSecond
                ? "I independently inspected these fasteners myself and did not perform the work."
                : "I personally inspected these fasteners and accept responsibility for this release."}
            </label>
          </div>
          <div className="grid place-items-center sm:w-[110px]">
            {canSign ? (
              <InspectorStamp label={isSecond ? "RII" : "INSP"} initials={initialsOf(name)} date={new Date().toLocaleDateString(undefined, { day: "2-digit", month: "short" }).toUpperCase()} />
            ) : (
              <span className="grid h-[84px] w-[84px] place-items-center rounded-full border-[1.5px] border-dashed border-card-rule text-center font-mono text-[8px] uppercase tracking-[0.14em] text-card-dim">
                Stamp
                <br />
                here
              </span>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-card-rule px-4 py-3">
          <button onClick={props.onClose} className="px-3 py-2 text-[12.5px] text-card-dim hover:text-card-ink">
            Cancel
          </button>
          <button
            onClick={sign}
            disabled={!canSign}
            className="bg-card-ink px-4 py-2 text-[12.5px] font-medium text-card disabled:opacity-30"
          >
            {isSecond ? "Sign independent inspection" : "Sign release"}
          </button>
        </div>
      </div>
    </div>
    </Portal>
  );
}
