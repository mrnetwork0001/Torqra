import Link from "next/link";
import { BrandFull, BrandMark } from "@/components/ui/Brand";

/**
 * Footer as an engineering drawing's title block: link columns, then the boxed title strip
 * every drawing carries (title, drawing number, revision, sheet, scale, licence), the notes,
 * and the name stencilled across the floor with a torque stripe through it.
 */

const COLS: Array<{ title: string; links: Array<[string, string, boolean?]> }> = [
  {
    title: "Product",
    links: [
      ["Inspect", "/workbench"],
      ["Hangar board", "/board"],
      ["Records", "/records"],
      ["Routing & policy", "/setup"],
      ["Test panel", "/panel-template"],
    ],
  },
  {
    title: "Platforms",
    links: [
      ["Web workbench", "/workbench"],
      ["Chrome extension", "/#platforms"],
      ["Android", "/#platforms"],
      ["iOS & iPadOS", "/#platforms"],
    ],
  },
  {
    title: "Built on Firebase",
    links: [
      ["AI Logic", "https://firebase.google.com/docs/ai-logic", true],
      ["Remote Config", "https://firebase.google.com/docs/remote-config", true],
      ["Cloud Firestore", "https://firebase.google.com/docs/firestore", true],
      ["App Check", "https://firebase.google.com/docs/app-check", true],
      ["Authentication", "https://firebase.google.com/docs/auth", true],
    ],
  },
  {
    title: "On this page",
    links: [
      ["Procedure", "/#procedure"],
      ["Routing", "/#routing"],
      ["Release", "/#release"],
      ["Platforms", "/#platforms"],
    ],
  },
];

const TITLE_BLOCK: Array<[string, string]> = [
  ["Title", "Torqra · visual fastener verification"],
  ["Dwg no.", "TQR-001"],
  ["Rev", "1.1"],
  ["Sheet", "1 of 1"],
  ["Scale", "NTS"],
  ["Drawn", "Nov 2026"],
  ["Licence", "Apache-2.0"],
];

export const NOTES =
  "Hackathon prototype, not yet certified for use on aircraft. Part numbers, torque values and directive references are illustrative, not maintenance data. AI findings are advisory: release belongs to deterministic rules and two inspectors.";

function FootLink({ href, label, external }: { href: string; label: string; external?: boolean }) {
  return external ? (
    <a href={href} target="_blank" rel="noreferrer" className="ul text-[14px] text-dim hover:text-fg">
      {label}
    </a>
  ) : (
    <Link href={href} className="ul text-[14px] text-dim hover:text-fg">
      {label}
    </Link>
  );
}

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-rule bg-page">
      <div className="mx-auto max-w-[1400px] px-5 pt-16">
        <div className="grid gap-12 lg:grid-cols-[1.35fr_repeat(4,minmax(0,1fr))]">
          <div data-reveal className="max-w-sm">
            <BrandFull size={30} sub="Hangar workbench" />
            <p className="mt-6 text-[20px] font-light leading-snug text-fg">
              The checklist says it&apos;s done. Torqra <span className="accent-word">checks.</span>
            </p>
            <p className="mt-3 text-[14px] leading-relaxed text-dim">
              Camera verification of flight-critical fasteners, on the device first, with the cloud only on a defect or
              a doubt. Built for #BuildHybridAI 2026.
            </p>
            <Link href="/workbench" className="btn-primary btn-sm mt-6">
              Open the workbench
            </Link>
          </div>
          {COLS.map((c, i) => (
            <nav key={c.title} data-reveal style={{ ["--i" as string]: i + 1 }} aria-label={c.title}>
              <div className="kicker mb-4">{c.title}</div>
              <ul className="space-y-2.5">
                {c.links.map(([label, href, ext]) => (
                  <li key={label}>
                    <FootLink href={href} label={label} external={ext} />
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        {/* the title block */}
        <dl data-reveal className="mt-16 grid grid-cols-2 border-l border-t border-rule sm:grid-cols-4 lg:grid-cols-[2.2fr_repeat(6,minmax(0,1fr))]">
          {TITLE_BLOCK.map(([k, v]) => (
            <div key={k} className="border-b border-r border-rule px-3 py-2.5">
              <dt className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-faint">{k}</dt>
              <dd className="mt-0.5 truncate font-mono text-[12px] text-fg">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="border-x border-b border-rule px-3 py-2.5 font-mono text-[10.5px] leading-relaxed text-faint">
          <span className="mr-2 uppercase tracking-[0.18em] text-dim">Notes</span>
          {NOTES}
        </p>
      </div>

      {/* the name stencilled on the hangar floor, with a torque stripe through it */}
      <div data-reveal="frame" aria-hidden className="pointer-events-none relative mt-10 select-none">
        <div
          className="mx-auto max-w-[1400px] px-3 text-center font-stencil font-extrabold leading-[0.78] text-transparent"
          style={{ fontSize: "clamp(96px, 22vw, 330px)", WebkitTextStroke: "1px rgb(var(--rule-rgb))", letterSpacing: "0.04em" }}
        >
          TORQRA
        </div>
        <span className="foot-stripe absolute left-1/2 top-[54%] h-[clamp(8px,1.2vw,16px)] w-[52%] bg-chromate/90" />
      </div>
    </footer>
  );
}

/** Compact title-block strip for the working screens. */
export function AppFooter() {
  return (
    <footer className="mt-12 border-t border-rule pt-4 print:hidden">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Link href="/" className="flex items-center gap-2 text-fg" title="Torqra home">
          <BrandMark size={18} />
          <span className="font-mono text-[11px] uppercase tracking-[0.18em]">Torqra</span>
        </Link>
        <dl className="flex flex-wrap border-l border-t border-rule font-mono text-[10px]">
          {[
            ["Dwg", "TQR-001"],
            ["Rev", "1.1"],
            ["Licence", "Apache-2.0"],
          ].map(([k, v]) => (
            <div key={k} className="border-b border-r border-rule px-2.5 py-1">
              <dt className="inline uppercase tracking-[0.16em] text-faint">{k}</dt>
              <dd className="ml-2 inline text-dim">{v}</dd>
            </div>
          ))}
        </dl>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-1">
          {[
            ["Home", "/"],
            ["Records", "/records"],
            ["Routing & policy", "/setup"],
            ["Test panel", "/panel-template"],
          ].map(([label, href]) => (
            <Link key={href} href={href} className="ul text-[12.5px] text-dim hover:text-fg">
              {label}
            </Link>
          ))}
        </nav>
      </div>
      <p className="mt-3 max-w-4xl font-mono text-[10.5px] leading-relaxed text-faint">{NOTES}</p>
    </footer>
  );
}
