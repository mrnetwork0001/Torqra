"use client";

import { useEffect } from "react";

/**
 * Turns on scroll reveals: adds .motion-ready to <html> and marks each [data-reveal]
 * element with data-in once it scrolls into view. Elements already on screen are marked
 * before the class goes on, so nothing above the fold flickers. Does nothing under
 * prefers-reduced-motion or without IntersectionObserver: content simply shows.
 */
export function MotionRoot() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    const vh = window.innerHeight;
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.top < vh * 0.92 && r.bottom > 0) el.dataset.in = "1";
    }
    document.documentElement.classList.add("motion-ready");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            (e.target as HTMLElement).dataset.in = "1";
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.1 }
    );
    els.filter((el) => !el.dataset.in).forEach((el) => io.observe(el));
    // At the very end of the page nothing can scroll further up into view: reveal what is left.
    const onScroll = () => {
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8) {
        for (const el of els) el.dataset.in = "1";
        window.removeEventListener("scroll", onScroll);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      io.disconnect();
      document.documentElement.classList.remove("motion-ready");
    };
  }, []);
  return null;
}

/** Splits text into masked words that rise in when their [data-reveal] parent arrives. */
export function RiseWords({
  text,
  accent,
  start = 0,
  accentClass = "accent-word",
}: {
  text: string;
  accent?: string;
  start?: number;
  accentClass?: string;
}) {
  const words = text.split(" ").filter(Boolean);
  return (
    <>
      {words.map((w, i) => (
        <span key={i}>
          <span className="rw">
            <span style={{ ["--w" as string]: start + i }}>{w}</span>
          </span>{" "}
        </span>
      ))}
      {accent && (
        <span className="rw">
          <span className={accentClass} style={{ ["--w" as string]: start + words.length }}>
            {accent}
          </span>
        </span>
      )}
    </>
  );
}
