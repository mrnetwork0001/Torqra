"use client";

import { useEffect, useRef, useState } from "react";
import { InspectorStamp, Tag } from "@/components/ui/Primitives";

/**
 * Hero: a maintenance task card, always inspecting. It alternates two scenes:
 *  - refused: the checklist says done, the camera sees an empty hole; the inspector's red
 *    pen circles it and DO NOT DISPATCH is hung on the card;
 *  - released: the bolt is back, every fastener verified, two inspectors stamp it.
 * Each cycle the scan sweeps the drawing, readings type in, and tags press. Holds still on
 * hover and in hidden tabs; static under reduced motion. Illustrative content.
 */

type Tone = "ok" | "warn" | "bad";
interface Row {
  step: string;
  code: string;
  saw: string;
  tone: Tone;
  verdict: string;
}

const SCENES: Record<"refused" | "released", { rows: Row[]; urBolt: boolean; llPin: boolean }> = {
  refused: {
    urBolt: false,
    llPin: false,
    rows: [
      { step: "1", code: "UL-01", saw: "bolt + pin · 96%", tone: "ok", verdict: "Verified" },
      { step: "2", code: "UR-02", saw: "empty hole · 94%", tone: "bad", verdict: "Mismatch" },
      { step: "3", code: "LL-03", saw: "no cotter pin · 91%", tone: "warn", verdict: "Rework" },
      { step: "4", code: "LR-04", saw: "bolt + pin · 95%", tone: "ok", verdict: "Verified" },
    ],
  },
  released: {
    urBolt: true,
    llPin: true,
    rows: [
      { step: "1", code: "UL-01", saw: "bolt + pin · 96%", tone: "ok", verdict: "Verified" },
      { step: "2", code: "UR-02", saw: "bolt + pin · 95%", tone: "ok", verdict: "Verified" },
      { step: "3", code: "LL-03", saw: "bolt + pin · 93%", tone: "ok", verdict: "Verified" },
      { step: "4", code: "LR-04", saw: "bolt + pin · 95%", tone: "ok", verdict: "Verified" },
    ],
  },
};

const CYCLE_MS = 9000;

function hex(cx: number, cy: number, r: number) {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
}

