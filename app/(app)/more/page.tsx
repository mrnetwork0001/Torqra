"use client";

import { BrandMark } from "@/components/ui/Brand";
import { GlyphBoard, GlyphInspect, GlyphPanel, GlyphPolicy, GlyphRecords, Mark } from "@/components/ui/Glyphs";
import { initialsOf } from "@/components/ui/Primitives";
import { Row, RowList, usePhoneOnly } from "@/components/shell/PhoneScreen";
import { inferenceStatus } from "@/components/shell/Sidebar";
import { NOTES } from "@/components/SiteFooter";
import { useApp } from "@/lib/app-state";

/** Phone "More": the account, setup and everything the desktop footer and sidebar carry. */
export default function MorePage() {
  usePhoneOnly();
  const app = useApp();
  const id = app.identity;
  const named = Boolean(id && !id.isAnonymous);
  const model = inferenceStatus(app);

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-[28px] font-light text-fg">More</h1>

      {/* profile */}
      <RowList>
        <Row
          onClick={() => (named ? app.switchAccount() : app.googleSignIn())}
          icon={<span className="font-mono text-[12px] font-semibold text-fg">{named ? initialsOf(id!.displayName) : id ? "AN" : "—"}</span>}
          title={named ? id!.displayName : id ? "Anonymous inspector" : "Not signed in"}
          line={
            named
              ? "Signed in with Google · can sign releases"
              : app.cloudConfigured
              ? "Can inspect, not sign. Tap to sign in with Google"
              : "Local demo · no Firebase project connected"
          }
          end={
            app.cloudConfigured ? (
              <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-chromate">{named ? "Switch" : "Sign in"}</span>
            ) : undefined
          }
        />
      </RowList>
      {/failed|error|blocked|denied/i.test(app.authNote) && <p className="mt-2 font-mono text-[11px] text-warn">{app.authNote}</p>}

      <RowList title="Inspection">
        <Row href="/setup" icon={<GlyphPolicy className="h-5 w-5" />} title="Routing & policy" line="Where frames are read, the ITAR lock, the torque spec" />
        <Row href="/panel-template" icon={<GlyphPanel className="h-5 w-5" />} title="Test panel" line="Print the panel the camera inspects in the demo" />
        {app.hardware.state === "DOWNLOADABLE" && (
          <Row
            onClick={() => app.downloadModel()}
            icon={<GlyphInspect className="h-5 w-5" />}
            title="Download Gemini Nano"
            line="Read frames on this device, even with no signal"
          />
        )}
        {!app.cloudConfigured && (
          <Row
            onClick={() => app.setShowConfig(true)}
            icon={<GlyphRecords className="h-5 w-5" />}
            title="Connect a Firebase project"
            line="Cloud second opinions, shared records and sign-in"
          />
        )}
      </RowList>

      <RowList title="About">
        <Row href="/" icon={<BrandMark size={20} />} title="Torqra home" line="What it does and how the release decision works" />
        <Row href="/#procedure" icon={<GlyphBoard className="h-5 w-5" />} title="How an inspection runs" line="Camera, on-device read, cloud on a defect or doubt, two signatures" />
        <Row
          href="https://firebase.google.com/docs/ai-logic"
          external
          icon={<GlyphRecords className="h-5 w-5" />}
          title="Built on Firebase AI Logic"
          line="Hybrid inference: on the device first, the cloud when it matters"
        />
      </RowList>

      <footer className="mt-10 text-center">
        <p className="inline-flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-dim">
          <Mark tone={model.tone === "ok" ? "ok" : model.tone === "warn" ? "warn" : "void"} />
          {model.long}
        </p>
        <p className="mt-2 font-mono text-[10.5px] text-faint">Dwg TQR-001 · Rev 1.1 · Apache-2.0</p>
        <p className="mx-auto mt-3 max-w-md text-[11.5px] leading-relaxed text-faint">{NOTES}</p>
      </footer>
    </div>
  );
}
