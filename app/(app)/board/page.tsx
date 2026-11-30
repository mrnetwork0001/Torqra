"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { registerLeadInspectorPush, type LedgerEntry } from "@/lib/firebase";
import { TORQRA_BLUEPRINTS } from "@/lib/blueprints";
import { verifyChain } from "@/lib/inspection-core";
import { useApp } from "@/lib/app-state";
import { Kicker, Tag, type TagTone } from "@/components/ui/Primitives";
import { ASSEMBLY_SHORT } from "@/components/shell/Sidebar";
import { describeRecord } from "@/lib/record-status";

const describe = describeRecord;

function timeOf(e: LedgerEntry): Date | null {
  const c = e.createdAt as { toDate?: () => Date } | undefined;
  if (c && typeof c.toDate === "function") return c.toDate();
  if (typeof e.createdAtIso === "string") return new Date(e.createdAtIso);
  return null;
}

function ago(d: Date | null, now: number): string {
  if (!d) return "just now · pending";
  const s = Math.max(0, Math.round((now - d.getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  return d.toLocaleTimeString();
}

/** A record the lead inspector must hear about immediately. */
function isAlert(e: LedgerEntry): boolean {
  return e.stage === "VISION_REFLEX" && (Number(e.mismatchCount) > 0 || e.status === "FLIGHT_RELEASE_LOCKED");
}

export default function HangarBoard() {
  const app = useApp();
  const entries = app.feed;
  const [chainStatus, setChainStatus] = useState<Record<string, boolean>>({});
  const [alertsOn, setAlertsOn] = useState(false);
  const [alertNote, setAlertNote] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Array<{ id: string; text: string }>>([]);
  const [flash, setFlash] = useState<Record<string, number>>({});
  const [now, setNow] = useState(() => Date.now());
  const seenRef = useRef<Set<string> | null>(null);
  const alertsRef = useRef(false);
  alertsRef.current = alertsOn;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(t);
  }, []);

  // New records: flash the tile; alert the lead on a mismatch or a lock.
  useEffect(() => {
    if (seenRef.current === null) {
      seenRef.current = new Set(entries.map((e) => e.id)); // never alert on history
      return;
    }
    for (const e of entries.filter((x) => !seenRef.current!.has(x.id))) {
      seenRef.current.add(e.id);
      setFlash((f) => ({ ...f, [String(e.blueprintId ?? "")]: Date.now() }));
      if (alertsRef.current && isAlert(e)) {
        const title = Number(e.mismatchCount) > 0 ? "Torqra: RECORD MISMATCH" : "Torqra: interlock locked";
        const body = `${String(e.assemblyTitle ?? e.blueprintId)} — ${describe(e).label} (${String(e.platform ?? "?")})`;
        if (typeof Notification !== "undefined" && Notification.permission === "granted") new Notification(title, { body, tag: e.id });
        setToasts((t) => [...t.slice(-3), { id: e.id, text: `${title}: ${body}` }]);
        setTimeout(() => setToasts((t) => t.filter((x) => x.id !== e.id)), 9000);
      }
    }
  }, [entries]);

  useEffect(() => {
    const chains = new Map<string, LedgerEntry[]>();
    for (const e of entries) if (typeof e.chainId === "string") chains.set(e.chainId, [...(chains.get(e.chainId) ?? []), e]);
    let cancelled = false;
    Promise.all(Array.from(chains.entries()).map(async ([id, recs]) => [id, (await verifyChain(recs, true)).ok] as const)).then(
      (r) => !cancelled && setChainStatus(Object.fromEntries(r))
    );
    return () => {
      cancelled = true;
    };
  }, [entries]);

  const toggleAlerts = async () => {
    if (alertsOn) {
      setAlertsOn(false);
      setAlertNote(null);
      return;
    }
    let note = "In-page alerts on.";
    if (typeof Notification !== "undefined") {
      const p = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
      note = p === "granted" ? "Desktop notifications on while this board is open." : "Notifications blocked: in-page alerts only.";
    }
    const push = await registerLeadInspectorPush();
    setAlertNote(`${note} ${push.ok ? push.detail + "." : `Phone/background push: ${push.detail}.`}`);
    setAlertsOn(true);
  };

  // Latest inspection or signature per assembly; known assemblies always shown.
  const tiles = useMemo(() => {
    const latest = new Map<string, LedgerEntry>();
    for (const e of entries) {
      const id = String(e.blueprintId ?? "");
      if (!id || e.stage === "AIRWORTHINESS_CORTEX") continue;
      const prev = latest.get(id);
      const t = timeOf(e)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const pt = prev ? timeOf(prev)?.getTime() ?? Number.MAX_SAFE_INTEGER : -1;
      if (!prev || t > pt || (t === pt && Number(e.seq) > Number(prev.seq))) latest.set(id, e);
    }
    const ids = new Set([...TORQRA_BLUEPRINTS.map((b) => b.id), ...Array.from(latest.keys())]);
    return Array.from(ids).map((id) => ({
      id,
      title: TORQRA_BLUEPRINTS.find((b) => b.id === id)?.title ?? String(latest.get(id)?.assemblyTitle ?? id),
      latest: latest.get(id) ?? null,
    }));
  }, [entries]);

  const chainsTotal = Object.keys(chainStatus).length;
  const chainsBroken = Object.values(chainStatus).filter((ok) => !ok).length;

  return (
    <div className="mx-auto max-w-[1440px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Kicker>Hangar</Kicker>
          <h1 className="display mt-2 text-[36px]">Hangar board</h1>
          <p className="mt-2 max-w-2xl text-[14.5px] text-dim">
            Every assembly, from every device, live. A phone scans in the bay and this screen changes within a second.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="chip">
            <span aria-hidden className="h-[7px] w-[7px] bg-ok" /> {app.feedSource}
          </span>
          {chainsTotal > 0 && (
            <span className={`chip ${chainsBroken ? "border-bad/60 text-bad" : "border-ok/40 text-ok"}`}>
              <span aria-hidden className="h-[7px] w-[7px] bg-current" />
              {chainsBroken ? `${chainsBroken} chain(s) broken` : `${chainsTotal} record chain(s) verified`}
            </span>
          )}
          <button onClick={toggleAlerts} className={alertsOn ? "btn-primary btn-sm" : "btn btn-sm"} aria-pressed={alertsOn}>
            {alertsOn ? "Lead alerts on" : "Alert me on mismatch"}
          </button>
        </div>
      </div>
      {alertNote && <p className="mt-3 font-mono text-[11px] text-faint">{alertNote}</p>}
      {app.feedError && (
        <p className="mt-4 border border-warn/40 bg-warn/5 px-4 py-3 font-mono text-[12px] text-warn">
          Board feed error: {app.feedError}. If this mentions an index, deploy firestore.indexes.json (npm run deploy).
        </p>
      )}

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {tiles.map((t) => {
          const d = t.latest ? describe(t.latest) : { label: "No inspections", tone: "void" as TagTone, line: "Nothing recorded yet" };
          const flashing = flash[t.id] && now - flash[t.id] < 4000;
          return (
            <article key={t.id} className={`frame flex flex-col p-5 transition-shadow ${flashing ? "shadow-[0_0_0_2px_rgb(var(--chromate-rgb))]" : ""}`}>
              <div className="fig-cap">
                <span>
                  <b>{ASSEMBLY_SHORT[t.id] ?? "ASM"}</b> · assembly
                </span>
                {t.latest && <span>{ago(timeOf(t.latest), now)}</span>}
              </div>
              <h2 className="mt-3 text-[19px] font-normal leading-snug text-fg">{t.title}</h2>
              <div className="mt-5 pl-7">
                <span key={d.label} className="thunk inline-block">
                  <Tag tone={d.tone} size="lg" strung>
                    {d.label}
                  </Tag>
                </span>
              </div>
              <p className="mt-3 text-[13px] text-dim">{d.line}</p>
              {t.latest && (
                <dl className="mt-auto grid grid-cols-2 gap-x-3 gap-y-1 border-t border-rule pt-3 font-mono text-[11px]">
                  <dt className="text-faint">Device</dt>
                  <dd className="text-dim">{String(t.latest.platform ?? "—")}</dd>
                  {t.latest.stage === "VISION_REFLEX" && (
                    <>
                      <dt className="text-faint">Seen</dt>
                      <dd className="text-dim">
                        {String(t.latest.visuallyVerified ?? "?")}/{String(t.latest.totalFasteners ?? "?")} · {String(t.latest.inferenceSource ?? "no model")}
                      </dd>
                    </>
                  )}
                  {t.latest.stage === "RELEASE_SIGNOFF" && (
                    <>
                      <dt className="text-faint">Signed by</dt>
                      <dd className="truncate text-dim">{String(t.latest.inspectorName ?? "—")}</dd>
                    </>
                  )}
                  <dt className="text-faint">Sync</dt>
                  <dd className="text-dim">{t.latest.localOnly ? "this browser" : t.latest.pendingSync ? "pending · offline" : "synced"}</dd>
                </dl>
              )}
            </article>
          );
        })}
      </div>

      <section className="mt-10">
        <div className="flex items-center justify-between">
          <Kicker>Live feed · every device</Kicker>
          <Link href="/records" className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.14em] text-faint hover:text-fg">
            All records
          </Link>
        </div>
        <div className="mt-3 border border-rule">
          {entries.length === 0 && (
            <p className="px-4 py-8 text-center text-[14px] text-faint">
              Nothing yet. Run a scan on Inspect, or on the Android or iOS app; it appears here within a second.
            </p>
          )}
          {entries.slice(0, 30).map((e) => {
            const d = describe(e);
            const ok = typeof e.chainId === "string" ? chainStatus[e.chainId] : undefined;
            return (
              <div key={e.id} className="rise-i grid grid-cols-[auto_1fr_auto] items-center gap-4 border-b border-rule px-4 py-2.5 last:border-b-0">
                <Tag tone={d.tone}>{d.label}</Tag>
                <span className="truncate text-[13px] text-dim">
                  <span className="font-mono text-fg">{ASSEMBLY_SHORT[String(e.blueprintId)] ?? String(e.blueprintId)}</span> · {d.line}
                </span>
                <span className="font-mono text-[11px] text-faint">
                  {String(e.platform ?? "?")} · {ago(timeOf(e), now)}
                  {typeof e.seq === "number" ? ` · #${e.seq}` : ""}
                  {ok === true ? " · hash linked" : ok === false ? " · hash broken" : ""}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* In-page alert toasts */}
      <div className="fixed bottom-20 right-4 z-50 flex w-[360px] max-w-[calc(100vw-2rem)] flex-col gap-2 min-[900px]:bottom-4">
        {toasts.map((t) => (
          <div key={t.id} role="alert" className="border border-bad/60 border-l-4 bg-page p-3 text-[12.5px] text-fg shadow-2xl">
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}