function PlugLineArt({ urBolt, llPin, refused }: { urBolt: boolean; llPin: boolean; refused: boolean }) {
  const ink = "rgb(var(--card-ink-rgb))";
  const P = { x: 70, y: 14, w: 180, h: 200 };
  const f = [
    { code: "UL-01", x: P.x + 22, y: P.y + 34, bolt: true, pin: true },
    { code: "UR-02", x: P.x + P.w - 22, y: P.y + 34, bolt: urBolt, pin: urBolt },
    { code: "LL-03", x: P.x + 22, y: P.y + P.h - 34, bolt: true, pin: llPin },
    { code: "LR-04", x: P.x + P.w - 22, y: P.y + P.h - 34, bolt: true, pin: true },
  ];
  return (
    <svg
      viewBox="0 0 320 228"
      className="h-auto w-full"
      role="img"
      aria-label={refused ? "Line drawing: UR-02 has an empty hole, circled in red" : "Line drawing: all four fasteners installed"}
    >
      <defs>
        <pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="5" stroke={ink} strokeWidth="0.5" opacity="0.45" />
        </pattern>
        <linearGradient id="scanGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="rgb(var(--card-ink-rgb))" stopOpacity="0" />
          <stop offset="1" stopColor="rgb(var(--card-ink-rgb))" stopOpacity="0.12" />
        </linearGradient>
      </defs>
      <rect x="22" y="6" width="22" height="216" fill="url(#hatch)" stroke={ink} strokeWidth="0.8" />
      <rect x="276" y="6" width="22" height="216" fill="url(#hatch)" stroke={ink} strokeWidth="0.8" />
      <rect x={P.x} y={P.y} width={P.w} height={P.h} rx="16" fill="none" stroke={ink} strokeWidth="1.6" />
      <rect x={P.x + 8} y={P.y + 8} width={P.w - 16} height={P.h - 16} rx="11" fill="none" stroke={ink} strokeWidth="0.6" strokeDasharray="3 3" />
      <rect x={P.x + 66} y={P.y + 62} width="48" height="74" rx="22" fill="none" stroke={ink} strokeWidth="1.4" />
      <rect x={P.x + 72} y={P.y + 68} width="36" height="62" rx="17" fill="none" stroke={ink} strokeWidth="0.6" />
      {f.map((p) => (
        <g key={p.code}>
          <circle cx={p.x} cy={p.y} r="12" fill="none" stroke={ink} strokeWidth="0.9" />
          {p.bolt ? (
            <>
              <polygon points={hex(p.x, p.y, 7)} fill="none" stroke={ink} strokeWidth="1.2" />
              <circle cx={p.x} cy={p.y} r="2.6" fill="none" stroke={ink} strokeWidth="0.9" />
              {p.pin && <line x1={p.x - 9} y1={p.y - 2} x2={p.x + 9} y2={p.y + 2} stroke={ink} strokeWidth="1.3" />}
            </>
          ) : (
            <circle cx={p.x} cy={p.y} r="4.5" fill={ink} />
          )}
          <text x={p.x} y={p.y + 25} textAnchor="middle" fontFamily="var(--font-plex-mono)" fontSize="7.5" fill={ink}>
            {p.code}
          </text>
        </g>
      ))}
      {refused && (
        <path
          className="pen-ring"
          d="M224 26 C 246 21, 255 39, 250 55 C 244 71, 219 73, 209 60 C 198 46, 205 29, 229 25"
          fill="none"
          stroke="rgb(var(--bad-card-rgb))"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
      <line x1="40" y1="190" x2={P.x + 12} y2={P.y + P.h - 28} stroke={ink} strokeWidth="0.6" />
      <circle cx="36" cy="194" r="7" fill="rgb(var(--card-rgb))" stroke={ink} strokeWidth="0.8" />
      <text x="36" y="196.6" textAnchor="middle" fontFamily="var(--font-plex-mono)" fontSize="7.5" fill={ink}>
        3
      </text>
      {/* the scan pass */}
      <g className="draw-scan">
        <rect x="0" y="-16" width="320" height="16" fill="url(#scanGrad)" />
        <rect x="0" y="0" width="320" height="1" fill="rgb(var(--card-ink-rgb))" opacity="0.55" />
      </g>
    </svg>
  );
}

export function HeroTaskCard() {
  const [cycle, setCycle] = useState(0);
  const hoverRef = useRef(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => {
      if (!hoverRef.current && !document.hidden) setCycle((c) => c + 1);
    }, CYCLE_MS);
    return () => clearInterval(id);
  }, []);

  const refused = cycle % 2 === 0;
  const scene = SCENES[refused ? "refused" : "released"];
  const rowsDelay = 1.35; // after the scan has passed

  return (
    <div onMouseEnter={() => (hoverRef.current = true)} onMouseLeave={() => (hoverRef.current = false)}>
      <div className="mb-3 flex items-center justify-between font-mono text-[10.5px] uppercase tracking-[0.14em] text-faint">
        <span className="flex items-center gap-2">
          <span className={`live-dot h-[7px] w-[7px] ${refused ? "bg-bad" : "bg-ok"}`} />
          Inspection {String(cycle + 1).padStart(3, "0")} · {refused ? "refused" : "released"}
        </span>
        <span>Fig. 1 · illustration</span>
      </div>

      <div className="card-float relative">
        <div key={cycle} className="task-card on-card sheet-in shadow-[0_30px_80px_-30px_rgba(0,0,0,0.85)]">
          <div className="grid grid-cols-[1fr_auto_auto] border-b border-card-rule">
            <div className="border-r border-card-rule px-3 py-2">
              <div className="cell-k">Task card</div>
              <div className="text-[13px] font-semibold">Mid-cabin door plug · retaining hardware</div>
            </div>
            <div className="border-r border-card-rule px-3 py-2">
              <div className="cell-k">ATA</div>
              <div className="font-mono text-[13px]">52-31</div>
            </div>
            <div className="px-3 py-2">
              <div className="cell-k">Card</div>
              <div className="font-mono text-[13px]">1 / 1</div>
            </div>
          </div>

          <div className="border-b border-card-rule px-3 pb-1 pt-2">
            <div className="cell-k mb-1 flex justify-between">
              <span>Fig. 1 · Plug, cabin side</span>
              <span>{refused ? "Detail A: UR-02" : "All positions"}</span>
            </div>
            <PlugLineArt urBolt={scene.urBolt} llPin={scene.llPin} refused={refused} />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[12px]">
              <thead>
                <tr className="border-b border-card-rule text-left">
                  {["Step", "Fastener", "Mech", "Camera saw", "Result"].map((h) => (
                    <th key={h} className={`cell-k px-3 py-1.5 font-normal ${h === "Mech" || h === "Step" ? "hidden sm:table-cell" : ""}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {scene.rows.map((r, i) => (
                  <tr key={r.code} className="border-b border-card-rule/70">
                    <td className="hidden px-3 py-2 font-mono text-card-dim sm:table-cell">{r.step}</td>
                    <td className="px-3 py-2 font-mono font-semibold">{r.code}</td>
                    <td className="hidden px-3 py-2 sm:table-cell">
                      <span className="font-mono text-[11px]">JM</span>
                    </td>
                    <td className="px-3 py-2 text-card-dim">
                      <span className="print-in inline-block" style={{ ["--d" as string]: `${rowsDelay + i * 0.22}s` }}>
                        {r.saw}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <span className="thunk-in inline-block" style={{ ["--d" as string]: `${rowsDelay + 0.3 + i * 0.22}s` }}>
                        <Tag tone={r.tone}>{r.verdict}</Tag>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-[1fr_auto] items-center gap-4 px-3 py-3">
            <div>
              <div className="cell-k">Return to service</div>
              <div className="text-[12.5px]">
                {refused ? (
                  <>
                    Signed off by the mechanic on every step. <b>Refused</b>: the camera does not agree.
                  </>
                ) : (
                  <>
                    All four seen by the camera. <b>Released</b> by two inspectors.
                  </>
                )}
              </div>
            </div>
            {refused ? (
              <div className="h-[44px] w-[120px]" aria-hidden />
            ) : (
              <div className="flex items-center">
                <span className="thunk-in" style={{ ["--d" as string]: "2.55s" }}>
                  <InspectorStamp initials="AR" date="26 NOV" className="scale-[0.72]" />
                </span>
                <span className="thunk-in -ml-3" style={{ ["--d" as string]: "2.95s" }}>
                  <InspectorStamp label="RII" initials="SO" date="26 NOV" className="rotate-[7deg] scale-[0.72]" />
                </span>
              </div>
            )}
          </div>
        </div>

        {/* the tag hung on the card */}
        <div key={`tag-${cycle}`} className="press absolute -bottom-6 right-6 origin-left" style={{ animationDelay: refused ? "2.5s" : "3.4s" }}>
          <Tag tone={refused ? "bad" : "ok"} size="lg" strung className="shadow-[0_10px_30px_-10px_rgba(0,0,0,0.7)] [background:rgb(var(--page-rgb))]">
            {refused ? "Do not dispatch" : "Released"}
          </Tag>
        </div>
      </div>
    </div>
  );
}
