import type { Metadata } from "next";
import { Big_Shoulders_Stencil_Display, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";

const sans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-plex-sans",
  display: "swap",
});
const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-mono",
  display: "swap",
});
const stencil = Big_Shoulders_Stencil_Display({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-stencil",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Torqra — the checklist says it's done. Torqra checks.",
  description:
    "Camera verification that aircraft fasteners are physically installed before release. On-device first with Firebase AI Logic hybrid inference; the cloud only on a defect or doubt.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${stencil.variable}`}>
      <body className="min-h-screen bg-page font-sans text-fg antialiased">{children}</body>
    </html>
  );
}
