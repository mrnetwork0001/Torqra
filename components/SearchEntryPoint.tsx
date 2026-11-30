"use client";

import { useEffect, useRef } from "react";

/**
 * Renders Google's Search Suggestions snippet, which must be shown whenever Grounding with
 * Google Search is used. It is isolated in a shadow root so its CSS cannot leak into the app.
 */
export function SearchEntryPoint({ html }: { html: string }) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
    root.innerHTML = html;
  }, [html]);
  return <div ref={hostRef} className="mt-1" />;
}
