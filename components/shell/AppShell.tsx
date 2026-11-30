"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMark } from "@/components/ui/Brand";
import { ConfigModal } from "@/components/ConfigModal";
import { HangarField } from "@/components/motion/HangarField";
import { AppFooter } from "@/components/SiteFooter";
import { useApp } from "@/lib/app-state";
import { GlyphMore, GlyphToday } from "@/components/ui/Glyphs";
import { NAV, Sidebar, inferenceStatus, type NavItem } from "./Sidebar";

/** Phone bottom bar: Today, the three working screens, and More for everything else. */
const PHONE_TABS: Array<NavItem & { also?: string[] }> = [
  { href: "/today", label: "Today", short: "Today", icon: GlyphToday },
  ...NAV.filter((n) => ["/workbench", "/board", "/records"].includes(n.href)),
  { href: "/more", label: "More", short: "More", icon: GlyphMore, also: ["/setup", "/panel-template"] },
];

/** Phone layout (below 900px): a slim top bar and a bottom tab bar instead of the sidebar. */
function PhoneBars() {
  const app = useApp();
  const pathname = usePathname();
  const status = inferenceStatus(app);
  const tabs = PHONE_TABS;
  return (
    <>
      <header className="sticky top-0 z-40 flex h-12 items-center justify-between border-b border-rule bg-panel/95 px-4 backdrop-blur min-[900px]:hidden print:hidden">
        <Link href="/" aria-label="Torqra home" className="flex items-center gap-2 text-fg">
          <BrandMark size={22} />
          <span className="text-[14px] font-semibold tracking-[0.22em]">TORQRA</span>
        </Link>
        <span
          className={`font-mono text-[10px] uppercase tracking-[0.12em] ${
            status.tone === "ok" ? "text-ok" : status.tone === "warn" ? "text-warn" : "text-faint"
          }`}
        >
          <span aria-hidden className="mr-1.5 inline-block h-[6px] w-[6px] bg-current align-middle" />
          {status.long}
        </span>
      </header>
      <nav
        aria-label="Navigation"
        className="fixed inset-x-0 bottom-0 z-[45] grid grid-cols-5 border-t border-rule bg-panel/95 backdrop-blur min-[900px]:hidden print:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        {tabs.map((t) => {
          const active = pathname === t.href || Boolean(t.also?.includes(pathname));
          const Icon = t.icon;
          const urgent = t.href === "/board" && app.urgentCount > 0;
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-[58px] flex-col items-center justify-center gap-1 py-2 font-mono text-[9.5px] uppercase tracking-[0.12em] transition-colors active:bg-raised ${
                active ? "text-fg" : "text-faint"
              }`}
            >
              {active && <span className="absolute inset-x-6 top-0 h-[3px] bg-chromate" />}
              <span className="relative">
                <Icon className={`h-5 w-5 ${active ? "text-chromate" : ""}`} />
                {urgent && <span aria-hidden className="live-dot absolute -right-1.5 -top-1 h-[7px] w-[7px] bg-bad" />}
              </span>
              {t.short}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const app = useApp();
  return (
    <div className="relative flex min-h-screen">
      <HangarField quiet />
      <Sidebar />
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <PhoneBars />
        <main className="w-full flex-1 px-4 pb-28 pt-6 min-[900px]:px-4 min-[900px]:pb-12 min-[900px]:pt-8 xl:px-5 print:p-0">
          {children}
          {/* on phones the footer's links live on More */}
          <div className="max-[899px]:hidden">
            <AppFooter />
          </div>
        </main>
      </div>
      {app.showConfig && <ConfigModal onClose={() => app.setShowConfig(false)} />}
    </div>
  );
}
