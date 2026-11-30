"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandMark } from "@/components/ui/Brand";
import { Tag } from "@/components/ui/Primitives";
import { GlyphInspect, GlyphPolicy, Mark } from "@/components/ui/Glyphs";
import { Row, RowList, usePhoneOnly } from "@/components/shell/PhoneScreen";
import { ASSEMBLY_SHORT, inferenceStatus } from "@/components/shell/Sidebar";
import { useApp } from "@/lib/app-state";
import { TORQRA_BLUEPRINTS } from "@/lib/blueprints";
import type { LedgerEntry } from "@/lib/firebase";
import { describeRecord } from "@/lib/record-status";

function greeting(h: number) {
  return h < 5 ? "Night shift" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

const isLocked = (e: LedgerEntry) => e.stage === "VISION_REFLEX" && (e.status === "FLIGHT_RELEASE_LOCKED" || Number(e.mismatchCount) > 0);
const awaitsSignature = (e: LedgerEntry) =>
  (e.stage === "RELEASE_SIGNOFF" && e.status !== "RELEASED") || (e.stage === "VISION_REFLEX" && e.status === "AIRWORTHY_VERIFIED");

/** Phone home: answers "what do I do now?" with one card, then the assemblies as rows. */
export default function TodayPage() {
  usePhoneOnly();
  const app = useApp();
  const router = useRouter();
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), []);

  const rows = TORQRA_BLUEPRINTS.map((b) => ({ b, latest: app.latestByAssembly[b.id] as LedgerEntry | undefined }));
  const locked = rows.filter((r) => r.latest && isLocked(r.latest));
  const waiting = rows.filter((r) => r.latest && awaitsSignature(r.latest));
  const inspected = rows.filter((r) => r.latest);
  const open = (id: string) => {
    app.setBlueprintId(id);
    router.push("/workbench");
  };

  const name = app.identity && !app.identity.isAnonymous ? app.identity.displayName.split(" ")[0] : "Inspector";
  const status =
    locked.length > 0
      ? `${locked.length} ${locked.length === 1 ? "assembly is" : "assemblies are"} grounded.`
      : waiting.length > 0
      ? `${waiting.length} waiting for a signature.`
      : inspected.length === 0
      ? "Nothing inspected yet this shift."
      : "Everything inspected is released.";

  // The action ladder: the first rung that applies is the one card on screen.
  const card = locked[0]
    ? {
        tone: "bad" as const,
        kicker: "Grounded",
        title: `${ASSEMBLY_SHORT[locked[0].b.id]} refused release`,
        body: `${describeRecord(locked[0].latest!).line}. Fix the hardware, then scan it again.`,
        primary: { label: "Open the inspection", go: () => open(locked[0].b.id) },
        secondary: locked.length > 1 ? { label: `See all ${locked.length}`, href: "/board" } : undefined,
      }
    : waiting[0]
    ? {
        tone: "warn" as const,
        kicker: "Signature",
        title: `${ASSEMBLY_SHORT[waiting[0].b.id]} is waiting for a signature`,
        body: "The rules pass. Two different inspectors must sign before it flies.",
        primary: { label: "Sign the release", go: () => open(waiting[0].b.id) },
        secondary: undefined,
      }
    : inspected.length === 0
    ? {
        tone: "void" as const,
        kicker: "Start",
        title: "Inspect your first assembly",
        body: "Point the camera at the panel, or use the simulated frame. The model reads every fastener against the record.",
        primary: { label: "Start inspecting", go: () => open(app.blueprintId) },
        secondary: undefined,
      }
    : {
        tone: "ok" as const,
        kicker: "All clear",
        title: "Every assembly inspected is released",
        body: "Nothing is grounded and nothing is waiting for a signature.",
        primary: undefined,
        secondary: { label: "Inspect again", href: "/workbench" },
      };

  const model = inferenceStatus(app);

  return (
    <div className="mx-auto max-w-xl">
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="kicker">
            {now ? now.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }) : "Today"}
          </div>
          <h1 className="mt-2 text-[30px] font-light leading-[1.1] text-fg">{now ? greeting(now.getHours()) : "Hello"},</h1>
          <div className="text-[30px] font-semibold leading-[1.1] text-fg">{name}</div>
          <p className="mt-2 text-[14px] text-dim">{status}</p>
        </div>
        <span className="grid h-12 w-12 shrink-0 place-items-center border border-rule bg-panel">
          <BrandMark size={24} />
        </span>
      </header>

      {/* the one action card */}
      <section
        className={`mt-7 border bg-panel p-5 ${
          card.tone === "bad" ? "border-bad/60" : card.tone === "warn" ? "border-warn/60" : card.tone === "ok" ? "border-ok/50" : "border-rule"
        }`}
      >
        <Tag tone={card.tone}>{card.kicker}</Tag>
        <h2 className="mt-3 text-[21px] font-medium leading-snug text-fg">{card.title}</h2>
        <p className="mt-1.5 text-[14px] leading-relaxed text-dim">{card.body}</p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          {card.primary && (
            <button onClick={card.primary.go} className="btn-primary min-h-[46px] px-5">
              {card.primary.label}
            </button>
          )}
          {card.secondary && (
            <Link href={card.secondary.href} className="btn min-h-[46px] px-5">
              {card.secondary.label}
            </Link>
          )}
        </div>
      </section>

      <RowList
        title="Assemblies"
        action={
          <Link href="/board" className="ul font-mono text-[11px] uppercase tracking-[0.14em] text-dim">
            See all
          </Link>
        }
      >
        {rows.map(({ b, latest }) => {
          const d = latest ? describeRecord(latest) : null;
          return (
            <Row
              key={b.id}
              onClick={() => open(b.id)}
              icon={<span className="font-mono text-[10.5px] font-semibold text-fg">{ASSEMBLY_SHORT[b.id]}</span>}
              title={b.title}
              line={
                <span className="flex min-w-0 items-center gap-2">
                  <Mark tone={d?.tone ?? "void"} />
                  <span className="truncate">{d ? `${d.label} · ${d.line}` : "Not inspected yet"}</span>
                </span>
              }
            />
          );
        })}
      </RowList>

      {(model.tone !== "ok" || app.pendingCount > 0) && (
        <RowList>
          {model.tone !== "ok" && (
            <Row
              href="/setup"
              icon={<GlyphPolicy className="h-5 w-5" />}
              title={model.long}
              line={
                app.hardware.state === "DOWNLOADABLE"
                  ? "Download Gemini Nano to read frames without the network"
                  : "Where each frame is read, and the ITAR lock"
              }
            />
          )}
          {app.pendingCount > 0 && (
            <Row
              href="/records"
              icon={<GlyphInspect className="h-5 w-5" />}
              title={`${app.pendingCount} ${app.pendingCount === 1 ? "record" : "records"} waiting to sync`}
              line="Saved on this phone; they upload when the signal returns"
            />
          )}
        </RowList>
      )}
    </div>
  );
}
