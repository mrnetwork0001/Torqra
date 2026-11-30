"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandFull, BrandMark } from "@/components/ui/Brand";
import { GlyphBoard, GlyphInspect, GlyphPanel, GlyphPolicy, GlyphRail, GlyphRecords, Mark } from "@/components/ui/Glyphs";
import { initialsOf } from "@/components/ui/Primitives";
import { useApp, type AppState } from "@/lib/app-state";
import { TORQRA_BLUEPRINTS } from "@/lib/blueprints";

export interface NavItem {
  href: string;
  label: string;
  short: string;
  icon: (p: { className?: string }) => JSX.Element;
}

export const NAV: NavItem[] = [
  { href: "/workbench", label: "Inspect", short: "Inspect", icon: GlyphInspect },
  { href: "/board", label: "Hangar board", short: "Board", icon: GlyphBoard },
  { href: "/records", label: "Records", short: "Records", icon: GlyphRecords },
  { href: "/setup", label: "Routing & policy", short: "Policy", icon: GlyphPolicy },
  { href: "/panel-template", label: "Test panel", short: "Panel", icon: GlyphPanel },
];

const GROUPS: Array<{ label: string; hrefs: string[] }> = [
  { label: "", hrefs: ["/workbench"] },
  { label: "Hangar", hrefs: ["/board", "/records"] },
  { label: "Setup", hrefs: ["/setup", "/panel-template"] },
];

export const ASSEMBLY_SHORT: Record<string, string> = {
  "b737-med-door-plug": "MED",
  "avionics-fcc-harness": "FCC",
  "leap-1b-fuel-manifold": "LEAP",
};

/** One-line inference status for the footer chip. */
export function inferenceStatus(app: AppState): { long: string; short: string; tone: "ok" | "warn" | "void" } {
  if (app.policy.strictItarPrivacyLock) return { long: "ITAR lock · on device only", short: "ITAR", tone: "warn" };
  if (app.offline) return { long: "Offline · on device only", short: "OFF", tone: "warn" };
  if (app.hardware.state === "AVAILABLE")
    return { long: app.cloudConfigured ? "Nano ready · cloud on doubt" : "Nano ready · no cloud", short: "NANO", tone: "ok" };
  if (app.cloudConfigured) return { long: "No on-device model · cloud", short: "CLD", tone: "void" };
  return { long: "No model available", short: "NONE", tone: "void" };
}

function useWide(query: string) {
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [query]);
  return wide;
}

const STORAGE_KEY = "torqra.sidebar";

