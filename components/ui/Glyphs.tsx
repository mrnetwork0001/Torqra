/**
 * Torqra's own navigation glyphs, drawn like drafting symbols: 20px, 1.5px strokes,
 * square ends, no fills. Each one is a thing from the hangar, not a stock icon.
 */
type GlyphProps = { className?: string };

const base = {
  width: 20,
  height: 20,
  viewBox: "0 0 20 20",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "square" as const,
  "aria-hidden": true,
};

/** Inspect: a camera reticle on a bolt head. */
export function GlyphInspect({ className }: GlyphProps) {
  return (
    <svg {...base} className={className}>
      <circle cx="10" cy="10" r="5.5" />
      <path d="M10 1.5v3M10 15.5v3M1.5 10h3M15.5 10h3" />
      <path d="M10 7.6 12.1 8.8v2.4L10 12.4 7.9 11.2V8.8Z" strokeWidth="1.2" />
    </svg>
  );
}

/** Hangar board: three assembly tiles. */
export function GlyphBoard({ className }: GlyphProps) {
  return (
    <svg {...base} className={className}>
      <rect x="2.5" y="2.5" width="6.5" height="6.5" />
      <rect x="11" y="2.5" width="6.5" height="6.5" />
      <rect x="2.5" y="11" width="15" height="6.5" />
    </svg>
  );
}

/** Records: a task card with binder holes and ruled lines. */
export function GlyphRecords({ className }: GlyphProps) {
  return (
    <svg {...base} className={className}>
      <rect x="3" y="2.5" width="14" height="15" />
      <circle cx="6" cy="6.5" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="6" cy="13.5" r="0.9" fill="currentColor" stroke="none" />
      <path d="M9 6.5h5M9 10h5M9 13.5h3" />
    </svg>
  );
}

/** Routing & policy: a torque gauge. */
export function GlyphPolicy({ className }: GlyphProps) {
  return (
    <svg {...base} className={className}>
      <path d="M3 14a7 7 0 1 1 14 0" />
      <path d="M10 14 13.6 8.2" />
      <path d="M3 17.5h14" />
      <path d="M5.2 9.4l1 .7M10 6.5v1.2M14.8 9.4l-1 .7" strokeWidth="1.2" />
    </svg>
  );
}

/** Test panel: a drilled plate. */
export function GlyphPanel({ className }: GlyphProps) {
  return (
    <svg {...base} className={className}>
      <rect x="2.5" y="5" width="15" height="10" />
      <circle cx="5.5" cy="8" r="1" />
      <circle cx="14.5" cy="8" r="1" />
      <circle cx="5.5" cy="12" r="1" />
      <circle cx="14.5" cy="12" r="1" />
    </svg>
  );
}

/** Today: a shift clock over the day's work line. */
export function GlyphToday({ className }: GlyphProps) {
  return (
    <svg {...base} className={className}>
      <circle cx="10" cy="9" r="6.5" />
      <path d="M10 5.5V9l2.5 1.6" />
      <path d="M3 18h14" />
    </svg>
  );
}

/** More: a parts list. */
export function GlyphMore({ className }: GlyphProps) {
  return (
    <svg {...base} className={className}>
      <rect x="2.5" y="4" width="2.5" height="2.5" />
      <rect x="2.5" y="8.75" width="2.5" height="2.5" />
      <rect x="2.5" y="13.5" width="2.5" height="2.5" />
      <path d="M8 5.25h9.5M8 10h9.5M8 14.75h6" />
    </svg>
  );
}

/** Sidebar toggle: a panel edge; filled strip when open. */
export function GlyphRail({ open, className }: GlyphProps & { open: boolean }) {
  return (
    <svg {...base} className={className}>
      <rect x="2.5" y="3.5" width="15" height="13" />
      <path d="M7.5 3.5v13" />
      {open && <rect x="3.5" y="4.5" width="3" height="11" fill="currentColor" stroke="none" opacity="0.5" />}
    </svg>
  );
}

/** A small square status mark (never a dot, check or cross). */
export function Mark({ tone, className = "" }: { tone: "ok" | "warn" | "bad" | "void" | "chromate"; className?: string }) {
  const bg = { ok: "bg-ok", warn: "bg-warn", bad: "bg-bad", void: "bg-void", chromate: "bg-chromate" }[tone];
  return <span aria-hidden className={`inline-block h-[7px] w-[7px] shrink-0 ${bg} ${className}`} />;
}
