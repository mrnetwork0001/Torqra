import type { ReactNode } from "react";

/** "01 · THE GAP" style section label. */
export function Kicker({
  n,
  children,
  className = "",
  line = false,
}: {
  n?: string;
  children: ReactNode;
  className?: string;
  /** a hairline running to the edge, drawn in when the section scrolls into view */
  line?: boolean;
}) {
  return (
    <div className={`kicker flex items-center gap-2 ${className}`}>
      {n && <b>{n}</b>}
      {n && <span className="text-rule">·</span>}
      <span>{children}</span>
      {line && <span aria-hidden className="kicker-line ml-3" />}
    </div>
  );
}

export type TagTone = "ok" | "warn" | "bad" | "void";

/** Condition tag: the only place verdict colours appear. */
export function Tag({
  tone,
  children,
  size = "sm",
  strung = false,
  className = "",
}: {
  tone: TagTone;
  children: ReactNode;
  size?: "sm" | "lg";
  strung?: boolean;
  className?: string;
}) {
  return <span className={`tag ${tone} ${size === "lg" ? "lg" : ""} ${strung ? "strung" : ""} ${className}`}>{children}</span>;
}

/** Round inspector stamp in blue ink. */
export function InspectorStamp({
  label = "INSP",
  initials,
  date,
  dark = false,
  className = "",
}: {
  label?: string;
  initials: string;
  date: string;
  dark?: boolean;
  className?: string;
}) {
  return (
    <span className={`insp-stamp ${dark ? "dark" : ""} ${className}`} aria-label={`${label} stamp ${initials} ${date}`}>
      <span className="k">{label}</span>
      <span className="n">{initials}</span>
      <span className="d">{date}</span>
    </span>
  );
}

/** Engineering-drawing title block, bottom-right of a figure. */
export function TitleBlock({ rows, className = "" }: { rows: Array<[string, string]>; className?: string }) {
  return (
    <dl className={`grid grid-cols-[auto_1fr] border border-rule font-mono text-[10px] ${className}`}>
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="border-b border-r border-rule px-2 py-1 uppercase tracking-[0.14em] text-faint last-of-type:border-b-0">{k}</dt>
          <dd className="border-b border-rule px-2 py-1 text-dim">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? "?").slice(0, 2)).toUpperCase();
}
