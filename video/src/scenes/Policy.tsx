import React from "react";
import { Sequence } from "remotion";
import { C, mono, sans } from "../theme";
import { Browser, markOf } from "../ui/Footage";
import { SheetGrid, Tag } from "../ui/Bolt";
import { Fill, In, Kicker, LIVE, Panel, useCue } from "./common";

/** Live policy: a torque spec change re-applies the rules with no model call; the ITAR lock forces the device. */
export const Policy: React.FC = () => {
  const { rel } = useCue("policy");
  const tRaise = rel("Raise"), tNo = rel("no"), tTurn = rel("Turn"), tNothing = rel("nothing");
  const raise = markOf("policy", "policy.raise", 60);
  const itar = markOf("policy", "policy.itar", 300);
  const rc = LIVE.remoteConfig;
  const before = LIVE.flow?.policyBefore?.decision, after = LIVE.flow?.policyRaised?.decision, it = LIVE.flow?.itar?.decision;
  // Clip time: the raise lands just after "Raise"; the ITAR click lands on "Turn".
  const s1 = Math.max(0, raise - tRaise - 10);
  return (
    <Fill bg={C.page}>
      <SheetGrid opacity={0.5} />
      <div style={{ position: "absolute", left: 110, top: 96 }}><In at={0}><Kicker n="06">Policy · Remote Config</Kicker></In></div>
      {/* the raise, then a cut to the ITAR click (the clip has a few seconds between them) */}
      <Sequence from={0} durationInFrames={tTurn - 8} layout="none">
        <Browser name="policy" label="torqra-zmsxc.web.app/workbench" live width={1160} left={110} top={150} startFrom={s1}
          cams={[{ f: 0, rect: "bar", z: 1.5 }, { f: tNo - 6, rect: "figure", z: 1.15 }]} />
      </Sequence>
      <Sequence from={tTurn - 14} layout="none">
        <Browser name="policy" label="torqra-zmsxc.web.app/workbench" live width={1160} left={110} top={150} startFrom={Math.max(0, itar - 14)} enter={-30}
          cams={[{ f: 0, rect: "bar", z: 1.5 }, { f: tNothing - tTurn + 10, rect: "decision", z: 1.25 }]} />
      </Sequence>
      <div style={{ position: "absolute", left: 1320, top: 150, width: 500 }}>
        <Panel at={tRaise - 6} left={0} top={0} width={500} accent={C.chromate}>
          <div style={{ fontFamily: mono, fontSize: 15, letterSpacing: "0.16em", color: C.faint }}>TORQUE SPEC · REMOTE CONFIG</div>
          <div style={{ marginTop: 10, fontSize: 40, fontWeight: 300 }}>{rc?.torqueSpecFtLbs ?? 45} <span style={{ color: C.chromate }}>→ {(rc?.torqueSpecFtLbs ?? 45) + 5}</span> ft-lbs</div>
          <div style={{ marginTop: 6, fontFamily: mono, fontSize: 16, color: C.dim }}>raised for this session only</div>
        </Panel>
        <Panel at={tNo - 4} left={0} top={190} width={500} accent={C.fg}>
          <div style={{ fontFamily: mono, fontSize: 15, letterSpacing: "0.16em", color: C.faint }}>RULES RE-APPLIED · NO MODEL CALL</div>
          <div style={{ marginTop: 10, fontSize: 30, fontWeight: 300 }}>{after?.label ?? "Rework required"}</div>
          <div style={{ marginTop: 6, fontFamily: mono, fontSize: 16, color: C.dim }}>cloud calls {before?.cloudCalls ?? "n"} → {after?.cloudCalls ?? "n"} at the re-flag</div>
        </Panel>
        <Panel at={tTurn - 4} left={0} top={380} width={500} accent={C.warn}>
          <div style={{ fontFamily: mono, fontSize: 15, letterSpacing: "0.16em", color: C.faint }}>ITAR LOCK · ONLY_ON_DEVICE</div>
          <div style={{ marginTop: 10, fontSize: 30, fontWeight: 300 }}>Nothing leaves the device</div>
          <div style={{ marginTop: 10 }}><Tag tone="void" size={14}>{it?.label ?? "Not verified"}</Tag></div>
          <div style={{ marginTop: 10, fontFamily: sans, fontSize: 18, color: C.dim, lineHeight: 1.4 }}>Read by: {(it?.readBy ?? "on device").toLowerCase()}. Gemini Nano reads the frame here, and no second opinion goes to the cloud.</div>
        </Panel>
      </div>
    </Fill>
  );
};
