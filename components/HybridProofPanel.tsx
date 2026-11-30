"use client";

import { latencyStats } from "@/lib/inspection-core";

export interface HybridSessionStats {
  scans: number;
  onDeviceScans: number;
  /** Scans whose frame never left the device (no cloud attempt at all). */
  framesKeptLocal: number;
  /** Record/policy changes re-evaluated by rules without any model call. */
  rulesOnlyUpdates: number;
  cloudCalls: number;
  onDeviceMs: number[];
  cloudMs: number[];
}

function fmt(ms: number | null): string {
  return ms === null ? "—" : `${ms} ms`;
}

/**
 * Proof that the hybrid split works, from this session's real measurements only.
 * No estimates, no prices: every number here was counted or timed in this browser.
 */
export function HybridProofPanel({ stats }: { stats: HybridSessionStats }) {
  const dev = latencyStats(stats.onDeviceMs);
  const cloud = latencyStats(stats.cloudMs);
  const modelAnswers = stats.onDeviceScans + stats.cloudCalls;
  const onDeviceShare = modelAnswers > 0 ? Math.round((stats.onDeviceScans / modelAnswers) * 100) : null;
  const avoided = stats.onDeviceScans + stats.rulesOnlyUpdates;
  const speedup =
    dev.medianMs !== null && cloud.medianMs !== null && dev.medianMs > 0
      ? (cloud.medianMs / dev.medianMs).toFixed(1)
      : null;

  const tiles = [
    {
      label: "On-device answers",
      value: onDeviceShare === null ? "—" : `${onDeviceShare}%`,
      sub: `${stats.onDeviceScans} of ${modelAnswers} model answers`,
    },
    {
      label: "Median latency on device",
      value: fmt(dev.medianMs),
      sub: dev.count ? `p90 ${fmt(dev.p90Ms)} · ${dev.count} samples` : "no on-device samples yet",
    },
    {
      label: "Median latency in cloud",
      value: fmt(cloud.medianMs),
      sub: cloud.count ? `p90 ${fmt(cloud.p90Ms)} · ${cloud.count} samples` : "no cloud samples yet",
    },
    {
      label: "Cloud calls avoided",
      value: String(avoided),
      sub: `${stats.onDeviceScans} on-device scans + ${stats.rulesOnlyUpdates} rule-only re-checks · ${stats.cloudCalls} made`,
    },
    {
      label: "Frames that never left the device",
      value: `${stats.framesKeptLocal}/${stats.scans}`,
      sub: "no cloud attempt for that frame",
    },
  ];

  return (
    <section className="panel" aria-label="Hybrid proof">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule px-5 py-3">
        <div className="fig-cap">
          <span>
            <b>Hybrid proof</b> · this session, measured
          </span>
        </div>
        <span className="font-mono text-[11px] text-faint">
          {speedup ? `On-device median ${speedup}× faster than cloud in this session.` : "Counted or timed in this browser. No estimates."}
        </span>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-5">
        {tiles.map(({ label, value, sub }) => (
          <div key={label} className="border-b border-r border-rule px-5 py-4 last:border-r-0 md:border-b-0">
            <div className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-faint">{label}</div>
            <div className="mt-1.5 text-[28px] font-light leading-none text-fg">{value}</div>
            <div className="mt-1.5 text-[11.5px] text-dim">{sub}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
