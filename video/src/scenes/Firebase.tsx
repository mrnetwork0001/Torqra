import React from "react";
import { C, mono, sans } from "../theme";
import { SheetGrid } from "../ui/Bolt";
import { Words } from "../ui/Words";
import { Fill, In, Kicker, Logo, TaskCard, useCue } from "./common";

/** Firebase AI Logic's four InferenceModes, each with its job in Torqra (README, lib/firebase-ai.ts). */
const MODES: [string, string, string][] = [
  ["PREFER_ON_DEVICE", "Every frame", "Gemini Nano first, the cloud model only if this device has none."],
  ["ONLY_ON_DEVICE", "ITAR and offline", "Nothing leaves the device. No model, no release."],
  ["ONLY_IN_CLOUD", "Second opinion", "On a defect or a doubt. Also auto-locate and Search grounding."],
  ["PREFER_IN_CLOUD", "The cortex", "Function calling. Falls back to the device if the link drops."],
];
const ALSO = ["App Check", "Remote Config", "Cloud Firestore", "Authentication", "Hosting"];

export const Firebase: React.FC = () => {
  const { f, rel } = useCue("firebase");
  const tFirebase = rel("Firebase"), tFour = rel("four"), tJob = rel("job.");
  void f;
  return (
    <Fill bg={C.card} color={C.cardInk}>
      <SheetGrid color="rgb(199,195,179)" opacity={0.8} />
      <div style={{ position: "absolute", left: 120, top: 110, width: 1680 }}>
        <In at={0}><Kicker n="02" color={C.cardDim} accent={C.stamp}>Why hybrid · why Firebase</Kicker></In>
        <div style={{ marginTop: 26, fontFamily: sans, fontWeight: 300, fontSize: 70, letterSpacing: "-0.03em", lineHeight: 1.05 }}>
          <Words text="On the device first." at={4} every={4} accent={{ "device": C.stamp }} />
          <Words text="The cloud only when it must." at={rel("calls") - 4} every={4} />
        </div>
        <In at={tFirebase - 6} style={{ marginTop: 44, display: "flex", alignItems: "center", gap: 22 }}>
          <Logo src="firebase-mark.png" h={64} />
          <span style={{ fontSize: 46, fontWeight: 500, letterSpacing: "-0.02em" }}>Firebase AI Logic</span>
          <span style={{ fontFamily: mono, fontSize: 19, color: C.cardDim, marginLeft: 12, letterSpacing: "0.06em" }}>one SDK · <span style={{ color: C.cardInk }}>firebase/ai</span></span>
          <Logo src="gemini-sparkle.svg" h={44} style={{ marginLeft: 18 }} />
          <span style={{ fontSize: 30, color: C.cardDim }}>Gemini Nano and Gemini</span>
        </In>
      </div>
      {MODES.map(([mode, job, body], i) => (
        <TaskCard key={mode} at={tFour - 6 + i * 7} left={120 + i * 424} top={500} width={404} height={280} holes={false} style={{ padding: "22px 24px", borderTop: `4px solid ${i < 2 ? C.cardInk : C.stamp}` }}>
          <div style={{ fontFamily: mono, fontSize: 17, letterSpacing: "0.08em", color: i < 2 ? C.cardInk : C.stamp, fontWeight: 600 }}>{mode}</div>
          <div style={{ marginTop: 18, fontSize: 36, letterSpacing: "-0.02em" }}>{job}</div>
          <div style={{ marginTop: 12, fontSize: 21, lineHeight: 1.4, color: C.cardDim }}>{body}</div>
          <div style={{ position: "absolute", bottom: 18, left: 24, fontFamily: mono, fontSize: 14, letterSpacing: "0.16em", color: C.cardDim }}>{i < 2 ? "ON DEVICE" : "IN THE CLOUD"}</div>
        </TaskCard>
      ))}
      <div style={{ position: "absolute", left: 120, top: 818, display: "flex", gap: 12, alignItems: "center" }}>
        <In at={tJob + 4}><span style={{ fontFamily: mono, fontSize: 15, letterSpacing: "0.18em", color: C.cardDim, marginRight: 8 }}>ALSO FIREBASE</span></In>
        {ALSO.map((a, i) => (
          <In key={a} at={tJob + 8 + i * 4}><span style={{ display: "inline-block", border: `1.5px solid ${C.cardInk}`, padding: "8px 16px", fontSize: 22 }}>{a}</span></In>
        ))}
      </div>
    </Fill>
  );
};
