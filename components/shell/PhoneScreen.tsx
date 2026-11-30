"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

/** Phone-only screens (Today, More): a wide window has no use for them, so it goes to Inspect. */
export function usePhoneOnly() {
  const router = useRouter();
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 900px)");
    const check = () => mq.matches && router.replace("/workbench");
    check();
    mq.addEventListener("change", check);
    return () => mq.removeEventListener("change", check);
  }, [router]);
}

/** A grouped list, like a settings page. */
export function RowList({ title, action, children }: { title?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-8">
      {(title || action) && (
        <div className="mb-2.5 flex items-baseline justify-between">
          {title && <h2 className="kicker">{title}</h2>}
          {action}
        </div>
      )}
      <div className="divide-y divide-rule border border-rule bg-panel/80">{children}</div>
    </section>
  );
}

/** One full-width row: the whole row is the tap target. */
export function Row(props: {
  icon: ReactNode;
  title: ReactNode;
  line?: ReactNode;
  end?: ReactNode;
  href?: string;
  external?: boolean;
  onClick?: () => void;
}) {
  const inner = (
    <>
      <span className="grid h-10 w-10 shrink-0 place-items-center border border-rule text-chromate">{props.icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] text-fg">{props.title}</span>
        {props.line && <span className="mt-0.5 block min-w-0 truncate text-[12.5px] text-dim">{props.line}</span>}
      </span>
      {props.end && <span className="shrink-0">{props.end}</span>}
    </>
  );
  const cls = "flex min-h-[68px] w-full items-center gap-3.5 px-4 py-3 text-left transition-colors active:bg-raised";
  if (props.href && props.external)
    return (
      <a href={props.href} target="_blank" rel="noreferrer" className={cls}>
        {inner}
      </a>
    );
  if (props.href)
    return (
      <Link href={props.href} className={cls}>
        {inner}
      </Link>
    );
  return (
    <button type="button" onClick={props.onClick} className={cls}>
      {inner}
    </button>
  );
}
