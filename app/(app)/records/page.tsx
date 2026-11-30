"use client";

import { useEffect, useMemo, useState } from "react";
import { useApp } from "@/lib/app-state";
import { TORQRA_BLUEPRINTS } from "@/lib/blueprints";
import { verifyChain, type ChainVerification } from "@/lib/inspection-core";
import type { LedgerEntry } from "@/lib/firebase";
import { Kicker, Tag, type TagTone } from "@/components/ui/Primitives";
import { ASSEMBLY_SHORT } from "@/components/shell/Sidebar";

function describe(e: LedgerEntry): { tone: TagTone; label: string; what: string } {
  if (e.stage === "RELEASE_SIGNOFF") {
    return e.status === "RELEASED"
      ? { tone: "ok", label: "Released", what: `Signed by ${String(e.inspectorName ?? "?")} (2 of 2)` }
      : { tone: "warn", label: "1 of 2", what: `Signed by ${String(e.inspectorName ?? "?")}; awaiting an independent inspector` };
  }
  if (e.stage === "AIRWORTHINESS_CORTEX") {
    return {
      tone: "void",
      label: "Cortex",
      what: `${String(e.verdict ?? "").replace(/_/g, " ").toLowerCase()} · ${String(e.toolCalls ?? 0)} tool call(s), ${String(e.refusedToolCalls ?? 0)} refused`,
    };
  }
  const mm = Number(e.mismatchCount) > 0;
  switch (e.status) {
    case "FLIGHT_RELEASE_LOCKED":
      return { tone: "bad", label: mm ? "Mismatch" : "Locked", what: `${String(e.visuallyVerified ?? "?")}/${String(e.totalFasteners ?? "?")} seen · ${mm ? "checklist says done, camera says no" : "do not dispatch"}` };
    case "CAUTION_TORQUE_DRIFT":
      return { tone: "warn", label: "Rework", what: `${String(e.visuallyVerified ?? "?")}/${String(e.totalFasteners ?? "?")} seen · torque or pin` };
    case "AWAITING_VISUAL_VERIFICATION":
      return { tone: "void", label: "Not seen", what: "no confident visual check" };
    case "AIRWORTHY_VERIFIED":
      return { tone: "ok", label: "Rules pass", what: "every fastener visually verified; awaiting signatures" };
    default:
      return { tone: "void", label: String(e.stage ?? "?"), what: "" };
  }
}

