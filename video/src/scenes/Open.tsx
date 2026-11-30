import React from "react";
import { interpolate } from "remotion";
import { C, mono, sans } from "../theme";
import { clamp, expo } from "../ui/motion";
import { Count } from "../ui/Count";
import { Dust, SheetGrid } from "../ui/Bolt";
import { Words } from "../ui/Words";
import { Fill, In, Kicker, NTSB, useCue } from "./common";

/** Cold open: the date, the airplane, the altitude, and the door plug leaving: a side view of the cabin wall, drawn. */
export const Open: React.FC = () => {
  const { f, rel } = useCue("open");
  const tJan = rel("January"), tBoeing = rel("Boeing"), tAlt = rel("14,830"), tWhen = rel("when"), tLeaves = rel("leaves");
  const draw = interpolate(f, [tBoeing - 6, tBoeing + 50], [0, 1], { ...clamp, easing: expo });
  const go = interpolate(f, [tLeaves - 4, tLeaves + 26], [0, 1], { ...clamp, easing: (t) => t * t });
  const hole = interpolate(f, [tLeaves - 2, tLeaves + 10], [0, 1], clamp);
  const shake = f > tLeaves - 4 && f < tLeaves + 30 ? Math.sin(f * 2.3) * 5 * (1 - (f - tLeaves + 4) / 34) : 0;
  const Y = 470, H = 380; // the fuselage band
  const plugX = 1110, plugW = 170, plugH = 270, plugY = Y + 50;
  const windows = Array.from({ length: 13 }, (_, i) => 110 + i * 138).filter((x) => Math.abs(x + 34 - (plugX + plugW / 2)) > 140);
  return (
    <Fill bg={C.page}>
      <SheetGrid opacity={0.7} />
      <Dust n={20} seed="open" opacity={0.25} color={C.dim} />
      <div style={{ position: "absolute", left: 120, top: 104 }}>
        <In at={2}><Kicker n="NTSB">Investigation {NTSB.investigation}</Kicker></In>
        <div style={{ marginTop: 26, fontFamily: sans, fontWeight: 300, fontSize: 112, letterSpacing: "-0.035em", lineHeight: 1 }}>
          <Words text="January 5, 2024" at={tJan} every={10} accent={{ "2024": C.chromate }} />
        </div>
        <In at={tBoeing} style={{ marginTop: 26, fontFamily: mono, fontSize: 26, color: C.dim, letterSpacing: "0.06em" }}>BOEING 737-9 · CLIMB AFTER TAKEOFF FROM PORTLAND</In>
      </div>
      {/* the altimeter */}
      <div style={{ position: "absolute", right: 130, top: 120, textAlign: "right", opacity: interpolate(f, [tAlt - 14, tAlt], [0, 1], clamp) }}>
        <div style={{ fontFamily: mono, fontSize: 18, letterSpacing: "0.2em", color: C.faint }}>ALTITUDE · FT</div>
        <div style={{ fontFamily: mono, fontWeight: 500, fontSize: 104, color: f > tLeaves ? C.bad : C.fg, letterSpacing: "-0.02em", marginTop: 6 }}>
          <Count to={NTSB.facts.altitudeFt} at={tAlt - 4} dur={58} />
        </div>
      </div>
      {/* the cabin wall, side view */}
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, transform: `translateX(${shake}px)` }}>
        <line x1={60} y1={Y} x2={60 + 1800 * draw} y2={Y} stroke={C.dim} strokeWidth={2} />
        <line x1={1860 - 1800 * draw} y1={Y + H} x2={1860} y2={Y + H} stroke={C.dim} strokeWidth={2} />
        <line x1={60} y1={Y + H * 0.62} x2={60 + 1800 * draw} y2={Y + H * 0.62} stroke={C.rule} strokeWidth={1.5} strokeDasharray="10 10" />
        {windows.map((x, i) => (
          <rect key={x} x={x} y={Y + 92} width={68} height={104} rx={30} fill="none" stroke={C.dim} strokeWidth={2} opacity={interpolate(f, [tBoeing + i * 2, tBoeing + 14 + i * 2], [0, 1], clamp)} />
        ))}
        {/* the hole the plug leaves */}
        <rect x={plugX} y={plugY} width={plugW} height={plugH} rx={14} fill="rgb(3,4,6)" opacity={hole} />
        <rect x={plugX - 6} y={plugY - 6} width={plugW + 12} height={plugH + 12} rx={18} fill="none" stroke={C.bad} strokeWidth={2.5} strokeDasharray="9 7" opacity={hole} />
        {/* the plug */}
        <g transform={`translate(${plugX + plugW / 2 - go * 260} ${plugY + plugH / 2 - go * 520}) rotate(${-go * 38}) scale(${1 + go * 0.9})`} opacity={(1 - go) * draw}>
          <rect x={-plugW / 2} y={-plugH / 2} width={plugW} height={plugH} rx={14} fill={C.panel} stroke={C.fg} strokeWidth={2.5} />
          <rect x={-34} y={-80} width={68} height={104} rx={30} fill="none" stroke={C.fg} strokeWidth={2} />
          {[[-60, -110], [60, -110], [-60, 110], [60, 110]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r={7} fill="none" stroke={C.fg} strokeWidth={1.8} />)}
        </g>
        {/* the air rushing out */}
        {go > 0 && go < 1 ? Array.from({ length: 9 }, (_, i) => (
          <line key={i} x1={plugX + plugW / 2 + (i - 4) * 12} y1={plugY + 20 + i * 18} x2={plugX + plugW / 2 + (i - 4) * 12 - 400 * go} y2={plugY + 20 + i * 18 - 700 * go} stroke={C.dim} strokeWidth={1.4} opacity={0.5 * (1 - go)} />
        )) : null}
      </svg>
      <In at={tLeaves + 18} style={{ position: "absolute", left: plugX - 70, top: Y + H + 24, fontFamily: mono, fontSize: 18, letterSpacing: "0.16em", color: C.bad }}>LEFT MID EXIT DOOR PLUG</In>
      <div style={{ position: "absolute", left: 120, top: 900, fontFamily: sans, fontWeight: 300, fontSize: 64, letterSpacing: "-0.02em" }}>
        <Words text="A door plug leaves the airplane." at={tWhen} every={5} accent={{ "airplane.": C.bad }} />
      </div>
    </Fill>
  );
};
