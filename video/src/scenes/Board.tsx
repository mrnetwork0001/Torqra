import React from "react";
import { C, mono } from "../theme";
import { Browser } from "../ui/Footage";
import sync from "../../data/sync.json";
import { SheetGrid, Tag } from "../ui/Bolt";
import { Count } from "../ui/Count";
import { Fill, In, Kicker, LIVE, useCue } from "./common";

/** The bay and the lead's desk, side by side: the scan's record turns the live Hangar board red. */
export const Board: React.FC = () => {
  const { rel } = useCue("board");
  const tPulled = rel("pulled"), tRed = rel("updates,");
  // The changes were found frame by frame in each clip (data/sync.json): the workbench turns red as
  // "updates" is said, the board card refreshes a few frames later.
  const sPull = Math.max(0, sync.pullRedFrame - (tRed - 6));
  const sBoard = Math.max(0, sync.boardUpdateFrame - (tRed + 2));
  void tPulled;
  return (
    <Fill bg={C.page}>
      <SheetGrid opacity={0.5} />
      <div style={{ position: "absolute", left: 80, top: 96 }}><In at={0}><Kicker n="08">Live · Cloud Firestore</Kicker></In></div>
      <Browser name="pull" label="torqra-zmsxc.web.app/workbench · in the bay" live width={860} left={80} top={190} startFrom={sPull} cams={[{ f: 0, rect: "decision", z: 1.35 }]} />
      <Browser name="board_live" label="torqra-zmsxc.web.app/board · the lead's screen" live width={860} left={980} top={190} startFrom={sBoard} cams={[{ f: 0, rect: { x: 270, y: 230, w: 900, h: 330 }, z: 1.6 }]} />
      <div style={{ position: "absolute", left: 80, top: 740, display: "flex", gap: 16, alignItems: "center" }}>
        <In at={tRed - 4}><Tag tone="bad" size={18}>Record mismatch</Tag></In>
        <In at={tRed + 4}><span style={{ fontFamily: mono, fontSize: 18, color: C.dim }}>one Firestore record, two screens</span></In>
      </div>
      {/* the live proof, read back from the app (data/live.json) */}
      <div style={{ position: "absolute", left: 80, right: 80, top: 800, display: "flex", borderTop: `1px solid ${C.rule}`, borderLeft: `1px solid ${C.rule}` }}>
        {([
          LIVE.records ? ["Latest records re-checked", LIVE.records.count, ""] : null,
          LIVE.records ? ["Hash chains intact", LIVE.records.chainsVerified, ` / ${LIVE.records.chainsTotal}`] : null,
          LIVE.aiLogic ? ["AI Logic calls, this recording", LIVE.aiLogic.calls, ""] : null,
          LIVE.aiLogic ? ["…with an App Check token", LIVE.aiLogic.withAppCheckHeader, ` / ${LIVE.aiLogic.calls}`] : null,
        ].filter(Boolean) as [string, number, string][]).map(([k, v, suf], i) => (
          <In key={k} at={10 + i * 6} y={10} style={{ flex: 1, borderRight: `1px solid ${C.rule}`, borderBottom: `1px solid ${C.rule}`, padding: "12px 18px" }}>
            <div style={{ fontFamily: mono, fontSize: 14, letterSpacing: "0.14em", color: C.faint, textTransform: "uppercase" }}>{k}</div>
            <div style={{ marginTop: 4, fontFamily: mono, fontSize: 34, color: C.fg }}><Count to={v} at={14 + i * 6} dur={30} />{suf}</div>
          </In>
        ))}
      </div>
    </Fill>
  );
};