function when(e: LedgerEntry): string {
  const c = e.createdAt as { toDate?: () => Date } | undefined;
  const d = c && typeof c.toDate === "function" ? c.toDate() : typeof e.createdAtIso === "string" ? new Date(e.createdAtIso) : null;
  return d ? d.toLocaleString(undefined, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "pending";
}

export default function RecordsPage() {
  const app = useApp();
  const [filter, setFilter] = useState<string>("all");
  const [open, setOpen] = useState<string | null>(null);
  const [chains, setChains] = useState<Record<string, ChainVerification>>({});

  const rows = useMemo(
    () => app.feed.filter((e) => filter === "all" || e.blueprintId === filter),
    [app.feed, filter]
  );

  useEffect(() => {
    const groups = new Map<string, LedgerEntry[]>();
    for (const e of app.feed) if (typeof e.chainId === "string") groups.set(e.chainId, [...(groups.get(e.chainId) ?? []), e]);
    let cancelled = false;
    Promise.all(Array.from(groups.entries()).map(async ([id, recs]) => [id, await verifyChain(recs, true)] as const)).then(
      (r) => !cancelled && setChains(Object.fromEntries(r))
    );
    return () => {
      cancelled = true;
    };
  }, [app.feed]);

  const chainList = Object.values(chains);
  const broken = chainList.filter((c) => !c.ok);

  return (
    <div className="mx-auto max-w-[1440px]">
      <Kicker>Hangar</Kicker>
      <h1 className="display mt-2 text-[36px]">Records</h1>
      <p className="mt-2 max-w-2xl text-[14.5px] text-dim">
        Every inspection, cortex run and signature, append-only. Each record carries the SHA-256 of the record before it, so
        an edited, removed or reordered record shows up below as a broken chain.
      </p>

      <div className="mt-6 grid gap-px border border-rule bg-rule sm:grid-cols-4">
        {[
          ["Records", String(app.feed.length)],
          ["Chains verified", chainList.length ? `${chainList.length - broken.length}/${chainList.length}` : "—"],
          ["Waiting to sync", String(app.pendingCount)],
          ["Source", app.feedSource],
        ].map(([k, v]) => (
          <div key={k} className="bg-page px-4 py-3">
            <div className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-faint">{k}</div>
            <div className="mt-1 truncate text-[16px] text-fg">{v}</div>
          </div>
        ))}
      </div>

      {chainList.length > 0 && (
        <p className={`mt-4 flex items-center gap-2 font-mono text-[12px] ${broken.length ? "text-bad" : "text-ok"}`}>
          <span aria-hidden className="h-[7px] w-[7px] bg-current" />
          {broken.length
            ? `Chain broken at record ${broken[0].brokenAtSeq}: ${broken[0].reason}`
            : `All ${chainList.length} chain(s) verified: every hash link intact.`}
        </p>
      )}
      {app.feedError && <p className="mt-4 font-mono text-[12px] text-warn">Feed error: {app.feedError}</p>}

      <div className="mt-6 flex flex-wrap border-l border-t border-rule" role="tablist" aria-label="Assembly filter">
        {[{ id: "all", title: "All assemblies" }, ...TORQRA_BLUEPRINTS.map((b) => ({ id: b.id, title: ASSEMBLY_SHORT[b.id] ?? b.id }))].map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={filter === t.id}
            onClick={() => setFilter(t.id)}
            className={`relative border-b border-r border-rule px-4 py-2 text-[13px] ${filter === t.id ? "bg-panel text-fg" : "text-dim hover:text-fg"}`}
          >
            {filter === t.id && <span className="absolute inset-x-0 top-0 h-[2px] bg-chromate" />}
            {t.title}
          </button>
        ))}
      </div>

      <div className="border-x border-b border-rule">
        <div className="hidden grid-cols-[150px_90px_120px_1fr_150px] border-b border-rule bg-panel px-4 py-2 font-mono text-[9.5px] uppercase tracking-[0.16em] text-faint md:grid">
          <span>Time</span>
          <span>Asm</span>
          <span>Result</span>
          <span>Detail</span>
          <span className="text-right">Device · sync · hash</span>
        </div>
        {rows.length === 0 && (
          <p className="px-4 py-10 text-center text-[14px] text-faint">No records yet. Run a scan on the Inspect screen.</p>
        )}
        {rows.map((e) => {
          const d = describe(e);
          const chain = typeof e.chainId === "string" ? chains[e.chainId] : undefined;
          const isOpen = open === e.id;
          return (
            <div key={e.id} className="border-b border-rule last:border-b-0">
              <button
                onClick={() => setOpen(isOpen ? null : e.id)}
                aria-expanded={isOpen}
                className="grid w-full items-center gap-x-4 gap-y-1 px-4 py-3 text-left hover:bg-panel/60 md:grid-cols-[150px_90px_120px_1fr_150px]"
              >
                <span className="font-mono text-[11.5px] text-dim">{when(e)}</span>
                <span className="font-mono text-[11.5px] text-fg">{ASSEMBLY_SHORT[String(e.blueprintId)] ?? String(e.blueprintId ?? "—")}</span>
                <span>
                  <Tag tone={d.tone}>{d.label}</Tag>
                </span>
                <span className="truncate text-[13.5px] text-dim">{d.what}</span>
                <span className="font-mono text-[11px] text-faint md:text-right">
                  {String(e.platform ?? "?")} · {e.localOnly ? "local" : e.pendingSync ? "pending" : "synced"} ·{" "}
                  {chain ? (chain.ok ? <span className="text-ok">#{String(e.seq)} linked</span> : <span className="text-bad">#{String(e.seq)} broken</span>) : "unchained"}
                </span>
              </button>
              {isOpen && (
                <dl className="grid gap-x-6 gap-y-1 border-t border-rule bg-panel/50 px-4 py-3 font-mono text-[11px] sm:grid-cols-2">
                  {Object.entries(e)
                    .filter(([k]) => !["pendingSync", "localOnly", "createdAt"].includes(k))
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([k, v]) => (
                      <div key={k} className="flex min-w-0 gap-3">
                        <dt className="w-36 shrink-0 text-faint">{k}</dt>
                        <dd className="min-w-0 break-all text-dim">{typeof v === "object" ? JSON.stringify(v) : String(v)}</dd>
                      </div>
                    ))}
                </dl>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
