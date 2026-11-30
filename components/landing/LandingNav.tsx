"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BrandFull } from "@/components/ui/Brand";

const LINKS: Array<[string, string]> = [
  ["#procedure", "Procedure"],
  ["#routing", "Routing"],
  ["#release", "Release"],
  ["#platforms", "Platforms"],
];

/**
 * Landing header. Desktop: links on the right. Below 900px: a burger opens a left drawer with the
 * same links and the app link pinned at the bottom; it closes on a link, the backdrop, Close or Esc.
 */
export function LandingNav() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-page/80 backdrop-blur">
      {/* Half the page's side margin at every width: page margin = (100vw - 1400px)/2 + 20px, min 20px */}
      <nav
        className="flex items-center justify-between gap-4 py-3.5"
        style={{ paddingInline: "max(10px, calc((100vw - 1400px) / 4 + 10px))" }}
      >
        <Link href="/" aria-label="Torqra home">
          <BrandFull />
        </Link>
        <div className="hidden items-center gap-7 font-mono text-[11px] uppercase tracking-[0.16em] text-dim min-[900px]:flex">
          {LINKS.map(([href, label]) => (
            <a key={href} href={href} className="ul hover:text-fg">
              {label}
            </a>
          ))}
        </div>
        <button
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="landing-drawer"
          onClick={() => setOpen((o) => !o)}
          className={`burger min-[900px]:hidden ${open ? "open" : ""}`}
        >
          <span />
          <span />
          <span />
        </button>
      </nav>

      <button
        type="button"
        aria-label="Close menu"
        tabIndex={open ? 0 : -1}
        onClick={() => setOpen(false)}
        className={`fixed inset-0 z-40 h-[100dvh] bg-black/60 transition-opacity duration-300 min-[900px]:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <aside
        id="landing-drawer"
        aria-label="Menu"
        aria-hidden={!open}
        className={`fixed inset-y-0 left-0 z-50 flex h-[100dvh] w-[min(88vw,320px)] flex-col border-r border-rule bg-panel transition-transform duration-300 ease-[cubic-bezier(0.2,0.7,0.2,1)] min-[900px]:hidden ${
          open ? "translate-x-0 shadow-[20px_0_60px_rgba(0,0,0,0.5)]" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-rule px-5 py-4">
          <BrandFull size={22} />
          <button type="button" onClick={() => setOpen(false)} tabIndex={open ? 0 : -1} className="font-mono text-[11px] uppercase tracking-[0.16em] text-dim">
            Close
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-2 py-3">
          {LINKS.map(([href, label], i) => (
            <a
              key={href}
              href={href}
              tabIndex={open ? 0 : -1}
              onClick={() => setOpen(false)}
              className="flex min-h-[56px] items-center gap-4 border-b border-rule/60 px-3 text-[17px] text-fg active:bg-raised"
            >
              <span className="font-mono text-[11px] text-chromate">{String(i + 1).padStart(2, "0")}</span>
              {label}
            </a>
          ))}
        </nav>
        <div className="border-t border-rule p-4" style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}>
          <Link href="/today" tabIndex={open ? 0 : -1} className="btn-primary flex min-h-[48px] w-full justify-center">
            Open the app
          </Link>
          <p className="mt-2.5 text-center font-mono text-[10px] uppercase tracking-[0.14em] text-faint">Works on this phone · no install</p>
        </div>
      </aside>
    </header>
  );
}
