import type { Metadata } from "next";
import { TORQRA_BLUEPRINTS } from "@/lib/blueprints";
import { PrintButton } from "@/components/PrintButton";
import { Kicker } from "@/components/ui/Primitives";

export const metadata: Metadata = {
  title: "Torqra — printable test panel",
  description: "A true-scale template for building a fastener test panel to demo Torqra with a real camera.",
};

// Physical plate size in millimetres. 2:1, the same proportions as the camera view,
// so filling the view with the plate lines every hole up with its guide circle.
const PLATE_W = 240;
const PLATE_H = 120;
const HOLE_MM = 6.5; // clearance for an M6 (or 1/4") bolt

const STEPS = [
  "Print at 100% / actual size (turn off “fit to page”). Check the scale bar measures exactly 100 mm.",
  "Glue the sheet to stiff board (5 mm foam board, cardboard or plywood) and cut along the outer frame.",
  "Make a hole at every crosshair: drill 6.5 mm for M6 or ¼″ bolts, or push the bolts through foam board.",
  "Fit bolts with nuts. Add a split cotter pin (a bent paperclip works) through some of them.",
  "In the workbench, open Inspect real hardware (camera). Fill the view with the panel, then press Auto-locate, or line each bolt up with its dashed circle.",
  "Demo: leave every checklist item signed off, pull UR-02's bolt, and scan. Torqra raises a record mismatch and locks.",
];

export default function PanelTemplatePage() {
  const nodes = TORQRA_BLUEPRINTS[0].nodes;
  return (
    <div className="mx-auto max-w-[1100px] print:max-w-none">
      <style>{`@page { size: landscape; margin: 10mm; }`}</style>

      <div className="print:hidden">
        <Kicker>Setup</Kicker>
        <h1 className="display mt-2 text-[36px]">Build a test panel</h1>
        <p className="mt-2 max-w-2xl text-[14.5px] text-dim">
          A five-position panel matching the 737-9 door-plug layout in the workbench. It takes about 15 minutes and
          makes the most convincing demo: real bolts, a real camera, and a real missing bolt.
        </p>
        <ol className="mt-6 max-w-3xl border-t border-rule">
          {STEPS.map((s, i) => (
            <li key={s} className="grid grid-cols-[44px_1fr] border-b border-rule py-3 text-[14px] text-dim">
              <span className="font-mono text-[12px] text-chromate">{String(i + 1).padStart(2, "0")}</span>
              {s}
            </li>
          ))}
        </ol>
        <div className="mt-8">
          <PrintButton label="Print template" />
        </div>
        <p className="kicker mt-8">Preview · prints at true size</p>
      </div>

      {/* The printable sheet */}
      <div className="mb-10 mt-3 print:m-0">
        <div className="bg-white p-6 text-black print:p-0">
          <div className="mb-3 flex items-end justify-between font-mono text-[11px]">
            <div>
              <div className="text-[15px] font-bold tracking-wide">TORQRA TEST PANEL — 737-9 DOOR-PLUG LAYOUT</div>
              <div>5 positions · plate {PLATE_W} × {PLATE_H} mm · holes Ø{HOLE_MM} mm · print at 100%</div>
            </div>
            <div className="text-right">Demo prop only. Not aircraft hardware.</div>
          </div>

          <svg
            width={`${PLATE_W}mm`}
            height={`${PLATE_H}mm`}
            viewBox={`0 0 ${PLATE_W} ${PLATE_H}`}
            className="max-w-full h-auto"
            style={{ maxWidth: "100%" }}
            aria-label="True-scale drilling template"
          >
            <rect x="0.5" y="0.5" width={PLATE_W - 1} height={PLATE_H - 1} fill="none" stroke="#000" strokeWidth="0.6" />
            <rect x="4" y="4" width={PLATE_W - 8} height={PLATE_H - 8} fill="none" stroke="#999" strokeWidth="0.25" strokeDasharray="2 2" />
            {/* corner registration marks help the camera framing */}
            {[
              [6, 6],
              [PLATE_W - 6, 6],
              [6, PLATE_H - 6],
              [PLATE_W - 6, PLATE_H - 6],
            ].map(([x, y]) => (
              <g key={`${x}-${y}`} stroke="#000" strokeWidth="0.5">
                <line x1={x - 3} y1={y} x2={x + 3} y2={y} />
                <line x1={x} y1={y - 3} x2={x} y2={y + 3} />
              </g>
            ))}
            {nodes.map((n) => {
              const cx = (n.xPct / 100) * PLATE_W;
              const cy = (n.yPct / 100) * PLATE_H;
              return (
                <g key={n.code}>
                  <circle cx={cx} cy={cy} r="15" fill="none" stroke="#bbb" strokeWidth="0.3" strokeDasharray="1.5 1.2" />
                  <circle cx={cx} cy={cy} r={HOLE_MM / 2} fill="none" stroke="#000" strokeWidth="0.4" />
                  <line x1={cx - 6} y1={cy} x2={cx + 6} y2={cy} stroke="#000" strokeWidth="0.25" />
                  <line x1={cx} y1={cy - 6} x2={cx} y2={cy + 6} stroke="#000" strokeWidth="0.25" />
                  <text x={cx} y={cy + 21} textAnchor="middle" fontFamily="monospace" fontSize="4.2" fontWeight="bold">
                    {n.code}
                  </text>
                </g>
              );
            })}
            {/* 100 mm scale bar */}
            <g transform={`translate(${(PLATE_W - 100) / 2} ${PLATE_H - 9})`}>
              <line x1="0" y1="0" x2="100" y2="0" stroke="#000" strokeWidth="0.5" />
              {[0, 50, 100].map((t) => (
                <line key={t} x1={t} y1="-1.5" x2={t} y2="1.5" stroke="#000" strokeWidth="0.5" />
              ))}
              <text x="50" y="-2.5" textAnchor="middle" fontFamily="monospace" fontSize="3">
                100 mm — check this before drilling
              </text>
            </g>
          </svg>

          <div className="mt-3 grid grid-cols-5 gap-2 font-mono text-[10px]">
            {nodes.map((n) => (
              <div key={n.code} className="border border-black/30 p-1.5">
                <div className="font-bold">{n.code}</div>
                <div>{n.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
