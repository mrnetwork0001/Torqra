import type { Config } from "tailwindcss";

/** Colours are CSS variables (app/globals.css) as RGB channels, so opacity modifiers work. */
const v = (name: string) => `rgb(var(--${name}-rgb) / <alpha-value>)`;

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        page: v("page"),
        panel: v("panel"),
        raised: v("raised"),
        rule: v("rule"),
        "rule-soft": v("rule-soft"),
        fg: v("fg"),
        dim: v("dim"),
        faint: v("faint"),
        chromate: v("chromate"),
        "chromate-2": v("chromate-2"),
        "on-chromate": v("on-chromate"),
        card: v("card"),
        "card-2": v("card-2"),
        "card-rule": v("card-rule"),
        "card-ink": v("card-ink"),
        "card-dim": v("card-dim"),
        ok: v("ok"),
        warn: v("warn"),
        bad: v("bad"),
        void: v("void"),
        "ok-card": v("ok-card"),
        "warn-card": v("warn-card"),
        "bad-card": v("bad-card"),
        stamp: v("stamp"),
      },
      fontFamily: {
        sans: ["var(--font-plex-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-plex-mono)", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
        stencil: ["var(--font-stencil)", "var(--font-plex-sans)", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
