import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title:
    "Torqra | Vision-Guided Aviation Door-Plug, Bolt & Hardware AR Inspection Workbench",
  description:
    "Built with Firebase AI Logic Hybrid Inference (On-Device Gemini Nano 4 & Apple Foundation Models Multimodal Vision + Cloud Gemini Function Calling & Google Search Grounding), App Check, Remote Config, Firestore & Auth for #BuildHybridAI 2026.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#050811] text-slate-100 antialiased selection:bg-emerald-500/30 selection:text-emerald-200">
        {children}
      </body>
    </html>
  );
}