export function Sidebar() {
  const app = useApp();
  const pathname = usePathname();
  const wide = useWide("(min-width: 1024px)");
  const [userCollapsed, setUserCollapsed] = useState(false);
  useEffect(() => {
    setUserCollapsed(localStorage.getItem(STORAGE_KEY) === "collapsed");
  }, []);
  const collapsed = userCollapsed || !wide;

  const toggle = () =>
    setUserCollapsed((c) => {
      localStorage.setItem(STORAGE_KEY, c ? "open" : "collapsed");
      return !c;
    });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key !== "[" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
      setUserCollapsed((c) => {
        localStorage.setItem(STORAGE_KEY, c ? "open" : "collapsed");
        return !c;
      });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const counts: Record<string, { urgent?: number; waiting?: number }> = {
    "/board": { urgent: app.urgentCount },
    "/records": { waiting: app.pendingCount },
  };

  const bpIndex = Math.max(0, TORQRA_BLUEPRINTS.findIndex((b) => b.id === app.blueprintId));
  const bp = TORQRA_BLUEPRINTS[bpIndex];
  const nextBp = TORQRA_BLUEPRINTS[(bpIndex + 1) % TORQRA_BLUEPRINTS.length];
  const status = inferenceStatus(app);
  const who = app.identity;

  return (
    <aside
      aria-label="Navigation"
      className="app-sidebar sticky top-0 z-40 hidden h-screen shrink-0 flex-col border-r border-rule bg-panel min-[900px]:flex print:hidden"
      style={{ width: collapsed ? 76 : 268 }}
    >
      {/* Brand + toggle: the toggle stays at the top in both states */}
      <div
        className={`flex border-b border-rule ${
          collapsed ? "flex-col items-center gap-2 py-3.5" : "h-16 items-center justify-between px-4"
        }`}
      >
        <Link href="/" aria-label="Torqra home" title="Torqra home">
          {collapsed ? <BrandMark size={26} /> : <BrandFull size={24} sub="Hangar workbench" />}
        </Link>
        {wide && (
          <button
            onClick={toggle}
            aria-label={collapsed ? "Expand the sidebar" : "Collapse the sidebar"}
            title={`${collapsed ? "Expand" : "Collapse"}  [`}
            className="grid h-8 w-8 place-items-center text-faint hover:bg-raised hover:text-fg"
          >
            <GlyphRail open={!collapsed} className="h-[18px] w-[18px]" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto overflow-x-hidden py-4">
        {GROUPS.map((g) => {
          const items = NAV.filter((i) => g.hrefs.includes(i.href));
          return (
            <div key={g.label || "top"} className="mb-4">
              {g.label &&
                (collapsed ? (
                  <div className="mx-auto mb-2 w-6 border-t border-rule" />
                ) : (
                  <p className="mb-1.5 flex items-center gap-2 px-5 font-mono text-[10px] uppercase tracking-[0.18em] text-faint">
                    {g.label}
                    <span className="h-px flex-1 bg-rule" />
                  </p>
                ))}
              <ul className="space-y-0.5 px-2">
                {items.map((it) => {
                  const active = pathname === it.href || pathname?.startsWith(it.href + "/");
                  const c = counts[it.href] ?? {};
                  const Icon = it.icon;
                  return (
                    <li key={it.href} className="group relative">
                      <Link
                        href={it.href}
                        aria-current={active ? "page" : undefined}
                        className={`relative flex w-full items-center gap-3 text-[14px] transition-colors ${
                          collapsed ? "h-11 justify-center" : "px-3.5 py-2.5"
                        } ${active ? "bg-raised text-fg" : "text-dim hover:bg-raised/60 hover:text-fg"}`}
                      >
                        {active && <span aria-hidden className="torque-stripe absolute left-0 top-0 h-full w-[5px] bg-chromate" />}
                        <span className="relative">
                          <Icon className={`h-5 w-5 ${active ? "text-chromate" : ""}`} />
                          {collapsed && !!c.urgent && <Mark tone="bad" className="live-dot absolute -right-1.5 -top-1" />}
                          {collapsed && !c.urgent && !!c.waiting && <Mark tone="warn" className="absolute -right-1.5 -top-1" />}
                        </span>
                        {!collapsed && <span className="flex-1 truncate">{it.label}</span>}
                        {!collapsed && !!c.urgent && (
                          <span className="min-w-[20px] bg-bad/15 px-1.5 py-0.5 text-center font-mono text-[10.5px] text-bad ring-1 ring-bad/50">
                            {c.urgent}
                          </span>
                        )}
                        {!collapsed && !!c.waiting && (
                          <span className="min-w-[20px] bg-warn/10 px-1.5 py-0.5 text-center font-mono text-[10.5px] text-warn ring-1 ring-warn/40">
                            {c.waiting}
                          </span>
                        )}
                      </Link>
                      {collapsed && (
                        <span className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap border border-rule bg-page px-2.5 py-1.5 text-[13px] text-fg opacity-0 shadow-xl transition-opacity group-hover:opacity-100">
                          {it.label}
                          {c.urgent ? ` · ${c.urgent} locked` : c.waiting ? ` · ${c.waiting} waiting to sync` : ""}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Pinned footer: assembly switcher, inference status, inspector */}
      <div className="space-y-2 border-t border-rule p-3">
        {collapsed ? (
          <button
            onClick={() => app.setBlueprintId(nextBp.id)}
            title={`Assembly: ${bp.title}. Click for ${nextBp.title}.`}
            className="mx-auto grid h-11 w-11 place-items-center border border-rule font-mono text-[10.5px] font-semibold text-fg hover:border-faint"
          >
            {ASSEMBLY_SHORT[bp.id] ?? "ASM"}
          </button>
        ) : (
          <button
            onClick={() => app.setBlueprintId(nextBp.id)}
            title={`Switch to ${nextBp.title}`}
            className="flex w-full items-center gap-3 border border-rule px-3 py-2 text-left hover:border-faint"
          >
            <span className="grid h-8 w-10 shrink-0 place-items-center bg-raised font-mono text-[10px] font-semibold text-fg">
              {ASSEMBLY_SHORT[bp.id] ?? "ASM"}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-mono text-[9.5px] uppercase tracking-[0.16em] text-faint">Assembly</span>
              <span className="block truncate text-[12.5px] text-fg">{bp.title}</span>
            </span>
            <span className="shrink-0 font-mono text-[10px] text-faint">
              {bpIndex + 1}/{TORQRA_BLUEPRINTS.length}
            </span>
          </button>
        )}

        <div
          className={`flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.12em] ${
            collapsed ? "justify-center" : "px-1"
          } ${status.tone === "ok" ? "text-ok" : status.tone === "warn" ? "text-warn" : "text-faint"}`}
          title={status.long}
        >
          <span aria-hidden className="h-[7px] w-[7px] bg-current" />
          {collapsed ? status.short : status.long}
        </div>

        <div className={`flex items-center gap-2.5 border-t border-rule pt-3 ${collapsed ? "flex-col" : ""}`}>
          <span
            className="grid h-8 w-8 shrink-0 place-items-center border border-rule bg-raised font-mono text-[10.5px] font-semibold text-dim"
            title={who?.displayName ?? "Not signed in"}
          >
            {who && !who.isAnonymous ? initialsOf(who.displayName) : who ? "AN" : "—"}
          </span>
          {!collapsed && (
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12.5px] text-fg">{who ? who.displayName : "Not signed in"}</span>
              <span className="block truncate font-mono text-[10px] text-faint">
                {who ? (who.isAnonymous ? "Anonymous · can inspect" : "Google · can sign") : app.cloudConfigured ? "Signing in…" : "Local demo"}
              </span>
            </span>
          )}
          {app.cloudConfigured && who?.isAnonymous && (
            <button
              onClick={app.googleSignIn}
              title="Sign in with Google to sign releases"
              className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-faint hover:text-fg"
            >
              Sign in
            </button>
          )}
        </div>
      </div>

      <style>{`
        .app-sidebar { transition: width .28s cubic-bezier(.2,.7,.2,1); }
        /* active marker: a torque stripe, the slanted paint mark across a torqued nut */
        .app-sidebar .torque-stripe { clip-path: polygon(0 5px, 100% 0, 100% calc(100% - 5px), 0 100%); }
        @media (prefers-reduced-motion: reduce) { .app-sidebar { transition: none; } }
      `}</style>
    </aside>
  );
}
